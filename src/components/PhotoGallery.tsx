"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

interface PhotoItem {
  src: string;
  caption: string;
}

export function PhotoGallery({ photos }: { photos: PhotoItem[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const openAt = (i: number) => setActiveIndex(i);
  const close = () => setActiveIndex(null);
  const prev = () =>
    setActiveIndex((i) =>
      i === null ? null : (i - 1 + photos.length) % photos.length
    );
  const next = () =>
    setActiveIndex((i) => (i === null ? null : (i + 1) % photos.length));

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {photos.map((photo, idx) => (
          <button
            key={photo.src + idx}
            type="button"
            onClick={() => openAt(idx)}
            className={`group relative overflow-hidden rounded-2xl border text-left cursor-pointer ${
              idx === 0 ? "col-span-2 row-span-2 aspect-[16/11]" : "aspect-[4/3]"
            }`}
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--surface)",
            }}
          >
            <img
              src={photo.src}
              alt={photo.caption}
              loading="eager"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3.5 py-3 opacity-0 group-hover:opacity-100 transition-opacity">
              <p className="text-xs font-medium text-white line-clamp-1">
                {photo.caption}
              </p>
            </div>
          </button>
        ))}
      </div>

      {activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu photo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
          onClick={close}
        >
          <div
            className="relative max-w-4xl w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={close}
              aria-label="Fermer"
              className="absolute -top-12 right-0 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="overflow-hidden rounded-2xl bg-black border border-white/10">
              <img
                src={photos[activeIndex].src}
                alt={photos[activeIndex].caption}
                className="max-h-[75vh] w-full object-contain"
              />
              <div className="flex items-center justify-between gap-4 px-5 py-3.5 bg-[#111827] text-white">
                <p className="text-sm font-medium">
                  {photos[activeIndex].caption}
                </p>
                <span className="etiquette text-slate-400 shrink-0">
                  {activeIndex + 1} / {photos.length}
                </span>
              </div>
            </div>

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prev}
                  aria-label="Photo précédente"
                  className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label="Photo suivante"
                  className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
