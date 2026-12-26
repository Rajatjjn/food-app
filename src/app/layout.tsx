import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import "./globals.css";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { CityProvider } from "@/lib/city-context";
import { UIFeedbackProvider } from "@/components/ui-feedback";

const DEFAULT_CITY = process.env.NEXT_PUBLIC_DEFAULT_CITY || "Surat";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://tiffin-finder-in.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: "Tiffin Finder — Find Your Everyday Home-Style Food Across India",
  description:
    "Discover affordable, reliable, home-style daily tiffin services, thalis, and meal plans for students and working professionals in Surat, Pune, Bengaluru, Mumbai, Ahmedabad, and across India.",
  keywords: [
    "tiffin service",
    "home cooked food",
    "daily thali",
    "surat tiffins",
    "pune tiffins",
    "bengaluru tiffin",
    "mumbai tiffins",
    "jain tiffin",
    "gujarati tiffin",
    "veg meal subscription",
  ],
  openGraph: {
    title: "Tiffin Finder — Home-Style Daily Tiffin Services Across India",
    description:
      "Discover verified daily lunch & dinner tiffin services, compare transparent meal plans, and order trial meals directly.",
    type: "website",
    locale: "en_IN",
    siteName: "Tiffin Finder",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tiffin Finder — Home-Style Daily Tiffin Services",
    description:
      "Discover verified daily lunch & dinner tiffin services across India.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = cookies();
  const savedCity = cookieStore.get("tf_city")?.value;
  const initialCity = savedCity ? decodeURIComponent(savedCity) : DEFAULT_CITY;

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans selection:bg-brand-500 selection:text-white">
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-500 text-sm">
              Loading Tiffin Finder...
            </div>
          }
        >
          <CityProvider initialCity={initialCity}>
            <UIFeedbackProvider>
              <Navbar />
              <main className="flex-1">{children}</main>
              <Footer />
            </UIFeedbackProvider>
          </CityProvider>
        </Suspense>
      </body>
    </html>
  );
}
