import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { adminProviderUpdateSchema } from "@/lib/validations";
import { handleAuthError, parsePagination } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(["ADMIN"]);
    const { skip, limit } = parsePagination(new URL(req.url).searchParams, 100, 200);

    const providers = await prisma.providerProfile.findMany({
      skip,
      take: limit,
      include: {
        user: { select: { email: true, name: true, phone: true } },
        serviceAreas: true,
        verifications: true,
        _count: {
          select: { menus: true, mealPlans: true, trialRequests: true, reviews: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ providers });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Fetch admin providers error:", error);
    return NextResponse.json({ error: "Failed to fetch providers" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAuth(["ADMIN"]);
    const body = await req.json();
    const parsed = adminProviderUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { providerId, status, verifiedBadge, fssaiNumber, remarks } = parsed.data;

    const provider = await prisma.providerProfile.findUnique({
      where: { id: providerId },
      select: { id: true, userId: true, verifiedBadge: true },
    });

    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.providerProfile.update({
        where: { id: providerId },
        data: {
          status,
          verifiedBadge: verifiedBadge !== undefined ? verifiedBadge : provider.verifiedBadge,
        },
      });

      if (status === "APPROVED" || fssaiNumber) {
        await tx.providerVerification.create({
          data: {
            providerId: provider.id,
            verifiedAt: new Date(),
            verifiedByAdminId: admin.id,
            fssaiNumber: fssaiNumber || null,
            remarks: remarks || `Status changed to ${status} by admin`,
            status: status === "APPROVED" ? "VERIFIED" : "UNDER_REVIEW",
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: admin.id,
          action: `UPDATE_PROVIDER_STATUS_${status}`,
          resourceType: "PROVIDER",
          resourceId: providerId,
          details: JSON.stringify({ status, verifiedBadge, remarks }),
        },
      });

      await tx.notification.create({
        data: {
          userId: provider.userId,
          title: `Provider Account ${status === "APPROVED" ? "Approved!" : "Status Updated"}`,
          message:
            status === "APPROVED"
              ? "Congratulations! Your kitchen has been approved. You can now publish daily menus."
              : `Your application status has been updated to ${status}.${remarks ? ` Note: ${remarks}` : ""}`,
          link: "/provider",
          type: "VERIFICATION",
        },
      });

      return row;
    });

    return NextResponse.json({
      success: true,
      provider: updated,
      message: `Provider successfully marked as ${status}`,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Update provider status error:", error);
    return NextResponse.json({ error: "Failed to update provider status" }, { status: 500 });
  }
}
