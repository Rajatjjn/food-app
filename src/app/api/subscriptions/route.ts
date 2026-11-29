import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    const where: any = {};
    if (status && status !== "ALL") {
      where.status = status;
    }

    if (user.role === "PROVIDER") {
      const provider = await prisma.providerProfile.findUnique({
        where: { userId: user.id },
      });
      if (!provider) return NextResponse.json({ subscriptions: [] });
      where.providerId = provider.id;
    } else if (user.role === "CUSTOMER") {
      const customer = await prisma.customerProfile.findUnique({
        where: { userId: user.id },
      });
      if (!customer) return NextResponse.json({ subscriptions: [] });
      where.customerId = customer.id;
    }

    const subscriptions = await prisma.mealSubscription.findMany({
      where,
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
    console.error("Fetch subscriptions error:", error);
    return NextResponse.json({ error: "Failed to fetch subscriptions" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      providerId,
      mealPlanId,
      startDate,
      customerName,
      contactPhone,
      deliveryAddress,
      deliveryLocality,
      deliveryTimeWindow,
      dietaryPreference,
      notes,
    } = body;

    if (!providerId || !mealPlanId || !startDate) {
      return NextResponse.json(
        { error: "Provider, meal plan, and start date are required" },
        { status: 400 }
      );
    }

    const user = await getSessionUser();
    let customerProfileId: string;

    if (user?.customerProfile) {
      customerProfileId = user.customerProfile.id;
    } else if (user) {
      let cust = await prisma.customerProfile.findUnique({ where: { userId: user.id } });
      if (!cust) {
        cust = await prisma.customerProfile.create({
          data: { userId: user.id, preferredCity: "Pune" },
        });
      }
      customerProfileId = cust.id;
    } else {
      let custUser = await prisma.user.findFirst({
        where: { role: "CUSTOMER" },
        include: { customerProfile: true },
      });
      if (!custUser?.customerProfile) {
        return NextResponse.json({ error: "Please sign in to subscribe" }, { status: 401 });
      }
      customerProfileId = custUser.customerProfile.id;
    }

    const plan = await prisma.mealPlan.findUnique({
      where: { id: mealPlanId },
    });
    if (!plan) {
      return NextResponse.json({ error: "Meal plan not found" }, { status: 404 });
    }

    const provider = await prisma.providerProfile.findUnique({
      where: { id: providerId },
    });
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    // Calculate end date
    const start = new Date(startDate);
    const end = new Date(start);
    end.setDate(start.getDate() + Math.ceil((plan.mealsCount / plan.serviceDaysPerWeek) * 7));
    const endDate = end.toISOString().split("T")[0];

    const timestamp = Date.now().toString().slice(-4);
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const subscriptionNumber = `SUB-${new Date().getFullYear()}-${timestamp}${randomSuffix}`;

    const subscription = await prisma.mealSubscription.create({
      data: {
        subscriptionNumber,
        customerId: customerProfileId,
        providerId: provider.id,
        mealPlanId: plan.id,
        startDate,
        endDate,
        totalMeals: plan.mealsCount,
        remainingMeals: plan.mealsCount,
        status: "ACTIVE",
        deliveryAddress,
        deliveryLocality,
        deliveryTimeWindow,
        dietaryPreference,
        notes,
      },
      include: {
        mealPlan: true,
        provider: true,
      },
    });

    // Notify Provider
    await prisma.notification.create({
      data: {
        userId: provider.userId,
        title: "New Meal Subscription Activated!",
        message: `${customerName || "Customer"} subscribed to ${plan.name} (${plan.mealsCount} meals). Ref: ${subscriptionNumber}`,
        link: "/provider/subscriptions",
        type: "INFO",
      },
    });

    return NextResponse.json({
      success: true,
      subscription,
      message: "Subscription started successfully!",
    });
  } catch (error: any) {
    console.error("Create subscription error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create subscription" },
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
    const { subscriptionId, action, pausedUntil, pauseReason, status } = body;

    if (!subscriptionId) {
      return NextResponse.json({ error: "Subscription ID is required" }, { status: 400 });
    }

    const sub = await prisma.mealSubscription.findUnique({
      where: { id: subscriptionId },
      include: {
        provider: true,
        customer: { include: { user: true } },
      },
    });

    if (!sub) {
      return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
    }

    let updateData: any = {};

    if (action === "PAUSE") {
      updateData.status = "PAUSED";
      updateData.pausedUntil = pausedUntil || undefined;
      updateData.pauseReason = pauseReason || "Customer requested pause";
    } else if (action === "RESUME") {
      updateData.status = "ACTIVE";
      updateData.pausedUntil = null;
      updateData.pauseReason = null;
    } else if (action === "CANCEL") {
      updateData.status = "CANCELLED";
    } else if (status) {
      updateData.status = status;
    }

    const updated = await prisma.mealSubscription.update({
      where: { id: subscriptionId },
      data: updateData,
    });

    // Notify other party
    const targetUserId =
      user.role === "PROVIDER" ? sub.customer.user.id : sub.provider.userId;
    await prisma.notification.create({
      data: {
        userId: targetUserId,
        title: `Subscription ${sub.subscriptionNumber}: ${updated.status}`,
        message: `Subscription has been updated to ${updated.status}${
          pausedUntil ? ` until ${pausedUntil}` : ""
        }.`,
        link: user.role === "PROVIDER" ? "/customer?tab=SUBSCRIPTIONS" : "/provider/subscriptions",
        type: "INFO",
      },
    });

    return NextResponse.json({
      success: true,
      subscription: updated,
      message: `Subscription is now ${updated.status}`,
    });
  } catch (error: any) {
    console.error("Update subscription error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update subscription" },
      { status: 500 }
    );
  }
}
