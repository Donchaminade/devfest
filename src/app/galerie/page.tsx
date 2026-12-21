"use client";

import React, { useEffect, useMemo, useState } from "react";
import { PageHero } from "@/components/apf/PageHero";
import { MazeGallery, type MazePhoto } from "@/components/apf/MazeGallery";
import { VideoCarousel, type GalleryVideoItem } from "@/components/apf/VideoCarousel";

const FALLBACK_PHOTOS: (MazePhoto & { category: string })[] = [
  { id: "g1", src: "/images/devfest-2026/devfest-2026-01.jpg", caption: "Photo de groupe DevFest Lomé 2026 — Blue Zone", category: "DevFest 2026" },
  { id: "g2", src: "/images/devfest-2026/devfest-2026-02.jpg", caption: "Les participants réunis pour la photo de groupe", category: "DevFest 2026" },
  { id: "g3", src: "/images/gallery/io-extended-2026-01.webp", caption: "Google I/O Extended Lomé 2026 · Atelier IA", category: "Google I/O Extended" },
  { id: "g4", src: "/images/gallery/devfest-2025-01.webp", caption: "Communauté DevFest Lomé 2025", category: "DevFest 2025" },
  { id: "g5", src: "/images/devfest-2026/devfest-2026-03.jpg", caption: "L'équipe d'organisation et les partenaires devant le mur des sponsors", category: "DevFest 2026" },
  { id: "g6", src: "/images/devfest-2026/devfest-2026-04.jpg", caption: "Participants et organisateurs devant le photocall DevFest Lomé 2026", category: "DevFest 2026" },
  { id: "g7", src: "/images/devfest-2026/devfest-2026-05.jpg", caption: "Souvenirs au photocall DevFest Lomé 2026", category: "DevFest 2026" },
  { id: "g8", src: "/images/devfest-2026/devfest-2026-06.jpg", caption: "Intervention sur scène · DevFest Lomé 2026", category: "DevFest 2026" },
  { id: "g9", src: "/images/devfest-2026/devfest-2026-07.jpg", caption: "Session technique devant la bannière DevFest Lomé", category: "DevFest 2026" },
  { id: "g10", src: "/images/devfest-2026/devfest-2026-08.jpg", caption: "Prise de parole d'une intervenante", category: "DevFest 2026" },
  { id: "g11", src: "/images/devfest-2026/devfest-2026-09.jpg", caption: "Conférence · DevFest Lomé 2026", category: "DevFest 2026" },
  { id: "g12", src: "/images/devfest-2026/devfest-2026-10.jpg", caption: "Keynote · DevFest Lomé 2026", category: "DevFest 2026" },
  { id: "g13", src: "/images/devfest-2026/devfest-2026-11.jpg", caption: "L'auditorium de la Blue Zone pendant les conférences", category: "DevFest 2026" },
  { id: "g14", src: "/images/devfest-2026/devfest-2026-12.jpg", caption: "Le public dans l'auditorium", category: "DevFest 2026" },
  { id: "g15", src: "/images/devfest-2026/devfest-2026-13.jpg", caption: "Participants attentifs pendant une session", category: "DevFest 2026" },
  { id: "g16", src: "/images/devfest-2026/devfest-2026-14.jpg", caption: "Ambiance dans la salle · DevFest Lomé 2026", category: "DevFest 2026" },
  { id: "g17", src: "/images/devfest-2026/devfest-2026-15.jpg", caption: "Accueil et enregistrement des participants", category: "DevFest 2026" },
  { id: "g18", src: "/images/devfest-2026/devfest-2026-16.jpg", caption: "Les bénévoles GDG Lomé mobilisés", category: "DevFest 2026" },
  { id: "g19", src: "/images/devfest-2026/devfest-2026-17.jpg", caption: "Pause conviviale et restauration", category: "DevFest 2026" },
  { id: "g20", src: "/images/devfest-2026/devfest-2026-18.jpg", caption: "Networking et échanges entre participants", category: "DevFest 2026" },
  { id: "g21", src: "/images/gallery/io-extended-2026-02.webp", caption: "Codelabs Gemini & Android — I/O Extended", category: "Google I/O Extended" },
  { id: "g22", src: "/images/gallery/devfest-2025-02.webp", caption: "Conférence plénière DevFest Lomé 2025", category: "DevFest 2025" },
  { id: "g23", src: "/images/gallery/devfest-2025-03.webp", caption: "Souvenirs DevFest Lomé 2025", category: "DevFest 2025" },
];

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

