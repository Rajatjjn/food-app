"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowLeft,
  Truck,
  ChefHat,
  MessageSquare,
  Search,
  Filter,
} from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { useUIFeedback } from "@/components/ui-feedback";

export default function ProviderOrdersPage() {
  const { toast } = useUIFeedback();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/orders");
      const data = await res.json();
      setOrders(data.orders || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (orderId: string, status: string, reason?: string) => {
    setActionLoading(orderId);
    setFeedback(null);
    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          status,
          cancellationReason: reason,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update order");
      }

      setFeedback(`Order updated to ${status.replace("_", " ")}`);
      fetchOrders();
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      toast.error(err.message || "Failed to update order");
    } finally {
      setActionLoading(null);
    }
  };

  const filteredOrders =
    statusFilter === "ALL" ? orders : orders.filter((o) => o.status === statusFilter);

  const pendingCount = orders.filter((o) => o.status === "PENDING").length;
  const activeCount = orders.filter((o) => ["CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY"].includes(o.status)).length;
  const deliveredCount = orders.filter((o) => o.status === "DELIVERED").length;
  const totalRevenue = orders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((acc, o) => acc + (o.totalAmountMinor || 0), 0);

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
          <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight">Customer Tiffin Orders</h1>
          <p className="text-xs text-stone-500">
            Track live orders, inspect customer item selections and custom meal preferences
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/provider/menus"
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-xs"
          >
            Manage Today's Menu
          </Link>
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
            Total Orders
          </span>
          <div className="text-2xl font-black text-stone-900">{orders.length}</div>
          <span className="text-[10px] text-stone-500">{deliveredCount} delivered successfully</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-xs border-l-4 border-l-amber-500">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block mb-1">
            Active / In Delivery
          </span>
          <div className="text-2xl font-black text-amber-900">{activeCount}</div>
          <span className="text-[10px] text-stone-500">In kitchen or on road</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
            Pending Orders
          </span>
          <div className="text-2xl font-black text-brand-600">{pendingCount}</div>
          <span className="text-[10px] text-stone-500">Needs confirmation</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
            Orders Volume
          </span>
          <div className="text-2xl font-black text-emerald-600">{formatCurrency(totalRevenue)}</div>
          <span className="text-[10px] text-stone-500">All non-cancelled orders</span>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 text-xs font-bold">
        {["ALL", "PENDING", "CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"].map(
          (st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
                statusFilter === st
                  ? "bg-stone-900 text-white shadow-xs"
                  : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"
              }`}
            >
              {st.replace(/_/g, " ")}
            </button>
          )
        )}
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="p-12 text-center text-xs text-stone-500">Loading customer orders...</div>
      ) : filteredOrders.length > 0 ? (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const customerPhone = order.contactPhone || order.customer?.user?.phone;
            const customerName = order.customerName || order.customer?.user?.name || "Customer";
            const whatsappUrl = customerPhone
              ? buildWhatsAppLink(customerPhone, customerName, "ORDER_QUERY")
              : null;

            return (
              <div
                key={order.id}
                className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-4"
              >
                {/* Order Top Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-stone-900 bg-stone-100 px-2 py-0.5 rounded-md">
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
                    <span className="text-xs text-stone-400">
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-base font-extrabold text-stone-900">
                      {formatCurrency(order.totalAmountMinor)}
                    </span>
                    <span className="text-[10px] text-stone-400 block">
                      {order.deliveryMethod === "PICKUP" ? "Self Pickup" : "Direct Delivery"}
                    </span>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* Customer Information */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                      Customer
                    </span>
                    <div className="font-bold text-stone-900 text-sm">{customerName}</div>
                    <div className="text-stone-600">Phone: {customerPhone || "Not provided"}</div>
                    {order.customer?.user?.email && (
                      <div className="text-stone-400 text-[11px]">{order.customer.user.email}</div>
                    )}
                  </div>

                  {/* Delivery Location */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                      Delivery Address
                    </span>
                    <div className="font-medium text-stone-800">{order.deliveryAddress}</div>
                    {order.deliveryLocality && (
                      <div className="text-stone-500 font-semibold">Area: {order.deliveryLocality}</div>
                    )}
                    {order.deliveryTimeWindow && (
                      <div className="text-amber-800 text-[11px] font-medium flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>Window: {order.deliveryTimeWindow}</span>
                      </div>
                    )}
                  </div>

                  {/* Customer Preferences */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                      Custom Meal Preferences
                    </span>
                    {order.dietaryPreference && (
                      <div className="inline-block px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 font-bold">
                        {order.dietaryPreference.replace(/_/g, " ")}
                      </div>
                    )}
                    {order.specialInstructions ? (
                      <p className="text-stone-600 bg-stone-50 p-2 rounded-lg border border-stone-100 italic">
                        "{order.specialInstructions}"
                      </p>
                    ) : (
                      <span className="text-stone-400 block text-[11px]">No extra instructions</span>
                    )}
                  </div>
                </div>

                {/* Selected Dishes Breakdown */}
                {order.items && order.items.length > 0 && (
                  <div className="pt-2 border-t border-stone-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1.5">
                      Selected Dishes in Thali:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {order.items.map((it: any) => (
                        <span
                          key={it.id}
                          className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800 font-semibold text-xs border border-stone-200"
                        >
                          ✓ {it.menuItemName}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Provider Order Management Action Controls */}
                <div className="pt-3 border-t border-stone-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div>
                    {whatsappUrl && (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100 transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>WhatsApp Customer</span>
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {order.status === "PENDING" && (
                      <>
                        <button
                          onClick={() => handleUpdateStatus(order.id, "CANCELLED", "Declined by kitchen")}
                          disabled={actionLoading === order.id}
                          className="px-3.5 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold"
                        >
                          Decline
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(order.id, "CONFIRMED")}
                          disabled={actionLoading === order.id}
                          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs"
                        >
                          Accept Order
                        </button>
                      </>
                    )}

                    {order.status === "CONFIRMED" && (
                      <button
                        onClick={() => handleUpdateStatus(order.id, "PREPARING")}
                        disabled={actionLoading === order.id}
                        className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs"
                      >
                        Start Cooking (Preparing)
                      </button>
                    )}

                    {order.status === "PREPARING" && (
                      <button
                        onClick={() => handleUpdateStatus(order.id, "OUT_FOR_DELIVERY")}
                        disabled={actionLoading === order.id}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Out for Delivery</span>
                      </button>
                    )}

                    {order.status === "OUT_FOR_DELIVERY" && (
                      <button
                        onClick={() => handleUpdateStatus(order.id, "DELIVERED")}
                        disabled={actionLoading === order.id}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Delivered</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-12 bg-white rounded-3xl border border-stone-200 text-center space-y-3">
          <ShoppingBag className="w-8 h-8 text-stone-400 mx-auto" />
          <h3 className="font-bold text-base text-stone-900">No {statusFilter !== "ALL" ? statusFilter : ""} orders yet</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            When receivers customize and order from your today's menu, their orders will appear here immediately.
          </p>
        </div>
      )}
    </div>
  );
}
