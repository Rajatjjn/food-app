import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    const where: any = {};
    if (status && status !== "ALL") {
      where.status = status;
    }

    if (user.role !== "ADMIN") {
      where.userId = user.id;
    }

    const tickets = await prisma.supportTicket.findMany({
      where,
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
    console.error("Fetch tickets error:", error);
    return NextResponse.json({ error: "Failed to fetch support tickets" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    const body = await req.json();
    const { name, email, phone, subject, message, category = "GENERAL" } = body;

    if (!name || !email || !subject || !message) {
      return NextResponse.json(
        { error: "Name, email, subject, and message are required" },
        { status: 400 }
      );
    }

    const ticketNo = `TKT-${Date.now().toString().slice(-6)}`;

    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNo,
        userId: user?.id || null,
        name: name.trim(),
        email: email.trim(),
        phone: phone?.trim() || null,
        subject: subject.trim(),
        message: message.trim(),
        category,
        status: "OPEN",
        priority: "MEDIUM",
      },
    });

    // Notify admins
    const admins = await prisma.user.findMany({ where: { role: "ADMIN" } });
    for (const admin of admins) {
      await prisma.notification.create({
        data: {
          userId: admin.id,
          title: `New Support Request (${category})`,
          message: `${name} opened ticket ${ticketNo}: "${subject}".`,
          link: "/admin?tab=SUPPORT",
          type: "INFO",
        },
      });
    }

    return NextResponse.json({
      success: true,
      ticket,
      message: `Your support request has been registered with ID: ${ticketNo}. Our team will review it shortly.`,
    });
  } catch (error: any) {
    console.error("Create support ticket error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to submit ticket" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized: Admin access required" }, { status: 403 });
    }

    const body = await req.json();
    const { ticketId, status, adminNotes, priority } = body;

    if (!ticketId) {
      return NextResponse.json({ error: "Ticket ID is required" }, { status: 400 });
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
  } catch (error: any) {
    console.error("Update ticket error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update ticket" },
      { status: 500 }
    );
  }
}
