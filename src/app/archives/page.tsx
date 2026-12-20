"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Calendar, MapPin, Mic, Sparkles, Users } from "lucide-react";
import { useSiteData } from "@/lib/store";

export default function ArchivesHubPage() {
  const { archives } = useSiteData();
  const sorted = [...archives].sort((a, b) => b.year - a.year);

  return (
    <div className="cadre py-8 md:py-10 animate-fade-up space-y-10">
      <section className="relative overflow-hidden rounded-[28px] bg-[#111827] text-white px-6 py-8 md:px-10 md:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border-[16px] border-[#34A853]/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-28 -bottom-10 h-20 w-20 rounded-full bg-[#EA4335]"
        />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#F9AB00]">
            <span className="h-[2px] w-7 bg-[#F9AB00]" />
            MÉMOIRE DE LA COMMUNAUTÉ
          </span>
          <h1 className="condensed-banner-title text-5xl md:text-6xl mt-3">
            ARCHIVES <span className="text-[#8AB4F8]">DEVFEST</span>
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed">
            Retrouvez chaque édition du DevFest Lomé : programme complet,
            intervenants, galeries photos, partenaires et goodies.
          </p>
        </div>
      </section>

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
  );
}
