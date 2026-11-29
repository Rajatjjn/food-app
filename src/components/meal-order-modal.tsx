"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Sparkles,
  ShoppingBag,
  CheckCircle2,
  Clock,
  MapPin,
  AlertCircle,
  ChefHat,
  Utensils,
  Plus,
  Minus,
  Info,
} from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { buildWhatsAppLink } from "@/lib/whatsapp";

interface MealOrderModalProps {
  provider: {
    id: string;
    businessName: string;
    locality: string;
    city: string;
    deliveryFeeMinor?: number;
    deliveryRadiusKm?: number;
    lunchDeliveryWindow?: string;
    dinnerDeliveryWindow?: string;
    contactPhone?: string;
    whatsappNumber?: string;
  };
  menu: {
    id: string;
    title: string;
    mealType: string;
    priceMinor: number;
    cutoffTime?: string;
    deliveryWindow?: string;
    allergenNotes?: string;
    customerNotes?: string;
    items: Array<{
      id: string;
      name: string;
      description?: string | null;
      category: string;
      isAvailable: boolean;
      isVegetarian: boolean;
    }>;
  };
  isOpen: boolean;
  onClose: () => void;
  currentUser?: any;
}

export function MealOrderModal({
  provider,
  menu,
  isOpen,
  onClose,
  currentUser,
}: MealOrderModalProps) {
  const router = useRouter();

  // Selected dish items
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [dietaryPreference, setDietaryPreference] = useState("REGULAR");
  const [deliveryMethod, setDeliveryMethod] = useState<"DIRECT_DELIVERY" | "PICKUP">("DIRECT_DELIVERY");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryLocality, setDeliveryLocality] = useState(provider.locality);
  const [customerName, setCustomerName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successOrder, setSuccessOrder] = useState<any>(null);

  // Initialize all available items as selected on open
  useEffect(() => {
    if (menu && menu.items) {
      setSelectedItemIds(menu.items.filter((it) => it.isAvailable).map((it) => it.id));
    }
    if (currentUser) {
      setCustomerName(currentUser.name || "");
      setContactPhone(currentUser.phone || "");
      if (currentUser.customerProfile) {
        setDeliveryLocality(currentUser.customerProfile.preferredLocality || provider.locality);
      }
    }
  }, [menu, currentUser, isOpen]);

  if (!isOpen) return null;

  const toggleItem = (itemId: string) => {
    if (selectedItemIds.includes(itemId)) {
      if (selectedItemIds.length === 1) {
        alert("Please select at least one dish in your meal.");
        return;
      }
      setSelectedItemIds(selectedItemIds.filter((id) => id !== itemId));
    } else {
      setSelectedItemIds([...selectedItemIds, itemId]);
    }
  };

  const deliveryFee = deliveryMethod === "DIRECT_DELIVERY" ? provider.deliveryFeeMinor || 0 : 0;
  const subtotal = menu.priceMinor * quantity;
  const grandTotal = subtotal + deliveryFee;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (selectedItemIds.length === 0) {
      setError("Please select at least one item from the menu.");
      setLoading(false);
      return;
    }

    if (deliveryMethod === "DIRECT_DELIVERY" && !deliveryAddress.trim()) {
      setError("Please enter your delivery address.");
      setLoading(false);
      return;
    }

    try {
      const selectedDishObjects = menu.items.filter((it) => selectedItemIds.includes(it.id));

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: provider.id,
          menuId: menu.id,
          mealType: menu.mealType,
          quantity,
          customerName,
          contactPhone,
          deliveryDate: new Date().toISOString().split("T")[0],
          deliveryMethod,
          deliveryAddress: deliveryMethod === "DIRECT_DELIVERY" ? deliveryAddress : "Self Pickup at Kitchen",
          deliveryLocality,
          deliveryTimeWindow: menu.deliveryWindow || (menu.mealType === "LUNCH" ? provider.lunchDeliveryWindow : provider.dinnerDeliveryWindow),
          dietaryPreference,
          specialInstructions,
          selectedItems: selectedDishObjects.map((it) => ({
            name: it.name,
            category: it.category,
            quantity: 1,
            unitPriceMinor: Math.round(menu.priceMinor / selectedDishObjects.length),
          })),
          totalAmountMinor: grandTotal,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to place order");
      }

      setSuccessOrder(data.order);
    } catch (err: any) {
      setError(err.message || "Failed to submit order");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-floating border border-stone-200 relative max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {successOrder ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-black text-stone-900 tracking-tight">
              Order Placed Successfully!
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 max-w-md mx-auto">
              Your order has been sent to <strong>{provider.businessName}</strong>. The kitchen has received your dish preferences.
            </p>

            <div className="p-4 bg-amber-50/80 rounded-2xl border border-amber-200 text-xs text-left space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-stone-500 font-sans">Order Number:</span>
                <strong className="text-stone-900">{successOrder.orderNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 font-sans">Meal:</span>
                <span className="font-sans font-bold text-stone-900">{menu.title} ({quantity}x)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 font-sans">Preferences:</span>
                <span className="font-sans font-semibold text-brand-700">{dietaryPreference.replace("_", " ")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 font-sans">Total Amount:</span>
                <strong className="text-stone-900">{formatCurrency(successOrder.totalAmountMinor)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 font-sans">Status:</span>
                <span className="font-sans font-bold text-amber-800">PENDING KITCHEN ACCEPTANCE</span>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                onClick={() => {
                  onClose();
                  router.push("/customer?tab=ORDERS");
                }}
                className="flex-1 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-xs transition-colors"
              >
                Track in My Orders
              </button>
              {provider.whatsappNumber && (
                <a
                  href={buildWhatsAppLink(
                    provider.whatsappNumber,
                    provider.businessName,
                    "ORDER_QUERY"
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs text-center transition-colors"
                >
                  WhatsApp Kitchen
                </a>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitOrder} className="space-y-6 text-xs">
            {/* Header */}
            <div className="border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded bg-brand-50 text-brand-800 border border-brand-200">
                  {menu.mealType} Special
                </span>
                <span className="text-[10px] text-stone-400 font-semibold">
                  {provider.businessName} • {provider.locality}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
                Customize & Order Today's Meal
              </h2>
              <p className="text-stone-500 text-xs mt-0.5">{menu.title}</p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* 1. Item Selection Checklist */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-stone-900 text-xs">
                  Included Dishes (Check items to include in your meal):
                </label>
                <span className="text-[10px] text-stone-400 font-semibold">
                  {selectedItemIds.length} of {menu.items.length} selected
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                {menu.items.map((item) => {
                  const isChecked = selectedItemIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                        isChecked
                          ? "bg-amber-50/60 border-amber-300 text-stone-900 shadow-2xs"
                          : "bg-stone-50/70 border-stone-200 text-stone-400 opacity-60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleItem(item.id)}
                        disabled={!item.isAvailable}
                        className="mt-0.5 w-4 h-4 accent-brand-600 rounded"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-xs truncate">{item.name}</div>
                        {item.description && (
                          <div className="text-[10px] text-stone-500 truncate">{item.description}</div>
                        )}
                        <span className="text-[9px] uppercase font-bold text-stone-400 block mt-0.5">
                          {item.category}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 2. Quantity & Dietary Preferences */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-stone-100">
              {/* Quantity */}
              <div>
                <label className="block font-bold text-stone-800 mb-1.5">Quantity (Tiffins)</label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center justify-center font-bold text-stone-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-base font-extrabold text-stone-900 w-6 text-center">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.min(10, quantity + 1))}
                    className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center justify-center font-bold text-stone-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] text-stone-500 font-medium">
                    ({formatCurrency(menu.priceMinor)} each)
                  </span>
                </div>
              </div>

              {/* Dietary Customization */}
              <div>
                <label className="block font-bold text-stone-800 mb-1.5">Dietary & Spice Customization</label>
                <select
                  value={dietaryPreference}
                  onChange={(e) => setDietaryPreference(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-stone-300 bg-stone-50 font-semibold text-stone-800 focus:outline-none focus:border-brand-500"
                >
                  <option value="REGULAR">Regular Homestyle (Standard Spices)</option>
                  <option value="LESS_SPICY">Mild (Less Chili & Low Oil)</option>
                  <option value="JAIN">Strict Jain (No Onion, Garlic or Root Veg)</option>
                  <option value="NO_ONION_GARLIC">No Onion & Garlic</option>
                  <option value="EXTRA_SPICY">Spicy / Kolhapuri Style</option>
                  <option value="DIABETIC_FRIENDLY">Diabetic Friendly (Low Salt/Oil)</option>
                </select>
              </div>
            </div>

            {/* 3. Delivery Method & Address */}
            <div className="space-y-3 pt-2 border-t border-stone-100">
              <div className="flex items-center gap-4">
                <label className="font-bold text-stone-800">Order Type:</label>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod("DIRECT_DELIVERY")}
                    className={`px-3 py-1.5 rounded-xl border font-bold transition-all ${
                      deliveryMethod === "DIRECT_DELIVERY"
                        ? "bg-brand-50 border-brand-500 text-brand-900 shadow-2xs"
                        : "border-stone-200 text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    🛵 Home / Office Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod("PICKUP")}
                    className={`px-3 py-1.5 rounded-xl border font-bold transition-all ${
                      deliveryMethod === "PICKUP"
                        ? "bg-brand-50 border-brand-500 text-brand-900 shadow-2xs"
                        : "border-stone-200 text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    🥡 Self Pickup
                  </button>
                </div>
              </div>

              {deliveryMethod === "DIRECT_DELIVERY" && (
                <div className="space-y-2">
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Delivery Address * (House/Flat No, Apartment, Landmark)
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="e.g. Flat 302, Rohan Heights, Dahanukar Colony, Kothrud"
                      className="w-full p-2.5 rounded-xl border border-stone-300 focus:outline-none focus:border-brand-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 4. Contact Details & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-stone-100">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Your Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full p-2.5 rounded-xl border border-stone-300 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Mobile Phone (For Delivery Coordination) *</label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full p-2.5 rounded-xl border border-stone-300 font-medium"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-stone-700 mb-1">Special Cooking or Delivery Instructions</label>
                <input
                  type="text"
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="e.g. Please send extra green chilies & salad, call before reaching gate"
                  className="w-full p-2.5 rounded-xl border border-stone-300 font-medium"
                />
              </div>
            </div>

            {/* Price Breakdown & Submit */}
            <div className="pt-4 border-t border-stone-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div>
                <div className="text-[11px] text-stone-500">
                  {quantity} meal{quantity > 1 ? "s" : ""} ({formatCurrency(subtotal)}) + Delivery (
                  {deliveryFee === 0 ? "Free" : formatCurrency(deliveryFee)})
                </div>
                <div className="text-2xl font-black text-stone-900">
                  {formatCurrency(grandTotal)}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-xs shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{loading ? "Placing Order..." : "Confirm & Place Tiffin Order"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
