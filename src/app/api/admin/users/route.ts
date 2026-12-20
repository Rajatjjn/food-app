import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);

    const { searchParams } = new URL(req.url);
    const role = searchParams.get("role");
    const search = searchParams.get("search")?.trim();
    const city = searchParams.get("city")?.trim();

    const andClauses: any[] = [];

    if (role && role !== "ALL") {
      andClauses.push({ role });
    }

    if (search) {
      andClauses.push({
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
        ],
      });
    }

    if (city && city !== "All") {
      andClauses.push({
        OR: [
          { customerProfile: { preferredCity: { equals: city, mode: "insensitive" } } },
          { providerProfile: { city: { equals: city, mode: "insensitive" } } },
        ],
      });
    }

    const where: any = andClauses.length > 0 ? { AND: andClauses } : {};

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        customerProfile: {
          select: {
            preferredCity: true,
            preferredLocality: true,
            _count: {
              select: { orders: true, subscriptions: true, trialRequests: true },
            },
          },
        },
        providerProfile: {
          select: {
            businessName: true,
            city: true,
            locality: true,
            status: true,
            verifiedBadge: true,
            _count: {
              select: { orders: true, subscriptions: true, menus: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ users });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED" || error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    console.error("Admin fetch users error:", error);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const adminUser = await requireAuth(["ADMIN"]);
    const body = await req.json();
    const { userId, isActive, reason } = body;

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { isActive },
    });

    // Record Audit Log
    await prisma.auditLog.create({
      data: {
        userId: adminUser.id,
        action: isActive ? "ACTIVATE_USER" : "SUSPEND_USER",
        resourceType: "USER",
        resourceId: userId,
        details: JSON.stringify({
          userEmail: user.email,
          userName: user.name,
          role: user.role,
          reason: reason || "Admin policy action",
        }),
      },
    });

    return NextResponse.json({
      success: true,
      user: updated,
      message: `User ${user.name} has been ${isActive ? "activated" : "suspended"}.`,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED" || error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    console.error("Admin update user error:", error);
    return NextResponse.json({ error: "Failed to update user status" }, { status: 500 });
  }
}
