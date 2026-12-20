"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Camera,
  Clock,
  ExternalLink,
  Globe2,
  HeartHandshake,
  Lock,
  MessageCircle,
  Mic,
  Sparkles,
  Users,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { BrandBars } from "@/components/apf/BrandBars";
import { useSiteData } from "@/lib/store";
import { DEFAULT_WHATSAPP_COMMUNITY_URL } from "@/lib/seed-data";
import {
  DEFAULT_CLOSED_NOTICE,
  formatCallDateTime,
  getCallStatus,
} from "@/lib/calls";
import type { CallType } from "@/lib/types";

const CALL_META: Record<
  CallType,
  { href: string; icon: React.ElementType; cta: string; accent: string }
> = {
  partenariat: {
    href: "/partenariat",
    icon: Building2,
    cta: "Proposer un partenariat",
    accent: "#4285F4",
  },
  benevoles: {
    href: "/call-for-benevoles",
    icon: Users,
    cta: "Devenir bénévole",
    accent: "#34A853",
  },
  speakers: {
    href: "/call-for-speakers",
    icon: Mic,
    cta: "Soumettre un talk",
    accent: "#F9AB00",
  },
  medias: {
    href: "/call-for-medias",
    icon: Camera,
    cta: "Demander une accréditation",
    accent: "#EA4335",
  },
  "community-partners": {
    href: "/call-for-community-partners",
    icon: Globe2,
    cta: "Devenir Community Partner",
    accent: "#4285F4",
  },
};

const PILL_STYLES: Record<CallType, string> = {
  partenariat: "bg-[#4285F4] text-white focus-visible:ring-[#4285F4]",
  benevoles: "bg-[#34A853] text-white focus-visible:ring-[#34A853]",
  speakers: "bg-[#F9AB00] text-[#111827] focus-visible:ring-[#F9AB00]",
  medias: "bg-[#EA4335] text-white focus-visible:ring-[#EA4335]",
  "community-partners": "bg-[#111827] text-white focus-visible:ring-[#111827]",
};

