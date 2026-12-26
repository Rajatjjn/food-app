import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { subscriptionCreateSchema, subscriptionUpdateSchema } from "@/lib/validations";
import { addDaysToDateString, getBusinessDateString } from "@/lib/time";
import { generateRefNo, handleAuthError, parsePagination } from "@/lib/api-utils";

const PROVIDER_SUB_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["ACTIVE", "CANCELLED"],
  ACTIVE: ["PAUSED", "COMPLETED", "CANCELLED"],
  PAUSED: ["ACTIVE", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const { skip, limit } = parsePagination(searchParams, 50, 100);

    const where: any = {};
    if (status && status !== "ALL") {
      where.status = status;
    }

    if (user.role === "PROVIDER") {
      const provider = await prisma.providerProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (!provider) return NextResponse.json({ subscriptions: [] });
      where.providerId = provider.id;
    } else if (user.role === "CUSTOMER") {
      const customer = await prisma.customerProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (!customer) return NextResponse.json({ subscriptions: [] });
      where.customerId = customer.id;
    }

    const subscriptions = await prisma.mealSubscription.findMany({
      where,
      skip,
      take: limit,
      include: {
        mealPlan: true,
        provider: {
          select: {
            id: true,
            businessName: true,
            slug: true,
            city: true,
            locality: true,
            contactPhone: true,
            whatsappNumber: true,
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

    return NextResponse.json({ subscriptions });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Fetch subscriptions error:", error);
    return NextResponse.json({ error: "Failed to fetch subscriptions" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["CUSTOMER"]);
    const body = await req.json();

    const parsed = subscriptionCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const data = parsed.data;
    const todayDate = getBusinessDateString(0);
    if (data.startDate < todayDate) {
      return NextResponse.json(
        { error: "Subscription start date cannot be in the past." },
        { status: 400 }
      );
    }

    const subscription = await prisma.$transaction(async (tx) => {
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
        select: { id: true, userId: true, businessName: true, status: true, isTemporarilyClosed: true },
      });
      if (!provider || provider.status !== "APPROVED") {
        throw new Error("PROVIDER_UNAVAILABLE");
      }
      if (provider.isTemporarilyClosed) {
        throw new Error("PROVIDER_CLOSED");
      }

      const plan = await tx.mealPlan.findUnique({
        where: { id: data.mealPlanId },
      });
      if (!plan || !plan.isActive || plan.providerId !== provider.id) {
        throw new Error("PLAN_NOT_FOUND");
      }

      const serviceDays = Math.max(1, plan.serviceDaysPerWeek);
      const durationDays = Math.ceil((plan.mealsCount / serviceDays) * 7);
      const endDate = addDaysToDateString(data.startDate, durationDays);
      const subscriptionNumber = generateRefNo("SUB");

      const created = await tx.mealSubscription.create({
        data: {
          subscriptionNumber,
          customerId: customerProfile.id,
          providerId: provider.id,
          mealPlanId: plan.id,
          startDate: data.startDate,
          endDate,
          totalMeals: plan.mealsCount,
          remainingMeals: plan.mealsCount,
          status: "PENDING",
          deliveryAddress: data.deliveryAddress,
          deliveryLocality: data.deliveryLocality,
          deliveryTimeWindow: data.deliveryTimeWindow,
          dietaryPreference: data.dietaryPreference,
          notes: data.notes,
        },
        include: {
          mealPlan: true,
          provider: {
            select: {
              id: true,
              businessName: true,
              slug: true,
              city: true,
              locality: true,
              contactPhone: true,
              whatsappNumber: true,
            },
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: provider.userId,
          title: "New Meal Subscription Request!",
          message: `${data.customerName} requested ${plan.name} (${plan.mealsCount} meals). Ref: ${subscriptionNumber}`,
          link: "/provider/subscriptions",
          type: "INFO",
        },
      });

      return created;
    });

    return NextResponse.json({
      success: true,
      subscription,
      message: "Subscription request submitted! The kitchen will confirm shortly.",
    });
  } catch (error: any) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    if (error?.message === "PROVIDER_UNAVAILABLE") {
      return NextResponse.json({ error: "This provider is not accepting subscriptions right now." }, { status: 400 });
    }
    if (error?.message === "PROVIDER_CLOSED") {
      return NextResponse.json({ error: "This kitchen is temporarily closed." }, { status: 400 });
    }
    if (error?.message === "PLAN_NOT_FOUND") {
      return NextResponse.json({ error: "Selected meal plan is unavailable for this kitchen." }, { status: 404 });
    }
    console.error("Create subscription error:", error);
    return NextResponse.json({ error: "Failed to create subscription" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const parsed = subscriptionUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { subscriptionId, action, pausedUntil, pauseReason, status } = parsed.data;

    const sub = await prisma.mealSubscription.findUnique({
      where: { id: subscriptionId },
      include: {
        provider: { select: { id: true, userId: true, businessName: true } },
        customer: { include: { user: { select: { id: true } } } },
      },
    });

    if (!sub) {
      return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
    }

    const isOwnerProvider = user.role === "PROVIDER" && sub.provider.userId === user.id;
    const isOwnerCustomer = user.role === "CUSTOMER" && sub.customer.userId === user.id;
    const isAdmin = user.role === "ADMIN";

    if (!isOwnerProvider && !isOwnerCustomer && !isAdmin) {
      return NextResponse.json({ error: "Forbidden: Not authorized" }, { status: 403 });
    }

    const updateData: any = {};
    if (action === "PAUSE") {
      if (!["ACTIVE"].includes(sub.status)) {
        return NextResponse.json({ error: "Only active subscriptions can be paused." }, { status: 400 });
      }
      updateData.status = "PAUSED";
      updateData.pausedUntil = pausedUntil || null;
      updateData.pauseReason = pauseReason || (isOwnerProvider ? "Paused by kitchen" : "Customer requested pause");
    } else if (action === "RESUME") {
      if (sub.status !== "PAUSED") {
        return NextResponse.json({ error: "Only paused subscriptions can be resumed." }, { status: 400 });
      }
      updateData.status = "ACTIVE";
      updateData.pausedUntil = null;
      updateData.pauseReason = null;
    } else if (action === "CANCEL") {
      if (["COMPLETED", "CANCELLED"].includes(sub.status)) {
        return NextResponse.json({ error: `Subscription is already ${sub.status.toLowerCase()}.` }, { status: 400 });
      }
      updateData.status = "CANCELLED";
    } else if (status) {
      if (isOwnerCustomer) {
        return NextResponse.json(
          { error: "Customers can only use PAUSE, RESUME, or CANCEL actions." },
          { status: 403 }
        );
      }
      if (isOwnerProvider) {
        const allowed = PROVIDER_SUB_TRANSITIONS[sub.status] || [];
        if (!allowed.includes(status)) {
          return NextResponse.json(
            { error: `Cannot change subscription status from ${sub.status} to ${status}.` },
            { status: 400 }
          );
        }
      }
      updateData.status = status;
    } else {
      return NextResponse.json({ error: "Please provide an action or status update." }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.mealSubscription.update({
        where: { id: subscriptionId },
        data: updateData,
      });

      const targetUserId = isOwnerProvider ? sub.customer.user.id : sub.provider.userId;
      await tx.notification.create({
        data: {
          userId: targetUserId,
          title: `Subscription ${sub.subscriptionNumber}: ${row.status}`,
          message: `Subscription has been updated to ${row.status}${
            updateData.pausedUntil ? ` until ${updateData.pausedUntil}` : ""
          }.`,
          link: isOwnerProvider ? "/customer?tab=SUBSCRIPTIONS" : "/provider/subscriptions",
          type: "INFO",
        },
      });

      return row;
    });

    return NextResponse.json({
      success: true,
      subscription: updated,
      message: `Subscription is now ${updated.status}`,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Update subscription error:", error);
    return NextResponse.json({ error: "Failed to update subscription" }, { status: 500 });
  }
}
