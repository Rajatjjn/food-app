import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { adminUserUpdateSchema } from "@/lib/validations";
import { handleAuthError, parsePagination } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);

    const { searchParams } = new URL(req.url);
    const role = searchParams.get("role");
    const search = searchParams.get("search")?.trim();
    const city = searchParams.get("city")?.trim();
    const { skip, limit } = parsePagination(searchParams, 100, 200);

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
      skip,
      take: limit,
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
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Admin fetch users error:", error);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const adminUser = await requireAuth(["ADMIN"]);
    const body = await req.json();
    const parsed = adminUserUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { userId, isActive, reason } = parsed.data;

    if (userId === adminUser.id && !isActive) {
      return NextResponse.json(
        { error: "You cannot suspend your own administrator account." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, role: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id: userId },
        data: { isActive },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          isActive: true,
          updatedAt: true,
        },
      });

      await tx.auditLog.create({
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

      return row;
    });

    return NextResponse.json({
      success: true,
      user: updated,
      message: `User ${user.name} has been ${isActive ? "activated" : "suspended"}.`,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Admin update user error:", error);
    return NextResponse.json({ error: "Failed to update user status" }, { status: 500 });
  }
}
