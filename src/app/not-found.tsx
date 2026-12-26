import Link from "next/link";
import { UtensilsCrossed, Home, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[65vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full bg-white rounded-3xl border border-stone-200 shadow-subtle p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-brand-600 flex items-center justify-center mx-auto border border-amber-200">
          <UtensilsCrossed className="w-7 h-7" />
        </div>
        <div className="text-xs font-extrabold uppercase tracking-wider text-brand-600">404 — Not Found</div>
        <h2 className="text-2xl font-extrabold text-stone-900 tracking-tight">
          Page not found
        </h2>
        <p className="text-xs text-stone-600 leading-relaxed">
          The page or kitchen listing you&apos;re looking for doesn&apos;t exist or may have moved.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            Go Home
          </Link>
          <Link
            href="/tiffins"
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            Explore Tiffins
          </Link>
        </div>
      </div>
    </div>
  );
}
