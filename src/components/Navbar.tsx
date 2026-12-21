"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, Moon, Sun, X } from "lucide-react";
import { useSiteData } from "@/lib/store";

const NAV_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/agenda", label: "Agenda" },
  { href: "/archives", label: "Archives" },
  { href: "/galerie", label: "Galerie" },
  { href: "/boutique", label: "Boutique" },
  { href: "/benevoles", label: "Bénévoles" },
  { href: "/objets-perdus", label: "Objets perdus" },
  { href: "/nous-rejoindre", label: "Nous rejoindre" },
  { href: "/a-propos", label: "À propos" },
];

export function Navbar() {
  const pathname = usePathname();
  const { settings } = useSiteData();
  const [dark, setDark] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("gdg-lome-theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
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
    if (href === "/nous-rejoindre") {
      return (
        pathname === "/nous-rejoindre" ||
        pathname.startsWith("/call-for-") ||
        pathname === "/partenariat"
      );
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  // Boutique masquée uniquement quand l'admin l'a explicitement désactivée
  // (true par défaut, donc aucun lien ne disparaît pendant le chargement).
  const boutiqueEnabled = settings.boutiqueEnabled !== false;
  const navLinks = boutiqueEnabled
    ? NAV_LINKS
    : NAV_LINKS.filter((item) => item.href !== "/boutique");
  const heroPrimaryCta = settings.homeCtas?.find((c) => c.id === "hero_primary");
  const heroPrimaryOn = !heroPrimaryCta || heroPrimaryCta.enabled !== false;
  const registrationOn = Boolean(settings.registrationActive && settings.registrationUrl && heroPrimaryOn);
  const registrationOffTitle = !settings.registrationActive
    ? settings.registrationClosedLabel || "Inscriptions fermées"
    : "Actuellement indisponible";

  return (
    <>
      <header className={"apf-header" + (scrolled ? " is-scrolled" : "")}>
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2 rounded-lg whitespace-nowrap" aria-label="GDG Lomé · Accueil">
            <img src="/images/logos/gdg-mark.png" alt="Logo GDG Lomé" className="h-8 w-auto object-contain" />
            <span className="text-[16px] font-bold tracking-tight whitespace-nowrap" style={{ color: "var(--title)" }}>
              GDG Lomé
            </span>
            <span className="hidden sm:inline-block h-4 w-px" style={{ backgroundColor: "var(--border)" }} />
            <span className="hidden sm:inline-block text-xs font-bold tracking-[0.14em] text-[#4285F4]">2027</span>
          </Link>

          <nav aria-label="Navigation principale" className="hidden min-[1240px]:block">
            <ul className="apf-nav-pill">
              {navLinks.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href} className="shrink-0">
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={"apf-nav-link !px-3 !text-[13px] whitespace-nowrap" + (active ? " is-active" : "")}
                    >
                      {active && <span className="apf-nav-active" />}
                      <span className="relative">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "Passer en thème clair" : "Passer en thème sombre"}
              className="apf-icon-btn"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              href="/partenariat"
              className="gdg-btn-outline hidden whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-bold tracking-wide 2xl:inline-flex"
            >
              Partenariat
            </Link>

            {registrationOn ? (
              <a
                href={settings.registrationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden whitespace-nowrap rounded-full bg-[#4285F4] px-4 py-2 text-xs font-bold tracking-wide text-white transition-colors hover:bg-[#2b6ee0] sm:inline-flex"
              >
                {settings.registrationLabel || "S'inscrire"}
              </a>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                title={registrationOffTitle}
                className="hidden whitespace-nowrap rounded-full bg-[#4285F4] px-4 py-2 text-xs font-bold tracking-wide text-white opacity-50 cursor-not-allowed select-none pointer-events-none sm:inline-flex"
              >
                {settings.registrationLabel || "S'inscrire"}
              </button>
            )}

            <button
              type="button"
              className="apf-icon-btn min-[1240px]:!hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={menuOpen}
              aria-controls="menu-mobile"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <>
          <button
            type="button"
            className="apf-menu-backdrop min-[1240px]:hidden"
            aria-label="Fermer le menu"
            onClick={() => setMenuOpen(false)}
          />
          <div
            id="menu-mobile"
            className="apf-mobile-menu min-[1240px]:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu de navigation"
          >
            <div className="relative flex h-[72px] items-center justify-between px-4 sm:px-6">
              <Link href="/" onClick={() => setMenuOpen(false)} className="flex items-center gap-2" aria-label="GDG Lomé · Accueil">
                <img src="/images/logos/gdg-mark.png" alt="" className="h-8 w-auto" />
                <span className="text-[17px] font-bold" style={{ color: "var(--title)" }}>GDG Lomé</span>
              </Link>
              <button type="button" className="apf-icon-btn" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label="Navigation mobile" className="relative flex flex-1 flex-col overflow-y-auto px-6 pb-10 pt-4">
              <ul className="flex flex-col gap-1">
                {navLinks.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={
                          "flex min-h-[46px] items-center justify-between rounded-xl border-l-4 py-2 pl-3 pr-2 font-apf text-lg font-bold " +
                          (active
                            ? "border-[#4285F4] bg-[#4285F4]/10 text-[#4285F4]"
                            : "apf-mobile-link border-transparent text-[var(--ink)]")
                        }
                      >
                        {item.label}
                        <ArrowRight className="h-4 w-4 opacity-40" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-auto flex flex-col gap-3 pt-6">
                {registrationOn ? (
                  <a
                    href={settings.registrationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex w-full items-center justify-center rounded-full bg-[#4285F4] px-5 py-3.5 text-sm font-bold text-white"
                  >
                    {settings.registrationLabel || "S'inscrire maintenant"}
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    title={registrationOffTitle}
                    className="inline-flex w-full items-center justify-center rounded-full bg-[#4285F4] px-5 py-3.5 text-sm font-bold text-white opacity-50 cursor-not-allowed select-none pointer-events-none"
                  >
                    {settings.registrationLabel || "S'inscrire maintenant"}
                  </button>
                )}
                <Link
                  href="/partenariat"
                  onClick={() => setMenuOpen(false)}
                  className="gdg-btn-outline inline-flex w-full items-center justify-center rounded-full border px-5 py-3.5 text-sm font-bold"
                >
                  Partenariat
                </Link>
              </div>
            </nav>
          </div>
        </>
      )}
    </>
  );
}
