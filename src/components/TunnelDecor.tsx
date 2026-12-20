import React from "react";

/**
 * Architectural perspective tunnel lines (inspired by Africa Power Platform)
 * Crisp fine vector lines converging cleanly into depth — zero neon/blurry glows.
 */
export function TunnelLines({
  dark = false,
  className = "",
}: {
  dark?: boolean;
  className?: string;
}) {
  const stroke = dark ? "rgba(255,255,255,0.09)" : "rgba(29,29,27,0.075)";
  const accentStroke = dark ? "rgba(66,133,244,0.22)" : "rgba(66,133,244,0.14)";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 760"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none select-none absolute inset-0 h-full w-full ${className}`}
    >
      {/* Concentric perspective tunnel frames */}
      <g fill="none" stroke={stroke} strokeWidth="1">
        <rect x="70" y="36" width="1300" height="688" rx="18" />
        <rect x="190" y="100" width="1060" height="560" rx="16" />
        <rect x="310" y="164" width="820" height="432" rx="14" />
        <rect x="430" y="228" width="580" height="304" rx="12" />
        <rect x="540" y="286" width="360" height="188" rx="10" />
        <rect x="630" y="332" width="180" height="96" rx="8" stroke={accentStroke} />
      </g>
      {/* Radial depth rays converging to tunnel center (720, 380) */}
      <g stroke={stroke} strokeWidth="1">
        <line x1="0" y1="0" x2="720" y2="380" />
        <line x1="360" y1="0" x2="720" y2="380" />
        <line x1="720" y1="0" x2="720" y2="380" />
        <line x1="1080" y1="0" x2="720" y2="380" />
        <line x1="1440" y1="0" x2="720" y2="380" />
        <line x1="0" y1="380" x2="720" y2="380" />
        <line x1="1440" y1="380" x2="720" y2="380" />
        <line x1="0" y1="760" x2="720" y2="380" />
        <line x1="360" y1="760" x2="720" y2="380" />
        <line x1="720" y1="760" x2="720" y2="380" />
        <line x1="1080" y1="760" x2="720" y2="380" />
        <line x1="1440" y1="760" x2="720" y2="380" />
      </g>
    </svg>
  );
}

/**
 * Slanted architectural Google/GDG bars rising from bottom-right
 */
export function SlantedBrandBars({
  subtle = false,
  className = "",
}: {
  subtle?: boolean;
  className?: string;
}) {
  const op = subtle ? "opacity-25" : "opacity-95";
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute bottom-0 right-4 md:right-10 flex items-end gap-3 md:gap-4 ${op} ${className}`}
    >
      <div className="apf-bar-1 h-24 md:h-36 w-10 md:w-14 rounded-t-xl bg-[#F9AB00]" />
      <div className="apf-bar-2 h-40 md:h-56 w-11 md:w-16 rounded-t-xl bg-[#4285F4]" />
      <div className="apf-bar-3 h-28 md:h-44 w-10 md:w-14 rounded-t-xl bg-[#EA4335]" />
      <div className="apf-bar-4 hidden sm:block h-16 md:h-28 w-9 md:w-12 rounded-t-xl bg-[#34A853]" />
    </div>
  );
}