export default function NousRejoindrePage() {
  const { calls, settings } = useSiteData();
  const whatsappUrl = settings.whatsappCommunityUrl || DEFAULT_WHATSAPP_COMMUNITY_URL;

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle="COMMUNAUTÉ & ENGAGEMENT"
        breadcrumbLabel="Nous rejoindre"
        title={
          <>
            Construisons ensemble la saison{" "}
            <span className="text-[#4285F4]">GDG Lomé 2027</span>
          </>
        }
        subtitle="Partenaires, bénévoles, speakers, médias, communautés tech ou membres WhatsApp : choisissez votre manière de contribuer à l'écosystème Google Developer Group Lomé."
        accent="blue"
      />

      <section className="apf-section">
        <div className="apf-container">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {calls.map((call) => {
              const meta = CALL_META[call.type];
              const Icon = meta.icon;
              const status = getCallStatus(call);
              const accent = call.accentColor || meta.accent;
              const noticeText = call.closedNotice?.trim() || DEFAULT_CLOSED_NOTICE;
              const isOpen = status.status === "open";
              const isUpcoming = status.status === "upcoming";
              const isExpired = status.status === "expired";

              return (
                <article key={call.type} className="apf-pillar flex flex-col">
                  <span
                    className="apf-pillar-bar"
                    style={{ backgroundColor: isOpen ? accent : "#94A3B8" }}
                    aria-hidden="true"
                  />

                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border"
                      style={{
                        backgroundColor: accent + "14",
                        borderColor: accent + "35",
                        color: accent,
                      }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>

                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
                      style={{ backgroundColor: status.softBg, color: status.color }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: status.color }}
                      />
                      {status.label}
                    </span>
                  </div>

                  <h2
                    className="mt-5 font-apf text-xl font-bold leading-snug"
                    style={{ color: "var(--title)" }}
                  >
                    {call.title}
                  </h2>

                  <p
                    className="mt-2.5 flex-1 text-sm leading-relaxed"
                    style={{ color: "var(--muted)" }}
                  >
                    {call.description}
                  </p>

                  <div
                    className="mt-4 flex items-center gap-1.5 text-xs font-medium"
                    style={{ color: "var(--muted)" }}
                  >
                    <Clock
                      className={
                        "h-3.5 w-3.5 shrink-0 " +
                        (isExpired
                          ? "text-[#EA4335]"
                          : isUpcoming
                          ? "text-[#B06000]"
                          : "text-[#4285F4]")
                      }
                    />
                    <span>
                      {isOpen
                        ? "Clôture : " + formatCallDateTime(call.endsAt)
                        : isUpcoming
                        ? "Ouverture : " + formatCallDateTime(call.startsAt)
                        : isExpired
                        ? "Date limite dépassée le " + formatCallDateTime(call.endsAt)
                        : "Session actuellement fermée"}
                    </span>
                  </div>

                  {!isOpen && (
                    <div
                      className={
                        "mt-3.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed " +
                        (isUpcoming
                          ? "border-[#F9AB00]/40 bg-[#FEF7E0]/75 font-medium text-[#7A4300] [.dark_&]:border-[#F9AB00]/30 [.dark_&]:bg-[#F9AB00]/10 [.dark_&]:text-[#FDD663]"
                          : "border-red-200 bg-red-50 font-medium text-[#991B1B] [.dark_&]:border-[#EA4335]/30 [.dark_&]:bg-[#EA4335]/10 [.dark_&]:text-[#F6AEA9]")
                      }
                      role="status"
                    >
                      {isUpcoming ? (
                        <>
                          <span className="font-semibold">
                            Ouverture prévue le {formatCallDateTime(call.startsAt)}.
                          </span>{" "}
                          {call.closedNotice?.trim() ? call.closedNotice.trim() : ""}
                        </>
                      ) : isExpired ? (
                        <>
                          <span className="font-semibold">
                            Date limite dépassée le {formatCallDateTime(call.endsAt)}.
                          </span>{" "}
                          {noticeText}
                        </>
                      ) : (
                        noticeText
                      )}
                    </div>
                  )}

                  <div className="mt-6">
                    {isOpen ? (
                      <Link
                        href={meta.href}
                        className={
                          "inline-flex max-w-full items-center gap-2 rounded-full px-6 py-3 text-sm font-bold shadow-sm transition-all hover:translate-x-0.5 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 " +
                          PILL_STYLES[call.type]
                        }
                      >
                        {meta.cta}
                        <ArrowRight className="h-4 w-4 shrink-0" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        className="inline-flex max-w-full cursor-not-allowed items-center gap-2 rounded-full border border-slate-300 bg-slate-200 px-6 py-3 text-sm font-bold text-slate-500 opacity-90 [.dark_&]:border-slate-700 [.dark_&]:bg-slate-800 [.dark_&]:text-slate-400"
                      >
                        {isUpcoming ? (
                          <Clock className="h-4 w-4 shrink-0" />
                        ) : (
                          <Lock className="h-4 w-4 shrink-0" />
                        )}
                        {isUpcoming
                          ? "Bientôt ouvert"
                          : isExpired
                          ? "Délai atteint"
                          : "Actuellement fermé"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}

            {/* 6th Card: WhatsApp Community Direct Link */}
            <article className="apf-pillar flex flex-col">
              <span
                className="apf-pillar-bar"
                style={{ backgroundColor: "#34A853" }}
                aria-hidden="true"
              />
              <div className="flex items-center justify-between gap-3">
                <span
                  className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border"
                  style={{
                    backgroundColor: "#E6F4EA",
                    borderColor: "#34A85340",
                    color: "#34A853",
                  }}
                >
                  <MessageCircle className="h-5 w-5" />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1E8E3E]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34A853]" />
                  Accès direct
                </span>
              </div>

              <h2
                className="mt-5 font-apf text-xl font-bold leading-snug"
                style={{ color: "var(--title)" }}
              >
                Communauté WhatsApp
              </h2>

              <p
                className="mt-2.5 flex-1 text-sm leading-relaxed"
                style={{ color: "var(--muted)" }}
              >
                Rejoignez le groupe officiel des développeurs, designers et passionnés tech de Lomé : annonces en avant-première, entraide technique et opportunités.
              </p>

              <div
                className="mt-4 flex items-center gap-1.5 text-xs font-medium"
                style={{ color: "var(--muted)" }}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#34A853]" />
                <span>Lien officiel géré par l&apos;équipe GDG Lomé</span>
              </div>

              <div className="mt-6">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-2 rounded-full bg-[#34A853] px-6 py-3 text-sm font-bold text-white shadow-sm transition-all hover:translate-x-0.5 hover:bg-[#2a8f46]"
                >
                  Rejoindre sur WhatsApp
                  <ExternalLink className="h-4 w-4 shrink-0" />
                </a>
              </div>
            </article>
          </div>

          {/* Info strip */}
          <div className="apf-surface-card mt-12 p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8F0FE] text-[#4285F4]">
                <HeartHandshake className="h-6 w-6" />
              </div>
              <div>
                <h3
                  className="font-apf text-lg font-bold"
                  style={{ color: "var(--title)" }}
                >
                  Processus de sélection transparent et automatisé
                </h3>
                <p
                  className="mt-1 max-w-2xl text-sm leading-relaxed"
                  style={{ color: "var(--muted)" }}
                >
                  Chaque candidature soumise sur cette plateforme est examinée par les organisateurs GDG Lomé. Vous recevez automatiquement une notification par email (Retenu ou Recalé) dès que la décision est validée.
                </p>
              </div>
            </div>
            <BrandBars className="h-8 w-auto shrink-0" />
          </div>
        </div>
      </section>
    </div>
  );
}
