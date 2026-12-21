"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Mic,
  Users,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { useSiteData } from "@/lib/store";
import { PhotoGallery } from "@/components/PhotoGallery";
import { VolunteersTeamSection } from "@/components/VolunteersTeamSection";

type TabId = "overview" | "program" | "speakers" | "gallery" | "partners";

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Vue d'ensemble" },
  { id: "program", label: "Programme" },
  { id: "speakers", label: "Intervenants" },
  { id: "gallery", label: "Galerie" },
  { id: "partners", label: "Partenaires" },
];

export default function ArchiveEditionPage() {
  const params = useParams<{ year: string }>();
  const { archives } = useSiteData();
  const edition = archives.find((a) => String(a.year) === params.year);
  const [tab, setTab] = useState<TabId>("overview");

  // Lien direct vers un onglet via l'ancre (ex. /archives/2026#intervenants depuis la recherche).
  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (hash === "intervenants" || hash === "speakers") {
        setTab("speakers");
        window.setTimeout(() => {
          document.getElementById("intervenants")?.scrollIntoView({ block: "start" });
        }, 80);
      }
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  if (!edition) {
    return (
      <div className="cadre py-16 text-center space-y-4">
        <h1 className="section-title">Édition introuvable</h1>
        <Link
          href="/archives"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#4285F4]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour aux archives
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle={"ARCHIVE OFFICIELLE · " + edition.year}
        parentBreadcrumb={{ label: "Archives", href: "/archives" }}
        breadcrumbLabel={edition.title}
        title={edition.title}
        subtitle={"« " + edition.theme + " » · " + edition.dates + " · " + edition.attendees + " participants · " + edition.speakersCount + " intervenants"}
        accent="blue"
      />
      <div id="intervenants" className="apf-container py-10 space-y-8">

      {/* Wrapping tabs — ZERO mobile horizontal overflow */}
      <div
        role="tablist"
        aria-label="Sections de l'édition"
        className="flex flex-wrap items-center gap-2 border-b pb-4"
        style={{ borderColor: "var(--border)" }}
      >
        {TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setTab(item.id)}
              className={`gdg-filter rounded-full px-4 py-2 text-sm font-semibold border ${active ? " is-active" : ""}`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-[24px] p-6 md:p-8 card-surface space-y-5">
            <h2 className="text-xl font-bold" style={{ color: "var(--title)" }}>
              Résumé de l&apos;édition
            </h2>
            <p className="text-base leading-relaxed" style={{ color: "var(--ink)" }}>
              {edition.summary}
            </p>
            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                Temps forts
              </h3>
              <ul className="space-y-2.5">
                {edition.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-[#34A853] shrink-0 mt-0.5" />
                    <span style={{ color: "var(--ink)" }}>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-[24px] p-6 md:p-8 card-surface space-y-4">
            <h2 className="text-xl font-bold" style={{ color: "var(--title)" }}>
              Lieux &amp; Repères
            </h2>
            <ul className="space-y-3">
              {edition.venues.map((v, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-xl border p-3.5 text-sm"
                  style={{ borderColor: "var(--border)" }}
                >
                  <MapPin className="h-4 w-4 text-[#EA4335] shrink-0 mt-0.5" />
                  <span style={{ color: "var(--ink)" }}>{v}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB: PROGRAM */}
      {tab === "program" && (
        <div className="space-y-6">
          {edition.days.map((day, idx) => (
            <div
              key={idx}
              className="rounded-[24px] p-6 md:p-8 card-surface space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--border)" }}>
                <div>
                  <h2 className="text-xl font-bold" style={{ color: "var(--title)" }}>
                    {day.label}
                  </h2>
                  <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
                    {day.date} · {day.venue}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0FE] text-[#1A56DB] px-3.5 py-1 text-xs font-bold">
                  <Clock className="h-3.5 w-3.5" />
                  {day.hours}
                </span>
              </div>

              {day.note && (
                <p className="rounded-xl bg-[#E6F4EA] text-[#137333] px-4 py-2.5 text-xs font-semibold">
                  {day.note}
                </p>
              )}

              <div className="space-y-2.5">
                {day.slots.map((slot, sIdx) => (
                  <div
                    key={sIdx}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 rounded-xl border p-3.5"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <span className="etiquette font-bold text-[#4285F4] w-16 shrink-0">
                      {slot.time}
                    </span>
                    <div className="flex-1">
                      <p className="font-semibold text-sm" style={{ color: "var(--title)" }}>
                        {slot.title}
                      </p>
                      {slot.speaker && (
                        <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                          Intervenant : {slot.speaker}
                        </p>
                      )}
                    </div>
                    {slot.track && (
                      <span
                        className="etiquette rounded-full px-2.5 py-0.5 self-start sm:self-center"
                        style={{
                          backgroundColor: "var(--surface-subtle)",
                          color: "var(--muted)",
                        }}
                      >
                        {slot.track}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB: SPEAKERS */}
      {tab === "speakers" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {edition.speakers.map((spk, i) => {
            const initials = spk.name
              .split(" ")
              .map((p) => p[0])
              .slice(0, 2)
              .join("")
              .toUpperCase();
            return (
              <div
                key={spk.name + i}
                className="rounded-2xl p-5 card-surface flex flex-col gap-3"
              >
                <div className="flex items-center gap-3.5">
                  {spk.photo ? (
                    <img
                      src={spk.photo}
                      alt={spk.name}
                      className="h-14 w-14 rounded-full object-cover border shrink-0"
                      style={{ borderColor: "var(--border)" }}
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[#1A56DB] font-bold text-base">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-bold text-base truncate" style={{ color: "var(--title)" }}>
                      {spk.name}
                    </h3>
                    <p className="text-xs line-clamp-2" style={{ color: "var(--muted)" }}>
                      {spk.role}
                    </p>
                  </div>
                </div>

                {spk.topic && (
                  <p
                    className="text-sm font-medium leading-snug pt-2 border-t"
                    style={{
                      borderColor: "var(--border)",
                      color: "var(--ink)",
                    }}
                  >
                    {spk.topic}
                  </p>
                )}

                {(spk.category || spk.format) && (
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                    {spk.category && (
                      <span className="etiquette rounded-full bg-[#E8F0FE] text-[#1A56DB] px-2.5 py-0.5 font-semibold">
                        {spk.category}
                      </span>
                    )}
                    {spk.format && (
                      <span
                        className="etiquette rounded-full px-2.5 py-0.5"
                        style={{
                          backgroundColor: "var(--surface-subtle)",
                          color: "var(--muted)",
                        }}
                      >
                        {spk.format}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB: GALLERY */}
      {tab === "gallery" && <PhotoGallery photos={edition.gallery} />}

      {/* TAB: PARTNERS */}
      {tab === "partners" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
          {edition.sponsors.map((sp) => (
            <div
              key={sp.name}
              className="flex flex-col items-center justify-center gap-3 rounded-2xl p-5 card-surface text-center"
            >
              <div className="flex h-16 w-full items-center justify-center bg-white rounded-xl p-2">
                <img
                  src={sp.logo}
                  alt={sp.name}
                  className="max-h-12 max-w-full object-contain"
                />
              </div>
              <p className="text-xs font-semibold" style={{ color: "var(--ink)" }}>
                {sp.name}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Retours & témoignages de la communauté (archives permanentes) */}
      {edition.feedback && edition.feedback.length > 0 && (
        <section className="space-y-4" aria-label="Retours de la communauté">
          <h2 className="section-title">Retours de la communauté</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {edition.feedback.map((fb, i) => (
              <figure key={i} className="rounded-2xl p-5 card-surface flex flex-col gap-3">
                <blockquote className="text-sm leading-relaxed" style={{ color: "var(--ink)" }}>
                  « {fb.quote} »
                </blockquote>
                <figcaption className="mt-auto text-xs" style={{ color: "var(--muted)" }}>
                  <span className="font-semibold" style={{ color: "var(--title)" }}>{fb.author}</span>
                  {fb.role ? " · " + fb.role : ""}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      </div>
      <VolunteersTeamSection editionYear={String(edition.year)} editionTitle={edition.title} />
    </div>
  );
}
