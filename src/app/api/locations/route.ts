import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { locationCreateSchema } from "@/lib/validations";
import { handleAuthError } from "@/lib/api-utils";
import {
  INDIAN_STATES_AND_UTS,
  INDIA_LOCATIONS_DATABASE,
  getStateForCity,
} from "@/lib/india-locations";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterState = searchParams.get("state")?.trim();
    const filterCity = searchParams.get("city")?.trim();

    const where: any = { isActive: true };
    if (filterState) where.state = { equals: filterState, mode: "insensitive" };
    if (filterCity) where.city = { equals: filterCity, mode: "insensitive" };

    const dbLocations = await prisma.location.findMany({
      where,
      orderBy: [{ city: "asc" }, { locality: "asc" }],
    });

    const cities: Record<
      string,
      Array<{ id: string; locality: string; pincode: string; state: string }>
    > = {};

    for (const loc of dbLocations) {
      if (!cities[loc.city]) {
        cities[loc.city] = [];
      }
      cities[loc.city].push({
        id: loc.id,
        locality: loc.locality,
        pincode: loc.pincode,
        state: loc.state,
      });
    }

    // Merge static known cities matching active filters
    for (const item of INDIA_LOCATIONS_DATABASE) {
      if (filterState && item.state.toLowerCase() !== filterState.toLowerCase()) continue;
      if (filterCity && item.city.toLowerCase() !== filterCity.toLowerCase()) continue;

      if (!cities[item.city]) {
        cities[item.city] = item.localities.map((l, idx) => ({
          id: `static-${item.city}-${idx}`,
          locality: l.locality,
          pincode: l.pincode,
          state: item.state,
        }));
      }
    }

    const cityNames = Object.keys(cities).sort();

    const statesMap: Record<string, string[]> = {};
    for (const cityName of cityNames) {
      const state = cities[cityName]?.[0]?.state || getStateForCity(cityName);
      if (!statesMap[state]) {
        statesMap[state] = [];
      }
      statesMap[state].push(cityName);
    }

    return NextResponse.json(
      {
        locations: dbLocations,
        cities,
        cityNames,
        states: INDIAN_STATES_AND_UTS,
        statesMap,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("Fetch locations error:", error);
    return NextResponse.json({ error: "Failed to fetch locations" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);
    const body = await req.json();
    const parsed = locationCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { city, locality, pincode, state } = parsed.data;
    const finalState = state || getStateForCity(city);

    const location = await prisma.location.upsert({
      where: {
        city_locality: {
          city,
          locality,
        },
      },
      update: {
        pincode,
        state: finalState,
        isActive: true,
      },
      create: {
        city,
        locality,
        pincode,
        state: finalState,
        isActive: true,
      },
    });

    return NextResponse.json({
      success: true,
      location,
      message: `Added ${locality}, ${city} (${finalState}) successfully!`,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Create location error:", error);
    return NextResponse.json({ error: "Failed to add location" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Location id is required" }, { status: 400 });
    }

    await prisma.location.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Location deleted successfully" });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Delete location error:", error);
    return NextResponse.json({ error: "Failed to delete location" }, { status: 500 });
  }
}
