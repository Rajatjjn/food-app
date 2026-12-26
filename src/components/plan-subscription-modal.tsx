"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { X, Calendar, CheckCircle2, AlertCircle, Sparkles, MapPin, ShieldCheck } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { getBusinessDateString } from "@/lib/time";

interface PlanSubscriptionModalProps {
  provider: {
    id: string;
    businessName: string;
    locality: string;
    city: string;
  };
  plan: {
    id: string;
    name: string;
    planType: string;
    priceMinor: number;
    mealsCount: number;
    serviceDaysPerWeek: number;
    effectiveCostPerMealMinor: number;
    pauseRules?: string | null;
  } | null;
  isOpen: boolean;
  onClose: () => void;
  currentUser?: any;
}

export function PlanSubscriptionModal({
  provider,
  plan,
  isOpen,
  onClose,
  currentUser,
}: PlanSubscriptionModalProps) {
  const router = useRouter();

  const [customerName, setCustomerName] = useState(currentUser?.name || "");
  const [contactPhone, setContactPhone] = useState(currentUser?.phone || "");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryLocality, setDeliveryLocality] = useState(
    currentUser?.customerProfile?.preferredLocality || provider.locality
  );
  const [startDate, setStartDate] = useState(() => getBusinessDateString(1));
  const [deliveryTimeWindow, setDeliveryTimeWindow] = useState("12:15 - 13:45");
  const [dietaryPreference, setDietaryPreference] = useState("REGULAR");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successSub, setSuccessSub] = useState<any>(null);

  useEffect(() => {
    if (!isOpen) {
      setSuccessSub(null);
      setError("");
      setLoading(false);
      return;
    }
    if (currentUser) {
      setCustomerName(currentUser.name || "");
      setContactPhone(currentUser.phone || "");
      setDeliveryLocality(currentUser.customerProfile?.preferredLocality || provider.locality);
    }
  }, [isOpen, currentUser, provider.locality]);

  if (!isOpen || !plan) return null;

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: provider.id,
          mealPlanId: plan.id,
          startDate,
          customerName,
          contactPhone,
          deliveryAddress,
          deliveryLocality,
          deliveryTimeWindow,
          dietaryPreference,
          notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create subscription");
      }

      setSuccessSub(data.subscription);
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-floating border border-stone-200 relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {successSub ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-black text-stone-900 tracking-tight">
              Subscription Request Sent!
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">
              Your request for <strong>{plan.name}</strong> has been sent to <strong>{provider.businessName}</strong> and is pending kitchen confirmation.
            </p>

            <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs text-left space-y-1 font-mono">
              <div className="flex justify-between">
                <span className="text-stone-500 font-sans">Subscription No:</span>
                <strong className="text-stone-900">{successSub.subscriptionNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 font-sans">Total Meals:</span>
                <span className="font-sans font-bold text-stone-900">{successSub.totalMeals} Meals</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 font-sans">Start Date:</span>
                <span className="font-sans font-semibold text-stone-900">{successSub.startDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 font-sans">Total Price:</span>
                <strong className="text-stone-900">{formatCurrency(plan.priceMinor)}</strong>
              </div>
            </div>

            <p className="text-xs text-stone-500">
              You can pause or resume deliveries anytime from your customer dashboard with advance notice.
            </p>

            <button
              onClick={() => {
                onClose();
                router.push("/customer?tab=SUBSCRIPTIONS");
              }}
              className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-xs transition-colors"
            >
              Go to My Subscriptions
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubscribe} className="space-y-4 text-xs">
            <div className="border-b border-stone-100 pb-3">
              <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded bg-brand-50 text-brand-800 border border-brand-200">
                {plan.planType.replace("_", " ")}
              </span>
              <h2 className="text-xl font-extrabold text-stone-900 tracking-tight mt-1">
                Subscribe to {plan.name}
              </h2>
              <p className="text-stone-500 text-xs">
                {provider.businessName} • {plan.mealsCount} Meals @ {formatCurrency(plan.effectiveCostPerMealMinor)}/meal
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full p-2.5 rounded-xl border border-stone-300"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Contact Phone *</label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full p-2.5 rounded-xl border border-stone-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Subscription Start Date *</label>
                <input
                  type="date"
                  required
                  min={getBusinessDateString(0)}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-stone-300 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Dietary Preference</label>
                <select
                  value={dietaryPreference}
                  onChange={(e) => setDietaryPreference(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-stone-300 bg-white font-medium"
                >
                  <option value="REGULAR">Standard Homestyle</option>
                  <option value="LESS_SPICY">Mild (Less Chili & Low Oil)</option>
                  <option value="JAIN">Pure Jain (No Root Veg)</option>
                  <option value="NO_ONION_GARLIC">No Onion & Garlic</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Daily Delivery Address *</label>
              <textarea
                required
                rows={2}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Flat/House, Building, Landmark, Locality"
                className="w-full p-2.5 rounded-xl border border-stone-300"
              />
            </div>

            {plan.pauseRules && (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-stone-700">
                <span className="font-bold text-amber-900 block mb-0.5">Pause Policy:</span>
                <p>{plan.pauseRules}</p>
              </div>
            )}

            <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-stone-400 block font-bold uppercase">Plan Total</span>
                <span className="text-2xl font-black text-stone-900">
                  {formatCurrency(plan.priceMinor)}
                </span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-xs disabled:opacity-50"
              >
                {loading ? "Activating..." : "Confirm Subscription"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
