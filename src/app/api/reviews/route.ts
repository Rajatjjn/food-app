import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { reviewSchema, reviewUpdateSchema } from "@/lib/validations";
import { handleAuthError } from "@/lib/api-utils";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["CUSTOMER"]);
    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { providerId, overallRating, tasteRating, quantityRating, packagingRating, punctualityRating, comment } =
      parsed.data;

    const provider = await prisma.providerProfile.findUnique({
      where: { id: providerId },
      select: { id: true, status: true },
    });

    if (!provider || provider.status !== "APPROVED") {
      return NextResponse.json({ error: "Provider not found." }, { status: 404 });
    }

    const existingReview = await prisma.review.findFirst({
      where: { providerId, customerId: user.id },
    });

    if (existingReview) {
      return NextResponse.json({ error: "You have already reviewed this provider." }, { status: 400 });
    }

    // Only count non-cancelled orders and authenticated customer's accepted/completed trials
    const hasOrder = await prisma.order.findFirst({
      where: {
        customer: { userId: user.id },
        providerId,
        status: { not: "CANCELLED" },
      },
      select: { id: true },
    });
    const hasAcceptedTrial = await prisma.trialRequest.findFirst({
      where: {
        providerId,
        status: { in: ["ACCEPTED", "COMPLETED"] },
        customer: { userId: user.id },
      },
      select: { id: true },
    });

    const isVerifiedPurchase = Boolean(hasOrder || hasAcceptedTrial);

    const review = await prisma.review.create({
      data: {
        providerId,
        customerId: user.id,
        overallRating,
        tasteRating,
        quantityRating,
        packagingRating,
        punctualityRating,
        comment,
        isVerifiedPurchase,
        status: "PUBLISHED",
      },
    });

    return NextResponse.json({
      success: true,
      review,
      message: "Thank you! Your review has been published.",
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Create review error:", error);
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 });
  }
}

// Provider response or report
export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const parsed = reviewUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { reviewId, providerReply, reportReason } = parsed.data;

    const review = await prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    if (providerReply) {
      if (user.role !== "PROVIDER" && user.role !== "ADMIN") {
        return NextResponse.json({ error: "Forbidden: Only providers or admins can reply." }, { status: 403 });
      }
      if (user.role === "PROVIDER" && review.providerId !== user.providerProfile?.id) {
        return NextResponse.json({ error: "Forbidden: Not your review to reply to" }, { status: 403 });
      }

      const updated = await prisma.review.update({
        where: { id: reviewId },
        data: {
          providerReply,
          replyCreatedAt: new Date(),
        },
      });

      return NextResponse.json({ success: true, review: updated, message: "Reply posted successfully!" });
    }

    if (reportReason) {
      const existingReport = await prisma.reviewReport.findFirst({
        where: { reviewId, reportedByUserId: user.id },
      });
      if (existingReport) {
        return NextResponse.json({ error: "You have already reported this review." }, { status: 409 });
      }

      await prisma.$transaction(async (tx) => {
        await tx.reviewReport.create({
          data: {
            reviewId,
            reportedByUserId: user.id,
            reason: reportReason,
            status: "PENDING",
          },
        });
        await tx.review.update({
          where: { id: reviewId },
          data: { status: "REPORTED" },
        });
      });

      return NextResponse.json({ success: true, message: "Review reported to admin for moderation." });
    }

    return NextResponse.json({ error: "No action provided" }, { status: 400 });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Update review error:", error);
    return NextResponse.json({ error: "Failed to update review" }, { status: 500 });
  }
}
