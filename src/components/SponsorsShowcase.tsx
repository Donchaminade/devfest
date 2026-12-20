"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { useSiteData } from "@/lib/store";
import type { SponsorCategoryTier, SponsorItem } from "@/lib/types";

const TIER_PRIORITY: Record<SponsorCategoryTier, number> = {
  Platine: 1,
  Or: 2,
  Argent: 3,
  Startup: 4,
  "Soutien Institutionnel": 5,
  "Partenaire Communautaire": 6,
  "Partenaire Média": 7,
};

const TIER_STYLES: Record<
  SponsorCategoryTier,
  { color: string; bg: string; border: string }
> = {
  Platine: { color: "#1E8E3E", bg: "rgba(52, 168, 83, 0.12)", border: "rgba(52, 168, 83, 0.35)" },
  Or: { color: "#B06000", bg: "rgba(249, 171, 0, 0.16)", border: "rgba(249, 171, 0, 0.4)" },
  Argent: { color: "#1967D2", bg: "rgba(66, 133, 244, 0.12)", border: "rgba(66, 133, 244, 0.35)" },
  Startup: { color: "#C5221F", bg: "rgba(234, 67, 53, 0.12)", border: "rgba(234, 67, 53, 0.32)" },
  "Soutien Institutionnel": { color: "#1967D2", bg: "rgba(66, 133, 244, 0.10)", border: "rgba(66, 133, 244, 0.28)" },
  "Partenaire Communautaire": { color: "#1E8E3E", bg: "rgba(52, 168, 83, 0.10)", border: "rgba(52, 168, 83, 0.28)" },
  "Partenaire Média": { color: "#C5221F", bg: "rgba(234, 67, 53, 0.10)", border: "rgba(234, 67, 53, 0.28)" },
};

type ShowcaseFilter = "all" | "sponsors" | "partenaires" | "medias";

function matchesFilter(tier: SponsorCategoryTier, filter: ShowcaseFilter): boolean {
  if (filter === "all") return true;
  if (filter === "sponsors") {
    return tier === "Platine" || tier === "Or" || tier === "Argent" || tier === "Startup";
  }
  if (filter === "partenaires") {
    return tier === "Partenaire Communautaire" || tier === "Soutien Institutionnel";
  }
  return tier === "Partenaire Média";
}

function sortSponsors(list: SponsorItem[]): SponsorItem[] {
  return [...list].sort((a, b) => {
    const orderDiff = (a.displayOrder ?? 999) - (b.displayOrder ?? 999);
    if (orderDiff !== 0) return orderDiff;
    const pA = TIER_PRIORITY[a.tier] ?? 99;
    const pB = TIER_PRIORITY[b.tier] ?? 99;
    if (pA !== pB) return pA - pB;
    return a.name.localeCompare(b.name, "fr");
  });
}

function SponsorLogoCard({ sponsor }: { sponsor: SponsorItem }) {
  const style = TIER_STYLES[sponsor.tier] || TIER_STYLES["Partenaire Communautaire"];

  const inner = (
    <>
      <div className="flex h-14 w-full items-center justify-center rounded-xl bg-white px-3 py-2 border border-black/[0.06]">
        <img
          src={sponsor.logoUrl}
          alt={sponsor.name}
          loading="eager"
          className="max-h-10 max-w-[130px] object-contain"
        />
      </div>
      <div className="mt-3 w-full space-y-1.5">
        <p
          className="text-xs font-bold leading-snug truncate"
          style={{ color: "var(--title)" }}
          title={sponsor.name}
        >
          {sponsor.name}
        </p>
        <div className="flex items-center justify-center gap-1.5">
          <span
            className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold leading-tight truncate max-w-full"
            style={{
              color: style.color,
              backgroundColor: style.bg,
              borderColor: style.border,
            }}
          >
            {sponsor.tier}
          </span>
          {sponsor.websiteUrl && (
            <ExternalLink
              className="h-3 w-3 shrink-0 opacity-50 transition-opacity group-hover:opacity-100"
              style={{ color: "var(--muted)" }}
            />
          )}
        </div>
      </div>
    </>
  );

  const cardClass =
    "group card-surface flex flex-col items-center justify-between rounded-2xl p-4 text-center transition-colors hover:border-[#4285F4]";

  if (sponsor.websiteUrl) {
    return (
      <a
        href={sponsor.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cardClass}
      >
        {inner}
      </a>
    );
  }

  return <div className={cardClass}>{inner}</div>;
}

