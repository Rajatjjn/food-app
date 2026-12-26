import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getBusinessDateString } from "@/lib/time";

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const { slug } = params;
    const todayDate = getBusinessDateString(0);
    const session = await getSessionUser();

    const provider = await prisma.providerProfile.findUnique({
      where: { slug },
      select: {
        id: true,
        userId: true,
        businessName: true,
        slug: true,
        businessType: true,
        description: true,
        contactPhone: true,
        whatsappNumber: true,
        profileImage: true,
        coverImage: true,
        city: true,
        locality: true,
        pincode: true,
        deliveryRadiusKm: true,
        deliveryMethod: true,
        deliveryFeeMinor: true,
        minOrderAmountMinor: true,
        isVegetarianOnly: true,
        dietaryCategories: true,
        operatesLunch: true,
        operatesDinner: true,
        lunchCutoffTime: true,
        dinnerCutoffTime: true,
        lunchDeliveryWindow: true,
        dinnerDeliveryWindow: true,
        weeklyOperatingDays: true,
        isTemporarilyClosed: true,
        closureNotice: true,
        status: true,
        verifiedBadge: true,
        createdAt: true,
        serviceAreas: true,
        mealPlans: {
          where: { isActive: true },
          orderBy: { priceMinor: "asc" },
        },
        menus: {
          where: {
            date: { gte: todayDate },
            status: { in: ["PUBLISHED", "SOLD_OUT", "SCHEDULED"] },
          },
          include: {
            items: {
              orderBy: { sortOrder: "asc" },
            },
          },
          orderBy: [{ date: "asc" }, { mealType: "asc" }],
        },
        reviews: {
          where: { status: "PUBLISHED" },
          take: 50,
          include: {
            customer: {
              select: { name: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    const isOwnerOrAdmin =
      session?.role === "ADMIN" || session?.id === provider.userId;

    if (provider.status !== "APPROVED" && !isOwnerOrAdmin) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    const todayLunch = provider.menus.find((m) => m.date === todayDate && m.mealType === "LUNCH");
    const todayDinner = provider.menus.find((m) => m.date === todayDate && m.mealType === "DINNER");
    const upcomingMenus = provider.menus.filter((m) => m.date > todayDate);

    const reviewAgg = await prisma.review.aggregate({
      where: { providerId: provider.id, status: "PUBLISHED" },
      _count: { id: true },
      _avg: {
        overallRating: true,
        tasteRating: true,
        quantityRating: true,
        packagingRating: true,
        punctualityRating: true,
      },
    });

    const round1 = (val: number | null) => (val ? Number(val.toFixed(1)) : 0);
    const { userId: _omitUserId, ...publicProvider } = provider;

    return NextResponse.json({
      provider: {
        ...publicProvider,
        reviewCount: reviewAgg._count.id,
        ratings: {
          overall: round1(reviewAgg._avg.overallRating),
          taste: round1(reviewAgg._avg.tasteRating),
          quantity: round1(reviewAgg._avg.quantityRating),
          packaging: round1(reviewAgg._avg.packagingRating),
          punctuality: round1(reviewAgg._avg.punctualityRating),
        },
        todayDate,
        todayLunch,
        todayDinner,
        upcomingMenus,
      },
    });
  } catch (error) {
    console.error("Provider details error:", error);
    return NextResponse.json({ error: "Failed to load provider profile" }, { status: 500 });
  }
}
