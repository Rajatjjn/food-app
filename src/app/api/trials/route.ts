import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { trialRequestSchema, trialUpdateSchema } from "@/lib/validations";
import { getBusinessDateString } from "@/lib/time";
import { generateRefNo, handleAuthError, normalizePhone, parsePagination } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { skip, limit } = parsePagination(new URL(req.url).searchParams, 50, 100);

    let trials;
    if (user.role === "PROVIDER") {
      if (!user.providerProfile) {
        return NextResponse.json({ error: "Provider profile not found" }, { status: 404 });
      }
      trials = await prisma.trialRequest.findMany({
        where: { providerId: user.providerProfile.id },
        skip,
        take: limit,
        include: {
          customer: {
            select: { preferredCity: true, preferredLocality: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    } else if (user.role === "ADMIN") {
      trials = await prisma.trialRequest.findMany({
        skip,
        take: limit,
        include: {
          provider: { select: { businessName: true, locality: true } },
        },
        orderBy: { createdAt: "desc" },
      });
    } else {
      if (!user.customerProfile?.id) {
        return NextResponse.json({ trials: [] });
      }
      trials = await prisma.trialRequest.findMany({
        where: { customerId: user.customerProfile.id },
        skip,
        take: limit,
        include: {
          provider: {
            select: {
              id: true,
              businessName: true,
              slug: true,
              contactPhone: true,
              whatsappNumber: true,
              locality: true,
              profileImage: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    }

    return NextResponse.json({ trials });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Fetch trials error:", error);
    return NextResponse.json({ error: "Failed to fetch trial requests" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = trialRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const data = parsed.data;
    const normalizedPhone = normalizePhone(data.customerPhone);
    const todayDate = getBusinessDateString(0);

    if (data.requestedDate < todayDate) {
      return NextResponse.json({ error: "Trial date cannot be in the past." }, { status: 400 });
    }

    const session = await getSessionUser();

    const provider = await prisma.providerProfile.findUnique({
      where: { id: data.providerId },
      select: {
        id: true,
        userId: true,
        status: true,
        isTemporarilyClosed: true,
        operatesLunch: true,
        operatesDinner: true,
      },
    });

    if (!provider || provider.status !== "APPROVED") {
      return NextResponse.json({ error: "This tiffin provider is currently not accepting new requests." }, { status: 400 });
    }
    if (provider.isTemporarilyClosed) {
      return NextResponse.json({ error: "This kitchen is temporarily closed." }, { status: 400 });
    }
    if (data.mealType === "LUNCH" && !provider.operatesLunch) {
      return NextResponse.json({ error: "This provider does not offer lunch meals." }, { status: 400 });
    }
    if (data.mealType === "DINNER" && !provider.operatesDinner) {
      return NextResponse.json({ error: "This provider does not offer dinner meals." }, { status: 400 });
    }

    const recentCount = await prisma.trialRequest.count({
      where: {
        customerPhone: normalizedPhone,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });

    if (recentCount >= 5) {
      return NextResponse.json(
        { error: "Daily limit exceeded. Please wait before submitting more trial requests." },
        { status: 429 }
      );
    }

    const referenceNo = generateRefNo("TR");

    const trial = await prisma.$transaction(async (tx) => {
      const created = await tx.trialRequest.create({
        data: {
          referenceNo,
          providerId: data.providerId,
          customerId: session?.customerProfile?.id || null,
          customerName: data.customerName,
          customerPhone: normalizedPhone,
          requestedDate: data.requestedDate,
          mealType: data.mealType,
          mealCount: data.mealCount,
          deliveryLocality: data.deliveryLocality,
          deliveryAddress: data.deliveryAddress,
          dietaryPreference: data.dietaryPreference,
          notes: data.notes,
          status: "PENDING",
        },
      });

      await tx.notification.create({
        data: {
          userId: provider.userId,
          title: "New Trial Request Received",
          message: `${data.customerName} requested a ${data.mealType} trial for ${data.requestedDate} in ${data.deliveryLocality}.`,
          link: "/provider/trials",
          type: "TRIAL_REQUEST",
        },
      });

      return created;
    });

    return NextResponse.json({
      success: true,
      trial,
      message: `Your trial meal request has been sent! Reference ID: ${referenceNo}. The provider will review and respond.`,
    });
  } catch (error) {
    console.error("Trial request error:", error);
    return NextResponse.json({ error: "Failed to submit trial request" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const parsed = trialUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { trialId, status, providerResponse } = parsed.data;

    const trial = await prisma.trialRequest.findUnique({
      where: { id: trialId },
      include: {
        provider: { select: { userId: true } },
        customer: { include: { user: { select: { id: true } } } },
      },
    });

    if (!trial) {
      return NextResponse.json({ error: "Trial request not found" }, { status: 404 });
    }

    const isOwnerProvider = user.role === "PROVIDER" && trial.providerId === user.providerProfile?.id;
    const isOwnerCustomer = user.role === "CUSTOMER" && trial.customerId === user.customerProfile?.id;
    const isAdmin = user.role === "ADMIN";

    if (!isOwnerProvider && !isOwnerCustomer && !isAdmin) {
      return NextResponse.json({ error: "Forbidden: Not your request" }, { status: 403 });
    }

    if (isOwnerCustomer) {
      if (status !== "CANCELLED" || trial.status !== "PENDING") {
        return NextResponse.json(
          { error: "Customers can only cancel pending trial requests." },
          { status: 403 }
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.trialRequest.update({
        where: { id: trialId },
        data: {
          status,
          providerResponse: providerResponse ?? trial.providerResponse,
          respondedAt: isOwnerProvider || isAdmin ? new Date() : trial.respondedAt,
        },
      });

      if (isOwnerCustomer) {
        await tx.notification.create({
          data: {
            userId: trial.provider.userId,
            title: `Trial Request ${trial.referenceNo} Cancelled`,
            message: `The customer cancelled their trial request (${trial.referenceNo}).`,
            link: "/provider/trials",
            type: "TRIAL_REQUEST",
          },
        });
      } else if (trial.customer?.user?.id) {
        await tx.notification.create({
          data: {
            userId: trial.customer.user.id,
            title: `Trial Request ${status}`,
            message: `Your trial request (${trial.referenceNo}) has been ${status.toLowerCase()}.${
              providerResponse ? ` Provider says: "${providerResponse}"` : ""
            }`,
            link: "/customer?tab=TRIALS",
            type: "TRIAL_REQUEST",
          },
        });
      }

      return row;
    });

    return NextResponse.json({
      success: true,
      trial: updated,
      message: `Trial status updated to ${status}`,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Update trial error:", error);
    return NextResponse.json({ error: "Failed to update trial status" }, { status: 500 });
  }
}
