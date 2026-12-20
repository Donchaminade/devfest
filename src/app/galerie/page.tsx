"use client";

import React, { useEffect, useMemo, useState } from "react";
import { PageHero } from "@/components/apf/PageHero";
import { MazeGallery, type MazePhoto } from "@/components/apf/MazeGallery";

const FALLBACK_PHOTOS: (MazePhoto & { category: string })[] = [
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

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

type GalleryPhoto = MazePhoto & { category: string };

export default function GaleriePage() {
  const [filter, setFilter] = useState("Toutes");
  // Photos gérées depuis l'Admin (Hostinger). Tant que l'API ne répond pas,
  // on garde la liste d'origine du site.
  const [allPhotos, setAllPhotos] = useState<GalleryPhoto[]>(FALLBACK_PHOTOS);

  useEffect(() => {
    if (!API_BASE) return;
    let active = true;
    const load = () => {
      fetch(API_BASE + "/gallery", { headers: { Accept: "application/json" }, cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          const rows = json?.data;
          if (!active || !Array.isArray(rows) || rows.length === 0) return;
          setAllPhotos(
            rows
              .filter((r: Record<string, unknown>) => r && typeof r.src === "string" && r.src !== "")
              .map((r: Record<string, unknown>, idx: number) => ({
                id: String(r.id ?? "gal-" + idx),
                src: String(r.src),
                caption: String(r.caption ?? ""),
                category: String(r.edition ?? r.category ?? "DevFest 2026"),
              }))
          );
        })
        .catch(() => undefined);
    };
    load();
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const categories = useMemo(
    () => ["Toutes", ...Array.from(new Set(allPhotos.map((p) => p.category)))],
    [allPhotos]
  );

  const photos = useMemo(
    () =>
      filter === "Toutes"
        ? allPhotos
        : allPhotos.filter((p) => p.category === filter),
    [filter, allPhotos]
  );

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle="SOUVENIRS & MOMENTS FORTS"
        breadcrumbLabel="Galerie"
        title={
          <>
            Galerie <span className="text-[#4285F4]">Communautaire</span>
          </>
        }
        subtitle="Revivez l'énergie de nos DevFest, Google I/O Extended, Build with AI et ateliers pratiques à Lomé."
        accent="yellow"
        actions={
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={
                  "gdg-filter rounded-full px-4 py-2 text-xs font-bold border " +
                  (filter === cat ? "is-active" : "")
                }
              >
                {cat}
              </button>
            ))}
          </div>
        }
      />

      <section className="apf-section">
        <div className="apf-container">
          <MazeGallery photos={photos} />
        </div>
      </section>
    </div>
  );
}
