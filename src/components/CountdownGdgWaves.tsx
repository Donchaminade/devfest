"use client";

import React, { useEffect, useId, useRef, useState } from "react";

/**
 * 4 lignes aux couleurs GDG en tracé d'électrocardiogramme (battements de cœur) :
 * elles arrivent droites depuis le bord gauche, puis, sur les 4 cartes du compte
 * à rebours, dessinent des pics QRS nets et anguleux : montée raide vers un pic
 * pointu au-dessus de JOURS, plongée raide vers un creux sous HEURES, remontée
 * vers un pic au-dessus de MINUTES, plongée vers un creux sous SECONDES, puis
 * retour à plat et lignes droites jusqu'au bord droit.
 *
 * Les portions situées derrière les cartes sont découpées par un masque SVG
 * (rectangles arrondis calés sur la position réelle des 4 cartes, avec une
 * petite marge extérieure) : aucune ligne n'est visible à travers les cartes.
 */
const COLORS = ["#4285F4", "#EA4335", "#F9AB00", "#34A853"];

type Box = { l: number; t: number; r: number; b: number; rad: number };
type Layout = {
  w: number;
  h: number;
  top: number; // décalage vertical du SVG par rapport au bloc des cartes
  boxes: Box[];
  labelBottom: number;
  controlsTop: number;
  mobile: boolean;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export function CountdownGdgWaves() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const rawId = useId();
  const maskId = `gdg-ecg-mask-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = () => {
      const wr = wrap.getBoundingClientRect();
      const timer = wrap.parentElement?.querySelector<HTMLElement>('[role="timer"]');
      const cards = timer ? (Array.from(timer.children) as HTMLElement[]) : [];
      if (cards.length !== 4) return;
      const boxes = cards.map((c) => {
        const cr = c.getBoundingClientRect();
        return {
          l: cr.left - wr.left,
          t: cr.top - wr.top,
          r: cr.right - wr.left,
          b: cr.bottom - wr.top,
          rad: parseFloat(getComputedStyle(c).borderTopLeftRadius) || 16,
        };
      });
      const label = Array.from(document.querySelectorAll("p")).find((p) =>
        /compte à rebours est lancé/i.test(p.textContent || ""),
      );
      const controls = document.querySelector<HTMLElement>("[data-hero-controls]");
      const labelBottom = label ? label.getBoundingClientRect().bottom - wr.top : boxes[0].t - 24;
      const controlsTop = controls
        ? controls.getBoundingClientRect().top - wr.top
        : boxes[0].b + 40;
      const top = -90;
      const h = wr.height + 180;
      setLayout({
        w: wr.width,
        h,
        top,
        boxes,
        labelBottom,
        controlsTop,
        mobile: window.innerWidth < 640,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    window.addEventListener("resize", measure);
    const t = window.setTimeout(measure, 600);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      window.clearTimeout(t);
    };
  }, []);

  let content: React.ReactNode = null;
  if (layout) {
    const { w, h, top, boxes, labelBottom, controlsTop, mobile } = layout;
    const gap = mobile ? 3.5 : 5.5; // écart vertical entre deux lignes parallèles
    const stroke = mobile ? 2.5 : 3.25;
    const cushion = 2.5;
    const half = 1.5 * gap + stroke / 2; // demi-épaisseur du faisceau des 4 lignes
    const base = (boxes[0].t + boxes[0].b) / 2 - top; // ligne de base (centre des cartes)
    const cardTop = boxes[0].t - top;
    const cardBottom = boxes[0].b - top;

    // Hauteur des pics / profondeur des creux, bornées pour ne jamais toucher
    // le libellé au-dessus ni les contrôles du diaporama en dessous.
    const clearance = 7;
    const maxUp = cardTop - cushion - half - (labelBottom - top + clearance);
    const maxDown = controlsTop - top - clearance - (cardBottom + cushion + half);
    const up = Math.max(6, Math.min(mobile ? 16 : 22, maxUp));
    const down = Math.max(6, Math.min(mobile ? 18 : 24, maxDown));
    const peakY = cardTop - cushion - half - up; // centre du faisceau au sommet du pic
    const troughY = cardBottom + cushion + half + down; // centre du faisceau au fond du creux

    const cx = boxes.map((b) => (b.l + b.r) / 2);
    const gapMid = (i: number) => (boxes[i].r + boxes[i + 1].l) / 2;
    const cardW = boxes[0].r - boxes[0].l;
    const left0 = boxes[0].l;
    const right3 = boxes[3].r;

    // Tracé QRS : abscisses relatives à la largeur d'une carte.
    const build = (dy: number) => {
      const y = base + dy;
      const pY = peakY + dy;
      const tY = troughY + dy;
      const pts: [number, number][] = [];
      const P = (x: number, yy: number) => pts.push([x, yy]);
      P(-4000, y);
      // Petit ressaut avant le pic (onde P), puis QRS net
      P(left0 - cardW * 0.34, y);
      P(left0 - cardW * 0.27, y - cardW * 0.045);
      P(left0 - cardW * 0.2, y);
      // Pic pointu au-dessus de JOURS
      P(left0 - cardW * 0.1, y);
      P(left0 - cardW * 0.06, y + cardW * 0.04); // petite onde Q vers le bas
      P(cx[0], pY); // montée raide vers le pic
      P(gapMid(0), tY); // plongée raide jusqu'au creux sous HEURES (onde S)
      // Remontée raide vers le pic pointu au-dessus de MINUTES
      P(cx[2], pY);
      // Plongée raide jusqu'au creux sous SECONDES
      P(gapMid(2), tY);
      // Retour à la ligne de base puis petite onde T
      P(right3 + cardW * 0.1, y);
      P(right3 + cardW * 0.17, y);
      P(right3 + cardW * 0.24, y - cardW * 0.05);
      P(right3 + cardW * 0.31, y);
      P(w + 4000, y);
      return pts.map(([x, yy], i) => `${i ? "L" : "M"}${r2(x)} ${r2(yy)}`).join(" ");
    };

    content = (
      <svg
        aria-hidden="true"
        focusable="false"
        className="absolute"
        style={{ left: 0, top, width: w, height: h, overflow: "visible" }}
        viewBox={`0 0 ${r2(w)} ${r2(h)}`}
        data-hero-ecg="true"
      >
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x={-4000} y={-200} width={w + 8000} height={h + 400}>
            <rect x={-4000} y={-200} width={w + 8000} height={h + 400} fill="#fff" />
            {boxes.map((b, i) => (
              <rect
                key={i}
                x={r2(b.l - cushion)}
                y={r2(b.t - top - cushion)}
                width={r2(b.r - b.l + 2 * cushion)}
                height={r2(b.b - b.t + 2 * cushion)}
                rx={r2(b.rad + cushion)}
                ry={r2(b.rad + cushion)}
                fill="#000"
              />
            ))}
          </mask>
        </defs>
        <g mask={`url(#${maskId})`}>
          {COLORS.map((color, i) => (
            <path
              key={color}
              d={build((i - 1.5) * gap)}
              fill="none"
              stroke={color}
              strokeWidth={stroke}
              strokeLinejoin="miter"
              strokeMiterlimit={6}
              strokeLinecap="butt"
              strokeOpacity="0.97"
            />
          ))}
        </g>
      </svg>
    );
  }

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0"
      data-hero-waves="true"
    >
      {content}
    </div>
  );
}
