"use client";

import React from "react";
import Link from "next/link";
import { BrandBars } from "./BrandBars";

export interface PageHeroProps {
  preTitle?: string;
  title: React.ReactNode;
  subtitle?: string;
  breadcrumbLabel?: string;
  parentBreadcrumb?: { label: string; href: string };
  actions?: React.ReactNode;
  accent?: "blue" | "red" | "yellow" | "green";
}

const ACCENT_HEX: Record<string, string> = {
  blue: "#4285F4",
  red: "#EA4335",
  yellow: "#F9AB00",
  green: "#34A853",
};

export function PageHero({
  preTitle,
  title,
  subtitle,
  breadcrumbLabel,
  parentBreadcrumb,
  actions,
  accent = "blue",
}: PageHeroProps) {
  const accentColor = ACCENT_HEX[accent] || "#4285F4";

  return (
    <section className="apf-page-hero">
      {/* Subtle GDG pastel washes matching Home Hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full opacity-[0.14] blur-3xl"
        style={{ background: accentColor }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-10 top-6 h-64 w-64 rounded-full opacity-[0.11] blur-3xl"
        style={{ background: accent === "blue" ? "#F9AB00" : "#4285F4" }}
      />
      <div className="pointer-events-none absolute inset-0 bg-hero-grid opacity-70" aria-hidden="true" />
      <BrandBars className="pointer-events-none absolute -right-4 bottom-0 hidden h-[112%] w-auto opacity-[0.14] md:block" />

      <div className="apf-container relative z-10">
        {breadcrumbLabel && (
          <nav aria-label="Fil d'Ariane" className="mb-5">
            <ol className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold" style={{ color: "var(--muted)" }}>
              <li>
                <Link href="/" className="transition-colors hover:text-[#4285F4]">
                  Accueil
                </Link>
              </li>
              {parentBreadcrumb && (
                <>
                  <li aria-hidden="true" className="opacity-40">/</li>
                  <li>
                    <Link href={parentBreadcrumb.href} className="transition-colors hover:text-[#4285F4]">
                      {parentBreadcrumb.label}
                    </Link>
                  </li>
                </>
              )}
              <li aria-hidden="true" className="opacity-40">/</li>
              <li className="truncate font-bold" style={{ color: accentColor }}>
                {breadcrumbLabel}
              </li>
            </ol>
          </nav>
        )}

        {preTitle && (
          <div className="mb-4">
            <span className="apf-kicker">
              <span className="apf-kicker-bars" aria-hidden="true">
                <i style={{ background: "#4285F4" }} />
                <i style={{ background: "#EA4335" }} />
                <i style={{ background: "#F9AB00" }} />
                <i style={{ background: "#34A853" }} />
              </span>
              {preTitle}
            </span>
          </div>
        )}

        <h1
          className="font-apf max-w-4xl text-3xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.04] tracking-tight"
          style={{ color: "var(--title)" }}
        >
          {title}
        </h1>

        {subtitle && (
          <p
            className="mt-4 max-w-2xl text-base md:text-lg font-medium leading-relaxed"
            style={{ color: "var(--muted)" }}
          >
            {subtitle}
          </p>
        )}

        {actions && <div className="mt-7 flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    </section>
  );
}
