import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://tiffin-finder-in.vercel.app";
  const routes = [
    "",
    "/tiffins",
    "/how-it-works",
    "/about",
    "/contact",
    "/provider-guidelines",
    "/privacy",
    "/terms",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" || route === "/tiffins" ? "daily" : "monthly",
    priority: route === "" ? 1 : route === "/tiffins" ? 0.9 : 0.6,
  }));
}
