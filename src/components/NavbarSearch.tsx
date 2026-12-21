"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowRight,
  CalendarDays,
  FileText,
  Mic,
  PackageSearch,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { useSiteData } from "@/lib/store";
import { fetchLostFoundItems } from "@/lib/api";
import {
  buildSearchIndex,
  searchIndex,
  type SearchCategory,
  type SearchEntry,
} from "@/lib/site-search";
import type { LostFoundItem } from "@/lib/types";

interface NavbarSearchProps {
  /** Appelé à l'ouverture (ex. pour fermer le menu mobile). */
  onOpen?: () => void;
}

const CATEGORY_ICONS: Record<SearchCategory, React.ComponentType<{ className?: string }>> = {
  pages: FileText,
  events: CalendarDays,
  speakers: Mic,
  goodies: ShoppingBag,
  archives: Archive,
  lostfound: PackageSearch,
};

const SUGGESTIONS = ["DevFest", "AI", "Boutique", "Speaker", "Flutter"];

export function NavbarSearch({ onOpen }: NavbarSearchProps) {
    const router = useRouter();
    const { events, speakers, archives, goodies, settings } = useSiteData();
    const boutiqueEnabled = settings.boutiqueEnabled !== false;

    const [open, setOpen] = useState(false);
    const [rendered, setRendered] = useState(false);
    const [query, setQuery] = useState("");
    const [debounced, setDebounced] = useState("");
    const [activeId, setActiveId] = useState<string | null>(null);
    const [lostFound, setLostFound] = useState<LostFoundItem[]>([]);
    const lostLoaded = useRef(false);
    const lostLoading = useRef(false);

    const rootRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    const openSearch = useCallback(() => {
      onOpen?.();
      setRendered(true);
      setOpen(true);
    }, [onOpen]);

    const closeSearch = useCallback((restoreFocus = false) => {
      setOpen(false);
      if (restoreFocus) buttonRef.current?.focus();
    }, []);

    // Démontage après l'animation de fermeture
    useEffect(() => {
      if (open || !rendered) return;
      const t = window.setTimeout(() => {
        setRendered(false);
        setQuery("");
        setDebounced("");
        setActiveId(null);
      }, 220);
      return () => window.clearTimeout(t);
    }, [open, rendered]);

    // Focus du champ à l'ouverture
    useEffect(() => {
      if (!open) return;
      const t = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }, [open]);

    // Objets perdus & trouvés : chargés à la première ouverture, réessayés en cas d'échec
    useEffect(() => {
      if (!open || lostLoaded.current || lostLoading.current) return;
      lostLoading.current = true;
      fetchLostFoundItems({ throwOnError: true })
        .then((items) => {
          lostLoaded.current = true;
          setLostFound(items);
        })
        .catch(() => {})
        .finally(() => {
          lostLoading.current = false;
        });
    }, [open]);

    // Anti-rebond léger
    useEffect(() => {
      const t = window.setTimeout(() => setDebounced(query), 120);
      return () => window.clearTimeout(t);
    }, [query]);

    // Clic extérieur + Échap
    useEffect(() => {
      if (!open) return;
      const onDown = (e: MouseEvent | TouchEvent) => {
        if (rootRef.current && !rootRef.current.contains(e.target as Node)) closeSearch();
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          closeSearch(true);
        }
      };
      document.addEventListener("mousedown", onDown);
      document.addEventListener("touchstart", onDown);
      document.addEventListener("keydown", onKey);
      return () => {
        document.removeEventListener("mousedown", onDown);
        document.removeEventListener("touchstart", onDown);
        document.removeEventListener("keydown", onKey);
      };
    }, [open, closeSearch]);

    // Raccourci Cmd+K / Ctrl+K
    useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          if (open) closeSearch(true);
          else openSearch();
        }
      };
      document.addEventListener("keydown", onKey);
      return () => document.removeEventListener("keydown", onKey);
    }, [open, openSearch, closeSearch]);

    const index = useMemo(
      () =>
        buildSearchIndex({
          events,
          speakers,
          archives,
          goodies,
          lostFound,
          boutiqueEnabled,
        }),
      [events, speakers, archives, goodies, lostFound, boutiqueEnabled]
    );

    const groups = useMemo(() => searchIndex(index, debounced), [index, debounced]);
    const flat: SearchEntry[] = useMemo(() => groups.flatMap((g) => g.items), [groups]);

    const active = useMemo(() => {
      if (flat.length === 0) return -1;
      if (activeId) {
        const idx = flat.findIndex((item) => item.id === activeId);
        if (idx !== -1) return idx;
      }
      return 0;
    }, [flat, activeId]);

    useEffect(() => {
      setActiveId(null);
    }, [debounced]);

    useEffect(() => {
      const el = listRef.current?.querySelector<HTMLElement>('[data-active="true"]');
      el?.scrollIntoView({ block: "nearest" });
    }, [active, activeId]);

    const go = (item: SearchEntry) => {
      closeSearch();
      const [targetPath, targetHash] = item.href.split("#");
      if (
        targetHash &&
        typeof window !== "undefined" &&
        window.location.pathname.replace(/\/+$/, "") === targetPath
      ) {
        if (window.location.hash !== "#" + targetHash) {
          window.location.hash = targetHash;
        } else {
          window.dispatchEvent(new Event("hashchange"));
          document.getElementById(targetHash)?.scrollIntoView({ block: "start" });
        }
        return;
      }
      router.push(item.href);
    };

    const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (query !== debounced) {
          const freshFlat = searchIndex(index, query).flatMap((g) => g.items);
          setDebounced(query);
          setActiveId(null);
          if (freshFlat[0]) go(freshFlat[0]);
          return;
        }
        const item = active >= 0 ? flat[active] : undefined;
        if (item) go(item);
        return;
      }
      if (query !== debounced || flat.length === 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = (active + 1) % flat.length;
        setActiveId(flat[next].id);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const prev = (active - 1 + flat.length) % flat.length;
        setActiveId(flat[prev].id);
      }
    };

    const hasQuery = debounced.trim().length > 0;
    let flatIndex = -1;

    return (
      <div ref={rootRef} className="gdg-search-root">
        <button
          ref={buttonRef}
          type="button"
          className={"apf-icon-btn gdg-search-toggle" + (open ? " is-open" : "")}
          onClick={() => (open ? closeSearch(true) : openSearch())}
          aria-label="Rechercher"
          aria-expanded={open}
          aria-controls="gdg-navbar-search"
          aria-keyshortcuts="Control+K Meta+K"
          title="Rechercher (Ctrl + K)"
        >
          <Search className="h-5 w-5" strokeWidth={2} />
        </button>

        {rendered && (
          <div
            id="gdg-navbar-search"
            role="dialog"
            aria-label="Recherche sur le site"
            className={"gdg-search-panel" + (open ? " is-open" : "")}
          >
            <div className="gdg-search-field">
              <Search className="h-[18px] w-[18px] shrink-0 text-[#5F6368]" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onInputKey}
                placeholder="Rechercher sur GDG Lomé…"
                aria-label="Rechercher sur le site GDG Lomé"
                role="combobox"
                aria-expanded="true"
                aria-controls="gdg-search-results"
                aria-autocomplete="list"
                aria-activedescendant={active >= 0 && flat[active] ? "gdg-search-opt-" + active : undefined}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                className="gdg-search-input"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setDebounced("");
                    setActiveId(null);
                    inputRef.current?.focus();
                  }}
                  aria-label="Effacer la recherche"
                  className="gdg-search-clear"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => closeSearch(true)}
                aria-label="Fermer la recherche"
                className={"gdg-search-close" + (query ? " is-querying" : "")}
              >
                <span className="hidden sm:inline">Échap</span>
                <X className="h-4 w-4 sm:hidden" />
              </button>
            </div>

            <div
              ref={listRef}
              id="gdg-search-results"
              role="listbox"
              aria-label="Résultats de recherche"
              className="gdg-search-results"
              aria-live="polite"
            >
              {!hasQuery && (
                <div className="px-4 py-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#5F6368]">
                    Suggestions
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setQuery(s);
                          inputRef.current?.focus();
                        }}
                        className="gdg-search-chip"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <p className="mt-4 text-sm text-[#5F6368]">
                    Événements, intervenants, boutique, archives, objets perdus et pages du site.
                  </p>
                </div>
              )}

              {hasQuery && flat.length === 0 && (
                <div className="px-4 py-8 text-center">
                  <p className="text-sm font-semibold" style={{ color: "var(--title)" }}>
                    Aucun résultat pour « {debounced.trim()} »
                  </p>
                  <p className="mt-1 text-sm text-[#5F6368]">
                    Essayez un autre mot-clé, par exemple « DevFest », « AI » ou « Boutique ».
                  </p>
                </div>
              )}

              {hasQuery &&
                groups.map((group) => (
                  <div key={group.category} role="group" aria-label={group.label} className="py-1.5">
                    <div className="flex items-center gap-2 px-4 pb-1 pt-2">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: group.color }}
                        aria-hidden="true"
                      />
                      <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6368]">
                        {group.label}
                      </span>
                      <span className="text-[11px] font-medium text-[#9AA0A6]">{group.items.length}</span>
                    </div>
                    {group.items.map((item) => {
                      flatIndex += 1;
                      const idx = flatIndex;
                      const isActive = idx === active;
                      const Icon = CATEGORY_ICONS[item.category];
                      return (
                        <a
                          key={item.id}
                          id={"gdg-search-opt-" + idx}
                          href={item.href}
                          role="option"
                          aria-selected={isActive}
                          data-active={isActive ? "true" : undefined}
                          onMouseEnter={() => setActiveId(item.id)}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                            e.preventDefault();
                            go(item);
                          }}
                          className={"gdg-search-item" + (isActive ? " is-active" : "")}
                        >
                          <span className="gdg-search-item-icon" style={{ color: group.color }}>
                            <Icon className="h-[18px] w-[18px]" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold" style={{ color: "var(--title)" }}>
                              {item.title}
                            </span>
                            {item.subtitle && (
                              <span className="block truncate text-xs text-[#5F6368]">{item.subtitle}</span>
                            )}
                          </span>
                          <span
                            className="gdg-search-badge hidden sm:inline-flex"
                            style={{ color: group.color, borderColor: group.color + "33" }}
                          >
                            {group.label.split(" ")[0]}
                          </span>
                          <ArrowRight
                            className={"h-4 w-4 shrink-0 " + (isActive ? "text-[#4285F4]" : "text-[#C4C7C5]")}
                            aria-hidden="true"
                          />
                        </a>
                      );
                    })}
                  </div>
                ))}
            </div>

            <div className="gdg-search-footer hidden sm:flex">
              <span>
                <kbd>↑</kbd> <kbd>↓</kbd> naviguer
              </span>
              <span>
                <kbd>Entrée</kbd> ouvrir
              </span>
              <span>
                <kbd>Échap</kbd> fermer
              </span>
            </div>
          </div>
        )}
      </div>
    );
}
