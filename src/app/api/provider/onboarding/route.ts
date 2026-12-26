import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hashPassword, signToken, COOKIE_NAME } from "@/lib/auth";
import { providerOnboardingSchema } from "@/lib/validations";
import { generateRefNo } from "@/lib/api-utils";
import { getStateForCity } from "@/lib/india-locations";

const DEFAULT_PROFILE_IMAGE =
  "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=600&auto=format&fit=crop&q=80";
const DEFAULT_COVER_IMAGE =
  "https://images.unsplash.com/photo-1613292443284-8d10ef9383fe?w=1200&auto=format&fit=crop&q=80";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const parsed = providerOnboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const data = parsed.data;
    const sessionUser = await getSessionUser();

    if (!sessionUser) {
      if (!data.accountEmail || !data.accountPassword) {
        return NextResponse.json(
          { error: "Please enter an account email and password to create your kitchen profile, or sign in first." },
          { status: 401 }
        );
      }

      const existingUser = await prisma.user.findUnique({
        where: { email: data.accountEmail.toLowerCase() },
        select: { id: true },
      });

      if (existingUser) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in first to register your kitchen." },
          { status: 409 }
        );
      }
    }

    if (sessionUser) {
      const existingProfile = await prisma.providerProfile.findUnique({
        where: { userId: sessionUser.id },
        select: { id: true, status: true },
      });

      if (existingProfile && (existingProfile.status === "SUSPENDED" || existingProfile.status === "REJECTED")) {
        return NextResponse.json(
          { error: "Your previous kitchen application was suspended or rejected. Please contact support." },
          { status: 403 }
        );
      }
      if (existingProfile && existingProfile.status === "APPROVED") {
        return NextResponse.json(
          { error: "Your kitchen is already approved. Use your Provider Dashboard to edit details." },
          { status: 409 }
        );
      }
    }

    const baseSlug = data.businessName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const slug = `${baseSlug || "kitchen"}-${generateRefNo("K", false).slice(2).toLowerCase()}`;

    const passwordHash =
      !sessionUser && data.accountPassword ? await hashPassword(data.accountPassword) : null;

    const result = await prisma.$transaction(async (tx) => {
      let activeUser: { id: string; email: string; name: string; role: string };

      if (!sessionUser) {
        activeUser = await tx.user.create({
          data: {
            email: data.accountEmail!.toLowerCase(),
            passwordHash: passwordHash!,
            name: data.accountName || data.businessName,
            phone: data.contactPhone,
            role: "PROVIDER",
          },
          select: { id: true, email: true, name: true, role: true },
        });
      } else {
        activeUser = sessionUser;
        if (sessionUser.role !== "PROVIDER" && sessionUser.role !== "ADMIN") {
          activeUser = await tx.user.update({
            where: { id: sessionUser.id },
            data: { role: "PROVIDER" },
            select: { id: true, email: true, name: true, role: true },
          });
        }
      }

      const existingProfile = await tx.providerProfile.findUnique({
        where: { userId: activeUser.id },
        select: { id: true },
      });

      const safeProfileImage = data.profileImage || DEFAULT_PROFILE_IMAGE;
      const safeCoverImage = data.coverImage || DEFAULT_COVER_IMAGE;

      const profile = existingProfile
        ? await tx.providerProfile.update({
            where: { id: existingProfile.id },
            data: {
              businessName: data.businessName,
              businessType: data.businessType,
              description: data.description,
              contactPhone: data.contactPhone,
              whatsappNumber: data.whatsappNumber,
              city: data.city,
              locality: data.locality,
              pincode: data.pincode,
              fullAddress: data.fullAddress || "",
              deliveryRadiusKm: data.deliveryRadiusKm,
              isVegetarianOnly: data.isVegetarianOnly,
              dietaryCategories: JSON.stringify(data.dietaryCategories),
              operatesLunch: data.operatesLunch,
              operatesDinner: data.operatesDinner,
              lunchCutoffTime: data.lunchCutoffTime,
              dinnerCutoffTime: data.dinnerCutoffTime,
              profileImage: safeProfileImage,
              coverImage: safeCoverImage,
            },
          })
        : await tx.providerProfile.create({
            data: {
              userId: activeUser.id,
              businessName: data.businessName,
              slug,
              businessType: data.businessType,
              description: data.description,
              contactPhone: data.contactPhone,
              whatsappNumber: data.whatsappNumber,
              city: data.city,
              locality: data.locality,
              pincode: data.pincode,
              fullAddress: data.fullAddress || "",
              deliveryRadiusKm: data.deliveryRadiusKm,
              isVegetarianOnly: data.isVegetarianOnly,
              dietaryCategories: JSON.stringify(data.dietaryCategories),
              operatesLunch: data.operatesLunch,
              operatesDinner: data.operatesDinner,
              lunchCutoffTime: data.lunchCutoffTime,
              dinnerCutoffTime: data.dinnerCutoffTime,
              status: "PENDING",
              verifiedBadge: false,
              profileImage: safeProfileImage,
              coverImage: safeCoverImage,
            },
          });

      // Only create location if missing; never overwrite or reactivate admin-managed locations
      await tx.location.upsert({
        where: {
          city_locality: { city: data.city, locality: data.locality },
        },
        update: {},
        create: {
          city: data.city,
          locality: data.locality,
          pincode: data.pincode,
          state: getStateForCity(data.city),
          isActive: false,
        },
      });

      const existingArea = await tx.providerServiceArea.findFirst({
        where: { providerId: profile.id, locality: data.locality },
        select: { id: true },
      });

      if (!existingArea) {
        await tx.providerServiceArea.create({
          data: {
            providerId: profile.id,
            locality: data.locality,
            pincode: data.pincode,
            deliveryFeeMinor: 0,
            minOrderMinor: 10000,
            estimatedDeliveryMin: 30,
          },
        });
      }

      const admins = await tx.user.findMany({
        where: { role: "ADMIN" },
        select: { id: true },
      });
      if (admins.length > 0) {
        await tx.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            title: "New Provider Application",
            message: `${data.businessName} in ${data.locality}, ${data.city} submitted an application.`,
            link: "/admin",
            type: "VERIFICATION",
          })),
        });
      }

      return { activeUser, profile };
    });

    const response = NextResponse.json({
      success: true,
      profile: result.profile,
      message: "Application submitted! Our team will review and approve your kitchen shortly.",
    });

    if (!sessionUser) {
      const token = signToken({
        userId: result.activeUser.id,
        email: result.activeUser.email,
        name: result.activeUser.name,
        role: "PROVIDER",
      });
      response.cookies.set({
        name: COOKIE_NAME,
        value: token,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return response;
  } catch (error) {
    console.error("Onboarding error:", error);
    return NextResponse.json(
      { error: "Failed to submit provider onboarding" },
      { status: 500 }
    );
  }
}
