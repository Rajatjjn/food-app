import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { favouriteToggleSchema } from "@/lib/validations";
import { handleAuthError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireAuth(["CUSTOMER"]);
    if (!user.customerProfile) {
      return NextResponse.json({ favourites: [] });
    }

    const favourites = await prisma.favourite.findMany({
      where: {
        customerId: user.customerProfile.id,
        provider: { status: "APPROVED" },
      },
      include: {
        provider: {
          select: {
            id: true,
            businessName: true,
            slug: true,
            locality: true,
            city: true,
            profileImage: true,
            verifiedBadge: true,
            whatsappNumber: true,
            contactPhone: true,
            isVegetarianOnly: true,
          },
        },
      },
    });

    return NextResponse.json({ favourites });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Fetch favourites error:", error);
    return NextResponse.json({ error: "Failed to fetch favourites" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["CUSTOMER"]);
    if (!user.customerProfile) {
      return NextResponse.json({ error: "Customer profile required" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = favouriteToggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { providerId } = parsed.data;

    const provider = await prisma.providerProfile.findUnique({
      where: { id: providerId },
      select: { id: true, status: true },
    });
    if (!provider || provider.status !== "APPROVED") {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    const existing = await prisma.favourite.findUnique({
      where: {
        customerId_providerId: {
          customerId: user.customerProfile.id,
          providerId,
        },
      },
    });

    if (existing) {
      await prisma.favourite.delete({
        where: { id: existing.id },
      });
      return NextResponse.json({ isFavourited: false, message: "Removed from favourites" });
    }

    await prisma.favourite.create({
      data: {
        customerId: user.customerProfile.id,
        providerId,
      },
    });
    return NextResponse.json({ isFavourited: true, message: "Added to favourites!" });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Toggle favourite error:", error);
    return NextResponse.json({ error: "Failed to toggle favourite" }, { status: 500 });
  }
}
