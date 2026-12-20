"use client";

import React from "react";
import { Check, CheckCircle2, Download, ExternalLink, FileText } from "lucide-react";
import {
  DEFAULT_SPONSOR_TIERS,
  getSponsorDeckLinks,
  isLegacyIndicativeSponsorTiers,
  resolveSponsorDeckUrl,
} from "@/lib/seed-data";
import type { SiteSettings, SponsorAccent, SponsorTier } from "@/lib/types";

export const ACCENT_HEX: Record<SponsorAccent, string> = {
  blue: "#4285F4",
  red: "#EA4335",
  yellow: "#F9AB00",
  green: "#34A853",
};

export function resolveSponsorTiers(settings: SiteSettings): SponsorTier[] {
  return Array.isArray(settings.sponsorTiers) &&
    settings.sponsorTiers.length > 0 &&
    !isLegacyIndicativeSponsorTiers(settings.sponsorTiers)
    ? settings.sponsorTiers
    : DEFAULT_SPONSOR_TIERS;
}

export function SponsorDeckBanner({ settings }: { settings: SiteSettings }) {
  const enabled = settings.sponsorDeckEnabled ?? true;
  const url = resolveSponsorDeckUrl(settings.sponsorDeckUrl);
  if (!enabled || !url) return null;
  const { viewUrl, downloadUrl } = getSponsorDeckLinks(url);
  const isLocalPdf = downloadUrl.startsWith("/") && !downloadUrl.startsWith("//");

  return (
    <div className="apf-surface-card relative overflow-hidden p-5 md:p-7">
      <div className="absolute inset-x-0 top-0 flex h-1.5" aria-hidden="true">
        <span className="flex-1 bg-[#4285F4]" />
        <span className="flex-1 bg-[#EA4335]" />
        <span className="flex-1 bg-[#F9AB00]" />
        <span className="flex-1 bg-[#34A853]" />
      </div>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8F0FE] text-[#4285F4] sm:flex">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <p className="etiquette font-bold text-[#4285F4]">Dossier partenaires</p>
            <h2 className="font-apf mt-1 text-lg font-bold md:text-xl" style={{ color: "var(--title)" }}>
              Dossier de Sponsoring Officiel · GDG Lomé
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
              Consultez notre dossier de sponsoring : audiences, formats d&apos;événements, visibilité offerte et détail de chaque pack partenaire.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row lg:shrink-0">
          <a
            href={viewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#2b6ee0]"
          >
            <ExternalLink className="h-4 w-4" />
            Lire le dossier
          </a>
          <a
            href={downloadUrl}
            download={isLocalPdf ? "Dossier-Partenariat-GDG-DevFest-Lome-2026.pdf" : undefined}
            target={isLocalPdf ? undefined : "_blank"}
            rel={isLocalPdf ? undefined : "noopener noreferrer"}
            className="gdg-btn-outline inline-flex items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-bold"
          >
            <Download className="h-4 w-4" />
            Télécharger le PDF
          </a>
        </div>
      </div>
    </div>
  );
}

export function SponsorPricingGrid({
  tiers,
  selectedTier,
  onChoose,
}: {
  tiers: SponsorTier[];
  selectedTier: string;
  onChoose: (tier: SponsorTier) => void;
}) {
  if (!tiers.length) return null;
  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <p className="etiquette font-bold text-[#4285F4]">Packs &amp; tarifs</p>
        <h2 className="font-apf mt-1.5 text-2xl font-bold md:text-3xl" style={{ color: "var(--title)" }}>
          Grille des Packs &amp; Tarifs Sponsoring
        </h2>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
          Choisissez le pack qui correspond à vos objectifs : il sera automatiquement sélectionné dans le formulaire de partenariat juste en dessous. Un accompagnement sur mesure reste possible.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        {tiers.map((tier) => {
          const accent = ACCENT_HEX[tier.accent] || ACCENT_HEX.blue;
          const selected = selectedTier === tier.name;
          return (
            <div
              key={tier.id}
              className="apf-surface-card relative flex flex-col overflow-hidden p-5 pt-6"
              style={
                selected
                  ? { borderColor: accent, boxShadow: "0 0 0 2px " + accent }
                  : tier.highlighted
                    ? { borderColor: accent }
                    : undefined
              }
            >
              <span className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundColor: accent }} aria-hidden="true" />
              <div className="flex min-h-[1.5rem] items-start justify-between gap-2">
                <h3 className="font-apf text-base font-bold leading-snug" style={{ color: "var(--title)" }}>
                  {tier.name}
                </h3>
                {(tier.badge || tier.highlighted) && (
                  <span
                    className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{ backgroundColor: "#FEF7E0", color: "#B06000" }}
                  >
                    {tier.badge || "Recommandé"}
                  </span>
                )}
              </div>
              <p className="font-apf mt-3 text-xl font-extrabold md:text-2xl" style={{ color: accent }}>
                {tier.price}
              </p>
              {tier.subtitle && (
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                  {tier.subtitle}
                </p>
              )}
              <ul className="mt-4 flex-1 space-y-2 border-t pt-4" style={{ borderColor: "var(--border)" }}>
                {tier.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2 text-sm" style={{ color: "var(--ink)" }}>
                    <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accent }} />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onChoose(tier)}
                aria-pressed={selected}
                data-accent={tier.highlighted || selected ? undefined : tier.accent}
                className={
                  "mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition-all duration-200 " +
                  (tier.highlighted || selected
                    ? "text-white hover:-translate-y-0.5 hover:brightness-95"
                    : "gdg-btn-outline border")
                }
                style={
                  tier.highlighted || selected
                    ? { backgroundColor: tier.highlighted ? "#4285F4" : accent }
                    : undefined
                }
              >
                {selected && <CheckCircle2 className="h-4 w-4" />}
                {selected ? "Pack sélectionné" : "Choisir ce pack"}
              </button>
            </div>
          );
        })}
      </div>
      <p className="text-xs" style={{ color: "var(--muted)" }}>
        Tarifs officiels GDG DevFest Lomé en FCFA — accompagnement sur mesure disponible sur demande.
      </p>
    </div>
  );
}
