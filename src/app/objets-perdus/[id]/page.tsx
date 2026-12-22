import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, PackageSearch } from "lucide-react";
import {
  fetchServerLostFoundById,
  resolveAbsoluteImageUrl,
} from "@/lib/server-api";
import { getSiteUrl } from "@/lib/site-url";
import { LostFoundDetailClient } from "./LostFoundDetailClient";
import { ReturnedItemNotice } from "./ReturnedItemNotice";
import { isLostFoundReturned } from "@/lib/lost-found-privacy";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

function buildDescription(item: {
  eventTitle: string;
  locationHint?: string | null;
  description?: string | null;
  type: "lost" | "found";
}): string {
  const parts: string[] = [item.eventTitle];
  if (item.locationHint) parts.push(item.locationHint);
  if (item.description) {
    const clean = item.description.replace(/\s+/g, " ").trim();
    if (clean) parts.push(clean);
  }
  const combined = parts.join(" · ");
  if (combined.length <= 180) return combined;
  return combined.slice(0, 177).trimEnd() + "…";
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const numericId = Number(id);
  const item = await fetchServerLostFoundById(numericId);

  if (!item) {
    return {
      title: "Annonce introuvable — Objets perdus GDG Lomé",
      description:
        "Cette annonce d'objet perdu ou retrouvé est introuvable ou n'est plus publiée sur GDG Lomé.",
    };
  }

  if (isLostFoundReturned(item.status)) {
    // Objet restitué : aucune photo ni détail dans les métadonnées, et pas d'indexation.
    const returnedTitle = `Objet restitué — ${item.itemTitle} — GDG Lomé`;
    const returnedDescription =
      "Cet objet a déjà été restitué à son propriétaire. Par mesure de confidentialité, les photos et les détails ne sont plus consultables publiquement.";
    return {
      title: returnedTitle,
      description: returnedDescription,
      robots: { index: false, follow: false },
      alternates: { canonical: `${getSiteUrl()}/objets-perdus/${item.id}` },
      openGraph: {
        title: returnedTitle,
        description: returnedDescription,
        url: `${getSiteUrl()}/objets-perdus/${item.id}`,
        type: "article",
        locale: "fr_FR",
        siteName: "GDG Lomé",
        images: [{ url: `${getSiteUrl()}/og-hero.jpg`, alt: "GDG Lomé" }],
      },
      twitter: {
        card: "summary",
        title: returnedTitle,
        description: returnedDescription,
      },
    };
  }

  const prefix = item.type === "found" ? "[Objet trouvé]" : "[Objet perdu]";
  const title = `${prefix} ${item.itemTitle} — GDG Lomé`;
  const description = buildDescription(item);
  const ogImageUrl = resolveAbsoluteImageUrl(item.images[0]);
  const canonicalUrl = `${getSiteUrl()}/objets-perdus/${item.id}`;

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
      type: "article",
      locale: "fr_FR",
      siteName: "GDG Lomé",
      images: [
        {
          url: ogImageUrl,
          alt: item.itemTitle,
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

export default async function LostFoundDetailPage({ params }: PageProps) {
  const { id } = await params;
  const numericId = Number(id);
  const item = await fetchServerLostFoundById(numericId);

  if (!item) {
    return (
      <div className="apf-container py-20 text-center">
        <div className="mx-auto max-w-md rounded-3xl border border-[var(--border)] bg-white dark:bg-[#161922] p-8 space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F8FAFC] dark:bg-[#1E2230] text-[#94A3B8]">
            <PackageSearch className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#111827] dark:text-white">
            Annonce introuvable
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
            Cette annonce d&apos;objet perdu ou retrouvé n&apos;existe pas ou a été retirée par l&apos;équipe GDG Lomé.
          </p>
          <div className="pt-2">
            <Link
              href="/objets-perdus"
              className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#3367D6]"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour aux objets perdus
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isLostFoundReturned(item.status)) {
    return (
      <ReturnedItemNotice
        item={{
          itemTitle: item.itemTitle,
          eventTitle: item.eventTitle,
          type: item.type,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        }}
      />
    );
  }

  return <LostFoundDetailClient item={item} />;
}
