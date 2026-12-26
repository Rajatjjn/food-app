import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { orderCreateSchema, orderStatusUpdateSchema } from "@/lib/validations";
import { evaluateMenuFreshness, getBusinessDateString } from "@/lib/time";
import { generateRefNo, handleAuthError, parsePagination } from "@/lib/api-utils";

const PROVIDER_ORDER_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "PREPARING", "CANCELLED"],
  CONFIRMED: ["PREPARING", "OUT_FOR_DELIVERY", "CANCELLED"],
  PREPARING: ["OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const orderNumber = searchParams.get("orderNumber");
    const status = searchParams.get("status");
    const city = searchParams.get("city");
    const { skip, limit } = parsePagination(searchParams, 50, 100);

    const where: any = {};

    if (orderNumber) {
      where.orderNumber = { contains: orderNumber.trim(), mode: "insensitive" };
    }
    if (status && status !== "ALL") {
      where.status = status;
    }

    if (user.role === "PROVIDER") {
      const provider = await prisma.providerProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (!provider) {
        return NextResponse.json({ orders: [] });
      }
      where.providerId = provider.id;
    } else if (user.role === "CUSTOMER") {
      const customer = await prisma.customerProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (!customer) {
        return NextResponse.json({ orders: [] });
      }
      where.customerId = customer.id;
    } else if (user.role === "ADMIN") {
      if (city && city !== "All") {
        where.provider = { city: { equals: city, mode: "insensitive" } };
      }
    }

    const orders = await prisma.order.findMany({
      where,
      skip,
      take: limit,
      include: {
        items: true,
        provider: {
          select: {
            id: true,
            businessName: true,
            slug: true,
            city: true,
            locality: true,
            contactPhone: true,
            whatsappNumber: true,
            profileImage: true,
          },
        },
        customer: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ orders });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Fetch orders error:", error);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["CUSTOMER"]);
    const body = await req.json();

    const parsed = orderCreateSchema.safeParse({
      ...body,
      deliveryDate: body?.deliveryDate || getBusinessDateString(0),
      deliveryLocality: body?.deliveryLocality || "Local",
      deliveryAddress:
        body?.deliveryMethod === "PICKUP"
          ? body?.deliveryAddress || "Self Pickup at Kitchen"
          : body?.deliveryAddress,
    });

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const data = parsed.data;
    const todayDate = getBusinessDateString(0);

    if (data.deliveryDate < todayDate) {
      return NextResponse.json({ error: "Cannot place an order for a past date." }, { status: 400 });
    }

    if (!data.menuId) {
      return NextResponse.json({ error: "Please select a published menu to order." }, { status: 400 });
    }

    const orderResult = await prisma.$transaction(async (tx) => {
      // Ensure customer profile exists inside the transaction
      let customerProfile = await tx.customerProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (!customerProfile) {
        customerProfile = await tx.customerProfile.create({
          data: {
            userId: user.id,
            preferredCity: process.env.NEXT_PUBLIC_DEFAULT_CITY || "Surat",
            preferredLocality: data.deliveryLocality,
          },
          select: { id: true },
        });
      }

      const provider = await tx.providerProfile.findUnique({
        where: { id: data.providerId },
        select: {
          id: true,
          userId: true,
          businessName: true,
          slug: true,
          locality: true,
          city: true,
          status: true,
          isTemporarilyClosed: true,
          deliveryFeeMinor: true,
          deliveryMethod: true,
        },
      });

      if (!provider || provider.status !== "APPROVED") {
        throw new Error("PROVIDER_UNAVAILABLE");
      }
      if (provider.isTemporarilyClosed) {
        throw new Error("PROVIDER_CLOSED");
      }

      const menu = await tx.menu.findUnique({
        where: { id: data.menuId },
        include: { items: true },
      });

      if (!menu || menu.providerId !== provider.id) {
        throw new Error("MENU_NOT_FOUND");
      }

      const freshness = evaluateMenuFreshness(
        menu.date,
        menu.cutoffTime,
        menu.status,
        menu.availableQuantity
      );

      if (!freshness.isOrderingOpen) {
        throw new Error(`MENU_CLOSED:${freshness.statusLabel}`);
      }

      // Atomic conditional decrement to prevent overselling
      const updatedMenu = await tx.menu.updateMany({
        where: {
          id: menu.id,
          availableQuantity: { gte: data.quantity },
          status: { in: ["PUBLISHED", "SCHEDULED"] },
        },
        data: {
          availableQuantity: { decrement: data.quantity },
        },
      });

      if (updatedMenu.count === 0) {
        throw new Error("INSUFFICIENT_QUANTITY");
      }

      const remainingMenu = await tx.menu.findUnique({
        where: { id: menu.id },
        select: { availableQuantity: true },
      });
      if (remainingMenu && remainingMenu.availableQuantity <= 0) {
        await tx.menu.update({
          where: { id: menu.id },
          data: { status: "SOLD_OUT" },
        });
      }

      // Authoritative item selection from DB records
      const availableItems = menu.items.filter((it) => it.isAvailable);
      let chosenItems = availableItems;
      if (data.selectedItemIds && data.selectedItemIds.length > 0) {
        const idSet = new Set(data.selectedItemIds);
        chosenItems = availableItems.filter((it) => idSet.has(it.id));
        if (chosenItems.length === 0) {
          throw new Error("INVALID_ITEMS");
        }
      }

      // Server-side authoritative pricing
      const deliveryFeeMinor =
        data.deliveryMethod === "DIRECT_DELIVERY" ? provider.deliveryFeeMinor : 0;
      const subtotalMinor = menu.priceMinor * data.quantity;
      const totalAmountMinor = subtotalMinor + deliveryFeeMinor;
      const perItemUnitPrice =
        chosenItems.length > 0 ? Math.round(menu.priceMinor / chosenItems.length) : menu.priceMinor;

      const orderNumber = generateRefNo("ORD");

      const order = await tx.order.create({
        data: {
          orderNumber,
          customerId: customerProfile.id,
          providerId: provider.id,
          customerName: data.customerName,
          contactPhone: data.contactPhone,
          deliveryDate: menu.date,
          mealType: menu.mealType,
          totalAmountMinor,
          status: "PENDING",
          deliveryMethod: data.deliveryMethod,
          deliveryLocality: data.deliveryLocality || provider.locality,
          deliveryAddress: data.deliveryAddress,
          deliveryTimeWindow: data.deliveryTimeWindow || menu.deliveryWindow || undefined,
          dietaryPreference: data.dietaryPreference,
          specialInstructions: data.specialInstructions,
          items: {
            create: chosenItems.map((item) => ({
              menuItemName: item.name,
              quantity: data.quantity,
              unitPriceMinor: perItemUnitPrice,
              category: item.category || "MAIN",
            })),
          },
        },
        include: {
          items: true,
          provider: {
            select: {
              id: true,
              businessName: true,
              slug: true,
              city: true,
              locality: true,
              contactPhone: true,
              whatsappNumber: true,
              profileImage: true,
            },
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: provider.userId,
          title: "New Tiffin Order Received!",
          message: `${order.customerName} ordered ${data.quantity}x ${menu.mealType} (${data.dietaryPreference || "Homestyle"}). Ref: ${orderNumber}`,
          link: "/provider/orders",
          type: "ORDER",
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Order Placed!",
          message: `Your order ${orderNumber} with ${provider.businessName} is pending kitchen confirmation.`,
          link: "/customer?tab=ORDERS",
          type: "ORDER",
        },
      });

      return order;
    });

    return NextResponse.json({
      success: true,
      order: orderResult,
      message: "Order placed successfully!",
    });
  } catch (error: any) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;

    const msg = error?.message || "";
    if (msg === "PROVIDER_UNAVAILABLE") {
      return NextResponse.json({ error: "This kitchen is currently not accepting orders." }, { status: 400 });
    }
    if (msg === "PROVIDER_CLOSED") {
      return NextResponse.json({ error: "This kitchen is temporarily closed." }, { status: 400 });
    }
    if (msg === "MENU_NOT_FOUND") {
      return NextResponse.json({ error: "Selected menu not found for this kitchen." }, { status: 404 });
    }
    if (msg.startsWith("MENU_CLOSED:")) {
      return NextResponse.json(
        { error: `Ordering is closed for this menu (${msg.slice("MENU_CLOSED:".length)}).` },
        { status: 400 }
      );
    }
    if (msg === "INSUFFICIENT_QUANTITY") {
      return NextResponse.json({ error: "Not enough meals available for the requested quantity." }, { status: 409 });
    }
    if (msg === "INVALID_ITEMS") {
      return NextResponse.json({ error: "Please select at least one available dish from this menu." }, { status: 400 });
    }

    console.error("Create order error:", error);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const parsed = orderStatusUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { orderId, status, cancellationReason } = parsed.data;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        provider: { select: { id: true, userId: true, businessName: true } },
        customer: { include: { user: { select: { id: true } } } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const isOwnerProvider = user.role === "PROVIDER" && order.provider.userId === user.id;
    const isOwnerCustomer = user.role === "CUSTOMER" && order.customer.userId === user.id;
    const isAdmin = user.role === "ADMIN";

    if (!isOwnerProvider && !isOwnerCustomer && !isAdmin) {
      return NextResponse.json({ error: "Forbidden: Not authorized" }, { status: 403 });
    }

    if (isOwnerCustomer) {
      if (status !== "CANCELLED") {
        return NextResponse.json(
          { error: "Customers can only cancel active orders." },
          { status: 403 }
        );
      }
      if (!["PENDING", "CONFIRMED"].includes(order.status)) {
        return NextResponse.json(
          { error: `Order cannot be cancelled once it is ${order.status.replace("_", " ").toLowerCase()}.` },
          { status: 400 }
        );
      }
    } else if (isOwnerProvider) {
      const allowedNext = PROVIDER_ORDER_TRANSITIONS[order.status] || [];
      if (!allowedNext.includes(status)) {
        return NextResponse.json(
          { error: `Cannot change order status from ${order.status} to ${status}.` },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.order.update({
        where: { id: orderId },
        data: {
          status,
          cancellationReason: cancellationReason || undefined,
        },
      });

      const notifyUserId = isOwnerCustomer ? order.provider.userId : order.customer.user.id;
      await tx.notification.create({
        data: {
          userId: notifyUserId,
          title: `Order ${order.orderNumber} Status: ${status}`,
          message: isOwnerCustomer
            ? `Customer cancelled order ${order.orderNumber}.${cancellationReason ? ` Reason: ${cancellationReason}` : ""}`
            : `${order.provider.businessName} updated your order status to ${status.replace("_", " ")}.`,
          link: isOwnerCustomer ? "/provider/orders" : "/customer?tab=ORDERS",
          type: "ORDER",
        },
      });

      return row;
    });

    return NextResponse.json({
      success: true,
      order: updated,
      message: `Order status updated to ${status}`,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Update order status error:", error);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
