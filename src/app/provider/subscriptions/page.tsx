"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowLeft,
  Package,
  PauseCircle,
  PlayCircle,
  MessageSquare,
} from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { useUIFeedback } from "@/components/ui-feedback";

export default function ProviderSubscriptionsPage() {
  const { toast } = useUIFeedback();
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const fetchSubscriptions = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/subscriptions");
      const data = await res.json();
      setSubscriptions(data.subscriptions || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePause = async (subscriptionId: string, currentStatus: string) => {
    const action = currentStatus === "PAUSED" ? "RESUME" : "PAUSE";
    setActionLoading(subscriptionId);
    setFeedback(null);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscriptionId,
          action,
          pauseReason: action === "PAUSE" ? "Provider holiday / kitchen pause" : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      setFeedback(data.message);
      fetchSubscriptions();
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      toast.error(err.message || "Action failed");
    } finally {
      setActionLoading(null);
    }
  };

  const filteredSubs =
    statusFilter === "ALL" ? subscriptions : subscriptions.filter((s) => s.status === statusFilter);

  const activeCount = subscriptions.filter((s) => s.status === "ACTIVE").length;
  const pausedCount = subscriptions.filter((s) => s.status === "PAUSED").length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <Link
            href="/provider"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-stone-800 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard
          </Link>
          <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight">Active Meal Subscriptions</h1>
          <p className="text-xs text-stone-500">
            Manage your daily recurring customers, remaining meal balances, and pause schedules
          </p>
        </div>

        <Link
          href="/provider/plans"
          className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-xs"
        >
          Manage Meal Pricing Plans
        </Link>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
            Total Subscriptions
          </span>
          <div className="text-2xl font-black text-stone-900">{subscriptions.length}</div>
          <span className="text-[10px] text-stone-500">Across all plans</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-xs border-l-4 border-l-emerald-500">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block mb-1">
            Active Daily Eaters
          </span>
          <div className="text-2xl font-black text-emerald-900">{activeCount}</div>
          <span className="text-[10px] text-stone-500">Receiving daily deliveries</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block mb-1">
            Currently Paused
          </span>
          <div className="text-2xl font-black text-amber-900">{pausedCount}</div>
          <span className="text-[10px] text-stone-500">Travelling or on hold</span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2">
        {["ALL", "ACTIVE", "PAUSED", "COMPLETED", "CANCELLED"].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              statusFilter === st
                ? "bg-stone-900 text-white"
                : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Subscriptions List */}
      {loading ? (
        <div className="p-12 text-center text-xs text-stone-500">Loading subscriptions...</div>
      ) : filteredSubs.length > 0 ? (
        <div className="space-y-4">
          {filteredSubs.map((sub) => {
            const customerName = sub.customer?.user?.name || "Customer";
            const customerPhone = sub.customer?.user?.phone;
            const whatsappUrl = customerPhone
              ? buildWhatsAppLink(customerPhone, customerName, "SUBSCRIPTION_QUERY")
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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                      Subscriber
                    </span>
                    <div className="font-bold text-stone-900 text-sm">{customerName}</div>
                    <div className="text-stone-600">Phone: {customerPhone || "N/A"}</div>
                    <div className="text-stone-400">{sub.customer?.user?.email}</div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                      Delivery Location & Timing
                    </span>
                    <div className="font-medium text-stone-800">{sub.deliveryAddress || "Home delivery"}</div>
                    {sub.deliveryLocality && (
                      <div className="text-stone-500 font-semibold">{sub.deliveryLocality}</div>
                    )}
                    <div className="text-amber-800 mt-0.5 font-medium">Window: {sub.deliveryTimeWindow || "Standard"}</div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                      Plan Schedule & Dietary
                    </span>
                    <div>Cycle: {sub.startDate} to {sub.endDate}</div>
                    {sub.dietaryPreference && (
                      <div className="mt-1 font-bold text-brand-700">{sub.dietaryPreference.replace(/_/g, " ")}</div>
                    )}
                    {sub.status === "PAUSED" && (
                      <div className="p-2 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 mt-1">
                        Paused{sub.pausedUntil ? ` until ${sub.pausedUntil}` : ""}: {sub.pauseReason}
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Controls */}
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
                        <span>WhatsApp Customer</span>
                      </a>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleTogglePause(sub.id, sub.status)}
                      disabled={actionLoading === sub.id}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                        sub.status === "PAUSED"
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                          : "bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100"
                      }`}
                    >
                      {sub.status === "PAUSED" ? (
                        <>
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Resume Daily Meals</span>
                        </>
                      ) : (
                        <>
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Pause Temporarily</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-12 bg-white rounded-3xl border border-stone-200 text-center space-y-3">
          <Package className="w-8 h-8 text-stone-400 mx-auto" />
          <h3 className="font-bold text-base text-stone-900">No subscriptions found</h3>
          <p className="text-xs text-stone-500">
            When receivers subscribe to your weekly or monthly plans, they will be listed here.
          </p>
        </div>
      )}
    </div>
  );
}
