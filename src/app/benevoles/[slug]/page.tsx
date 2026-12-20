"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Github,
  Linkedin,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { useSiteData } from "@/lib/store";
import { celluleColors } from "@/lib/format";

export default function VolunteerDetailPage() {
  const params = useParams<{ slug: string }>();
  const { volunteers, events } = useSiteData();
  const vol = volunteers.find((v) => v.slug === params.slug);

  if (!vol) {
    return (
      <div className="cadre py-16 text-center space-y-4">
        <h1 className="section-title">Profil introuvable</h1>
        <Link
          href="/benevoles"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#4285F4]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour aux bénévoles
        </Link>
      </div>
    );
  }

  const roles = vol.roles?.length ? vol.roles : vol.role ? [vol.role] : [];
  const cellules = vol.cellules?.length ? vol.cellules : vol.cellule ? [vol.cellule] : [];
  const celColor = celluleColors(cellules[0] || vol.cellule);

  const linkedEvents = (vol.eventIds || [])
    .map((id) => events.find((e) => e.id === id))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle={vol.badge || "BÉNÉVOLE GDG LOMÉ"}
        parentBreadcrumb={{ label: "Bénévoles", href: "/benevoles" }}
        breadcrumbLabel={vol.name}
        title={vol.name}
        subtitle={vol.role}
        accent="green"
      />
      <div className="apf-container py-10 space-y-6">
      <Link
        href="/benevoles"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4285F4] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour à l&apos;équipe &amp; bénévoles
      </Link>

      {/* Profile Banner inspired by Togo Communities Hub */}
      <div className="overflow-hidden rounded-[28px] card-surface">
        <div className="h-32 md:h-40 bg-[#111827] relative">
          <div className="absolute inset-x-0 bottom-0 grid grid-cols-4 h-1">
            <div className="bg-[#4285F4]" />
            <div className="bg-[#EA4335]" />
            <div className="bg-[#F9AB00]" />
            <div className="bg-[#34A853]" />
          </div>
        </div>

        <div className="px-6 pb-8 md:px-10">
          <div className="-mt-14 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <img
              src={vol.photo}
              alt={vol.name}
              className="h-28 w-28 rounded-2xl object-cover border-4 shadow-sm"
              style={{
                borderColor: "var(--surface)",
                backgroundColor: "var(--surface)",
              }}
            />
            <div className="flex flex-wrap gap-2">
              {vol.socials?.linkedin && (
                <a
                  href={vol.socials.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold hover:border-[#4285F4] hover:text-[#4285F4] transition-colors"
                  style={{ borderColor: "var(--border)", color: "var(--ink)" }}
                >
                  <Linkedin className="h-3.5 w-3.5" />
                  LinkedIn
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              )}
              {vol.socials?.github && (
                <a
                  href={vol.socials.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold hover:border-[#4285F4] hover:text-[#4285F4] transition-colors"
                  style={{ borderColor: "var(--border)", color: "var(--ink)" }}
                >
                  <Github className="h-3.5 w-3.5" />
                  GitHub
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              )}
            </div>
          </div>

          <div className="mt-5 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {cellules.map((cel) => {
                const color = celluleColors(cel);
                return (
                  <span
                    key={cel}
                    className="etiquette rounded-full px-3 py-1 font-semibold"
                    style={{ backgroundColor: color.bg, color: color.text }}
                  >
                    {cel}
                  </span>
                );
              })}
              <span
                className="etiquette rounded-full border px-3 py-1"
                style={{ borderColor: "var(--border)", color: "var(--muted)" }}
              >
                {vol.badge}
              </span>
            </div>

            <h1 className="text-3xl md:text-4xl font-bold tracking-tight" style={{ color: "var(--title)" }}>
              {vol.name}
            </h1>
            <div className="flex flex-wrap gap-2 pt-1">
              {roles.map((role) => (
                <span key={role} className="rounded-full bg-[#E8F0FE] px-3 py-1 text-xs font-semibold text-[#1a56c4]">
                  {role}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {linkedEvents.map((ev) => (
              <Link
                key={ev.id}
                href={"/agenda/" + ev.slug}
                className="rounded-full bg-[#E6F4EA] text-[#137333] hover:bg-[#d2ebd9] px-3 py-1 text-xs font-semibold transition-colors"
              >
                {ev.title}
              </Link>
            ))}
            {vol.editions.map((ed) => (
              <span
                key={ed}
                className="rounded-full bg-[#E8F0FE] text-[#1A56DB] px-3 py-1 text-xs font-semibold"
              >
                {ed}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Contribution & Impact */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-[24px] p-6 md:p-8 card-surface space-y-4">
          <h2 className="text-xl font-bold" style={{ color: "var(--title)" }}>
            Contribution &amp; impact
          </h2>
          <p className="text-base leading-relaxed" style={{ color: "var(--ink)" }}>
            {vol.contribution}
          </p>
          <div className="pt-3 border-t" style={{ borderColor: "var(--border)" }}>
            <h3 className="text-sm font-bold mb-2" style={{ color: "var(--title)" }}>
              À propos
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
              {vol.bio}
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-[24px] p-6 md:p-8 card-surface space-y-4">
          <h2 className="text-xl font-bold" style={{ color: "var(--title)" }}>
            Missions réalisées
          </h2>
          <ul className="space-y-3">
            {vol.missions.map((m, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm">
                <CheckCircle2 className="h-4 w-4 text-[#34A853] shrink-0 mt-0.5" />
                <span style={{ color: "var(--ink)" }}>{m}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      </div>
    </div>
  );
}