type GalleryPhoto = MazePhoto & { category: string };
type MediaFilter = "all" | "photos" | "videos";

export default function GaleriePage() {
  const [filter, setFilter] = useState("Toutes");
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>("all");
  const [allPhotos, setAllPhotos] = useState<GalleryPhoto[]>(FALLBACK_PHOTOS);
  const [allVideos, setAllVideos] = useState<GalleryVideoItem[]>([]);

  useEffect(() => {
    if (!API_BASE) return;
    let active = true;
    const load = () => {
      fetch(API_BASE + "/gallery", { headers: { Accept: "application/json" }, cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          const rows = json?.data;
          if (!active || !Array.isArray(rows) || rows.length === 0) return;

          const photos: GalleryPhoto[] = [];
          const videos: GalleryVideoItem[] = [];

          rows.forEach((r: Record<string, unknown>, idx: number) => {
            if (!r) return;
            const mediaType = String(r.mediaType ?? r.media_type ?? "photo").toLowerCase();
            const edition = String(r.edition ?? r.category ?? "DevFest 2026");
            if (mediaType === "video") {
              const videoUrl = String(r.videoUrl ?? r.video_url ?? "").trim();
              if (!videoUrl) return;
              videos.push({
                id: String(r.id ?? "vid-" + idx),
                caption: String(r.caption ?? r.title ?? "Vidéo GDG Lomé"),
                description: String(r.description ?? ""),
                edition,
                src: String(r.src ?? ""),
                videoUrl,
                videoProvider: r.videoProvider ? String(r.videoProvider) : null,
              });
            } else if (typeof r.src === "string" && r.src !== "") {
              photos.push({
                id: String(r.id ?? "gal-" + idx),
                src: String(r.src),
                caption: String(r.caption ?? ""),
                category: edition,
              });
            }
          });

          if (photos.length > 0) setAllPhotos(photos);
          setAllVideos(videos);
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

  const hasVideos = allVideos.length > 0;

  const categories = useMemo(
    () => [
      "Toutes",
      ...Array.from(
        new Set([
          ...allPhotos.map((p) => p.category),
          ...allVideos.map((v) => v.edition),
        ])
      ),
    ],
    [allPhotos, allVideos]
  );

  const photos = useMemo(
    () =>
      filter === "Toutes"
        ? allPhotos
        : allPhotos.filter((p) => p.category === filter),
    [filter, allPhotos]
  );

  const videos = useMemo(
    () =>
      filter === "Toutes"
        ? allVideos
        : allVideos.filter((v) => v.edition === filter),
    [filter, allVideos]
  );

  const showVideos = hasVideos && (mediaFilter === "all" || mediaFilter === "videos") && videos.length > 0;
  const showPhotos = !hasVideos || mediaFilter === "all" || mediaFilter === "photos";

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
          <div className="flex flex-col gap-3">
            {hasVideos && (
              <div className="flex flex-wrap gap-2" data-media-filters="true">
                {(
                  [
                    { id: "all", label: "Tous" },
                    { id: "photos", label: "Photos (" + allPhotos.length + ")" },
                    { id: "videos", label: "Vidéos (" + allVideos.length + ")" },
                  ] as { id: MediaFilter; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMediaFilter(tab.id)}
                    className={
                      "rounded-full px-4 py-2 text-xs font-bold border transition cursor-pointer " +
                      (mediaFilter === tab.id
                        ? "border-[#111827] bg-[#111827] text-white"
                        : "border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F9FAFB]")
                    }
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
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
          </div>
        }
      />

      {showVideos && (
        <section className="apf-section pb-6">
          <div className="apf-container">
            <VideoCarousel videos={videos} />
          </div>
        </section>
      )}

      {showPhotos && (
        <section className={showVideos ? "apf-section pt-6" : "apf-section"}>
          <div className="apf-container">
            <MazeGallery photos={photos} />
          </div>
        </section>
      )}
    </div>
  );
}
