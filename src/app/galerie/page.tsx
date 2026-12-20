"use client";

import React, { useMemo, useState } from "react";
import { SlantedBrandBars, TunnelLines } from "@/components/TunnelDecor";
import { PhotoGallery } from "@/components/PhotoGallery";

interface AlbumPhoto {
  src: string;
  caption: string;
  album:
    | "DevFest 2026"
    | "Google I/O Extended 2026"
    | "DevFest 2025"
    | "DevFest 2023";
}

const ALL_PHOTOS: AlbumPhoto[] = [
  { src: "/images/gallery/devfest-2026-01.webp", caption: "DevFest Lomé 2026 · Jour 1 à la Blue Zone", album: "DevFest 2026" },
  { src: "/images/gallery/devfest-2026-j2-01.webp", caption: "DevFest Lomé 2026 · Jour 2 à l'Hôtel SARAKAWA", album: "DevFest 2026" },
  { src: "/images/gallery/devfest-2026-j2-02.webp", caption: "Fireside chats & panels · Hôtel SARAKAWA", album: "DevFest 2026" },
  { src: "/images/gallery/devfest-2026-j2-03.webp", caption: "Clôture & networking · DevFest 2026 Jour 2", album: "DevFest 2026" },
  { src: "/images/gallery/devfest-2026-02.webp", caption: "Keynotes et conférences techniques", album: "DevFest 2026" },
  { src: "/images/gallery/devfest-2026-03.webp", caption: "La communauté développeurs de Lomé réunie", album: "DevFest 2026" },
  { src: "/images/gallery/devfest-2026-05.webp", caption: "Ateliers pratiques & Codelabs IA", album: "DevFest 2026" },
  { src: "/images/gallery/devfest-2026-06.webp", caption: "Intervenants sur scène · Blue Zone", album: "DevFest 2026" },
  { src: "/images/gallery/lieu-hotel-sarakawa.webp", caption: "Hôtel SARAKAWA · Lieu du Jour 2", album: "DevFest 2026" },
  { src: "/images/gallery/io-extended-2026-01.webp", caption: "Google I/O Extended Lomé 2026 · Salle principale", album: "Google I/O Extended 2026" },
  { src: "/images/gallery/io-extended-2026-02.webp", caption: "Google I/O Extended Lomé 2026 · Sessions & démos", album: "Google I/O Extended 2026" },
  { src: "/images/gallery/devfest-2025-01.webp", caption: "DevFest Lomé 2025 · Communauté tech", album: "DevFest 2025" },
  { src: "/images/gallery/devfest-2025-02.webp", caption: "DevFest Lomé 2025 · Échanges & conférences", album: "DevFest 2025" },
  { src: "/images/gallery/devfest-2025-03.webp", caption: "DevFest Lomé 2025 · Networking", album: "DevFest 2025" },
  { src: "/images/archives-2023/swags/single-shirt.webp", caption: "T-shirt officiel DevFest Lomé 2023", album: "DevFest 2023" },
  { src: "/images/archives-2023/swags/tasse.webp", caption: "Mug collector GDG Lomé 2023", album: "DevFest 2023" },
  { src: "/images/archives-2023/swags/bloc_note.webp", caption: "Carnet DevFest 2023", album: "DevFest 2023" },
];

const FILTERS = [
  "Toutes",
  "DevFest 2026",
  "Google I/O Extended 2026",
  "DevFest 2025",
  "DevFest 2023",
] as const;

export default function GaleriePage() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Toutes");

  const visible = useMemo(() => {
    if (filter === "Toutes") return ALL_PHOTOS;
    return ALL_PHOTOS.filter((p) => p.album === filter);
  }, [filter]);

  return (
    <div className="cadre py-8 md:py-10 animate-fade-up space-y-8">
      <section className="relative overflow-hidden rounded-[28px] bg-[#1D1D1B] text-white px-6 py-10 md:px-12 md:py-12">
        <TunnelLines dark />
        <SlantedBrandBars subtle />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border-[16px] border-[#4285F4]/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 -bottom-10 h-20 w-20 rounded-full bg-[#F9AB00]"
        />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#F9AB00]">
            <span className="h-[2px] w-7 bg-[#F9AB00]" />
            ALBUMS OFFICIELS GDG LOMÉ
          </span>
          <h1 className="condensed-banner-title text-5xl md:text-6xl mt-3">
            LA <span className="text-[#8AB4F8]">GALERIE</span>
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed">
            Revivez les temps forts de DevFest 2026, Google I/O Extended 2026,
            DevFest 2025 et DevFest 2023. Cliquez sur une photo pour l&apos;ouvrir
            en plein écran.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => {
            const active = filter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className="rounded-full px-4 py-1.5 text-xs font-semibold border transition-colors cursor-pointer"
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
        <span className="etiquette" style={{ color: "var(--muted)" }}>
          {visible.length} photos
        </span>
      </div>

      <PhotoGallery photos={visible} />
    </div>
  );
}
