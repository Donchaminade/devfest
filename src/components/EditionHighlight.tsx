"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, MapPin, Sparkles } from "lucide-react";
import { useSiteData } from "@/lib/store";
import { formatEditionDates } from "@/lib/editions";

/**
 * Mise en avant de l'édition publiée depuis la console Admin.
 * - Infos incomplètes (thème, programme ou images) : état « Prochainement ».
 * - Infos complètes : édition active / prochaine mise en avant.
 * Se met à jour automatiquement dès que l'Admin complète l'édition (aucun redéploiement).
 * Si aucune édition n'est publiée, rien n'est affiché (le site garde son contenu actuel).
 */
export function EditionHighlight({ context = "home" }: { context?: "home" | "agenda" }) {
  const { currentEdition } = useSiteData();
  if (!currentEdition) return null;
  const ed = currentEdition;
  const comingSoon = ed.isComingSoon;
  const isEnded = ed.isEnded;
  const isActive = ed.effectiveStatus === "active" && !isEnded;
  const regUrl = (ed.registrationUrl || "").trim();
  const hasRegUrl = regUrl !== "" && regUrl !== "#";
  const dates = formatEditionDates(ed);

  return (
    <section
      className={context === "home" ? "cadre pt-12 md:pt-16" : "mb-8"}
      aria-label={"Édition " + ed.year}
      data-edition-highlight={comingSoon ? "coming-soon" : isActive ? "active" : "upcoming"}
    >
      <div className="card-surface rounded-[24px] overflow-hidden border-l-4 border-l-[#4285F4]">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto]">
          <div className="p-6 md:p-8 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="etiquette font-semibold text-[#4285F4]">Édition {ed.year}</span>
              {isEnded ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D1D5DB] bg-[#F3F4F6] px-3 py-1 text-xs font-semibold text-[#374151]">
                  Édition terminée
                </span>
              ) : comingSoon ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F9AB00]/50 bg-[#F9AB00]/10 px-3 py-1 text-xs font-semibold text-[#8a6100]">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Prochainement
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34A853]/40 bg-[#34A853]/10 px-3 py-1 text-xs font-semibold text-[#1e7a3a]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {isActive ? "En ce moment" : "Prochaine édition"}
                </span>
              )}
            </div>
            <h2 className="section-title">{ed.name}</h2>
            {comingSoon ? (
              <p className="text-sm md:text-base leading-relaxed text-[var(--muted)]">
                Prochainement — Programme et détails en cours d&apos;annonce
                {ed.theme ? " · « " + ed.theme + " »" : ""}.
              </p>
            ) : (
              <>
                {ed.theme && <p className="text-sm md:text-base font-semibold text-[#4285F4]">« {ed.theme} »</p>}
                {(ed.tagline || ed.description) && (
                  <p className="text-sm md:text-base leading-relaxed text-[var(--muted)] line-clamp-3">
                    {ed.tagline || ed.description}
                  </p>
                )}
              </>
            )}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs md:text-sm text-[var(--muted)]">
              {dates && dates !== "Édition " + ed.year && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="h-4 w-4 text-[#4285F4]" />
                  {dates}
                </span>
              )}
              {ed.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#EA4335]" />
                  {ed.location}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {isEnded ? (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="pill-cta bg-[#9CA3AF] text-white opacity-70 cursor-not-allowed select-none"
                >
                  <span>Édition terminée</span>
                </button>
              ) : !comingSoon && hasRegUrl ? (
                <a
                  href={regUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pill-cta bg-[#4285F4] hover:bg-[#2b6ee0] text-white"
                >
                  <span>S&apos;inscrire</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#4285F4]">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </a>
              ) : !comingSoon ? (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Lien d'inscription bientôt disponible"
                  className="pill-cta bg-[#4285F4] text-white opacity-50 cursor-not-allowed select-none"
                >
                  <span>Lien bientôt disponible</span>
                </button>
              ) : null}
              {context === "home" && (
                <Link href="/agenda" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4285F4]">
                  Voir l&apos;agenda <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
          {!comingSoon && ed.coverImage && (
            <div className="relative hidden md:block w-[320px] min-h-[220px]">
              <img src={ed.coverImage} alt={ed.name} className="absolute inset-0 h-full w-full object-cover" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
