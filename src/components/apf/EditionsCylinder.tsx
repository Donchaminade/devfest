"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

export interface CylinderSlide {
  year: string;
  label: string;
  subtitle: string;
  image: string;
  href: string;
  color: string;
}

const MIN_FACES = 12;
const AUTO_MS = 4500;
const easeInOutQuad = (x: number) =>
  x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

export function EditionsCylinder({ slides }: { slides: CylinderSlide[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [itemW, setItemW] = useState(380);
  const [active, setActive] = useState(0);

  const faces = useMemo(() => {
    if (!slides.length) return [];
    const total = Math.max(MIN_FACES, slides.length);
    return Array.from({ length: total }, (_, i) => slides[i % slides.length]);
  }, [slides]);

  const n = faces.length;
  const step = n ? 360 / n : 0;
  const radius = n
    ? itemW / (2 * Math.tan(Math.PI / n)) + (itemW < 360 ? 14 : 26)
    : 0;

  const st = useRef({
    rot: 0,
    paused: false,
    dragging: false,
    dragX: 0,
    dragRot: 0,
    lastAuto: 0,
    tween: null as null | { from: number; to: number; t0: number },
  });

  useEffect(() => {
    const measure = () => {
      const el = wrapRef.current?.querySelector<HTMLElement>(".apf-cylinder-item");
      if (el && el.offsetWidth > 0) setItemW(el.offsetWidth);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const apply = useCallback(() => {
    const s = st.current;
    if (ringRef.current) {
      ringRef.current.style.transform = `translateZ(${-radius}px) rotateX(-3deg) rotateY(${s.rot}deg)`;
    }
    if (n) {
      const idx = ((Math.round(-s.rot / step) % n) + n) % n;
      setActive((a) => (a === idx ? a : idx));
    }
  }, [radius, n, step]);

  useEffect(() => {
    if (!n) return;
    let raf = 0;
    st.current.lastAuto = performance.now();
    const loop = (now: number) => {
      const s = st.current;
      if (s.tween) {
        const k = Math.min(1, (now - s.tween.t0) / 680);
        s.rot = s.tween.from + (s.tween.to - s.tween.from) * easeInOutQuad(k);
        if (k >= 1) s.tween = null;
      } else if (!s.paused && !s.dragging && now - s.lastAuto >= AUTO_MS) {
        s.lastAuto = now;
        const snapped = Math.round(s.rot / step) * step;
        s.tween = { from: s.rot, to: snapped - step, t0: now };
      }
      apply();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [n, step, apply]);

  const nudge = (dir: 1 | -1) => {
    const s = st.current;
    const snapped = Math.round(s.rot / step) * step;
    s.tween = { from: s.rot, to: snapped - dir * step, t0: performance.now() };
    s.lastAuto = performance.now();
  };

  if (!faces.length) return null;
  const current = faces[active % faces.length];

  return (
    <div className="space-y-6">
      <div
        ref={wrapRef}
        className="apf-cylinder overflow-hidden"
        onMouseEnter={() => {
          st.current.paused = true;
        }}
        onMouseLeave={() => {
          st.current.paused = false;
          st.current.dragging = false;
        }}
        onPointerDown={(e) => {
          st.current.dragging = true;
          st.current.dragX = e.clientX;
          st.current.dragRot = st.current.rot;
          st.current.tween = null;
        }}
        onPointerMove={(e) => {
          if (!st.current.dragging) return;
          st.current.rot = st.current.dragRot + (e.clientX - st.current.dragX) * 0.25;
        }}
        onPointerUp={() => {
          st.current.dragging = false;
          st.current.lastAuto = performance.now();
        }}
      >
        <div ref={ringRef} className="apf-cylinder-ring">
          {faces.map((face, i) => (
            <Link
              key={i}
              href={face.href}
              draggable={false}
              className="apf-cylinder-item block overflow-hidden rounded-2xl border border-[var(--border)] shadow-xl bg-[#1D1D1B]"
              style={{
                transform: `rotateY(${i * step}deg) translateZ(${radius}px)`,
              }}
            >
              <img
                src={face.image}
                alt={face.label}
                loading="eager"
                draggable={false}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent p-4 flex flex-col justify-end">
                <span
                  className="inline-flex w-fit rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white mb-1.5"
                  style={{ backgroundColor: face.color }}
                >
                  {face.year}
                </span>
                <p className="font-apf text-sm md:text-base font-extrabold text-white leading-tight">
                  {face.label}
                </p>
                <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-1">
                  {face.subtitle}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Active pill + APF prev/next controls */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => nudge(-1)}
          aria-label="Édition précédente"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#4285F4] text-white hover:bg-[#2b6ee0] transition-colors cursor-pointer shadow-sm"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <Link
          href={current.href}
          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2 text-xs font-bold text-[var(--title)] hover:border-[#4285F4] transition-colors"
        >
          {current.label} · Voir l&apos;archive
        </Link>
        <button
          type="button"
          onClick={() => nudge(1)}
          aria-label="Édition suivante"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#4285F4] text-white hover:bg-[#2b6ee0] transition-colors cursor-pointer shadow-sm"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
