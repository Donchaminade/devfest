import React from "react";

/**
 * 4 lignes aux couleurs GDG qui arrivent droites depuis le bord gauche,
 * ondulent en sinusoïde derrière les 4 cartes du compte à rebours
 * (crête derrière JOURS, creux derrière HEURES, crête derrière MINUTES,
 * creux derrière SECONDES), puis repartent droites jusqu'au bord droit.
 *
 * L'ondulation est dessinée dans un SVG calé exactement sur la largeur du
 * bloc des cartes ; deux SVG latéraux prolongent les lignes droites
 * jusqu'aux bords de l'écran, quelle que soit la largeur de la fenêtre.
 */
const COLORS = ["#4285F4", "#EA4335", "#F9AB00", "#34A853"];
const GAP = 8; // écart vertical entre deux lignes parallèles (px)
const H = 240; // hauteur de la bande (px)
const AMP = 82; // amplitude de la sinusoïde (px)

const r2 = (n: number) => Math.round(n * 100) / 100;
const lineY = (i: number) => H / 2 + (i - 1.5) * GAP;

/** Ondulation : débute et finit à plat (tangente horizontale) pour un raccord C1 avec les droites. */
function wavePath(y: number, amp: number = AMP) {
  const W = 1000;
  const pts: [number, number][] = [
    [0, y],
    [125, y - amp],
    [375, y + amp],
    [625, y - amp],
    [875, y + amp],
    [W, y],
  ];
  let d = `M0 ${r2(y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [xa, ya] = pts[i];
    const [xb, yb] = pts[i + 1];
    const dx = (xb - xa) * 0.5;
    d += ` C${r2(xa + dx)} ${r2(ya)} ${r2(xb - dx)} ${r2(yb)} ${r2(xb)} ${r2(yb)}`;
  }
  return d;
}

function Strokes({ d }: { d: (y: number) => string }) {
  return (
    <>
      {COLORS.map((color, i) => (
        <path
          key={color}
          d={d(lineY(i))}
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeOpacity="0.95"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </>
  );
}

const svgBase = {
  "aria-hidden": true as const,
  focusable: "false" as const,
  preserveAspectRatio: "none" as const,
};

export function CountdownGdgWaves() {
  const side = "absolute top-1/2 h-[240px] w-screen -translate-y-1/2";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0" data-hero-waves="true">
      {/* Lignes droites venant du bord gauche */}
      <svg {...svgBase} viewBox={`0 0 100 ${H}`} className={`${side} right-full`}>
        <Strokes d={(y) => `M0 ${r2(y)} L100 ${r2(y)}`} />
      </svg>
      {/* Sinusoïde derrière les 4 cartes */}
      {/* Mobile : amplitude réduite pour que les crêtes restent sous le libellé */}
      <svg {...svgBase} viewBox={`0 0 1000 ${H}`} className="absolute left-0 top-1/2 h-[240px] w-full -translate-y-1/2 sm:hidden">
        <Strokes d={(y) => wavePath(y, 48)} />
      </svg>
      <svg {...svgBase} viewBox={`0 0 1000 ${H}`} className="absolute left-0 top-1/2 hidden h-[240px] w-full -translate-y-1/2 sm:block">
        <Strokes d={(y) => wavePath(y)} />
      </svg>
      {/* Lignes droites repartant vers le bord droit */}
      <svg {...svgBase} viewBox={`0 0 100 ${H}`} className={`${side} left-full`}>
        <Strokes d={(y) => `M0 ${r2(y)} L100 ${r2(y)}`} />
      </svg>
    </div>
  );
}
