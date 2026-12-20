"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  Calendar,
  ExternalLink,
  Home,
  Moon,
  ShoppingBag,
  Sun,
  Users,
} from "lucide-react";
import { useSiteData } from "@/lib/store";

const DESKTOP_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/agenda", label: "Agenda" },
  { href: "/archives", label: "Archives" },
  { href: "/galerie", label: "Galerie" },
  { href: "/boutique", label: "Boutique" },
  { href: "/benevoles", label: "Bénévoles" },
  { href: "/a-propos", label: "À propos" },
];

const MOBILE_LINKS = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/agenda", label: "Agenda", icon: Calendar },
  { href: "/archives", label: "Archives", icon: Archive },
  { href: "/boutique", label: "Boutique", icon: ShoppingBag },
  { href: "/benevoles", label: "Bénévoles", icon: Users },
];

export function Navbar() {
  const pathname = usePathname();
  const { settings } = useSiteData();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("gdg-lome-theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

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
            {DESKTOP_LINKS.map((item) => {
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
                className="inline-flex items-center gap-1.5 rounded-full bg-[#4285F4] hover:bg-[#2b6ee0] px-4 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap transition-colors"
              >
                {settings.registrationLabel || "S'inscrire"}
                <ExternalLink className="h-3.5 w-3.5 hidden sm:inline" />
              </a>
            ) : (
              <span
                className="inline-flex items-center rounded-full border px-3.5 py-2 text-xs font-semibold whitespace-nowrap opacity-65"
                style={{ borderColor: "var(--border)", color: "var(--muted)" }}
              >
                {settings.registrationClosedLabel || "Inscriptions fermées"}
              </span>
            )}
          </div>
        </div>
      </header>

      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md md:hidden"
        style={{
          backgroundColor: "color-mix(in srgb, var(--surface) 96%, transparent)",
          borderColor: "var(--border)",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <div className="grid grid-cols-5 h-16">
          {MOBILE_LINKS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className="relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold whitespace-nowrap transition-colors"
                style={{ color: active ? "#4285F4" : "var(--muted)" }}
              >
                {active && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 h-[3px] w-8 rounded-b-full bg-[#4285F4]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
