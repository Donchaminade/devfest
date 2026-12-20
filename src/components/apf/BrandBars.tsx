import React from "react";

/** Barres inclinées architecturales (uniformes avec Africa Power Platform, adaptées aux couleurs Google / GDG Lomé) */
export function BrandBars({
  className = "",
  animated = false,
  three = false,
}: {
  className?: string;
  animated?: boolean;
  three?: boolean;
}) {
  if (three) {
    return (
      <svg
        viewBox="0 0 120 140"
        className={`${className} ${animated ? "apf-bars-animated" : ""}`}
        aria-hidden="true"
      >
        <g transform="skewX(-18) translate(40 0)">
          <rect className="apf-bar apf-bar-1" x="0" y="34" width="22" height="106" rx="3" fill="#F9AB00" />
          <rect className="apf-bar apf-bar-2" x="32" y="12" width="22" height="128" rx="3" fill="#4285F4" />
          <rect className="apf-bar apf-bar-3" x="64" y="0" width="22" height="140" rx="3" fill="#EA4335" />
        </g>
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 156 140"
      className={`${className} ${animated ? "apf-bars-animated" : ""}`}
      aria-hidden="true"
    >
      <g transform="skewX(-18) translate(42 0)">
        <rect className="apf-bar apf-bar-1" x="0" y="38" width="22" height="102" rx="3" fill="#F9AB00" />
        <rect className="apf-bar apf-bar-2" x="30" y="14" width="22" height="126" rx="3" fill="#4285F4" />
        <rect className="apf-bar apf-bar-3" x="60" y="0" width="22" height="140" rx="3" fill="#EA4335" />
        <rect className="apf-bar apf-bar-4" x="90" y="26" width="22" height="114" rx="3" fill="#34A853" />
      </g>
    </svg>
  );
}
