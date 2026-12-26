import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { getBusinessDateString } from "@/lib/time";
import { handleAuthError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAuth(["ADMIN"]);

    const todayDate = getBusinessDateString(0);

    const [
      totalUsers,
      totalCustomers,
      totalProviders,
      pendingProviders,
      approvedProviders,
      suspendedProviders,
      rejectedProviders,
      todayPublishedMenus,
      totalOrders,
      activeSubscriptions,
      cancelledOrders,
      ordersAgg,
      deliveredOrdersAgg,
      totalTrialRequests,
      pendingTrialRequests,
      totalEnquiries,
      totalReviews,
      openSupportTickets,
      recentAuditLogs,
      cityProvidersRaw,
      recentOrders,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.providerProfile.count(),
      prisma.providerProfile.count({ where: { status: "PENDING" } }),
      prisma.providerProfile.count({ where: { status: "APPROVED" } }),
      prisma.providerProfile.count({ where: { status: "SUSPENDED" } }),
      prisma.providerProfile.count({ where: { status: "REJECTED" } }),
      prisma.menu.count({ where: { date: todayDate, status: "PUBLISHED" } }),
      prisma.order.count(),
      prisma.mealSubscription.count({ where: { status: "ACTIVE" } }),
      prisma.order.count({ where: { status: "CANCELLED" } }),
      prisma.order.aggregate({
        where: { status: { not: "CANCELLED" } },
        _sum: { totalAmountMinor: true },
      }),
      prisma.order.aggregate({
        where: { status: "DELIVERED" },
        _sum: { totalAmountMinor: true },
      }),
      prisma.trialRequest.count(),
      prisma.trialRequest.count({ where: { status: "PENDING" } }),
      prisma.enquiry.count(),
      prisma.review.count({ where: { status: "PUBLISHED" } }),
      prisma.supportTicket.count({ where: { status: "OPEN" } }),
      prisma.auditLog.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true, email: true } } },
      }),
      prisma.providerProfile.groupBy({
        by: ["city"],
        _count: { id: true },
      }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          provider: { select: { businessName: true, city: true } },
        },
      }),
    ]);

    const totalRevenueMinor = ordersAgg._sum.totalAmountMinor || 0;
    const deliveredRevenueMinor = deliveredOrdersAgg._sum.totalAmountMinor || 0;

    const cityDistribution = cityProvidersRaw.map((item) => ({
      city: item.city,
      providersCount: item._count.id,
    }));

    return NextResponse.json({
      stats: {
        totalUsers,
        totalCustomers,
        totalProviders,
        pendingProviders,
        approvedProviders,
        suspendedProviders,
        rejectedProviders,
        todayPublishedMenus,
        totalOrders,
        activeSubscriptions,
        cancelledOrders,
        totalRevenueMinor,
        deliveredRevenueMinor,
        totalTrialRequests,
        pendingTrialRequests,
        totalEnquiries,
        totalReviews,
        openSupportTickets,
      },
      cityDistribution,
      recentOrders,
      recentAuditLogs,
      todayDate,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Admin stats error:", error);
    return NextResponse.json({ error: "Failed to fetch platform metrics" }, { status: 500 });
  }
}
