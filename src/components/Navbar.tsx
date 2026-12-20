"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, Menu, Moon, Sun, X } from "lucide-react";
import { useSiteData } from "@/lib/store";

const NAV_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/agenda", label: "Agenda" },
  { href: "/archives", label: "Archives" },
  { href: "/galerie", label: "Galerie" },
  { href: "/boutique", label: "Boutique" },
  { href: "/benevoles", label: "Bénévoles" },
  { href: "/a-propos", label: "À propos" },
];

export function Navbar() {
  const pathname = usePathname();
  const { settings } = useSiteData();
  const [dark, setDark] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("gdg-lome-theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("gdg-lome-theme", next ? "dark" : "light");
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <>
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          backgroundColor: "color-mix(in srgb, var(--surface) 92%, transparent)",
          borderColor: "var(--border)",
        }}
      >
        <div className="cadre flex h-[74px] items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap"
            aria-label="GDG Lomé · Accueil"
          >
            <img
              src="/images/logos/gdg-mark.png"
              alt="Logo GDG Lomé"
              className="h-8 w-auto object-contain"
            />
            <div className="flex items-center gap-2">
              <span
                className="text-[17px] font-bold tracking-tight whitespace-nowrap"
                style={{ color: "var(--title)" }}
              >
                GDG Lomé
              </span>
              <span
                className="hidden sm:inline-block h-4 w-[1px]"
                style={{ backgroundColor: "var(--border)" }}
              />
              <span className="hidden sm:inline-block etiquette font-bold text-[#4285F4] whitespace-nowrap">
                2027
              </span>
            </div>
          </Link>

          <nav
            aria-label="Navigation principale"
            className="hidden lg:flex items-center rounded-full border p-1 gap-0.5"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
            }}
          >
            {NAV_LINKS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="px-3.5 py-1.5 text-[14px] font-semibold whitespace-nowrap rounded-full transition-colors"
                  style={{
                    color: active ? "#FFFFFF" : "var(--ink)",
                    backgroundColor: active ? "#111827" : "transparent",
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "Passer en thème clair" : "Passer en thème sombre"}
              title={dark ? "Thème clair" : "Thème sombre"}
              className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--surface)",
                color: "var(--ink)",
              }}
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {settings.registrationActive && settings.registrationUrl ? (
              <a
                href={settings.registrationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#4285F4] hover:bg-[#2b6ee0] px-4 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap transition-colors"
              >
                {settings.registrationLabel || "S'inscrire"}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <span
                className="hidden sm:inline-flex items-center rounded-full border px-3.5 py-2 text-xs font-semibold whitespace-nowrap opacity-65"
                style={{ borderColor: "var(--border)", color: "var(--muted)" }}
              >
                {settings.registrationClosedLabel || "Inscriptions fermées"}
              </span>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={menuOpen}
              aria-controls="menu-mobile"
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-full border transition-colors cursor-pointer"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--surface)",
                color: "var(--ink)",
              }}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu de navigation">
          <button
            type="button"
            aria-label="Fermer le menu"
            className="absolute inset-0 bg-[#1D1D1B]/45"
            onClick={() => setMenuOpen(false)}
          />
          <div
            id="menu-mobile"
            className="absolute inset-x-0 top-0 border-b shadow-lg"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
            }}
          >
            <div className="cadre flex h-[74px] items-center justify-between">
              <span className="text-[17px] font-bold tracking-tight" style={{ color: "var(--title)" }}>
                Menu
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Fermer le menu"
                className="flex h-10 w-10 items-center justify-center rounded-full border cursor-pointer"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface)",
                  color: "var(--ink)",
                }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label="Navigation mobile" className="cadre pb-6 space-y-1">
              {NAV_LINKS.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-[16px] font-semibold"
                    style={{
                      color: active ? "#FFFFFF" : "var(--ink)",
                      backgroundColor: active ? "#4285F4" : "transparent",
                    }}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <div className="pt-3">
                {settings.registrationActive && settings.registrationUrl ? (
                  <a
                    href={settings.registrationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#4285F4] px-5 py-3.5 text-sm font-semibold text-white"
                  >
                    {settings.registrationLabel || "S'inscrire maintenant"}
                    <ExternalLink className="h-4 w-4" />
                  </a>
                ) : (
                  <span
                    className="flex w-full items-center justify-center rounded-full border px-5 py-3.5 text-sm font-semibold"
                    style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                  >
                    {settings.registrationClosedLabel || "Inscriptions fermées"}
                  </span>
                )}
              </div>
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
