import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  INDIAN_STATES_AND_UTS,
  INDIA_LOCATIONS_DATABASE,
  getStateForCity,
} from "@/lib/india-locations";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterState = searchParams.get("state");
    const filterCity = searchParams.get("city");

    const where: any = { isActive: true };
    if (filterState) where.state = filterState;
    if (filterCity) where.city = filterCity;

    const dbLocations = await prisma.location.findMany({
      where,
      orderBy: [{ city: "asc" }, { locality: "asc" }],
    });

    // Group DB locations by city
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

    // Merge static known cities so they are always discoverable across India
    for (const item of INDIA_LOCATIONS_DATABASE) {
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

    // Group cities by State
    const statesMap: Record<string, string[]> = {};
    for (const cityName of cityNames) {
      const state = cities[cityName]?.[0]?.state || getStateForCity(cityName);
      if (!statesMap[state]) {
        statesMap[state] = [];
      }
      statesMap[state].push(cityName);
    }

    return NextResponse.json({
      locations: dbLocations,
      cities,
      cityNames,
      states: INDIAN_STATES_AND_UTS,
      statesMap,
    });
  } catch (error) {
    console.error("Fetch locations error:", error);
    return NextResponse.json({ error: "Failed to fetch locations" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { city, locality, pincode, state } = body;

    if (!city || !locality || !pincode) {
      return NextResponse.json(
        { error: "City, locality, and pincode are required" },
        { status: 400 }
      );
    }

    const trimmedCity = city.trim();
    const trimmedLocality = locality.trim();
    const trimmedPincode = pincode.trim();
    const finalState = state?.trim() || getStateForCity(trimmedCity);

    // Upsert to handle unique constraint on [city, locality]
    const location = await prisma.location.upsert({
      where: {
        city_locality: {
          city: trimmedCity,
          locality: trimmedLocality,
        },
      },
      update: {
        pincode: trimmedPincode,
        state: finalState,
        isActive: true,
      },
      create: {
        city: trimmedCity,
        locality: trimmedLocality,
        pincode: trimmedPincode,
        state: finalState,
        isActive: true,
      },
    });

    return NextResponse.json({
      success: true,
      location,
      message: `Added ${trimmedLocality}, ${trimmedCity} (${finalState}) successfully!`,
    });
  } catch (error: any) {
    console.error("Create location error:", error);
    return NextResponse.json({ error: "Failed to add location" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Unauthorized: Admin access required" },
        { status: 403 }
      );
    }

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
    console.error("Delete location error:", error);
    return NextResponse.json({ error: "Failed to delete location" }, { status: 500 });
  }
}
