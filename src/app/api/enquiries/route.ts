import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { enquirySchema, enquiryUpdateSchema } from "@/lib/validations";
import { generateRefNo, handleAuthError, normalizePhone, parsePagination } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { skip, limit } = parsePagination(new URL(req.url).searchParams, 50, 100);

    let enquiries;
    if (user.role === "PROVIDER") {
      if (!user.providerProfile) {
        return NextResponse.json({ error: "Provider profile not found" }, { status: 404 });
      }
      enquiries = await prisma.enquiry.findMany({
        where: { providerId: user.providerProfile.id },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      });
    } else if (user.role === "ADMIN") {
      enquiries = await prisma.enquiry.findMany({
        skip,
        take: limit,
        include: {
          provider: { select: { businessName: true } },
        },
        orderBy: { createdAt: "desc" },
      });
    } else {
      if (!user.customerProfile?.id) {
        return NextResponse.json({ enquiries: [] });
      }
      enquiries = await prisma.enquiry.findMany({
        where: { customerId: user.customerProfile.id },
        skip,
        take: limit,
        include: {
          provider: {
            select: {
              businessName: true,
              slug: true,
              contactPhone: true,
              whatsappNumber: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    }

    return NextResponse.json({ enquiries });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Fetch enquiries error:", error);
    return NextResponse.json({ error: "Failed to fetch enquiries" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = enquirySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const data = parsed.data;
    const normalizedPhone = normalizePhone(data.customerPhone);
    const session = await getSessionUser();

    const provider = await prisma.providerProfile.findUnique({
      where: { id: data.providerId },
      select: { id: true, userId: true, status: true },
    });

    if (!provider || provider.status !== "APPROVED") {
      return NextResponse.json({ error: "Provider not found or unavailable." }, { status: 404 });
    }

    const recent = await prisma.enquiry.count({
      where: {
        customerPhone: normalizedPhone,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });

    if (recent >= 5) {
      return NextResponse.json({ error: "Too many enquiries. Please try again later." }, { status: 429 });
    }

    const referenceNo = generateRefNo("ENQ");

    const enquiry = await prisma.$transaction(async (tx) => {
      const created = await tx.enquiry.create({
        data: {
          referenceNo,
          providerId: data.providerId,
          customerId: session?.customerProfile?.id || null,
          customerName: data.customerName,
          customerPhone: normalizedPhone,
          customerEmail: data.customerEmail || null,
          message: data.message,
          status: "PENDING",
        },
      });

      await tx.notification.create({
        data: {
          userId: provider.userId,
          title: "New Customer Enquiry",
          message: `${data.customerName} sent an enquiry: "${data.message.slice(0, 60)}"`,
          link: "/provider/enquiries",
          type: "ENQUIRY",
        },
      });

      return created;
    });

    return NextResponse.json({
      success: true,
      enquiry,
      message: `Enquiry submitted successfully! Reference: ${referenceNo}`,
    });
  } catch (error) {
    console.error("Submit enquiry error:", error);
    return NextResponse.json({ error: "Failed to submit enquiry" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth(["PROVIDER", "ADMIN"]);
    const body = await req.json();
    const parsed = enquiryUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { enquiryId, providerResponse, status } = parsed.data;

    const enquiry = await prisma.enquiry.findUnique({
      where: { id: enquiryId },
      include: { customer: { select: { userId: true } } },
    });

    if (!enquiry) {
      return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
    }

    if (user.role === "PROVIDER" && enquiry.providerId !== user.providerProfile?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.enquiry.update({
        where: { id: enquiryId },
        data: {
          status,
          providerResponse,
          respondedAt: new Date(),
        },
      });

      if (enquiry.customer?.userId) {
        await tx.notification.create({
          data: {
            userId: enquiry.customer.userId,
            title: `Enquiry ${enquiry.referenceNo} Answered`,
            message: `Provider replied: "${providerResponse.slice(0, 80)}"`,
            link: "/customer?tab=ENQUIRIES",
            type: "ENQUIRY",
          },
        });
      }

      return row;
    });

    return NextResponse.json({ success: true, enquiry: updated });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Reply enquiry error:", error);
    return NextResponse.json({ error: "Failed to reply to enquiry" }, { status: 500 });
  }
}
