import { NextResponse } from "next/server";
import crypto from "crypto";

/**
 * Maps standard auth/authorization error messages thrown by requireAuth()
 * to consistent HTTP 401/403 JSON responses. Returns null for unrelated errors.
 */
export function handleAuthError(error: unknown): NextResponse | null {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHORIZED") {
    return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  }
  if (message === "FORBIDDEN") {
    return NextResponse.json({ error: "You do not have permission to perform this action." }, { status: 403 });
  }
  return null;
}

/**
 * Generates a collision-resistant human-readable reference number.
 * Example: generateRefNo("ORD") -> "ORD-2026-A3F9C10B"
 */
export function generateRefNo(prefix: string, includeYear = true): string {
  const token = crypto.randomBytes(4).toString("hex").toUpperCase();
  if (includeYear) {
    return `${prefix}-${new Date().getFullYear()}-${token}`;
  }
  return `${prefix}-${token}`;
}

/**
 * Validates that a URL is safe for images/links (https:// or same-origin relative /).
 */
export function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Normalizes a phone number to digits only (last 10 digits for Indian numbers when longer).
 */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/**
 * Checks if a YYYY-MM-DD date string represents a valid calendar date.
 */
export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Safely parses positive integer pagination parameters with a server max cap.
 */
export function parsePagination(searchParams: URLSearchParams, defaultLimit = 50, maxLimit = 100) {
  const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const rawLimit = Number.parseInt(searchParams.get("limit") || String(defaultLimit), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : defaultLimit;
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}
