"use client";

import React, { useMemo, useState } from "react";
import { TunnelLines } from "@/components/TunnelDecor";
import { BrandBars } from "@/components/apf/BrandBars";
import { MazeGallery, type MazePhoto } from "@/components/apf/MazeGallery";

const ALL_PHOTOS: (MazePhoto & { category: string })[] = [
  { id: "g1", src: "/images/gallery/devfest-2026-01.webp", caption: "Photo de groupe DevFest Lomé 2026 — Blue Zone", category: "DevFest 2026" },
  { id: "g2", src: "/images/gallery/devfest-2026-j2-01.webp", caption: "DevFest Lomé 2026 · Jour 2 Hôtel SARAKAWA", category: "DevFest 2026" },
  { id: "g3", src: "/images/gallery/io-extended-2026-01.webp", caption: "Google I/O Extended Lomé 2026 · Atelier IA", category: "Google I/O Extended" },
  { id: "g4", src: "/images/gallery/devfest-2025-01.webp", caption: "Communauté DevFest Lomé 2025", category: "DevFest 2025" },
  { id: "g5", src: "/images/gallery/devfest-2026-j2-02.webp", caption: "Panel & networking DevFest 2026", category: "DevFest 2026" },
  { id: "g6", src: "/images/gallery/io-extended-2026-02.webp", caption: "Codelabs Gemini & Android — I/O Extended", category: "Google I/O Extended" },
  { id: "g7", src: "/images/gallery/devfest-2025-02.webp", caption: "Conférence plénière DevFest Lomé 2025", category: "DevFest 2025" },
  { id: "g8", src: "/images/gallery/devfest-2026-05.webp", caption: "Public & échanges DevFest Lomé 2026", category: "DevFest 2026" },
  { id: "g9", src: "/images/gallery/devfest-2026-02.webp", caption: "Keynote d'ouverture DevFest Lomé 2026", category: "DevFest 2026" },
  { id: "g10", src: "/images/gallery/devfest-2026-03.webp", caption: "Session technique Cloud & IA", category: "DevFest 2026" },
  { id: "g11", src: "/images/gallery/devfest-2026-04.webp", caption: "Équipe d'organisation & bénévoles", category: "DevFest 2026" },
  { id: "g12", src: "/images/gallery/devfest-2026-06.webp", caption: "Ambiance communauté GDG Lomé", category: "DevFest 2026" },
  { id: "g13", src: "/images/gallery/devfest-2026-07.webp", caption: "Intervenants & Q&A sur scène", category: "DevFest 2026" },
  { id: "g14", src: "/images/gallery/devfest-2026-08.webp", caption: "Rencontres partenaires & développeurs", category: "DevFest 2026" },
  { id: "g15", src: "/images/gallery/devfest-2025-03.webp", caption: "Souvenirs DevFest Lomé 2025", category: "DevFest 2025" },
  { id: "g16", src: "/images/gallery/devfest-2026-j2-03.webp", caption: "Clôture & chill-out Hôtel SARAKAWA", category: "DevFest 2026" },
];

const FILTERS = ["Toutes", "DevFest 2026", "Google I/O Extended", "DevFest 2025"];

export default function GaleriePage() {
  const [cat, setCat] = useState("Toutes");
  const filtered = useMemo(
    () => (cat === "Toutes" ? ALL_PHOTOS : ALL_PHOTOS.filter((p) => p.category === cat)),
    [cat]
  );

  return (
    <div className="cadre py-8 md:py-10 animate-fade-up space-y-8">
      <section className="relative overflow-hidden rounded-[28px] bg-[#1D1D1B] text-white px-6 py-10 md:px-12 md:py-12">
        <TunnelLines dark />
        <div className="pointer-events-none absolute -right-4 bottom-0 opacity-25">
          <BrandBars className="h-44 w-auto" />
        </div>
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.14em] text-[#F9AB00]">
            <span className="h-[2px] w-7 bg-[#F9AB00]" />
            GALERIE COMMUNAUTAIRE GDG LOMÉ
          </span>
          <h1 className="font-apf text-3xl md:text-5xl font-extrabold text-white mt-3 tracking-tight">
            La <span className="text-[#8AB4F8]">Galerie</span>
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed">
            Revivez les meilleurs moments de nos éditions DevFest, Google I/O Extended et
            meetups à Lomé. Cliquez sur une photo pour l&apos;ouvrir en plein écran.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => {
          const active = cat === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setCat(f)}
              className="rounded-full px-4 py-2 text-xs font-bold border transition-colors cursor-pointer"
              style={{
                backgroundColor: active ? "#4285F4" : "var(--surface)",
                borderColor: active ? "#4285F4" : "var(--border)",
                color: active ? "#FFFFFF" : "var(--ink)",
              }}
            >
              {f}
            </button>
          );
        })}
      </div>

      <MazeGallery photos={filtered} />
    </div>
  );
}
