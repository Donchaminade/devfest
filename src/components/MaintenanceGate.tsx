"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock3, Mail, RefreshCw } from "lucide-react";
import { MAINTENANCE_OFF, normalizeMaintenance, type MaintenanceState } from "@/lib/maintenance";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");
const POLL_MS = 20000;
/** Pages d'information légale qui restent consultables pendant la maintenance. */
const ALWAYS_AVAILABLE = ["/mentions-legales", "/confidentialite"];

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.05c.53-.95 1.83-1.95 3.77-1.95 4.03 0 4.78 2.5 4.78 5.75V21h-4v-5.6c0-1.34-.03-3.06-1.9-3.06-1.9 0-2.2 1.46-2.2 2.96V21H9z" />
    </svg>
  );
}
function XIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
function CommunityIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
    </svg>
  );
}

export function MaintenanceScreen({ state }: { state: MaintenanceState }) {
  const [refreshing, setRefreshing] = useState(false);
  return (
    <div className="gdg-maintenance-screen flex min-h-screen flex-col bg-white text-[#202124]">
      <div className="flex h-1 w-full" aria-hidden="true">
        <span className="flex-1 bg-[#4285F4]" />
        <span className="flex-1 bg-[#EA4335]" />
        <span className="flex-1 bg-[#FBBC04]" />
        <span className="flex-1 bg-[#34A853]" />
      </div>

      <header className="flex justify-center px-5 pt-8 sm:pt-10">
        <div className="flex items-center gap-2.5" aria-label="GDG Lomé">
          <img src="/images/logos/gdg-mark.png" alt="Logo GDG Lomé" className="h-9 w-auto object-contain sm:h-10" />
          <span className="text-lg font-bold tracking-tight text-[#202124] sm:text-xl">GDG Lomé</span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-8 sm:py-10">
        <div className="mx-auto flex w-full max-w-xl flex-col items-center text-center">
          <img
            src="/images/maintenance-gdg-lome.jpg"
            alt="Illustration GDG Lomé : un membre de l'équipe peaufine le site"
            width={964}
            height={720}
            className="h-auto w-full max-w-[300px] select-none bg-white sm:max-w-[400px]"
            draggable={false}
          />

          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs font-semibold text-[#5F6368]">
            <span className="h-2 w-2 rounded-full bg-[#FBBC04]" aria-hidden="true" />
            Maintenance en cours
          </p>

          <h1 className="mt-4 break-words text-[28px] font-bold leading-tight tracking-tight text-[#202124] sm:text-4xl">
            {state.maintenanceTitle}
          </h1>
          <p className="mt-3 max-w-lg whitespace-pre-line break-words text-[15px] leading-relaxed text-[#5F6368] sm:text-base">
            {state.maintenanceMessage}
          </p>

          {state.maintenanceEta ? (
            <p className="mt-5 inline-flex max-w-full items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-4 py-2 text-sm font-semibold text-[#202124]">
              <Clock3 className="h-4 w-4 shrink-0 text-[#4285F4]" aria-hidden="true" />
              <span className="break-words">{state.maintenanceEta}</span>
            </p>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setRefreshing(true);
              window.location.reload();
            }}
            className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#3C4043] transition-colors hover:border-[#DADCE0] hover:bg-[#F8F9FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4285F4]"
          >
            <RefreshCw className={"h-4 w-4 " + (refreshing ? "animate-spin" : "")} aria-hidden="true" />
            Actualiser la page
          </button>
        </div>
      </main>

      <footer className="border-t border-[#E5E7EB] px-5 py-6">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-sm text-[#5F6368] sm:flex-row sm:justify-between">
          <a href="mailto:info@gdglome.org" className="inline-flex items-center gap-2 hover:text-[#202124]">
            <Mail className="h-4 w-4 text-[#5F6368]" aria-hidden="true" />
            info@gdglome.org
          </a>
          <nav aria-label="Réseaux GDG Lomé" className="flex items-center gap-2">
            {[
              { href: "https://tg.linkedin.com/company/gdg-lome", label: "LinkedIn GDG Lomé", icon: <LinkedInIcon /> },
              { href: "https://x.com/GDGLome", label: "X (Twitter) GDG Lomé", icon: <XIcon /> },
              { href: "https://gdg.community.dev/gdg-lome/", label: "GDG Community · Chapitre Lomé", icon: <CommunityIcon /> },
            ].map((s) => (
              <a
                key={s.href}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                title={s.label}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#5F6368] transition-colors hover:bg-[#F8F9FA] hover:text-[#202124]"
              >
                {s.icon}
              </a>
            ))}
          </nav>
          <p className="flex items-center gap-3 text-xs">
            <Link href="/mentions-legales" className="hover:text-[#202124]">
              Mentions légales
            </Link>
            <Link href="/confidentialite" className="hover:text-[#202124]">
              Confidentialité
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

/**
 * Affiche la page de maintenance GDG Lomé à la place du site public quand le mode
 * maintenance est activé depuis l'admin. Quand il est désactivé, les enfants sont
 * rendus tels quels (aucun impact visuel). « ?preview=1 » permet de consulter le
 * site normalement pour vérifier le rendu avant la réouverture.
 */
const STORAGE_KEY = "gdg-maintenance-active";
const PENDING_CLASS = "gdg-maintenance-pending";

function readRemembered(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function remember(active: boolean) {
  try {
    if (active) localStorage.setItem(STORAGE_KEY, "1");
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // stockage indisponible
  }
}

function clearPending() {
  document.documentElement.classList.remove(PENDING_CLASS);
}

export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<MaintenanceState>(MAINTENANCE_OFF);
  // Dernier état connu mémorisé dans le navigateur : évite d'afficher le site le temps de lire l'API.
  const [remembered, setRemembered] = useState(false);
  const [preview, setPreview] = useState(false);
  const pathname = usePathname();

  const refresh = useCallback(async () => {
    if (!API_BASE) {
      setRemembered(false);
      clearPending();
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/settings?_=${Date.now()}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      const next = normalizeMaintenance(json?.data ?? json);
      setState(next);
      setRemembered(next.maintenanceMode);
      remember(next.maintenanceMode);
    } catch {
      // API momentanément injoignable : on conserve le dernier état connu.
    } finally {
      clearPending();
    }
  }, []);

  useEffect(() => {
    try {
      setPreview(new URLSearchParams(window.location.search).get("preview") === "1");
    } catch {
      setPreview(false);
    }
    setRemembered(readRemembered());
    void refresh();
    // Filet de sécurité : ne jamais laisser le site masqué si l'API tarde.
    const safety = window.setTimeout(clearPending, 3500);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearTimeout(safety);
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [refresh]);

  const legalPage = ALWAYS_AVAILABLE.some((p) => pathname === p || pathname?.startsWith(p + "/"));
  const active = Boolean(API_BASE) && (state.maintenanceMode || remembered);
  if (active && !preview && !legalPage) {
    return <MaintenanceScreen state={state} />;
  }
  return <>{children}</>;
}
