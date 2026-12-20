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
  MessageCircle,
  Mic,
  Sparkles,
  Users,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { BrandBars } from "@/components/apf/BrandBars";
import { useSiteData } from "@/lib/store";
import { DEFAULT_WHATSAPP_COMMUNITY_URL } from "@/lib/seed-data";
import { formatCallDateTime, getCallStatus } from "@/lib/calls";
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
              return (
                <article key={call.type} className="apf-pillar flex flex-col">
                  <span
                    className="apf-pillar-bar"
                    style={{ backgroundColor: accent }}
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
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#4285F4]" />
                    <span>
                      {status.status === "open"
                        ? "Clôture : " + formatCallDateTime(call.endsAt)
                        : status.status === "upcoming"
                        ? "Ouverture : " + formatCallDateTime(call.startsAt)
                        : "Session actuellement clôturée"}
                    </span>
                  </div>

                  <div className="mt-6">
                    <Link
                      href={meta.href}
                      className={
                        "inline-flex max-w-full items-center gap-2 rounded-full px-6 py-3 text-sm font-bold shadow-sm transition-all hover:translate-x-0.5 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 " +
                        PILL_STYLES[call.type]
                      }
                    >
                      {status.status === "open" ? meta.cta : "Voir les détails"}
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </Link>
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
                  className="inline-flex max-w-full items-center gap-2 rounded-full bg-[#1E8E3E] px-6 py-3 text-sm font-bold text-white shadow-sm transition-all hover:translate-x-0.5 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E8E3E] focus-visible:ring-offset-2"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  Rejoindre sur WhatsApp
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="apf-section apf-section-dark overflow-hidden">
        <BrandBars className="pointer-events-none absolute -right-10 top-8 h-64 w-64 opacity-20" />
        <div className="apf-container relative">
          <div className="mx-auto mb-12 max-w-3xl text-center">
            <span className="apf-kicker apf-kicker-light">
              <span className="apf-kicker-bars" aria-hidden="true">
                <i style={{ background: "#4285F4" }} />
                <i style={{ background: "#EA4335" }} />
                <i style={{ background: "#F9AB00" }} />
                <i style={{ background: "#34A853" }} />
              </span>
              GDG Lomé · Togo
            </span>
            <h2 className="section-title mt-5 !text-white">
              Pourquoi s&apos;impliquer avec nous ?
            </h2>
            <p className="mt-4 text-sm sm:text-base text-white/70">
              Depuis 2011, notre communauté ouverte connecte les talents tech du Togo autour d&apos;ateliers concrets, de conférences annuelles et de projets collaboratifs.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                icon: HeartHandshake,
                color: "#4285F4",
                title: "Réseau & mentorat",
                text: "Échangez directement avec les ingénieurs, Google Developer Experts, fondateurs et recruteurs de l'écosystème.",
              },
              {
                icon: Sparkles,
                color: "#F9AB00",
                title: "Impact mesurable",
                text: "Contribuez à former des centaines d'étudiants et professionnels sur l'IA, le Cloud, Flutter, Android et le Web.",
              },
              {
                icon: Globe2,
                color: "#34A853",
                title: "Visibilité régionale",
                text: "Valorisez votre marque, votre média, votre communauté ou votre parcours de speaker à l'échelle ouest-africaine.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-3xl bg-white/[0.04] p-7 ring-1 ring-white/10"
                >
                  <span
                    className="inline-flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: item.color + "22", color: item.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-5 font-apf text-lg font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/70">
                    {item.text}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
