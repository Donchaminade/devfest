"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Calendar, MapPin, Mic, Sparkles, Users } from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { useSiteData } from "@/lib/store";

export default function ArchivesHubPage() {
  const { archives } = useSiteData();
  const sorted = [...archives].sort((a, b) => b.year - a.year);

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle="MÉMOIRE DE LA COMMUNAUTÉ"
        breadcrumbLabel="Archives"
        title={
          <>
            Archives <span className="text-[#4285F4]">DevFest Lomé</span>
          </>
        }
        subtitle="Retrouvez chaque édition du DevFest Lomé : programme complet, intervenants, galeries photos, partenaires et goodies."
        accent="green"
      />
      <div className="apf-container py-10 space-y-10">

      {/* Cap sur DevFest 2027 banner */}
      <section className="rounded-[24px] p-6 md:p-8 card-surface flex flex-col md:flex-row md:items-center justify-between gap-6 border-l-4 border-l-[#4285F4]">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 etiquette text-[#4285F4] font-semibold">
            <Sparkles className="h-3.5 w-3.5" />
            Cap sur la prochaine édition
          </span>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: "var(--title)" }}>
            Décollage pour DevFest Lomé 2027
          </h2>
          <p className="text-sm md:text-base leading-relaxed" style={{ color: "var(--muted)" }}>
            L&apos;édition 2026 vient de s&apos;achever en beauté à la Blue Zone
            et à l&apos;Hôtel SARAKAWA. Nous préparons déjà 2027 : appel à
            speakers, ateliers IA &amp; Cloud et nouvelles surprises pour la
            communauté.
          </p>
        </div>
        <Link
          href="/agenda"
          className="pill-cta bg-[#4285F4] hover:bg-[#2b6ee0] text-white shrink-0 self-start md:self-center"
        >
          <span>Voir le calendrier 2027</span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#4285F4]">
            <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      </section>

      {/* Editions Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {sorted.map((ed) => (
          <Link
            key={ed.year}
            href={`/archives/${ed.year}`}
            className="group flex flex-col overflow-hidden rounded-[24px] card-surface hover:border-[#4285F4] hover:-translate-y-0.5 transition-all"
          >
            <div className="aspect-[16/9] overflow-hidden relative">
              <img
                src={ed.coverImage}
                alt={ed.title}
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <span className="etiquette absolute top-4 left-4 rounded-full bg-[#111827] text-white px-3.5 py-1 font-semibold">
                Édition {ed.year}
              </span>
              <span className="etiquette absolute top-4 right-4 rounded-full bg-white/95 text-[#374151] border border-[#E5E7EB] px-3 py-1 font-semibold">
                Édition terminée
              </span>
            </div>

            <div className="p-6 md:p-7 flex flex-1 flex-col gap-4">
              <div>
                <h2
                  className="font-display text-3xl md:text-4xl font-extrabold uppercase leading-none group-hover:text-[#4285F4] transition-colors"
                  style={{ color: "var(--title)" }}
                >
                  {ed.title}
                </h2>
                <p className="mt-2 text-sm font-semibold text-[#4285F4]">
                  « {ed.theme} »
                </p>
              </div>

              <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                {ed.summary}
              </p>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="rounded-xl p-3" style={{ backgroundColor: "var(--surface-subtle)" }}>
                  <p className="flex items-center gap-1 text-xs" style={{ color: "var(--muted)" }}>
                    <Users className="h-3.5 w-3.5 text-[#4285F4]" />
                    Participants
                  </p>
                  <p className="font-display text-2xl font-extrabold mt-0.5" style={{ color: "var(--title)" }}>
                    {ed.attendees}
                  </p>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: "var(--surface-subtle)" }}>
                  <p className="flex items-center gap-1 text-xs" style={{ color: "var(--muted)" }}>
                    <Mic className="h-3.5 w-3.5 text-[#EA4335]" />
                    Speakers
                  </p>
                  <p className="font-display text-2xl font-extrabold mt-0.5" style={{ color: "var(--title)" }}>
                    {ed.speakersCount}
                  </p>
                </div>
                <div className="rounded-xl p-3" style={{ backgroundColor: "var(--surface-subtle)" }}>
                  <p className="flex items-center gap-1 text-xs" style={{ color: "var(--muted)" }}>
                    <Calendar className="h-3.5 w-3.5 text-[#34A853]" />
                    Sessions
                  </p>
                  <p className="font-display text-2xl font-extrabold mt-0.5" style={{ color: "var(--title)" }}>
                    {ed.sessionsCount}
                  </p>
                </div>
              </div>

              <div
                className="mt-auto pt-4 border-t flex items-center justify-between text-xs font-semibold"
                style={{ borderColor: "var(--border)" }}
              >
                <span className="inline-flex items-center gap-1.5" style={{ color: "var(--muted)" }}>
                  <MapPin className="h-3.5 w-3.5 text-[#EA4335]" />
                  {ed.dates}
                </span>
                <span className="inline-flex items-center gap-1 text-[#4285F4]">
                  Explorer l&apos;édition <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </section>
      </div>
    </div>
  );
}
