import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { customerProfileUpdateSchema } from "@/lib/validations";
import { handleAuthError } from "@/lib/api-utils";

const DEFAULT_CITY = process.env.NEXT_PUBLIC_DEFAULT_CITY || "Surat";

export async function GET() {
  try {
    const user = await requireAuth(["CUSTOMER"]);
    const profile = await prisma.customerProfile.findUnique({
      where: { userId: user.id },
    });

    return NextResponse.json({ profile });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Fetch customer profile error:", error);
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth(["CUSTOMER"]);
    const body = await req.json();
    const parsed = customerProfileUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { preferredCity, preferredLocality, dietaryPreferences, notes } = parsed.data;
    const serializedPrefs =
      dietaryPreferences === undefined
        ? undefined
        : Array.isArray(dietaryPreferences)
          ? JSON.stringify(dietaryPreferences)
          : dietaryPreferences;

    const updated = await prisma.customerProfile.upsert({
      where: { userId: user.id },
      update: {
        ...(preferredCity !== undefined && { preferredCity }),
        ...(preferredLocality !== undefined && { preferredLocality: preferredLocality || null }),
        ...(serializedPrefs !== undefined && { dietaryPreferences: serializedPrefs }),
        ...(notes !== undefined && { notes: notes || null }),
      },
      create: {
        userId: user.id,
        preferredCity: preferredCity || DEFAULT_CITY,
        preferredLocality: preferredLocality || null,
        dietaryPreferences: serializedPrefs || null,
        notes: notes || null,
      },
    });

    return NextResponse.json({
      success: true,
      profile: updated,
      message: "Customer preferences updated successfully!",
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Update customer profile error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
