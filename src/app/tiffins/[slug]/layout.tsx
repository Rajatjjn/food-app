import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const provider = await prisma.providerProfile.findUnique({
      where: { slug: params.slug },
      select: {
        businessName: true,
        description: true,
        city: true,
        locality: true,
        coverImage: true,
        profileImage: true,
        isVegetarianOnly: true,
        status: true,
      },
    });

    if (!provider || provider.status !== "APPROVED") {
      return {
        title: "Kitchen Not Found | Tiffin Finder",
        description: "Explore verified daily home-style tiffin services across India.",
      };
    }

    const vegTag = provider.isVegetarianOnly ? "Pure Veg " : "";
    const title = `${provider.businessName} — ${vegTag}Tiffin Service in ${provider.locality}, ${provider.city} | Tiffin Finder`;
    const description =
      provider.description.trim().slice(0, 155) ||
      `Daily home-style lunch & dinner tiffin service by ${provider.businessName} in ${provider.locality}, ${provider.city}. View today's menu and meal plans.`;
    const previewImage = provider.coverImage || provider.profileImage || undefined;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "website",
        locale: "en_IN",
        siteName: "Tiffin Finder",
        ...(previewImage ? { images: [{ url: previewImage, alt: provider.businessName }] } : {}),
      },
      twitter: {
        card: previewImage ? "summary_large_image" : "summary",
        title,
        description,
        ...(previewImage ? { images: [previewImage] } : {}),
      },
    };
  } catch {
    return {
      title: "Tiffin Service | Tiffin Finder",
      description: "Explore verified daily home-style tiffin services across India.",
    };
  }
}

export default function TiffinDetailLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
