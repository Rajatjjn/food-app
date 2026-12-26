"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  User,
  Heart,
  Sparkles,
  MessageSquare,
  Package,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ExternalLink,
  Star,
  ShoppingBag,
  Truck,
  PauseCircle,
  PlayCircle,
  ChevronRight,
} from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { useUIFeedback } from "@/components/ui-feedback";

function CustomerDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast, confirm } = useUIFeedback();

  const [activeTab, setActiveTab] = useState<
    "ORDERS" | "SUBSCRIPTIONS" | "TRIALS" | "FAVOURITES" | "ENQUIRIES" | "PROFILE"
  >("ORDERS");

  const [user, setUser] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [trials, setTrials] = useState<any[]>([]);
  const [favourites, setFavourites] = useState<any[]>([]);
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Dynamic location states
  const [locationDirectory, setLocationDirectory] = useState<{
    cities: Record<string, Array<{ id: string; locality: string; pincode: string }>>;
    cityNames: string[];
  }>({ cities: {}, cityNames: [] });

  const [profileForm, setProfileForm] = useState({
    preferredCity: "Pune",
    preferredLocality: "",
    notes: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  // Review modal state
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [selectedProviderForReview, setSelectedProviderForReview] = useState<any>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState("");

  // Pause subscription modal state
  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [selectedSubForPause, setSelectedSubForPause] = useState<any>(null);
  const [pauseUntilDate, setPauseUntilDate] = useState("");
  const [pauseReason, setPauseReason] = useState("Travelling / Out of station");
  const [pauseSubmitting, setPauseSubmitting] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam && ["ORDERS", "SUBSCRIPTIONS", "TRIALS", "FAVOURITES", "ENQUIRIES", "PROFILE"].includes(tabParam)) {
      setActiveTab(tabParam as any);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchCustomerData();
    fetchLocations();
  }, []);

  const fetchLocations = async () => {
    try {
      const res = await fetch("/api/locations");
      const data = await res.json();
      if (data.cities) {
        setLocationDirectory({
          cities: data.cities,
          cityNames: data.cityNames || Object.keys(data.cities),
        });
      }
    } catch (err) {
      console.error("Error fetching locations:", err);
    }
  };

  const fetchCustomerData = async () => {
    setLoading(true);
    try {
      const userRes = await fetch("/api/auth/me");
      const userData = await userRes.json();
      if (!userData.user) {
        router.push("/login");
        return;
      }
      setUser(userData.user);

      if (userData.user.customerProfile) {
        setProfileForm({
          preferredCity: userData.user.customerProfile.preferredCity || "Pune",
          preferredLocality: userData.user.customerProfile.preferredLocality || "",
          notes: userData.user.customerProfile.notes || "",
        });
      }

      // Fetch in parallel
      const [ordersRes, subsRes, trialsRes, favRes, enqRes] = await Promise.all([
        fetch("/api/orders"),
        fetch("/api/subscriptions"),
        fetch("/api/trials"),
        fetch("/api/favourites"),
        fetch("/api/enquiries"),
      ]);

      const [ordersData, subsData, trialsData, favData, enqData] = await Promise.all([
        ordersRes.json(),
        subsRes.json(),
        trialsRes.json(),
        favRes.json(),
        enqRes.json(),
      ]);

      setOrders(ordersData.orders || []);
      setSubscriptions(subsData.subscriptions || []);
      setTrials(trialsData.trials || []);
      setFavourites(favData.favourites || []);
      setEnquiries(enqData.enquiries || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    const accepted = await confirm({
      title: "Cancel tiffin order?",
      message: "Are you sure you want to cancel this tiffin order? This cannot be undone.",
      confirmLabel: "Cancel Order",
      cancelLabel: "Keep Order",
      tone: "danger",
    });
    if (!accepted) return;
    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          status: "CANCELLED",
          cancellationReason: "Cancelled by customer",
        }),
      });

      if (res.ok) {
        toast.success("Order cancelled successfully");
        setFeedback("Order cancelled successfully");
        fetchCustomerData();
        setTimeout(() => setFeedback(null), 3000);
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Failed to cancel order");
      }
    } catch {
      toast.error("Network error while cancelling order");
    }
  };

  const handlePauseSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubForPause) return;
    setPauseSubmitting(true);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscriptionId: selectedSubForPause.id,
          action: "PAUSE",
          pausedUntil: pauseUntilDate,
          pauseReason,
        }),
      });

      if (res.ok) {
        setFeedback(`Subscription paused until ${pauseUntilDate}`);
        setPauseModalOpen(false);
        fetchCustomerData();
        setTimeout(() => setFeedback(null), 3000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setPauseSubmitting(false);
    }
  };

  const handleResumeSubscription = async (subId: string) => {
    try {
      const res = await fetch("/api/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscriptionId: subId,
          action: "RESUME",
        }),
      });

      if (res.ok) {
        setFeedback("Subscription deliveries resumed!");
        fetchCustomerData();
        setTimeout(() => setFeedback(null), 3000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProviderForReview) return;
    setReviewSubmitting(true);
    setReviewSuccess("");

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: selectedProviderForReview.id,
          overallRating: Number(reviewRating),
          tasteRating: Number(reviewRating),
          quantityRating: Number(reviewRating),
          packagingRating: 5,
          punctualityRating: 5,
          comment: reviewComment,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit review");
      }

      setReviewSuccess("Review submitted successfully! Thank you for supporting local cooks.");
      setTimeout(() => {
        setReviewModalOpen(false);
        setReviewSuccess("");
        setReviewComment("");
      }, 2000);
    } catch (err: any) {
      toast.error(err.message || "Failed to submit review");
    } finally {
      setReviewSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-sm text-stone-500">
        Loading your customer dashboard...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Profile Summary */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200/90 shadow-subtle flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-brand-600 to-amber-500 flex items-center justify-center text-white text-xl font-bold shadow-md">
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight">{user?.name}</h1>
            <p className="text-xs text-stone-500 mt-0.5">
              {user?.email} • {user?.phone} • Preferred City: <strong>{user?.customerProfile?.preferredCity || "Pune"}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/tiffins"
            className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            Find More Tiffins
          </Link>
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-stone-200 gap-6 text-sm font-semibold overflow-x-auto pb-1">
        <button
          onClick={() => setActiveTab("ORDERS")}
          className={`pb-3 relative whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === "ORDERS"
              ? "text-brand-600 border-b-2 border-brand-600 font-bold"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>My Orders ({orders.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("SUBSCRIPTIONS")}
          className={`pb-3 relative whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === "SUBSCRIPTIONS"
              ? "text-brand-600 border-b-2 border-brand-600 font-bold"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Meal Subscriptions ({subscriptions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("TRIALS")}
          className={`pb-3 relative whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === "TRIALS"
              ? "text-brand-600 border-b-2 border-brand-600 font-bold"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Trial Requests ({trials.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("FAVOURITES")}
          className={`pb-3 relative whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === "FAVOURITES"
              ? "text-brand-600 border-b-2 border-brand-600 font-bold"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          <Heart className="w-4 h-4" />
          <span>Saved Kitchens ({favourites.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("ENQUIRIES")}
          className={`pb-3 relative whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === "ENQUIRIES"
              ? "text-brand-600 border-b-2 border-brand-600 font-bold"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Enquiries ({enquiries.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("PROFILE")}
          className={`pb-3 relative whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === "PROFILE"
              ? "text-brand-600 border-b-2 border-brand-600 font-bold"
              : "text-stone-500 hover:text-stone-800"
          }`}
        >
          <MapPin className="w-4 h-4" />
          <span>Location & Dietary</span>
        </button>
      </div>

      {/* TAB 1: MY ORDERS */}
      {activeTab === "ORDERS" && (
        <div className="space-y-4">
          {orders.length > 0 ? (
            orders.map((order) => {
              const whatsappUrl = order.provider?.whatsappNumber
                ? buildWhatsAppLink(order.provider.whatsappNumber, order.provider.businessName, "ORDER_QUERY")
                : null;

              const statusSteps = ["PENDING", "CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];
              const currentStepIndex = statusSteps.indexOf(order.status);
              const isCancelled = order.status === "CANCELLED";

              return (
                <div
                  key={order.id}
                  className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-stone-900 bg-stone-100 px-2.5 py-1 rounded-lg">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full ${
                          order.status === "DELIVERED"
                            ? "bg-emerald-100 text-emerald-800"
                            : order.status === "OUT_FOR_DELIVERY"
                            ? "bg-blue-100 text-blue-800"
                            : order.status === "PREPARING"
                            ? "bg-purple-100 text-purple-800"
                            : order.status === "CONFIRMED"
                            ? "bg-amber-100 text-amber-900"
                            : order.status === "CANCELLED"
                            ? "bg-red-100 text-red-800"
                            : "bg-stone-200 text-stone-800"
                        }`}
                      >
                        {order.status.replace(/_/g, " ")}
                      </span>
                      <span className="text-xs uppercase font-extrabold text-brand-700">
                        ☀️ {order.mealType}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-base font-extrabold text-stone-900">
                        {formatCurrency(order.totalAmountMinor)}
                      </span>
                      <span className="text-[10px] text-stone-400 block">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Live Stepper (if not cancelled) */}
                  {!isCancelled ? (
                    <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-stone-600 px-2">
                        <span className={currentStepIndex >= 0 ? "text-brand-600 font-bold" : "text-stone-400"}>
                          1. Placed
                        </span>
                        <span>→</span>
                        <span className={currentStepIndex >= 1 ? "text-amber-700 font-bold" : "text-stone-400"}>
                          2. Confirmed
                        </span>
                        <span>→</span>
                        <span className={currentStepIndex >= 2 ? "text-purple-700 font-bold" : "text-stone-400"}>
                          3. Cooking
                        </span>
                        <span>→</span>
                        <span className={currentStepIndex >= 3 ? "text-blue-700 font-bold" : "text-stone-400"}>
                          4. Out for Delivery
                        </span>
                        <span>→</span>
                        <span className={currentStepIndex >= 4 ? "text-emerald-700 font-bold" : "text-stone-400"}>
                          5. Delivered
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-red-50 rounded-2xl border border-red-200 text-xs text-red-700">
                      This order was cancelled. {order.cancellationReason && `Reason: ${order.cancellationReason}`}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                        Kitchen Provider
                      </span>
                      <Link
                        href={`/tiffins/${order.provider.slug}`}
                        className="font-bold text-stone-900 text-sm hover:text-brand-600 transition-colors"
                      >
                        {order.provider.businessName}
                      </Link>
                      <div className="text-stone-500">{order.provider.locality}, {order.provider.city}</div>
                      <div className="text-stone-600 mt-0.5">Phone: {order.provider.contactPhone}</div>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                        Delivery Address
                      </span>
                      <div className="font-medium text-stone-800">{order.deliveryAddress}</div>
                      {order.deliveryTimeWindow && (
                        <div className="text-amber-800 text-[11px] font-medium mt-1">
                          Delivery Window: {order.deliveryTimeWindow}
                        </div>
                      )}
                    </div>

                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                        Preferences
                      </span>
                      {order.dietaryPreference && (
                        <span className="inline-block px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 font-bold">
                          {order.dietaryPreference.replace(/_/g, " ")}
                        </span>
                      )}
                      {order.specialInstructions && (
                        <p className="text-stone-500 italic mt-1">"{order.specialInstructions}"</p>
                      )}
                    </div>
                  </div>

                  {/* Selected Items */}
                  {order.items && order.items.length > 0 && (
                    <div className="pt-2 border-t border-stone-100">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                        Items Included in this Meal:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {order.items.map((it: any) => (
                          <span
                            key={it.id}
                            className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800 font-medium text-xs border border-stone-200"
                          >
                            ✓ {it.menuItemName}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-2">
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WhatsApp Kitchen</span>
                        </a>
                      )}
                      {order.status === "DELIVERED" && (
                        <button
                          onClick={() => {
                            setSelectedProviderForReview(order.provider);
                            setReviewModalOpen(true);
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-semibold hover:bg-amber-100"
                        >
                          Write Review ★
                        </button>
                      )}
                    </div>

                    {["PENDING", "CONFIRMED"].includes(order.status) && (
                      <button
                        onClick={() => handleCancelOrder(order.id)}
                        className="px-3.5 py-1.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold transition-colors"
                      >
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-12 bg-white rounded-3xl border border-stone-200 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-stone-400 mx-auto" />
              <h3 className="font-bold text-base text-stone-900">No tiffin orders yet</h3>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                Explore today's fresh live menus from verified home kitchens and customize your meal.
              </p>
              <Link
                href="/tiffins"
                className="inline-block px-5 py-2.5 rounded-xl bg-brand-600 text-white font-bold text-xs shadow-xs"
              >
                Browse Kitchens & Order Today
              </Link>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MEAL SUBSCRIPTIONS */}
      {activeTab === "SUBSCRIPTIONS" && (
        <div className="space-y-4">
          {subscriptions.length > 0 ? (
            subscriptions.map((sub) => {
              const whatsappUrl = sub.provider?.whatsappNumber
                ? buildWhatsAppLink(sub.provider.whatsappNumber, sub.provider.businessName, "SUBSCRIPTION_QUERY")
                : null;

              return (
                <div
                  key={sub.id}
                  className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-stone-900 bg-stone-100 px-2 py-0.5 rounded-md">
                        {sub.subscriptionNumber}
                      </span>
                      <span
                        className={`text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full ${
                          sub.status === "ACTIVE"
                            ? "bg-emerald-100 text-emerald-800"
                            : sub.status === "PAUSED"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-stone-200 text-stone-800"
                        }`}
                      >
                        {sub.status}
                      </span>
                      <span className="text-xs font-bold text-brand-700">{sub.mealPlan?.name}</span>
                    </div>

                    <div className="text-right">
                      <span className="text-base font-extrabold text-stone-900">
                        {formatCurrency(sub.mealPlan?.priceMinor || 0)}
                      </span>
                      <span className="text-[10px] text-stone-400 block">
                        {sub.remainingMeals} of {sub.totalMeals} meals remaining
                      </span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-stone-500 font-medium">
                      <span>Meal Balance Progress:</span>
                      <span>
                        {sub.totalMeals - sub.remainingMeals} delivered / {sub.totalMeals} total
                      </span>
                    </div>
                    <div className="w-full bg-stone-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-brand-600 h-2 rounded-full transition-all"
                        style={{
                          width: `${Math.round(((sub.totalMeals - sub.remainingMeals) / sub.totalMeals) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                        Provider Kitchen
                      </span>
                      <Link
                        href={`/tiffins/${sub.provider?.slug}`}
                        className="font-bold text-stone-900 text-sm hover:text-brand-600 transition-colors"
                      >
                        {sub.provider?.businessName}
                      </Link>
                      <div className="text-stone-500">{sub.provider?.locality}, {sub.provider?.city}</div>
                      <div className="text-stone-600 mt-0.5">Phone: {sub.provider?.contactPhone}</div>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                        Delivery Address
                      </span>
                      <div className="font-medium text-stone-800">{sub.deliveryAddress || "Home delivery"}</div>
                      <div className="text-amber-800 text-[11px] font-medium mt-1">
                        Timing: {sub.deliveryTimeWindow || "Standard delivery window"}
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                        Schedule & Status
                      </span>
                      <div>Cycle: {sub.startDate} to {sub.endDate}</div>
                      {sub.status === "PAUSED" && (
                        <div className="p-2 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 mt-1">
                          Paused until {sub.pausedUntil || "resumed"}: {sub.pauseReason}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions: Pause or Resume */}
                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                    <div>
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WhatsApp Kitchen</span>
                        </a>
                      )}
                    </div>

                    <div className="flex gap-2">
                      {sub.status === "PAUSED" ? (
                        <button
                          onClick={() => handleResumeSubscription(sub.id)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Resume Deliveries</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setSelectedSubForPause(sub);
                            setPauseModalOpen(true);
                          }}
                          className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs flex items-center gap-1.5"
                        >
                          <PauseCircle className="w-3.5 h-3.5 text-brand-600" />
                          <span>Pause Subscription</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-12 bg-white rounded-3xl border border-stone-200 text-center space-y-3">
              <Package className="w-10 h-10 text-stone-400 mx-auto" />
              <h3 className="font-bold text-base text-stone-900">No active meal subscriptions</h3>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                Subscribe to affordable weekly or monthly plans from verified kitchens to enjoy home-cooked meals every day.
              </p>
              <Link
                href="/tiffins"
                className="inline-block px-5 py-2.5 rounded-xl bg-brand-600 text-white font-bold text-xs shadow-xs"
              >
                Explore Subscription Plans
              </Link>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TRIALS */}
      {activeTab === "TRIALS" && (
        <div className="space-y-4">
          {trials.length > 0 ? (
            trials.map((trial) => {
              const whatsappUrl = trial.provider?.whatsappNumber
                ? buildWhatsAppLink(trial.provider.whatsappNumber, trial.provider.businessName, "TRIAL")
                : null;

              return (
                <div
                  key={trial.id}
                  className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs flex flex-col md:flex-row justify-between gap-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-stone-500">{trial.referenceNo}</span>
                      <span
                        className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                          trial.status === "ACCEPTED"
                            ? "bg-emerald-100 text-emerald-800"
                            : trial.status === "DECLINED"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {trial.status}
                      </span>
                      <span className="text-xs uppercase font-bold text-stone-400">
                        {trial.mealType} • {trial.dietaryPreference}
                      </span>
                    </div>

                    <h3 className="font-bold text-lg text-stone-900">{trial.provider?.businessName}</h3>
                    <div className="flex flex-wrap gap-4 text-xs text-stone-600">
                      <span>Date: <strong>{trial.requestedDate}</strong></span>
                      <span>Meals: <strong>{trial.mealCount}</strong></span>
                      <span>Delivery: <strong>{trial.deliveryLocality}</strong></span>
                    </div>

                    {trial.deliveryAddress && (
                      <p className="text-xs text-stone-500">Address: {trial.deliveryAddress}</p>
                    )}

                    {trial.providerResponse && (
                      <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-stone-700">
                        <strong className="text-amber-900 block mb-0.5">Provider Response:</strong>
                        {trial.providerResponse}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col justify-between items-start md:items-end gap-3 shrink-0 pt-4 md:pt-0 border-t md:border-t-0 border-stone-100">
                    <div className="flex flex-wrap gap-2">
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 font-semibold text-xs border border-emerald-200 hover:bg-emerald-100"
                        >
                          Chat on WhatsApp
                        </a>
                      )}
                      {trial.status === "ACCEPTED" && (
                        <button
                          onClick={() => {
                            setSelectedProviderForReview(trial.provider);
                            setReviewModalOpen(true);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-900 font-semibold text-xs border border-amber-200 hover:bg-amber-100"
                        >
                          Write Review ★
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-12 bg-white rounded-3xl border border-stone-200 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-stone-400 mx-auto" />
              <h3 className="font-bold text-base text-stone-900">No trial requests yet</h3>
              <p className="text-xs text-stone-500">
                Found a kitchen you'd like to try? Submit a 1-day sample meal request directly from their profile.
              </p>
              <Link
                href="/tiffins"
                className="inline-block mt-2 px-4 py-2 rounded-xl bg-brand-600 text-white font-semibold text-xs"
              >
                Browse Kitchens
              </Link>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: FAVOURITES */}
      {activeTab === "FAVOURITES" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {favourites.length > 0 ? (
            favourites.map((fav) => (
              <div
                key={fav.id}
                className="p-5 rounded-3xl bg-white border border-stone-200 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div>
                  <h3 className="font-bold text-base text-stone-900">{fav.provider.businessName}</h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {fav.provider.locality}, {fav.provider.city}
                  </p>
                  {fav.provider.isVegetarianOnly && (
                    <span className="inline-block mt-2 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Pure Veg
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-stone-100">
                  <Link
                    href={`/tiffins/${fav.provider.slug}`}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    View Kitchen →
                  </Link>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-3 p-12 bg-white rounded-3xl border border-stone-200 text-center text-xs text-stone-500">
              You haven't saved any kitchens yet. Click the heart icon on any kitchen profile to save it here.
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ENQUIRIES */}
      {activeTab === "ENQUIRIES" && (
        <div className="space-y-4">
          {enquiries.length > 0 ? (
            enquiries.map((enq) => (
              <div key={enq.id} className="p-5 rounded-2xl bg-white border border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-stone-400 font-bold">{enq.referenceNo}</span>
                  <span
                    className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                      enq.status === "RESPONDED"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {enq.status}
                  </span>
                </div>
                <h4 className="font-bold text-stone-900 text-sm">To: {enq.provider?.businessName}</h4>
                <p className="text-xs text-stone-700 bg-stone-50 p-3 rounded-xl border border-stone-100">
                  "{enq.message}"
                </p>
                {enq.providerResponse && (
                  <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-stone-700">
                    <strong className="text-amber-900 block mb-0.5">Response:</strong>
                    {enq.providerResponse}
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="p-12 bg-white rounded-3xl border border-stone-200 text-center text-xs text-stone-500">
              No enquiries sent yet.
            </div>
          )}
        </div>
      )}

      {/* TAB 6: LOCATION & PREFERENCES */}
      {activeTab === "PROFILE" && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-6">
          <div className="border-b border-stone-100 pb-4">
            <h3 className="text-lg font-bold text-stone-900">Your Discovery Location & Preferences</h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Set your home city and locality to see personalized menus and delivery timings.
            </p>
          </div>

          {profileMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{profileMessage}</span>
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingProfile(true);
              setProfileMessage("");
              try {
                const res = await fetch("/api/customer/profile", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(profileForm),
                });
                if (res.ok) {
                  setProfileMessage("Location preferences updated successfully!");
                  setTimeout(() => setProfileMessage(""), 3000);
                }
              } catch (err) {
                console.error(err);
              } finally {
                setSavingProfile(false);
              }
            }}
            className="space-y-4 max-w-lg"
          >
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                Preferred City
              </label>
              <select
                value={profileForm.preferredCity}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    preferredCity: e.target.value,
                    preferredLocality: "",
                  })
                }
                className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-semibold"
              >
                {locationDirectory.cityNames.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                Preferred Locality / Neighborhood
              </label>
              <input
                type="text"
                placeholder="e.g. Kothrud, Hinjewadi, Viman Nagar"
                value={profileForm.preferredLocality}
                onChange={(e) => setProfileForm({ ...profileForm, preferredLocality: e.target.value })}
                className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-medium"
              />
              {/* Quick suggestions */}
              {locationDirectory.cities[profileForm.preferredCity]?.length > 0 && (
                <div className="mt-2">
                  <span className="text-[11px] text-stone-400 block mb-1">Known areas in {profileForm.preferredCity}:</span>
                  <div className="flex flex-wrap gap-1">
                    {locationDirectory.cities[profileForm.preferredCity].slice(0, 8).map((loc: { id: string; locality: string; pincode: string }) => (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => setProfileForm({ ...profileForm, preferredLocality: loc.locality })}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-stone-100 hover:bg-brand-50 hover:text-brand-700 text-stone-600 border border-stone-200 transition-colors"
                      >
                        {loc.locality}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                Dietary Notes (e.g. Less spicy, Vegetarian only, Diabetic friendly)
              </label>
              <textarea
                rows={3}
                placeholder="Share any special preferences for tiffins..."
                value={profileForm.notes}
                onChange={(e) => setProfileForm({ ...profileForm, notes: e.target.value })}
                className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-medium"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-xs"
            >
              {savingProfile ? "Saving..." : "Save Preferences"}
            </button>
          </form>
        </div>
      )}

      {/* Pause Subscription Modal */}
      {pauseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-floating border border-stone-200 space-y-4">
            <h3 className="font-bold text-lg text-stone-900">Pause Daily Meal Deliveries</h3>
            <p className="text-xs text-stone-500">
              Temporarily halt meal deliveries when you are travelling. Your meal balance will not be deducted during paused days.
            </p>

            <form onSubmit={handlePauseSubscription} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Pause Until Date *</label>
                <input
                  type="date"
                  required
                  value={pauseUntilDate}
                  onChange={(e) => setPauseUntilDate(e.target.value)}
                  className="w-full p-2.5 border rounded-xl font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Reason for Pause</label>
                <select
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  className="w-full p-2.5 border rounded-xl"
                >
                  <option value="Travelling / Out of station">Travelling / Out of station</option>
                  <option value="Exam / Vacation break">Exam / Vacation break</option>
                  <option value="Fasting / Religious holiday">Fasting / Religious holiday</option>
                  <option value="Other personal reason">Other personal reason</option>
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPauseModalOpen(false)}
                  className="flex-1 py-2.5 border rounded-xl font-semibold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pauseSubmitting}
                  className="flex-1 py-2.5 bg-amber-600 text-white rounded-xl font-bold"
                >
                  {pauseSubmitting ? "Pausing..." : "Confirm Pause"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-floating border border-stone-200 space-y-4">
            <h3 className="font-bold text-lg text-stone-900">Review {selectedProviderForReview?.businessName}</h3>
            {reviewSuccess ? (
              <div className="p-4 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold text-center">
                {reviewSuccess}
              </div>
            ) : (
              <form onSubmit={handlePostReview} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Overall Rating</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="w-full p-2 border rounded-xl"
                  >
                    <option value={5}>5 Stars - Excellent Homely Food</option>
                    <option value={4}>4 Stars - Very Good Taste & Portion</option>
                    <option value={3}>3 Stars - Average</option>
                    <option value={2}>2 Stars - Needs Improvement</option>
                    <option value={1}>1 Star - Poor Experience</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Your Honest Feedback</label>
                  <textarea
                    required
                    rows={4}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Describe taste, roti softness, dal aroma, and delivery punctuality..."
                    className="w-full p-2.5 border rounded-xl"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReviewModalOpen(false)}
                    className="flex-1 py-2.5 border rounded-xl font-semibold text-stone-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={reviewSubmitting}
                    className="flex-1 py-2.5 bg-brand-600 text-white rounded-xl font-semibold"
                  >
                    {reviewSubmitting ? "Posting..." : "Publish Review"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CustomerDashboardPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-stone-500">Loading Customer Portal...</div>}>
      <CustomerDashboardContent />
    </Suspense>
  );
}
