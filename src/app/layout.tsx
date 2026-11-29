import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import "./globals.css";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { CityProvider } from "@/lib/city-context";

export const metadata: Metadata = {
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
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = cookies();
  const savedCity = cookieStore.get("tf_city")?.value;
  const initialCity = savedCity ? decodeURIComponent(savedCity) : "Pune";

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans selection:bg-brand-500 selection:text-white">
        <Suspense fallback={null}>
          <CityProvider initialCity={initialCity}>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
          </CityProvider>
        </Suspense>
      </body>
    </html>
  );
}
