"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PasswordInput } from "@/components/password-input";
import { ChefHat, CheckCircle2, AlertCircle, ArrowRight, ArrowLeft, ShieldCheck, User, Lock, Mail, Phone } from "lucide-react";

export default function ProviderOnboardingPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  // Step 1: Account Fields (used if not logged in)
  const [accountName, setAccountName] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [accountPassword, setAccountPassword] = useState("");

  // Step 2: Business Profile
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("HOME_COOK");
  const [description, setDescription] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");

  // Step 3: Location (Dynamic)
  const [citiesData, setCitiesData] = useState<Record<string, Array<{ id: string; locality: string; pincode: string }>>>({});
  const [cityNames, setCityNames] = useState<string[]>(["Pune", "Bengaluru", "Surat"]);
  const [city, setCity] = useState("Pune");
  const [isCustomCity, setIsCustomCity] = useState(false);
  const [locality, setLocality] = useState("Kothrud");
  const [isCustomLocality, setIsCustomLocality] = useState(false);
  const [pincode, setPincode] = useState("411038");
  const [fullAddress, setFullAddress] = useState("");
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState(5.0);

  // Step 4: Food & Schedule
  const [isVegetarianOnly, setIsVegetarianOnly] = useState(true);
  const [dietaryCategories, setDietaryCategories] = useState<string[]>(["VEG"]);
  const [operatesLunch, setOperatesLunch] = useState(true);
  const [operatesDinner, setOperatesDinner] = useState(true);
  const [lunchCutoffTime, setLunchCutoffTime] = useState("10:30");
  const [dinnerCutoffTime, setDinnerCutoffTime] = useState("18:30");

  useEffect(() => {
    checkAuthSession();
    fetchLocations();
  }, []);

  const fetchLocations = async () => {
    try {
      const res = await fetch("/api/locations");
      const data = await res.json();
      if (data.cities && data.cityNames && data.cityNames.length > 0) {
        setCitiesData(data.cities);
        setCityNames(data.cityNames);
        if (!data.cityNames.includes(city)) {
          setCity(data.cityNames[0]);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const checkAuthSession = async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      if (data.user) {
        setCurrentUser(data.user);
        setAccountName(data.user.name || "");
        setAccountEmail(data.user.email || "");
        setContactPhone(data.user.phone || "");
        setWhatsappNumber(data.user.phone || "");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setCheckingAuth(false);
    }
  };

  const handleNext = () => {
    setError("");

    // If not logged in, Step 1 is Account
    if (!currentUser && step === 1) {
      if (!accountName || accountName.length < 2) {
        setError("Please enter your chef/owner full name");
        return;
      }
      if (!accountEmail || !accountEmail.includes("@")) {
        setError("Please enter a valid email address");
        return;
      }
      if (!accountPassword || accountPassword.length < 6) {
        setError("Password must be at least 6 characters");
        return;
      }
    }

    // Business Profile Validation (Step 1 if logged in, Step 2 if guest)
    const isProfileStep = currentUser ? step === 1 : step === 2;
    if (isProfileStep) {
      if (!businessName || businessName.length < 3) {
        setError("Please enter a valid business/kitchen name (min 3 characters)");
        return;
      }
      if (!description || description.length < 20) {
        setError("Please provide a description of at least 20 characters explaining your home-cooked meals");
        return;
      }
      if (!contactPhone || !whatsappNumber) {
        setError("Both contact phone and WhatsApp number are required");
        return;
      }
    }

    // Location Validation (Step 2 if logged in, Step 3 if guest)
    const isLocationStep = currentUser ? step === 2 : step === 3;
    if (isLocationStep) {
      if (!city || !locality || !pincode) {
        setError("City, locality, and pincode are required");
        return;
      }
    }

    setStep((prev) => prev + 1);
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError("");
    try {
      const payload: any = {
        businessName,
        businessType,
        description,
        contactPhone,
        whatsappNumber,
        city,
        locality,
        pincode,
        fullAddress,
        deliveryRadiusKm: Number(deliveryRadiusKm),
        isVegetarianOnly,
        dietaryCategories,
        operatesLunch,
        operatesDinner,
        lunchCutoffTime,
        dinnerCutoffTime,
      };

      if (!currentUser) {
        payload.accountName = accountName;
        payload.accountEmail = accountEmail;
        payload.accountPassword = accountPassword;
      }

      const res = await fetch("/api/provider/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit onboarding");
      }

      setSubmitted(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const totalSteps = currentUser ? 4 : 5;

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      {/* Wizard Header */}
      <div className="text-center space-y-2 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto border border-brand-200">
          <ChefHat className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight">
          List Your Kitchen on Tiffin Finder
        </h1>
        <p className="text-xs text-stone-500">
          Step {step} of {totalSteps} • Fast registration for home cooks and meal businesses
        </p>
      </div>

      {submitted ? (
        <div className="p-8 rounded-3xl bg-white border border-stone-200 shadow-card text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-extrabold text-stone-900">Application Submitted!</h2>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed max-w-md mx-auto">
            Your kitchen application for <strong>{businessName}</strong> has been received with status{" "}
            <span className="font-bold text-amber-700">PENDING VERIFICATION</span>.
          </p>
          <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs text-stone-600 text-left space-y-2">
            <div className="flex items-center gap-2 text-stone-800 font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Next Steps:</span>
            </div>
            <p>1. Our local city team reviews your kitchen location and contact numbers.</p>
            <p>2. You can access your Provider Dashboard right now to prepare your daily menus.</p>
            <p>3. Once approved, your listing becomes publicly discoverable in {locality}, {city}.</p>
          </div>
          <button
            onClick={() => router.push("/provider")}
            className="w-full py-3 rounded-xl bg-stone-900 text-white font-bold text-xs hover:bg-stone-800 transition-colors"
          >
            Go to Provider Dashboard
          </button>
        </div>
      ) : (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-card space-y-6">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* IF NOT LOGGED IN: STEP 1 IS ACCOUNT SETUP */}
          {!currentUser && step === 1 && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-stone-100">
                <h3 className="font-bold text-sm text-stone-900">1. Account Details</h3>
                <Link href="/login" className="text-brand-600 font-semibold hover:underline">
                  Already have an account? Sign in
                </Link>
              </div>

              <div>
                <label className="block font-semibold mb-1">Chef / Owner Full Name *</label>
                <input
                  type="text"
                  required
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="e.g. Mukesh Sharma"
                  className="w-full p-2.5 rounded-xl border border-stone-300 focus:outline-none focus:border-brand-500 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full p-2.5 rounded-xl border border-stone-300 focus:outline-none focus:border-brand-500 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Create Password (min 6 characters) *</label>
                <PasswordInput
                  required
                  minLength={6}
                  value={accountPassword}
                  onChange={(e) => setAccountPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="w-full p-2.5 rounded-xl border border-stone-300 focus:outline-none focus:border-brand-500 font-medium"
                />
              </div>
            </div>
          )}

          {/* BUSINESS PROFILE (Step 1 if logged in, Step 2 if guest) */}
          {((currentUser && step === 1) || (!currentUser && step === 2)) && (
            <div className="space-y-4 text-xs">
              <h3 className="font-bold text-sm text-stone-900 pb-2 border-b border-stone-100">
                {currentUser ? "1" : "2"}. Kitchen Profile & Contact
              </h3>

              {currentUser && (
                <div className="p-2.5 bg-amber-50/70 rounded-xl border border-amber-200/60 text-stone-700 flex items-center justify-between">
                  <span>Logged in as: <strong>{currentUser.name}</strong> ({currentUser.email})</span>
                  <span className="text-[10px] uppercase font-bold text-amber-800">Verified Session</span>
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1">Business / Kitchen Name *</label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Mukesh Bhai Ka Khana"
                  className="w-full p-2.5 rounded-xl border border-stone-300 focus:outline-none focus:border-brand-500 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Business Type</label>
                <select
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-stone-300 bg-white"
                >
                  <option value="HOME_COOK">Independent Home Cook (Single Chef)</option>
                  <option value="SMALL_TIFFIN">Small Tiffin Business (Family Run)</option>
                  <option value="MEAL_PROVIDER">Commercial Meal Provider / Caterer</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Description & Specialties * (min 20 chars)</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your cooking style, cold-pressed oil, soft rotis, Maharashtrian / North Indian specials..."
                  className="w-full p-2.5 rounded-xl border border-stone-300 focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                <div>
                  <label className="block font-semibold mb-1">WhatsApp Number *</label>
                  <input
                    type="tel"
                    required
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="WhatsApp number"
                    className="w-full p-2.5 rounded-xl border border-stone-300"
                  />
                </div>
              </div>
            </div>
          )}

          {/* LOCATION & SERVICE AREAS (Step 2 if logged in, Step 3 if guest) */}
          {((currentUser && step === 2) || (!currentUser && step === 3)) && (
            <div className="space-y-4 text-xs">
              <h3 className="font-bold text-sm text-stone-900 pb-2 border-b border-stone-100">
                {currentUser ? "2" : "3"}. Location & Service Radius
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-stone-700">City *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomCity(!isCustomCity);
                        if (!isCustomCity) setCity("");
                        else setCity(cityNames[0] || "Pune");
                      }}
                      className="text-[11px] text-brand-600 font-semibold hover:underline"
                    >
                      {isCustomCity ? "Choose existing city" : "+ Add new city"}
                    </button>
                  </div>

                  {isCustomCity ? (
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Enter new city name (e.g. Mumbai)"
                      className="w-full p-2.5 rounded-xl border border-brand-400 bg-brand-50/30 focus:outline-none focus:border-brand-500 font-medium"
                    />
                  ) : (
                    <select
                      value={city}
                      onChange={(e) => {
                        const newCity = e.target.value;
                        setCity(newCity);
                        setIsCustomLocality(false);
                        const areas = citiesData[newCity];
                        if (areas && areas.length > 0) {
                          setLocality(areas[0].locality);
                          setPincode(areas[0].pincode);
                        } else {
                          setLocality("");
                          setPincode("");
                        }
                      }}
                      className="w-full p-2.5 rounded-xl border border-stone-300 bg-white"
                    >
                      {cityNames.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-stone-700">Locality / Area *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomLocality(!isCustomLocality);
                        if (!isCustomLocality) setLocality("");
                        else {
                          const areas = citiesData[city];
                          if (areas && areas.length > 0) {
                            setLocality(areas[0].locality);
                            setPincode(areas[0].pincode);
                          }
                        }
                      }}
                      className="text-[11px] text-brand-600 font-semibold hover:underline"
                    >
                      {isCustomLocality ? "Choose from list" : "+ Add custom area"}
                    </button>
                  </div>

                  {isCustomLocality || isCustomCity || !citiesData[city] || citiesData[city].length === 0 ? (
                    <input
                      type="text"
                      required
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                      placeholder="Enter area / neighbourhood name"
                      className="w-full p-2.5 rounded-xl border border-brand-400 bg-brand-50/30 focus:outline-none focus:border-brand-500 font-medium"
                    />
                  ) : (
                    <select
                      value={locality}
                      onChange={(e) => {
                        const selectedName = e.target.value;
                        setLocality(selectedName);
                        const area = citiesData[city]?.find((a) => a.locality === selectedName);
                        if (area) {
                          setPincode(area.pincode);
                        }
                      }}
                      className="w-full p-2.5 rounded-xl border border-stone-300 bg-white"
                    >
                      {(citiesData[city] || []).map((a) => (
                        <option key={a.id} value={a.locality}>
                          {a.locality} ({a.pincode})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Pincode *</label>
                  <input
                    type="text"
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="e.g. 411038"
                    className="w-full p-2.5 rounded-xl border border-stone-300 font-medium"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Delivery Radius (km)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="20"
                    value={deliveryRadiusKm}
                    onChange={(e) => setDeliveryRadiusKm(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-stone-300 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Kitchen Address (Private — not shown publicly)</label>
                <input
                  type="text"
                  value={fullAddress}
                  onChange={(e) => setFullAddress(e.target.value)}
                  placeholder="Flat/House, Landmark, Street"
                  className="w-full p-2.5 rounded-xl border border-stone-300"
                />
              </div>
            </div>
          )}

          {/* FOOD & OPERATING SCHEDULE (Step 3 if logged in, Step 4 if guest) */}
          {((currentUser && step === 3) || (!currentUser && step === 4)) && (
            <div className="space-y-4 text-xs">
              <h3 className="font-bold text-sm text-stone-900 pb-2 border-b border-stone-100">
                {currentUser ? "3" : "4"}. Dietary & Meal Timings
              </h3>

              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isVegetarianOnly}
                    onChange={(e) => setIsVegetarianOnly(e.target.checked)}
                    className="w-4 h-4 accent-brand-600 rounded"
                  />
                  <span className="font-semibold text-stone-800">This is a 100% Pure Vegetarian Kitchen</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block font-semibold mb-1">Lunch Cutoff Time</label>
                  <input
                    type="time"
                    value={lunchCutoffTime}
                    onChange={(e) => setLunchCutoffTime(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Dinner Cutoff Time</label>
                  <input
                    type="time"
                    value={dinnerCutoffTime}
                    onChange={(e) => setDinnerCutoffTime(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300"
                  />
                </div>
              </div>
            </div>
          )}

          {/* REVIEW & SUBMISSION (Step 4 if logged in, Step 5 if guest) */}
          {step === totalSteps && (
            <div className="space-y-4 text-xs">
              <h3 className="font-bold text-sm text-stone-900 pb-2 border-b border-stone-100">
                {totalSteps}. Review & Confirmation
              </h3>

              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                {!currentUser && (
                  <div className="flex justify-between pb-1 border-b border-stone-200">
                    <span className="text-stone-500">Account:</span>
                    <span className="font-bold text-stone-900">{accountName} ({accountEmail})</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-stone-500">Kitchen Name:</span>
                  <span className="font-bold text-stone-900">{businessName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Locality:</span>
                  <span className="font-bold text-stone-900">{locality}, {city} ({pincode})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Contact:</span>
                  <span className="font-bold text-stone-900">{contactPhone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">WhatsApp:</span>
                  <span className="font-bold text-stone-900">{whatsappNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Type:</span>
                  <span className="font-bold text-stone-900">{isVegetarianOnly ? "Pure Veg" : "Veg & Non-Veg"}</span>
                </div>
              </div>

              <p className="text-stone-500 text-[11px] leading-relaxed">
                By submitting your application, you agree to adhere to Tiffin Finder food safety guidelines, accurate daily menu updates, and prompt delivery commitments.
              </p>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="pt-4 flex justify-between gap-4 border-t border-stone-100">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="px-4 py-2.5 rounded-xl border border-stone-300 font-semibold text-stone-700 text-xs flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Previous
              </button>
            ) : <div />}

            {step < totalSteps ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs flex items-center gap-1.5"
              >
                Next Step
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={handleSubmit}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
              >
                {loading ? "Submitting..." : "Submit Application"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
