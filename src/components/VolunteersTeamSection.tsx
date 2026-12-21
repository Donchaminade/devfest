"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Users } from "lucide-react";
import { useSiteData } from "@/lib/store";
import { celluleColors } from "@/lib/format";
import {
  SocialIcon,
  VolunteerProfileModal,
  getVolunteerSocialLinks,
} from "@/components/VolunteerProfileModal";
import type { VolunteerItem } from "@/lib/types";

export function isCoreTeamMember(v: VolunteerItem): boolean {
  if (typeof v.isCoreTeam === "boolean") return v.isCoreTeam;
  if (v.memberType === "core_team") return true;
  return /^(responsable|co-lead|organisateur|lead)$/i.test((v.badge || "").trim());
}

export function VolunteerCard({
  volunteer,
  onSelect,
}: {
  volunteer: VolunteerItem;
  onSelect: (v: VolunteerItem) => void;
}) {
  const isCore = isCoreTeamMember(volunteer);
  const roles = volunteer.roles?.length ? volunteer.roles : volunteer.role ? [volunteer.role] : [];
  const cellules = volunteer.cellules?.length ? volunteer.cellules : [volunteer.cellule];
  const socials = getVolunteerSocialLinks(volunteer);

  return (
    <button
      type="button"
      onClick={() => onSelect(volunteer)}
      className="group w-full text-left flex flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white transition-all hover:border-[#4285F4]/60 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4285F4]"
    >
      <div className="relative h-52 w-full overflow-hidden bg-[#F8FAFC]">
        {volunteer.photo ? (
          <img
            src={volunteer.photo}
            alt={volunteer.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-3xl font-bold text-[#4285F4]">
            {volunteer.name.slice(0, 1).toUpperCase()}
          </div>
        )}
        <span
          className={`absolute top-3 left-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ${
            isCore
              ? "bg-white/95 text-[#1A56DB] border border-[#4285F4]/25"
              : "bg-white/95 text-[#137333] border border-[#34A853]/25"
          }`}
        >
          {isCore ? "Core Team" : volunteer.badge || "Bénévole"}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4 space-y-2.5">
        <div>
          <h3 className="text-sm font-bold text-[#111827] group-hover:text-[#4285F4] transition-colors line-clamp-1">
            {volunteer.name}
          </h3>
          <p className="text-xs text-[#5F6368] mt-0.5">{roles.join(" · ")}</p>
        </div>

        <div className="flex flex-wrap gap-1">
          {cellules.map((cel) => {
            const col = celluleColors(cel);
            return (
              <span
                key={cel}
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{ backgroundColor: col.bg, color: col.text }}
              >
                {cel}
              </span>
            );
          })}
        </div>

        <div className="mt-auto pt-2.5 border-t border-[#F1F3F6] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#5F6368]">
            {socials.length > 0 ? (
              socials.map((s) => (
                <span
                  key={s.platform}
                  title={s.label}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F8FAFC] border border-[#E5E7EB] text-[#374151]"
                >
                  <SocialIcon platform={s.platform} className="h-3 w-3" />
                </span>
              ))
            ) : (
              <span className="text-[11px] text-[#9CA3AF]">
                {volunteer.editions.length} édition{volunteer.editions.length > 1 ? "s" : ""}
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4285F4]">
            Voir la fiche
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </button>
  );
}

interface VolunteersTeamSectionProps {
  eventId?: string;
  editionYear?: string;
  editionTitle?: string;
  compact?: boolean;
}

export function VolunteersTeamSection({
  eventId,
  editionYear,
  editionTitle,
}: VolunteersTeamSectionProps) {
  const { volunteers, events } = useSiteData();
  const [selected, setSelected] = useState<VolunteerItem | null>(null);

  const { coreTeam, editionVolunteers } = useMemo(() => {
    const core = volunteers.filter((v) => isCoreTeamMember(v));
    const nonCore = volunteers.filter((v) => !isCoreTeamMember(v));

    const matchedVolunteers = nonCore.filter((v) => {
      if (eventId && v.eventIds?.includes(eventId)) return true;
      if (editionYear) {
        const hasYear = v.editions.some((e) => e.includes(editionYear));
        if (hasYear) return true;
      }
      if (editionTitle) {
        const normTitle = editionTitle.toLowerCase();
        const hasTitle = v.editions.some(
          (e) => normTitle.includes(e.toLowerCase()) || e.toLowerCase().includes(normTitle)
        );
        if (hasTitle) return true;
      }
      return !eventId && !editionYear && !editionTitle;
    });

    return {
      coreTeam: core,
      editionVolunteers: matchedVolunteers,
    };
  }, [volunteers, eventId, editionYear, editionTitle]);

  if (coreTeam.length === 0 && editionVolunteers.length === 0) return null;

  return (
    <section
      className="py-10 border-t border-[#E5E7EB]"
      aria-label="Équipe organisatrice et bénévoles"
    >
      <div className="apf-container space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#34A853]">
              ÉQUIPE &amp; BÉNÉVOLES GDG LOMÉ
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111827]">
              {editionTitle ? `L'équipe mobilisée — ${editionTitle}` : "Core Team & Bénévoles"}
            </h2>
            <p className="text-xs sm:text-sm text-[#5F6368]">
              Cliquez sur un profil pour consulter ses détails, son nombre total d&apos;événements, ses attestations et ses réseaux.
            </p>
          </div>
          <Link
            href="/benevoles"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4285F4] hover:underline shrink-0"
          >
            Voir toute l&apos;équipe
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Core Team — always displayed at top */}
        {coreTeam.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0FE] px-3 py-1 text-xs font-bold text-[#1A56DB]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Core Team · Organisateurs ({coreTeam.length})
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {coreTeam.map((vol) => (
                <VolunteerCard key={vol.id} volunteer={vol} onSelect={setSelected} />
              ))}
            </div>
          </div>
        )}

        {/* Per-edition / event volunteers */}
        {editionVolunteers.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-3 py-1 text-xs font-bold text-[#137333]">
                <Users className="h-3.5 w-3.5" />
                Bénévoles {editionYear ? `de l'édition ${editionYear}` : "de l'événement"} ({editionVolunteers.length})
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {editionVolunteers.map((vol) => (
                <VolunteerCard key={vol.id} volunteer={vol} onSelect={setSelected} />
              ))}
            </div>
          </div>
        )}
      </div>

      <VolunteerProfileModal
        volunteer={selected}
        allEvents={events}
        onClose={() => setSelected(null)}
      />
    </section>
  );
}
