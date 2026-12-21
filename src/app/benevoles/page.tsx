"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ShieldCheck, Users } from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { useSiteData } from "@/lib/store";
import { VolunteerProfileModal } from "@/components/VolunteerProfileModal";
import { VolunteerCard, isCoreTeamMember } from "@/components/VolunteersTeamSection";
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

function rolesOf(v: VolunteerItem): string[] {
  return v.roles?.length ? v.roles : v.role ? [v.role] : [];
}
function cellulesOf(v: VolunteerItem): string[] {
  return v.cellules?.length ? v.cellules : v.cellule ? [v.cellule] : [];
}

export default function BenevolesPage() {
  const { volunteers, events } = useSiteData();
  const [editionFilter, setEditionFilter] = useState<string>("Toutes");
  const [celluleFilter, setCelluleFilter] = useState("Toutes");
  const [query, setQuery] = useState("");
  const [selectedVolunteer, setSelectedVolunteer] = useState<VolunteerItem | null>(null);

  const editions = useMemo(() => {
    const set = new Set<string>();
    volunteers.forEach((v) => v.editions.forEach((e) => set.add(e)));
    return ["Toutes", ...Array.from(set)];
  }, [volunteers]);

  const matchesSearchAndCellule = (v: VolunteerItem) => {
    const q = query.trim().toLowerCase();
    if (celluleFilter !== "Toutes" && !cellulesOf(v).includes(celluleFilter)) {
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
  };

  // Core Team / Organisateurs always stay visible at the top across all editions
  const coreTeam = useMemo(() => {
    return volunteers.filter((v) => isCoreTeamMember(v) && matchesSearchAndCellule(v));
  }, [volunteers, celluleFilter, query]);

  // Per-edition volunteers filtered by edition, cellule & search
  const editionVolunteers = useMemo(() => {
    return volunteers.filter((v) => {
      if (isCoreTeamMember(v)) return false;
      if (editionFilter !== "Toutes" && !v.editions.includes(editionFilter)) {
        return false;
      }
      return matchesSearchAndCellule(v);
    });
  }, [volunteers, editionFilter, celluleFilter, query]);

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle="ÉQUIPE & BÉNÉVOLES"
        breadcrumbLabel="Bénévoles"
        title={
          <>
            Les visages de <span className="text-[#4285F4]">GDG Lomé</span>
          </>
        }
        subtitle="Core Team organisatrice et bénévoles par édition qui font vivre chaque meetup, atelier et DevFest à Lomé."
        accent="green"
        actions={
          <Link
            href="/call-for-benevoles"
            className="inline-flex items-center gap-2 rounded-full bg-[#34A853] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2a8f46]"
          >
            Rejoindre l&apos;équipe bénévole
          </Link>
        }
      />

      <div className="apf-container py-10 space-y-10">
        {/* Filter Bar */}
        <div className="rounded-2xl p-4 md:p-5 bg-white border border-[#E5E7EB] space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5F6368]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un nom, un rôle ou une cellule…"
                className="w-full rounded-full border border-[#E5E7EB] bg-[#F8FAFC] pl-10 pr-4 py-2 text-sm text-[#111827] outline-none focus:border-[#4285F4] focus:bg-white"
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
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      active
                        ? "bg-[#4285F4] text-white border-[#4285F4]"
                        : "bg-white text-[#374151] border-[#E5E7EB] hover:border-[#4285F4]"
                    }`}
                  >
                    {ed}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#E5E7EB]">
            {CELLULES.map((cel) => {
              const active = celluleFilter === cel;
              return (
                <button
                  key={cel}
                  type="button"
                  onClick={() => setCelluleFilter(cel)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                    active
                      ? "bg-[#111827] text-white border-[#111827]"
                      : "bg-[#F8FAFC] text-[#5F6368] border-[#E5E7EB] hover:text-[#111827]"
                  }`}
                >
                  {cel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 1: Core Team / Organisateurs (always at top across all editions) */}
        <section className="space-y-4" aria-label="Core Team et Organisateurs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#4285F4]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#111827]">
                  Core Team · Organisateurs
                </h2>
                <p className="text-xs text-[#5F6368]">
                  Équipe permanente qui coordonne les éditions et événements GDG Lomé.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#E8F0FE] px-3 py-1 text-xs font-bold text-[#1A56DB]">
              {coreTeam.length} membre{coreTeam.length > 1 ? "s" : ""}
            </span>
          </div>

          {coreTeam.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {coreTeam.map((v) => (
                <VolunteerCard key={v.id} volunteer={v} onSelect={setSelectedVolunteer} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 text-center text-sm text-[#5F6368]">
              Aucun membre de la Core Team ne correspond à ce filtre.
            </div>
          )}
        </section>

        {/* Section 2: Bénévoles par édition */}
        <section className="space-y-4 pt-4 border-t border-[#E5E7EB]" aria-label="Bénévoles par édition">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#34A853]">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#111827]">
                  {editionFilter === "Toutes"
                    ? "Bénévoles de la communauté"
                    : `Bénévoles — ${editionFilter}`}
                </h2>
                <p className="text-xs text-[#5F6368]">
                  Cliquez sur un bénévole pour voir ses détails, son total d&apos;événements, ses attestations et ses réseaux sociaux.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#E6F4EA] px-3 py-1 text-xs font-bold text-[#137333]">
              {editionVolunteers.length} bénévole{editionVolunteers.length > 1 ? "s" : ""}
            </span>
          </div>

          {editionVolunteers.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {editionVolunteers.map((v) => (
                <VolunteerCard key={v.id} volunteer={v} onSelect={setSelectedVolunteer} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#111827]">
                Aucun bénévole trouvé pour cette sélection.
              </p>
              <p className="text-xs text-[#5F6368]">
                Essayez une autre édition ou réinitialisez les filtres.
              </p>
            </div>
          )}
        </section>
      </div>

      <VolunteerProfileModal
        volunteer={selectedVolunteer}
        allEvents={events}
        onClose={() => setSelectedVolunteer(null)}
      />
    </div>
  );
}
