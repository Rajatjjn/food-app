import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { supportCreateSchema, supportUpdateSchema } from "@/lib/validations";
import { generateRefNo, handleAuthError, parsePagination } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const { skip, limit } = parsePagination(searchParams, 50, 100);

    const where: any = {};
    if (status && status !== "ALL") {
      where.status = status;
    }

    if (user.role !== "ADMIN") {
      where.userId = user.id;
    }

    const tickets = await prisma.supportTicket.findMany({
      where,
      skip,
      take: limit,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ tickets });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Fetch tickets error:", error);
    return NextResponse.json({ error: "Failed to fetch support tickets" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    const body = await req.json();
    const parsed = supportCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const data = parsed.data;

    // Rate limit per email: max 5 tickets per 24h
    const recent = await prisma.supportTicket.count({
      where: {
        email: data.email.toLowerCase(),
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });
    if (recent >= 5) {
      return NextResponse.json(
        { error: "Too many support requests today. Please try again later." },
        { status: 429 }
      );
    }

    const ticketNo = generateRefNo("TKT", false);

    const ticket = await prisma.$transaction(async (tx) => {
      const created = await tx.supportTicket.create({
        data: {
          ticketNo,
          userId: user?.id || null,
          name: data.name,
          email: data.email.toLowerCase(),
          phone: data.phone || null,
          subject: data.subject,
          message: data.message,
          category: data.category,
          status: "OPEN",
          priority: "MEDIUM",
        },
      });

      const admins = await tx.user.findMany({
        where: { role: "ADMIN" },
        select: { id: true },
      });
      if (admins.length > 0) {
        await tx.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            title: `New Support Request (${data.category})`,
            message: `${data.name} opened ticket ${ticketNo}: "${data.subject}".`,
            link: "/admin?tab=SUPPORT",
            type: "INFO",
          })),
        });
      }

      return created;
    });

    return NextResponse.json({
      success: true,
      ticket,
      message: `Your support request has been registered with ID: ${ticketNo}. Our team will review it shortly.`,
    });
  } catch (error) {
    console.error("Create support ticket error:", error);
    return NextResponse.json({ error: "Failed to submit ticket" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);
    const body = await req.json();
    const parsed = supportUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { ticketId, status, adminNotes, priority } = parsed.data;

    const existing = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!existing) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    const updated = await prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        status: status || undefined,
        adminNotes: adminNotes !== undefined ? adminNotes : undefined,
        priority: priority || undefined,
        resolvedAt: status === "RESOLVED" || status === "CLOSED" ? new Date() : undefined,
      },
    });

    return NextResponse.json({
      success: true,
      ticket: updated,
      message: `Ticket updated to ${updated.status}`,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Update ticket error:", error);
    return NextResponse.json({ error: "Failed to update ticket" }, { status: 500 });
  }
}
