import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { providerProfileUpdateSchema } from "@/lib/validations";
import { handleAuthError } from "@/lib/api-utils";
import { getStateForCity } from "@/lib/india-locations";

export async function GET() {
  try {
    const user = await requireAuth(["PROVIDER"]);
    const profile = await prisma.providerProfile.findUnique({
      where: { userId: user.id },
      include: {
        serviceAreas: true,
      },
    });

    if (!profile) {
      return NextResponse.json({ error: "Provider profile not found" }, { status: 404 });
    }

    return NextResponse.json({ profile });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Fetch provider profile error:", error);
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth(["PROVIDER"]);
    const profile = await prisma.providerProfile.findUnique({
      where: { userId: user.id },
      include: { serviceAreas: true },
    });

    if (!profile) {
      return NextResponse.json({ error: "Provider profile not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = providerProfileUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const data = parsed.data;
    const targetCity = data.city || profile.city;
    const targetLocality = data.locality || profile.locality;
    const targetPincode = data.pincode || profile.pincode;

    const updated = await prisma.$transaction(async (tx) => {
      // Only seed missing locations as inactive; never overwrite admin-managed entries
      if (profile.status === "APPROVED") {
        await tx.location.upsert({
          where: { city_locality: { city: targetCity, locality: targetLocality } },
          update: {},
          create: {
            city: targetCity,
            locality: targetLocality,
            pincode: targetPincode,
            state: getStateForCity(targetCity),
            isActive: false,
          },
        });
      }

      if (data.serviceAreas) {
        await tx.providerServiceArea.deleteMany({
          where: { providerId: profile.id },
        });

        if (data.serviceAreas.length > 0) {
          await tx.providerServiceArea.createMany({
            data: data.serviceAreas.map((sa) => ({
              providerId: profile.id,
              locality: sa.locality,
              pincode: sa.pincode || targetPincode,
              deliveryFeeMinor: sa.deliveryFeeMinor ?? 0,
            })),
          });
        }
      }

      return tx.providerProfile.update({
        where: { id: profile.id },
        data: {
          ...(data.businessName !== undefined && { businessName: data.businessName }),
          ...(data.description !== undefined && { description: data.description }),
          ...(data.contactPhone !== undefined && { contactPhone: data.contactPhone }),
          ...(data.whatsappNumber !== undefined && { whatsappNumber: data.whatsappNumber }),
          city: targetCity,
          locality: targetLocality,
          pincode: targetPincode,
          ...(data.fullAddress !== undefined && { fullAddress: data.fullAddress || null }),
          ...(data.deliveryRadiusKm !== undefined && { deliveryRadiusKm: data.deliveryRadiusKm }),
          ...(data.deliveryFeeMinor !== undefined && { deliveryFeeMinor: data.deliveryFeeMinor }),
        },
        include: {
          serviceAreas: true,
        },
      });
    });

    return NextResponse.json({
      success: true,
      profile: updated,
      message: "Kitchen location and service areas updated successfully!",
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Update provider profile error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
