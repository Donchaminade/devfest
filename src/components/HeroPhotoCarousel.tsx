"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export type HeroSlide = { src: string; alt: string };

/** Vraies photos de la communauté GDG Lomé / DevFest (assets locaux, format paysage). */
export const HERO_SLIDES: HeroSlide[] = [
  { src: "/images/devfest-2026/devfest-2026-01.jpg", alt: "Photo de groupe des participants · DevFest Lomé 2026" },
  { src: "/images/gallery/devfest-2026-j2-03.webp", alt: "Les participants réunis devant le stand GDG · DevFest Lomé 2026" },
  { src: "/images/devfest-2026/devfest-2026-04.jpg", alt: "Membres de la communauté · DevFest Lomé 2026" },
  { src: "/images/gallery/devfest-2025-01.webp", alt: "Photo de groupe · DevFest Lomé 2025" },
  { src: "/images/devfest-2026/devfest-2026-11.jpg", alt: "Le public dans la salle · DevFest Lomé 2026" },
  { src: "/images/devfest-2026/devfest-2026-18.jpg", alt: "Networking et échanges entre participants · DevFest Lomé 2026" },
  { src: "/images/gallery/io-extended-2026-02.webp", alt: "Codelabs pratiques · Google I/O Extended Lomé 2026" },
  { src: "/images/gallery/devfest-2025-02.webp", alt: "Ateliers techniques · DevFest Lomé 2025" },
];

const AUTOPLAY_MS = 5500;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function useHeroCarousel(count: number) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  const goTo = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);
  const next = useCallback(() => setIndex((i) => (i + 1) % count), [count]);
  const prev = useCallback(() => setIndex((i) => (i - 1 + count) % count), [count]);

  useEffect(() => {
    if (paused || reducedMotion || count <= 1) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setIndex((i) => (i + 1) % count);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [paused, reducedMotion, count, index]);

  return { index, next, prev, goTo, setPaused, reducedMotion };
}

/** Photos plein cadre + voile sombre uniforme, derrière le contenu du hero. */
export function HeroPhotoBackdrop({ slides, index, reducedMotion }: { slides: HeroSlide[]; index: number; reducedMotion: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0B1220]" aria-hidden="true" data-hero-backdrop="true">
      {slides.map((slide, i) => (
        <img
          key={slide.src}
          src={slide.src}
          alt=""
          loading={i === 0 ? "eager" : "lazy"}
          fetchPriority={i === 0 ? "high" : "low"}
          decoding="async"
          draggable={false}
          data-hero-slide={i}
          data-active={i === index ? "true" : "false"}
          className={
            "absolute inset-0 h-full w-full object-cover object-center ease-in-out " +
            (reducedMotion ? "" : "transition-opacity duration-1000 ") +
            (i === index ? "opacity-100" : "opacity-0")
          }
        />
      ))}
      {/* Voile sombre uniforme pour une lecture nette du texte sur chaque photo */}
      <div className="absolute inset-0 bg-[#0B1220]/[0.68]" />
      {/* Vignette très légère en haut et en bas */}
      <div className="absolute inset-x-0 top-0 h-28 bg-[#0B1220]/25" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-[#0B1220]/30" />
    </div>
  );
}

/** Contrôles discrets : ‹ ···· › */
export function HeroCarouselControls({
  count,
  index,
  onPrev,
  onNext,
  onGoTo,
}: {
  count: number;
  index: number;
  onPrev: () => void;
  onNext: () => void;
  onGoTo: (i: number) => void;
}) {
  return (
    <div
      className="absolute inset-x-0 bottom-5 z-20 flex items-center justify-center gap-3 sm:bottom-6"
      role="group"
      aria-label="Diaporama des photos GDG Lomé"
      data-hero-controls="true"
    >
      <button
        type="button"
        onClick={onPrev}
        aria-label="Photo précédente"
        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div className="flex items-center gap-1.5">
        {Array.from({ length: count }).map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onGoTo(i)}
            aria-label={`Afficher la photo ${i + 1} sur ${count}`}
            aria-current={i === index ? "true" : undefined}
            className="group flex h-6 items-center px-0.5"
          >
            <span
              className={
                "block h-1.5 rounded-full transition-all duration-300 " +
                (i === index ? "w-6 bg-[#4285F4]" : "w-1.5 bg-white/45 group-hover:bg-white/75")
              }
            />
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onNext}
        aria-label="Photo suivante"
        data-hero-next="true"
        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