export function GeneralSponsorsShowcase({
  kicker = "ILS RENDENT L'AVENTURE POSSIBLE",
  title = "Sponsors, Partenaires & Médias GDG Lomé",
  subtitle = "Toutes les entreprises, institutions, communautés et médias qui soutiennent et accompagnent GDG Lomé au fil de nos saisons et événements.",
  showCta = false,
  showCategoryCards = false,
}: {
  kicker?: string;
  title?: string;
  subtitle?: string;
  showCta?: boolean;
  showCategoryCards?: boolean;
}) {
  const { sponsors } = useSiteData();
  const [filter, setFilter] = useState<ShowcaseFilter>("all");

  const activeSponsors = useMemo(
    () => sortSponsors(sponsors.filter((s) => s.active)),
    [sponsors]
  );

  const counts = useMemo(
    () => ({
      all: activeSponsors.length,
      sponsors: activeSponsors.filter((s) => matchesFilter(s.tier, "sponsors")).length,
      partenaires: activeSponsors.filter((s) => matchesFilter(s.tier, "partenaires")).length,
      medias: activeSponsors.filter((s) => matchesFilter(s.tier, "medias")).length,
    }),
    [activeSponsors]
  );

  const visible = useMemo(
    () => activeSponsors.filter((s) => matchesFilter(s.tier, filter)),
    [activeSponsors, filter]
  );

  if (activeSponsors.length === 0) return null;

  const filterButtons: { id: ShowcaseFilter; label: string; count: number }[] = [
    { id: "all", label: "Tous", count: counts.all },
    { id: "sponsors", label: "Sponsors", count: counts.sponsors },
    { id: "partenaires", label: "Partenaires", count: counts.partenaires },
    { id: "medias", label: "Médias", count: counts.medias },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className={showCta ? "max-w-2xl" : "text-center max-w-2xl mx-auto"}>
          <span className="etiquette text-[#4285F4] font-bold">{kicker}</span>
          <h2 className="section-title mt-2">{title}</h2>
          {subtitle && (
            <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
              {subtitle}
            </p>
          )}
        </div>
        {showCta && (
          <Link
            href="/partenariat"
            className="gdg-btn-outline inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold shrink-0 self-start md:self-auto"
          >
            Devenir sponsor ou partenaire
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {/* Filter pills */}
      <div className={showCta ? "flex flex-wrap gap-2" : "flex flex-wrap justify-center gap-2"}>
        {filterButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => setFilter(btn.id)}
            className={
              "gdg-filter inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold " +
              (filter === btn.id ? "is-active" : "")
            }
          >
            <span>{btn.label}</span>
            <span
              className={
                "rounded-full px-1.5 py-0.5 text-[10px] font-bold " +
                (filter === btn.id
                  ? "bg-white/20 text-white"
                  : "bg-black/[0.06] dark:bg-white/10")
              }
            >
              {btn.count}
            </span>
          </button>
        ))}
      </div>

      {/* Logo grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
        {visible.map((sponsor) => (
          <SponsorLogoCard key={sponsor.id} sponsor={sponsor} />
        ))}
      </div>

      {showCategoryCards && (
        <div className="pt-2 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              title: "Partenaires stratégiques & institutionnels",
              desc: "Institutions et acteurs majeurs de la transformation digitale au Togo.",
              bar: "#4285F4",
            },
            {
              title: "Communautés & médias partenaires",
              desc: "WTM Lomé, Togo Community Day, hubs d'innovation et médias tech qui relaient nos actions.",
              bar: "#34A853",
            },
            {
              title: "Sponsors officiels",
              desc: "Entreprises engagées auprès des développeurs lors du DevFest, Build with AI et des meetups.",
              bar: "#F9AB00",
            },
          ].map((cat) => (
            <div key={cat.title} className="card-surface rounded-2xl overflow-hidden">
              <div className="h-1 w-full" style={{ backgroundColor: cat.bar }} />
              <div className="p-5">
                <h3 className="font-bold text-sm" style={{ color: "var(--title)" }}>
                  {cat.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                  {cat.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EventSponsorsSection({
  eventId,
  eventTitle,
}: {
  eventId: string;
  eventTitle?: string;
}) {
  const { sponsors } = useSiteData();

  const eventSponsors = useMemo(() => {
    const filtered = sponsors.filter(
      (s) => s.active && Array.isArray(s.eventIds) && s.eventIds.includes(eventId)
    );
    return [...filtered].sort((a, b) => {
      const pA = TIER_PRIORITY[a.tier] ?? 99;
      const pB = TIER_PRIORITY[b.tier] ?? 99;
      if (pA !== pB) return pA - pB;
      const orderDiff = (a.displayOrder ?? 999) - (b.displayOrder ?? 999);
      if (orderDiff !== 0) return orderDiff;
      return a.name.localeCompare(b.name, "fr");
    });
  }, [sponsors, eventId]);

  if (eventSponsors.length === 0) return null;

  return (
    <section className="apf-section pt-0">
      <div className="apf-container">
        <div className="apf-surface-card p-6 md:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="etiquette font-bold text-[#4285F4]">
                SOUTIENS DE L&apos;ÉVÉNEMENT
              </span>
              <h2
                className="font-apf text-xl md:text-2xl font-bold mt-1"
                style={{ color: "var(--title)" }}
              >
                Sponsors &amp; Partenaires de cet événement
              </h2>
              {eventTitle && (
                <p className="mt-1 text-xs md:text-sm" style={{ color: "var(--muted)" }}>
                  Organisations, sponsors et médias associés à « {eventTitle} ».
                </p>
              )}
            </div>
            <Link
              href="/partenariat"
              className="gdg-btn-outline inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold shrink-0 self-start sm:self-auto"
            >
              Sponsoriser cet événement
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {eventSponsors.map((sponsor) => (
              <SponsorLogoCard key={sponsor.id} sponsor={sponsor} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
