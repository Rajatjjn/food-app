import { Suspense } from "react";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { HomeContent } from "./home-content";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams?: { preview?: string };
}) {
  const user = await getSessionUser();

  // If Super Admin accesses root '/', redirect directly to Super Admin Console
  if (user?.role === "ADMIN" && searchParams?.preview !== "true") {
    redirect("/admin");
  }

  // If Kitchen Provider accesses root '/', redirect directly to Provider Dashboard
  if (user?.role === "PROVIDER" && searchParams?.preview !== "true") {
    redirect("/provider");
  }

  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-stone-400">
          Loading home page...
        </div>
      }
    >
      <HomeContent isPreview={searchParams?.preview === "true"} userRole={user?.role} />
    </Suspense>
  );
}
