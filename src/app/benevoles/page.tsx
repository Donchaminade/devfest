"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { useSiteData } from "@/lib/store";
import { celluleColors } from "@/lib/format";
import type { VolunteerItem } from "@/lib/types";

const CELLULES = [
  "Toutes",
  "Organisation",
  "Technique & Dev",
  "Communication & Design",
  "Logistique",
  "Partenariats & Sponsors",
  "Accueil & Check-in",
  "Contenu & Speakers",
];

const LEGACY_CELLULE_MAP: Record<string, string> = {
  "Technique & Web": "Technique & Dev",
  Partenariats: "Partenariats & Sponsors",
  "Accueil & Protocole": "Accueil & Check-in",
  "Photo & Vidéo": "Communication & Design",
};

function normalizeCellule(cellule: string): string {
  return LEGACY_CELLULE_MAP[cellule] ?? cellule;
}

function rolesOf(v: VolunteerItem): string[] {
  return v.roles?.length ? v.roles : v.role ? [v.role] : [];
}
function cellulesOf(v: VolunteerItem): string[] {
  return v.cellules?.length ? v.cellules : v.cellule ? [v.cellule] : [];
}

export default function BenevolesPage() {
  const { volunteers } = useSiteData();
  const [editionFilter, setEditionFilter] = useState<string>("Toutes");
  const [celluleFilter, setCelluleFilter] = useState("Toutes");
  const [query, setQuery] = useState("");

  const editions = useMemo(() => {
    const set = new Set<string>();
    volunteers.forEach((v) => v.editions.forEach((e) => set.add(e)));
    return ["Toutes", ...Array.from(set)];
  }, [volunteers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return volunteers.filter((v) => {
      if (editionFilter !== "Toutes" && !v.editions.includes(editionFilter)) {
        return false;
      }
      if (
        celluleFilter !== "Toutes" &&
        !cellulesOf(v).some(
          (cel) => cel === celluleFilter || normalizeCellule(cel) === celluleFilter
        )
      ) {
        return false;
      }
      if (
        q &&
        !v.name.toLowerCase().includes(q) &&
        !rolesOf(v).some((role) => role.toLowerCase().includes(q)) &&
        !cellulesOf(v).some((cel) => cel.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [volunteers, editionFilter, celluleFilter, query]);

  return (
    <div className="cadre py-8 md:py-10 animate-fade-up space-y-8">
      <section className="relative overflow-hidden rounded-[28px] bg-[#111827] text-white px-6 py-8 md:px-10 md:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border-[16px] border-[#4285F4]/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 -bottom-10 h-20 w-20 rounded-full bg-[#34A853]"
        />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#F9AB00]">
            <span className="h-[2px] w-7 bg-[#F9AB00]" />
            ÉQUIPE &amp; CONTRIBUTEURS
          </span>
          <h1 className="condensed-banner-title text-5xl md:text-6xl mt-3">
            COMMUNAUTÉ &amp; <span className="text-[#8AB4F8]">BÉNÉVOLES</span>
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed">
            Les organisateurs et bénévoles qui rendent chaque édition du DevFest
            et chaque meetup GDG Lomé possibles. Cliquez sur une fiche pour
            découvrir leurs missions et leur impact.
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="rounded-2xl p-4 md:p-5 card-surface space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4"
              style={{ color: "var(--muted)" }}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un nom, un rôle ou une cellule…"
              className="w-full rounded-full border pl-10 pr-4 py-2 text-sm outline-none focus:border-[#4285F4]"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border)",
                color: "var(--ink)",
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {editions.map((ed) => {
              const active = editionFilter === ed;
              return (
                <button
                  key={ed}
                  type="button"
                  onClick={() => setEditionFilter(ed)}
                  className="rounded-full px-3 py-1.5 text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: active ? "#4285F4" : "var(--surface)",
                    borderColor: active ? "#4285F4" : "var(--border)",
                    color: active ? "#FFFFFF" : "var(--ink)",
                  }}
                >
                  {ed}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t" style={{ borderColor: "var(--border)" }}>
          {CELLULES.map((cel) => {
            const active = celluleFilter === cel;
            return (
              <button
                key={cel}
                type="button"
                onClick={() => setCelluleFilter(cel)}
                className="rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer"
                style={{
                  backgroundColor: active ? "#111827" : "var(--surface)",
                  borderColor: active ? "#111827" : "var(--border)",
                  color: active ? "#FFFFFF" : "var(--ink)",
                }}
              >
                {cel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cards Grid (inspired by Togo Communities Hub organizers + editorial clarity) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((vol) => {
          const cellules = cellulesOf(vol);
          const roles = rolesOf(vol);
          const celColor = celluleColors(cellules[0] || vol.cellule);
          return (
            <Link
              key={vol.id}
              href={`/benevoles/${vol.slug}`}
              className="group flex flex-col items-center text-center rounded-[24px] p-6 card-surface hover:border-[#4285F4] hover:-translate-y-0.5 transition-all"
            >
              <div className="relative">
                <img
                  src={vol.photo}
                  alt={vol.name}
                  className="h-24 w-24 rounded-full object-cover border-2"
                  style={{ borderColor: "var(--border)" }}
                />
                {vol.isExample && (
                  <span className="etiquette absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#FEF7E0] text-[#B06000] px-2 py-0.5 text-[10px] font-bold border border-[#F9AB00]/40">
                    Profil exemple
                  </span>
                )}
              </div>

              <h2
                className="mt-4 text-lg font-bold tracking-tight group-hover:text-[#4285F4] transition-colors"
                style={{ color: "var(--title)" }}
              >
                {vol.name}
              </h2>

              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                {roles.join(" · ")}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {cellules.map((cel) => {
                  const color = celluleColors(cel);
                  return (
                    <span
                      key={cel}
                      className="etiquette rounded-full px-2.5 py-0.5 font-semibold"
                      style={{ backgroundColor: color.bg, color: color.text }}
                    >
                      {cel}
                    </span>
                  );
                })}
                <span
                  className="etiquette rounded-full border px-2.5 py-0.5"
                  style={{
                    borderColor: "var(--border)",
                    color: "var(--muted)",
                  }}
                >
                  {vol.badge}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-1">
                {vol.editions.map((ed) => (
                  <span
                    key={ed}
                    className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: "var(--surface-subtle)",
                      color: "var(--muted)",
                    }}
                  >
                    {ed}
                  </span>
                ))}
              </div>

              <span className="mt-auto pt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#4285F4]">
                Voir sa contribution <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
