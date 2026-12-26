import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

const DEV_FALLBACK_JWT_SECRET = "tiffin-finder-local-dev-jwt-secret-change-in-production";
const COOKIE_NAME = "tf_session";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set to a random string of at least 32 characters in production.");
  }
  return secret || DEV_FALLBACK_JWT_SECRET;
}

export interface TokenPayload {
  userId: string;
  email: string;
  role: "CUSTOMER" | "PROVIDER" | "ADMIN";
  name: string;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as TokenPayload;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Gets authenticated user session from Next.js server context.
 */
export async function getSessionUser() {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const decoded = verifyToken(token);
    if (!decoded) return null;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        customerProfile: {
          select: { id: true, preferredCity: true, preferredLocality: true },
        },
        providerProfile: {
          select: { id: true, businessName: true, slug: true, status: true, verifiedBadge: true },
        },
      },
    });

    if (!user || !user.isActive) return null;
    return user;
  } catch (err: any) {
    if (err?.digest !== "DYNAMIC_SERVER_USAGE") {
      console.error("getSessionUser error:", err);
    }
    return null;
  }
}

/**
 * Enforces role authorization on server-side.
 */
export async function requireAuth(allowedRoles?: string[]) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new Error("FORBIDDEN");
  }

  return user;
}

export { COOKIE_NAME };
