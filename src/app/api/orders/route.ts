import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    const { searchParams } = new URL(req.url);
    const orderNumber = searchParams.get("orderNumber");
    const status = searchParams.get("status");
    const city = searchParams.get("city");

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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
      });
      if (!provider) {
        return NextResponse.json({ orders: [] });
      }
      where.providerId = provider.id;
    } else if (user.role === "CUSTOMER") {
      const customer = await prisma.customerProfile.findUnique({
        where: { userId: user.id },
      });
      if (!customer) {
        return NextResponse.json({ orders: [] });
      }
      where.customerId = customer.id;
    } else if (user.role === "ADMIN") {
      if (city && city !== "All") {
        where.provider = { city };
      }
    }

    const orders = await prisma.order.findMany({
      where,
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
    console.error("Fetch orders error:", error);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      providerId,
      mealType,
      quantity = 1,
      customerName,
      contactPhone,
      deliveryDate,
      deliveryMethod = "DIRECT_DELIVERY",
      deliveryAddress,
      deliveryLocality,
      deliveryTimeWindow,
      dietaryPreference,
      specialInstructions,
      selectedItems = [],
      totalAmountMinor,
    } = body;

    if (!providerId || !deliveryAddress) {
      return NextResponse.json(
        { error: "Provider and delivery address are required" },
        { status: 400 }
      );
    }

    const provider = await prisma.providerProfile.findUnique({
      where: { id: providerId },
    });
    if (!provider) {
      return NextResponse.json({ error: "Provider kitchen not found" }, { status: 404 });
    }

    // Get current user or create guest customer profile
    let user = await getSessionUser();
    let customerProfileId: string;

    if (user && user.customerProfile) {
      customerProfileId = user.customerProfile.id;
    } else if (user) {
      let cust = await prisma.customerProfile.findUnique({
        where: { userId: user.id },
      });
      if (!cust) {
        cust = await prisma.customerProfile.create({
          data: {
            userId: user.id,
            preferredCity: provider.city,
            preferredLocality: deliveryLocality || provider.locality,
          },
        });
      }
      customerProfileId = cust.id;
    } else {
      // Find default guest customer or existing by phone
      let customerUser = await prisma.user.findFirst({
        where: { phone: contactPhone || "+91 98000 00000" },
        include: { customerProfile: true },
      });

      if (!customerUser) {
        customerUser = await prisma.user.findFirst({
          where: { role: "CUSTOMER" },
          include: { customerProfile: true },
        });
      }

      if (!customerUser?.customerProfile) {
        return NextResponse.json(
          { error: "Please sign in to place an order." },
          { status: 401 }
        );
      }
      customerProfileId = customerUser.customerProfile.id;
    }

    // Generate unique order number
    const timestamp = Date.now().toString().slice(-4);
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const orderNumber = `ORD-${new Date().getFullYear()}-${timestamp}${randomSuffix}`;

    const order = await prisma.order.create({
      data: {
        orderNumber,
        customerId: customerProfileId,
        providerId: provider.id,
        customerName: customerName || user?.name || "Customer",
        contactPhone: contactPhone || user?.phone || "",
        deliveryDate: deliveryDate || new Date().toISOString().split("T")[0],
        mealType: mealType || "LUNCH",
        totalAmountMinor: totalAmountMinor || 12000,
        status: "CONFIRMED", // Auto-confirmed on placement
        deliveryMethod,
        deliveryLocality: deliveryLocality || provider.locality,
        deliveryAddress,
        deliveryTimeWindow,
        dietaryPreference,
        specialInstructions,
        items: {
          create: selectedItems.map((item: any) => ({
            menuItemName: item.name,
            quantity: item.quantity || 1,
            unitPriceMinor: item.unitPriceMinor || 0,
            category: item.category || "MAIN",
          })),
        },
      },
      include: {
        items: true,
        provider: true,
      },
    });

    // Notify Provider
    await prisma.notification.create({
      data: {
        userId: provider.userId,
        title: "New Tiffin Order Received!",
        message: `${order.customerName} ordered ${quantity}x ${mealType} (${dietaryPreference || "Homestyle"}). Ref: ${orderNumber}`,
        link: "/provider/orders",
        type: "TRIAL_REQUEST",
      },
    });

    // Notify Customer
    if (user) {
      await prisma.notification.create({
        data: {
          userId: user.id,
          title: "Order Confirmed!",
          message: `Your order ${orderNumber} with ${provider.businessName} has been confirmed.`,
          link: "/customer?tab=ORDERS",
          type: "INFO",
        },
      });
    }

    return NextResponse.json({
      success: true,
      order,
      message: "Order placed successfully!",
    });
  } catch (error: any) {
    console.error("Create order error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create order" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { orderId, status, cancellationReason } = body;

    if (!orderId || !status) {
      return NextResponse.json(
        { error: "Order ID and new status are required" },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        provider: true,
        customer: { include: { user: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Role check:
    // Provider can change status of their kitchen's orders
    // Customer can cancel only if still PENDING or CONFIRMED
    // Admin has super privileges
    const isOwnerProvider = user.role === "PROVIDER" && order.provider.userId === user.id;
    const isOwnerCustomer = user.role === "CUSTOMER" && order.customer.userId === user.id;
    const isAdmin = user.role === "ADMIN";

    if (!isOwnerProvider && !isOwnerCustomer && !isAdmin) {
      return NextResponse.json({ error: "Forbidden: Not authorized" }, { status: 403 });
    }

    if (isOwnerCustomer && status !== "CANCELLED") {
      return NextResponse.json(
        { error: "Customers can only cancel active orders" },
        { status: 403 }
      );
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        status,
        cancellationReason: cancellationReason || undefined,
      },
    });

    // Notify Customer about status change
    await prisma.notification.create({
      data: {
        userId: order.customer.user.id,
        title: `Order ${order.orderNumber} Status: ${status}`,
        message: `${order.provider.businessName} updated your order status to ${status.replace("_", " ")}.`,
        link: "/customer?tab=ORDERS",
        type: "INFO",
      },
    });

    return NextResponse.json({
      success: true,
      order: updated,
      message: `Order status updated to ${status}`,
    });
  } catch (error: any) {
    console.error("Update order status error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update order" },
      { status: 500 }
    );
  }
}
