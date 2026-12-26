"use client";

import React from "react";
import Link from "next/link";
import { UtensilsCrossed, ArrowLeft, LifeBuoy } from "lucide-react";

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-[70vh] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-amber-500 flex items-center justify-center text-white mx-auto shadow-md">
          <UtensilsCrossed className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-extrabold text-stone-900 tracking-tight">Reset your password</h2>
        <p className="text-xs text-stone-500">Account recovery assistance</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-subtle rounded-3xl border border-stone-200 sm:px-10 space-y-5 text-center">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-brand-600 flex items-center justify-center mx-auto border border-amber-200">
            <LifeBuoy className="w-6 h-6" />
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            Automated email password resets are coming soon. In the meantime, please contact our support team with your registered email address and we&apos;ll help you regain access promptly.
          </p>
          <Link
            href="/contact"
            className="block w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm transition-all"
          >
            Contact Support
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 pt-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
