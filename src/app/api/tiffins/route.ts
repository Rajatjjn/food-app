import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getBusinessDateString } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const query = searchParams.get("q")?.trim() || "";
    const rawCity = searchParams.get("city");
    const city = rawCity && rawCity !== "All" && rawCity !== "" ? rawCity.trim() : null;
    const locality = searchParams.get("locality")?.trim();
    const mealType = searchParams.get("mealType");
    const dietary = searchParams.get("dietary");
    const planType = searchParams.get("planType");
    const rawMinPrice = searchParams.get("minPrice");
    const rawMaxPrice = searchParams.get("maxPrice");
    const rawMinRating = searchParams.get("minRating");
    const minPrice = rawMinPrice && Number.isFinite(Number(rawMinPrice)) ? Math.max(0, parseInt(rawMinPrice, 10)) * 100 : undefined;
    const maxPrice = rawMaxPrice && Number.isFinite(Number(rawMaxPrice)) ? Math.max(0, parseInt(rawMaxPrice, 10)) * 100 : undefined;
    const minRating = rawMinRating && Number.isFinite(Number(rawMinRating)) ? parseFloat(rawMinRating) : undefined;
    const trialOnly = searchParams.get("trialOnly") === "true";
    const updatedTodayOnly = searchParams.get("updatedToday") === "true";
    const sortBy = searchParams.get("sortBy") || "relevance";

    const todayDate = getBusinessDateString(0);

    const andClauses: any[] = [{ status: "APPROVED" }];

    if (city) {
      andClauses.push({ city: { equals: city, mode: "insensitive" } });
    }

    if (locality && locality !== "All" && locality !== "") {
      andClauses.push({
        OR: [
          { locality: { contains: locality, mode: "insensitive" } },
          { serviceAreas: { some: { locality: { contains: locality, mode: "insensitive" } } } },
        ],
      });
    }

    if (query) {
      andClauses.push({
        OR: [
          { businessName: { contains: query, mode: "insensitive" } },
          { locality: { contains: query, mode: "insensitive" } },
          { city: { contains: query, mode: "insensitive" } },
          { pincode: { contains: query, mode: "insensitive" } },
          { description: { contains: query, mode: "insensitive" } },
          { serviceAreas: { some: { locality: { contains: query, mode: "insensitive" } } } },
        ],
      });
    }

    const whereClause: any = {
      AND: andClauses,
    };

    if (mealType === "LUNCH") {
      whereClause.operatesLunch = true;
    } else if (mealType === "DINNER") {
      whereClause.operatesDinner = true;
    }

    if (dietary === "VEG") {
      whereClause.isVegetarianOnly = true;
    } else if (dietary === "JAIN") {
      whereClause.dietaryCategories = { contains: "JAIN", mode: "insensitive" };
    } else if (dietary === "NON_VEG") {
      whereClause.isVegetarianOnly = false;
    }

    if (trialOnly || planType) {
      whereClause.mealPlans = {
        some: {
          isActive: true,
          ...(trialOnly ? { hasTrial: true } : {}),
          ...(planType && planType !== "ALL"
            ? {
                planType:
                  planType === "MONTHLY"
                    ? { in: ["MONTHLY_LUNCH", "MONTHLY_DINNER", "MONTHLY_BOTH"] }
                    : planType,
              }
            : {}),
        },
      };
    }

    if (updatedTodayOnly) {
      whereClause.menus = {
        some: { date: todayDate, status: "PUBLISHED" },
      };
    }

    const providers = await prisma.providerProfile.findMany({
      where: whereClause,
      take: 100,
      include: {
        serviceAreas: true,
        mealPlans: {
          where: { isActive: true },
        },
        menus: {
          where: {
            date: todayDate,
            status: { in: ["PUBLISHED", "SOLD_OUT"] },
          },
          include: { items: true },
        },
        reviews: {
          where: { status: "PUBLISHED" },
          select: { overallRating: true },
        },
      },
    });

    let results = providers.map((provider) => {
      const reviewCount = provider.reviews.length;
      const averageRating =
        reviewCount > 0
          ? Number((provider.reviews.reduce((acc, r) => acc + r.overallRating, 0) / reviewCount).toFixed(1))
          : 0;

      const planPrices = provider.mealPlans.map((p) => p.effectiveCostPerMealMinor || p.priceMinor);
      const menuPrices = provider.menus.map((m) => m.priceMinor);
      const allPrices = [...planPrices, ...menuPrices];
      const startingPriceMinor = allPrices.length > 0 ? Math.min(...allPrices) : 0;

      const hasTrialAvailable = provider.mealPlans.some((p) => p.hasTrial);
      const hasTodayMenu = provider.menus.some((m) => m.status === "PUBLISHED");
      const todayLunchMenu = provider.menus.find((m) => m.mealType === "LUNCH" && m.status === "PUBLISHED");
      const todayDinnerMenu = provider.menus.find((m) => m.mealType === "DINNER" && m.status === "PUBLISHED");

      return {
        id: provider.id,
        businessName: provider.businessName,
        slug: provider.slug,
        businessType: provider.businessType,
        description: provider.description,
        city: provider.city,
        locality: provider.locality,
        pincode: provider.pincode,
        deliveryRadiusKm: provider.deliveryRadiusKm,
        deliveryFeeMinor: provider.deliveryFeeMinor,
        minOrderAmountMinor: provider.minOrderAmountMinor,
        isVegetarianOnly: provider.isVegetarianOnly,
        dietaryCategories: provider.dietaryCategories,
        operatesLunch: provider.operatesLunch,
        operatesDinner: provider.operatesDinner,
        lunchCutoffTime: provider.lunchCutoffTime,
        dinnerCutoffTime: provider.dinnerCutoffTime,
        lunchDeliveryWindow: provider.lunchDeliveryWindow,
        dinnerDeliveryWindow: provider.dinnerDeliveryWindow,
        isTemporarilyClosed: provider.isTemporarilyClosed,
        closureNotice: provider.closureNotice,
        verifiedBadge: provider.verifiedBadge,
        profileImage: provider.profileImage,
        coverImage: provider.coverImage,
        whatsappNumber: provider.whatsappNumber,
        contactPhone: provider.contactPhone,
        serviceAreas: provider.serviceAreas.map((sa) => sa.locality),
        reviewCount,
        averageRating,
        startingPriceMinor,
        hasTrialAvailable,
        hasTodayMenu,
        todayLunchMenu: todayLunchMenu
          ? {
              id: todayLunchMenu.id,
              title: todayLunchMenu.title,
              priceMinor: todayLunchMenu.priceMinor,
              status: todayLunchMenu.status,
              cutoffTime: todayLunchMenu.cutoffTime,
              itemsCount: todayLunchMenu.items.length,
            }
          : null,
        todayDinnerMenu: todayDinnerMenu
          ? {
              id: todayDinnerMenu.id,
              title: todayDinnerMenu.title,
              priceMinor: todayDinnerMenu.priceMinor,
              status: todayDinnerMenu.status,
              cutoffTime: todayDinnerMenu.cutoffTime,
              itemsCount: todayDinnerMenu.items.length,
            }
          : null,
      };
    });

    if (minPrice !== undefined) {
      results = results.filter((p) => p.startingPriceMinor > 0 && p.startingPriceMinor >= minPrice);
    }
    if (maxPrice !== undefined) {
      results = results.filter((p) => p.startingPriceMinor > 0 && p.startingPriceMinor <= maxPrice);
    }
    if (minRating !== undefined && minRating > 0) {
      results = results.filter((p) => p.averageRating >= minRating);
    }

    if (sortBy === "price_asc") {
      results.sort((a, b) => (a.startingPriceMinor || Number.MAX_SAFE_INTEGER) - (b.startingPriceMinor || Number.MAX_SAFE_INTEGER));
    } else if (sortBy === "price_desc") {
      results.sort((a, b) => b.startingPriceMinor - a.startingPriceMinor);
    } else if (sortBy === "rating") {
      results.sort((a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount);
    } else if (sortBy === "updated") {
      results.sort((a, b) => (b.hasTodayMenu ? 1 : 0) - (a.hasTodayMenu ? 1 : 0));
    } else {
      results.sort((a, b) => {
        if (a.verifiedBadge !== b.verifiedBadge) return a.verifiedBadge ? -1 : 1;
        if (a.hasTodayMenu !== b.hasTodayMenu) return a.hasTodayMenu ? -1 : 1;
        return b.averageRating - a.averageRating;
      });
    }

    return NextResponse.json(
      {
        providers: results,
        total: results.length,
        todayDate,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (error) {
    console.error("Fetch tiffins error:", error);
    return NextResponse.json({ error: "Failed to fetch providers" }, { status: 500 });
  }
}
