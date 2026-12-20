"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

export interface MazePhoto {
  id: number | string;
  src: string;
  caption?: string;
  edition?: string;
}

const SPANS = ["2x2", "1x1", "1x2", "1x1", "2x1", "1x1", "1x2", "2x1", "1x1", "2x2", "1x1", "2x1"];
const COLORS = ["#4285F4", "#F9AB00", "#EA4335", "#34A853"];

export function MazeGallery({
  photos,
  limit,
}: {
  photos: MazePhoto[];
  limit?: number;
}) {
  const list = (Array.isArray(photos) ? photos : []).slice(0, limit || undefined);
  const wrap = useRef<HTMLDivElement>(null);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const [paths, setPaths] = useState<string[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [open, setOpen] = useState<number | null>(null);

  const measure = useCallback(() => {
    const root = wrap.current;
    if (!root) return;
    const R = root.getBoundingClientRect();
    const pts = tiles.current
      .slice(0, list.length)
      .filter(Boolean)
      .map((el) => {
        const r = el!.getBoundingClientRect();
        return { x: r.left - R.left + r.width / 2, y: r.top - R.top + r.height / 2 };
      });
    setBox({ w: Math.max(1, R.width), h: Math.max(1, R.height) });
    if (pts.length < 2) {
      setPaths([]);
      return;
    }
    setPaths(
      COLORS.map((_, c) => {
        const o = (c - 1.5) * 5;
        return pts.reduce((d, p, i) => {
          if (i === 0) return `M ${p.x + o} ${p.y + o}`;
          return i % 2
            ? `${d} H ${p.x + o} V ${p.y + o}`
            : `${d} V ${p.y + o} H ${p.x + o}`;
        }, "");
      })
    );
  }, [list.length]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [measure]);

  const close = useCallback(() => setOpen(null), []);
  const go = useCallback(
    (d: number) =>
      setOpen((i) => (i === null ? i : (i + d + list.length) % list.length)),
    [list.length]
  );

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, close, go]);

  if (!list.length) return null;

  return (
    <>
      <div ref={wrap} className="apf-maze">
        {/* Orthogonal colored corridor lines connecting the tiles (exact APF MazeGallery signature) */}
        <svg
          className="apf-maze-paths"
          width={box.w}
          height={box.h}
          viewBox={`0 0 ${box.w} ${box.h}`}
          aria-hidden="true"
        >
          {paths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={COLORS[i]}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.78}
            />
          ))}
        </svg>

        {list.map((p, i) => (
          <button
            key={p.id ?? i}
            ref={(el) => {
              tiles.current[i] = el;
            }}
            type="button"
            onClick={() => setOpen(i)}
            className={`apf-maze-tile apf-maze-${SPANS[i % SPANS.length]} group cursor-pointer text-left`}
            aria-label={p.caption || `Photo ${i + 1}`}
          >
            <img
              src={p.src}
              alt={p.caption || "Photo GDG Lomé"}
              loading="eager"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <span className="apf-maze-corner" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 flex items-end p-3.5">
              {p.caption && (
                <span className="text-xs font-semibold text-white line-clamp-2">
                  {p.caption}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>

      {open !== null && (
        <div
          className="apf-lightbox"
          role="dialog"
          aria-modal="true"
          onClick={close}
        >
          <img
            src={list[open].src}
            alt={list[open].caption || "Photo GDG Lomé"}
            className="max-h-[84vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              go(-1);
            }}
            aria-label="Photo précédente"
            className="absolute left-4 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              go(1);
            }}
            aria-label="Photo suivante"
            className="absolute right-4 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={close}
            aria-label="Fermer"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 text-center">
            {list[open].caption && (
              <p className="text-sm font-semibold text-white">{list[open].caption}</p>
            )}
            <p className="text-xs text-white/70 mt-1">
              {open + 1} / {list.length}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
