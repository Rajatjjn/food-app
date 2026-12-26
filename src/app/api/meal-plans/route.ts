import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { mealPlanSchema, mealPlanUpdateSchema } from "@/lib/validations";
import { handleAuthError } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const providerId = searchParams.get("providerId");

    const whereClause: any = {
      isActive: true,
      provider: { status: "APPROVED" },
    };
    if (providerId) {
      whereClause.providerId = providerId;
    }

    const plans = await prisma.mealPlan.findMany({
      where: whereClause,
      orderBy: { priceMinor: "asc" },
    });

    return NextResponse.json({ plans });
  } catch (error) {
    console.error("Fetch meal plans error:", error);
    return NextResponse.json({ error: "Failed to fetch meal plans" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["PROVIDER"]);
    if (!user.providerProfile) {
      return NextResponse.json({ error: "Provider profile not found" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = mealPlanSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const data = parsed.data;
    const effectiveCostPerMeal = Math.round(data.priceMinor / data.mealsCount);

    const plan = await prisma.mealPlan.create({
      data: {
        providerId: user.providerProfile.id,
        name: data.name,
        planType: data.planType,
        description: data.description,
        priceMinor: data.priceMinor,
        mealsCount: data.mealsCount,
        serviceDaysPerWeek: data.serviceDaysPerWeek,
        effectiveCostPerMealMinor: effectiveCostPerMeal,
        dietaryCategories: JSON.stringify(data.dietaryCategories),
        hasTrial: data.hasTrial,
        trialPriceMinor: data.hasTrial ? effectiveCostPerMeal : null,
        pauseRules: data.pauseRules,
        cancellationPolicy: data.cancellationPolicy,
        isActive: true,
      },
    });

    return NextResponse.json({ success: true, plan, message: "Meal plan created successfully!" });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Create meal plan error:", error);
    return NextResponse.json({ error: "Failed to create meal plan" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth(["PROVIDER"]);
    if (!user.providerProfile) {
      return NextResponse.json({ error: "Provider profile not found" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = mealPlanUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { planId, ...updates } = parsed.data;
    const existing = await prisma.mealPlan.findUnique({ where: { id: planId } });
    if (!existing || existing.providerId !== user.providerProfile.id) {
      return NextResponse.json({ error: "Meal plan not found or unauthorized" }, { status: 404 });
    }

    const nextPrice = updates.priceMinor ?? existing.priceMinor;
    const nextCount = updates.mealsCount ?? existing.mealsCount;
    const effectiveCostPerMeal = Math.round(nextPrice / nextCount);

    const plan = await prisma.mealPlan.update({
      where: { id: planId },
      data: {
        ...updates,
        effectiveCostPerMealMinor: effectiveCostPerMeal,
      },
    });

    return NextResponse.json({ success: true, plan, message: "Meal plan updated successfully!" });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Update meal plan error:", error);
    return NextResponse.json({ error: "Failed to update meal plan" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuth(["PROVIDER"]);
    if (!user.providerProfile) {
      return NextResponse.json({ error: "Provider profile not found" }, { status: 403 });
    }

    const planId = new URL(req.url).searchParams.get("planId");
    if (!planId) {
      return NextResponse.json({ error: "planId is required" }, { status: 400 });
    }

    const existing = await prisma.mealPlan.findUnique({ where: { id: planId } });
    if (!existing || existing.providerId !== user.providerProfile.id) {
      return NextResponse.json({ error: "Meal plan not found or unauthorized" }, { status: 404 });
    }

    // Soft-deactivate so existing subscription history is preserved
    await prisma.mealPlan.update({
      where: { id: planId },
      data: { isActive: false },
    });

    return NextResponse.json({ success: true, message: "Meal plan deactivated successfully!" });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Delete meal plan error:", error);
    return NextResponse.json({ error: "Failed to deactivate meal plan" }, { status: 500 });
  }
}
