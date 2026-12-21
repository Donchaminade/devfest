import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import {
  fetchServerBoutiqueEnabled,
  fetchServerGoodieBySlug,
  resolveAbsoluteImageUrl,
} from "@/lib/server-api";
import { getGoodieSlug } from "@/lib/goodies";
import { getSiteUrl } from "@/lib/site-url";
import { BoutiqueClosed } from "@/components/BoutiqueClosed";
import { GoodieDetailClient } from "./GoodieDetailClient";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const boutiqueEnabled = await fetchServerBoutiqueEnabled();
  if (!boutiqueEnabled) {
    return {
      title: "Boutique temporairement fermée — GDG Lomé",
      description:
        "Aucun goodie n'est actuellement en vente. Revenez bientôt pour découvrir les prochaines collections des éditions GDG Lomé & DevFest.",
    };
  }

  const { slug } = await params;
  const { item } = await fetchServerGoodieBySlug(slug);

  if (!item) {
    return {
      title: "Produit introuvable — Boutique GDG Lomé",
      description:
        "Ce goodie GDG Lomé est introuvable ou n'est plus proposé dans la boutique officielle.",
    };
  }

  const priceText =
    item.onPromo && item.promoPriceLabel ? item.promoPriceLabel : item.priceLabel;
  const title = `${item.name} — Boutique GDG Lomé`;
  const rawDesc = `${priceText} · ${item.description || "Goodie officiel GDG Lomé & DevFest."}`;
  const description =
    rawDesc.length <= 180 ? rawDesc : rawDesc.slice(0, 177).trimEnd() + "…";
  const ogImageUrl = resolveAbsoluteImageUrl(item.image);
  const canonicalUrl = `${getSiteUrl()}/boutique/${getGoodieSlug(item)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
      locale: "fr_FR",
      siteName: "GDG Lomé",
      images: [
        {
          url: ogImageUrl,
          alt: item.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function GoodieDetailPage({ params }: PageProps) {
  const boutiqueEnabled = await fetchServerBoutiqueEnabled();
  if (!boutiqueEnabled) {
    return <BoutiqueClosed />;
  }

  const { slug } = await params;
  const { item, allGoodies } = await fetchServerGoodieBySlug(slug);

  if (!item) {
    return (
      <div className="apf-container py-20 text-center">
        <div className="mx-auto max-w-md rounded-3xl border border-[var(--border)] bg-white dark:bg-[#161922] p-8 space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F8FAFC] dark:bg-[#1E2230] text-[#94A3B8]">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#111827] dark:text-white">
            Produit introuvable
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
            Ce goodie n&apos;existe pas ou n&apos;est plus disponible dans la boutique officielle
            GDG Lomé.
          </p>
          <div className="pt-2">
            <Link
              href="/boutique"
              className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#3367D6]"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour à la boutique
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const relatedItems = allGoodies
    .filter((g) => g.id !== item.id)
    .slice(0, 3);

  return <GoodieDetailClient item={item} relatedItems={relatedItems} />;
}
