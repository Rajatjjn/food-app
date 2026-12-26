"use client";

import React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-stone-50 px-4 font-sans">
        <div className="max-w-md w-full bg-white rounded-3xl border border-stone-200 p-8 text-center space-y-4">
          <h2 className="text-xl font-extrabold text-stone-900">Application Error</h2>
          <p className="text-sm text-stone-600">
            Something unexpected happened. Please reload the page to continue.
          </p>
          {error?.digest && (
            <p className="text-xs font-mono text-stone-400">Ref: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold"
          >
            Reload App
          </button>
        </div>
      </body>
    </html>
  );
}
