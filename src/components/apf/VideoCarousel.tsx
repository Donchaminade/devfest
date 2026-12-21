"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Film, Play, X } from "lucide-react";
import { parseVideoUrl } from "@/lib/video";

export interface GalleryVideoItem {
  id: string;
  caption: string;
  description?: string;
  edition: string;
  src?: string;
  videoUrl: string;
  videoProvider?: string | null;
}

export function VideoCarousel({ videos }: { videos: GalleryVideoItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const list = useMemo(
    () => videos.filter((v) => v.videoUrl && v.videoUrl.trim() !== ""),
    [videos]
  );

  // Duplique proprement les cartes pour garantir une boucle circulaire continue fluide
  // même lorsqu'il n'y a que 1, 2 ou 3 vidéos.
  const loopItems = useMemo(() => {
    if (list.length === 0) return [];
    const repeat = Math.max(2, Math.ceil(8 / list.length));
    const singleHalf: { item: GalleryVideoItem; origIdx: number; key: string }[] = [];
    for (let r = 0; r < repeat; r++) {
      list.forEach((item, origIdx) => {
        singleHalf.push({ item, origIdx, key: "a-" + r + "-" + item.id + "-" + origIdx });
      });
    }
    const secondHalf = singleHalf.map((entry, i) => ({
      ...entry,
      key: "b-" + i + "-" + entry.item.id,
    }));
    return [...singleHalf, ...secondHalf];
  }, [list]);

  const close = useCallback(() => setOpenIndex(null), []);
  const step = useCallback(
    (dir: number) =>
      setOpenIndex((idx) => (idx === null ? null : (idx + dir + list.length) % list.length)),
    [list.length]
  );

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [openIndex, close, step]);

  const nudgeScroll = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 340, behavior: "smooth" });
  };

  if (list.length === 0) return null;

  const activeVideo = openIndex !== null ? list[openIndex] : null;
  const activeParsed = activeVideo ? parseVideoUrl(activeVideo.videoUrl, activeVideo.src) : null;
  const durationSec = Math.max(24, Math.min(60, loopItems.length * 4));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#4285F4]">
            Vidéos &amp; Aftermovies
          </p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-[#111827] sm:text-2xl">
            Revivez les temps forts en vidéo
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => nudgeScroll(-1)}
            aria-label="Défiler vers la gauche"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#374151] transition hover:bg-[#F9FAFB] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => nudgeScroll(1)}
            aria-label="Défiler vers la droite"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#374151] transition hover:bg-[#F9FAFB] cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="relative overflow-x-auto overflow-y-hidden pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
        data-video-carousel="true"
      >
        <div
          className={"gdg-video-track" + (paused || openIndex !== null ? " is-paused" : "")}
          style={{ ["--marquee-duration" as string]: durationSec + "s" }}
        >
          {loopItems.map(({ item, origIdx, key }) => {
            const parsed = parseVideoUrl(item.videoUrl, item.src);
            return (
              <button
                key={key}
                type="button"
                onClick={() => setOpenIndex(origIdx)}
                data-video-card="true"
                className="group relative flex w-[280px] sm:w-[320px] shrink-0 flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white text-left transition-transform duration-300 hover:-translate-y-0.5 cursor-pointer"
                aria-label={"Lire la vidéo : " + item.caption}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[#111827]">
                  {parsed.thumbnailUrl ? (
                    <img
                      src={parsed.thumbnailUrl}
                      alt={item.caption}
                      loading="lazy"
                      draggable={false}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#111827] text-white/70">
                      <Film className="h-10 w-10" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/25 transition-colors group-hover:bg-black/35 flex items-center justify-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#111827] shadow-md transition-transform duration-200 group-hover:scale-110">
                      <Play className="h-5 w-5 fill-[#111827] ml-0.5" />
                    </span>
                  </div>
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                    {parsed.providerLabel}
                  </span>
                  {item.edition && (
                    <span className="absolute right-3 top-3 inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-[#111827]">
                      {item.edition}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <p className="text-sm font-bold text-[#111827] line-clamp-1">
                    {item.caption}
                  </p>
                  {item.description ? (
                    <p className="mt-1 text-xs leading-relaxed text-[#5F6368] line-clamp-2">
                      {item.description}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-[#5F6368]">
                      Cliquez pour lancer la lecture
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lightbox pop-up : charge le lecteur uniquement au clic */}
      {activeVideo && activeParsed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.caption}
          data-video-lightbox="true"
          onClick={close}
        >
          <div
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#111827] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex rounded-full bg-[#4285F4]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#8AB4F8]">
                    {activeParsed.providerLabel}
                  </span>
                  {activeVideo.edition && (
                    <span className="text-xs text-white/60">{activeVideo.edition}</span>
                  )}
                </div>
                <h3 className="mt-1 truncate text-sm font-bold text-white sm:text-base">
                  {activeVideo.caption}
                </h3>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Fermer la vidéo"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative aspect-video w-full bg-black">
              {activeParsed.isIframe ? (
                <iframe
                  src={activeParsed.embedUrl}
                  title={activeVideo.caption}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              ) : (
                <video
                  src={activeParsed.embedUrl}
                  poster={activeParsed.thumbnailUrl || undefined}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="h-full w-full"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
              <p className="text-xs leading-relaxed text-white/80 sm:text-sm">
                {activeVideo.description || activeVideo.caption}
              </p>
              {list.length > 1 && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Vidéo précédente"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <span className="text-xs text-white/60 tabular-nums">
                    {(openIndex ?? 0) + 1} / {list.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Vidéo suivante"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
