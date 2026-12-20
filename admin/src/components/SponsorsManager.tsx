"use client";

import React, { useMemo, useState } from "react";
import {
  Edit3,
  ExternalLink,
  Globe,
  Handshake,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  AdminEvent,
  AdminSponsorCategory,
  AdminSponsorItem,
  SPONSOR_CATEGORY_OPTIONS,
} from "@/lib/admin-store";
import { DataTableShell } from "./DataTableShell";
import { OnOffRadio } from "./OnOffRadio";

interface SponsorsManagerProps {
  sponsors: AdminSponsorItem[];
  events: AdminEvent[];
  onUploadImage: (file: File) => Promise<string>;
  onSaveSponsor: (sponsor: AdminSponsorItem, isEdit: boolean) => void;
  onDeleteSponsor: (id: string) => void;
}

const PAGE_SIZE = 6;

const TIER_BADGE: Record<AdminSponsorCategory, string> = {
  Platine: "bg-[#E6F4EA] text-[#137333] border-[#34A853]/30",
  Or: "bg-[#FEF7E0] text-[#B06000] border-[#F9AB00]/40",
  Argent: "bg-[#E8F0FE] text-[#1967D2] border-[#4285F4]/30",
  Startup: "bg-[#FCE8E6] text-[#C5221F] border-[#EA4335]/30",
  "Soutien Institutionnel": "bg-[#E8F0FE] text-[#1967D2] border-[#4285F4]/30",
  "Partenaire Communautaire": "bg-[#E6F4EA] text-[#137333] border-[#34A853]/30",
  "Partenaire Média": "bg-[#FCE8E6] text-[#C5221F] border-[#EA4335]/30",
};

function resolveLogoPreview(url: string): string {
  const clean = (url || "").trim();
  if (!clean) return "";
  if (clean.startsWith("/images/")) {
    return "https://devfest-beta.vercel.app" + clean;
  }
  return clean;
}

export function SponsorsManager({
  sponsors,
  events,
  onUploadImage,
  onSaveSponsor,
  onDeleteSponsor,
}: SponsorsManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [tier, setTier] = useState<AdminSponsorCategory>("Or");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [eventIds, setEventIds] = useState<string[]>([]);
  const [isGlobal, setIsGlobal] = useState(true);
  const [active, setActive] = useState(true);
  const [displayOrder, setDisplayOrder] = useState("10");
  const [uploading, setUploading] = useState(false);

  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [tierFilter, setTierFilter] = useState("all");
  const [page, setPage] = useState(1);

  const eventMap = useMemo(() => {
    const m = new Map<string, AdminEvent>();
    for (const ev of events) m.set(ev.id, ev);
    return m;
  }, [events]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setTier("Or");
    setWebsiteUrl("");
    setLogoUrl("");
    setEventIds([]);
    setIsGlobal(true);
    setActive(true);
    setDisplayOrder(String(sponsors.length + 1));
  };

  const startEdit = (sp: AdminSponsorItem) => {
    setEditingId(sp.id);
    setName(sp.name);
    setTier(sp.tier);
    setWebsiteUrl(sp.websiteUrl || "");
    setLogoUrl(sp.logoUrl);
    setEventIds(Array.isArray(sp.eventIds) ? sp.eventIds : []);
    setIsGlobal(Boolean(sp.isGlobal));
    setActive(Boolean(sp.active));
    setDisplayOrder(String(sp.displayOrder ?? 1));
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const item: AdminSponsorItem = {
      id: editingId || "sp-" + Date.now(),
      name: name.trim(),
      logoUrl:
        logoUrl.trim() ||
        "https://devfest-beta.vercel.app/images/logos/gdg-mark.png",
      websiteUrl: websiteUrl.trim() || undefined,
      tier,
      eventIds,
      isGlobal,
      active,
      displayOrder: Math.max(1, Number(displayOrder) || 1),
    };
    onSaveSponsor(item, Boolean(editingId));
    resetForm();
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await onUploadImage(file);
      if (url) setLogoUrl(url);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...sponsors]
      .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
      .filter((s) => {
        if (tierFilter !== "all" && s.tier !== tierFilter) return false;
        if (eventFilter === "global") {
          if (!s.isGlobal) return false;
        } else if (eventFilter !== "all") {
          if (!Array.isArray(s.eventIds) || !s.eventIds.includes(eventFilter)) return false;
        }
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.tier.toLowerCase().includes(q) ||
          (s.websiteUrl || "").toLowerCase().includes(q)
        );
      });
  }, [sponsors, search, eventFilter, tierFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeCount = sponsors.filter((s) => s.active).length;

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFE4ED] bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#4285F4]">
            <Handshake className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#161519]">
              Sponsors, Partenaires &amp; Médias par événement
            </h2>
            <p className="text-xs text-[#5F6368]">
              Associez chaque logo à un ou plusieurs événements de l&apos;Agenda : il apparaît automatiquement sur la page événement et sur la vitrine générale.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-[#E6F4EA] px-3 py-1 text-[#137333]">
            {activeCount} visible{activeCount > 1 ? "s" : ""}
          </span>
          <span className="rounded-full bg-[#F1F3F4] px-3 py-1 text-[#5F6368]">
            {sponsors.length} au total
          </span>
        </div>
      </div>

      {/* Create / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#161519]">
            {editingId ? "Modifier le sponsor / partenaire" : "Ajouter un sponsor ou partenaire"}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="adm-btn-soft inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] px-2.5 py-1 text-xs font-semibold text-[#5F6368]"
            >
              <X className="h-3.5 w-3.5" />
              Annuler
            </button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#5F6368]">
              Nom du sponsor / partenaire *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Ecobank, Gozem, WTM Lomé..."
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-[#5F6368]">Niveau / Catégorie</label>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as AdminSponsorCategory)}
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4] focus:bg-white"
            >
              {SPONSOR_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-[#5F6368]">Site web (URL)</label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://exemple.com"
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4] focus:bg-white"
            />
          </div>
        </div>

        {/* Logo URL + Upload + Preview */}
        <div className="grid gap-4 md:grid-cols-[1fr_auto] items-end">
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#5F6368]">
              Logo (URL ou Upload image)
            </label>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                type="text"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://... ou /images/partners/..."
                className="flex-1 min-w-0 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4] focus:bg-white"
              />
              <label className="adm-btn-soft inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs font-bold text-[#161519]">
                <Upload className="h-3.5 w-3.5 text-[#4285F4]" />
                {uploading ? "Import..." : "Uploader un logo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoFile}
                />
              </label>
            </div>
          </div>

          <div className="flex h-14 w-32 shrink-0 items-center justify-center rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-2">
            {logoUrl.trim() ? (
              <img
                src={resolveLogoPreview(logoUrl)}
                alt="Aperçu logo"
                className="max-h-10 max-w-full object-contain"
              />
            ) : (
              <span className="flex items-center gap-1 text-[11px] text-[#5F6368]">
                <ImageIcon className="h-3.5 w-3.5" />
                Aperçu
              </span>
            )}
          </div>
        </div>

        {/* Associated events single-line select + removable pills */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#5F6368]">
            Événements associés (Agenda)
          </label>
          <select
            value=""
            onChange={(e) => {
              const val = e.target.value;
              if (val && !eventIds.includes(val)) {
                setEventIds((prev) => [...prev, val]);
              }
            }}
            className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4] focus:bg-white"
          >
            <option value="">+ Associer un événement de l&apos;Agenda...</option>
            {events
              .filter((ev) => !eventIds.includes(ev.id))
              .map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.date})
                </option>
              ))}
          </select>

          {eventIds.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {eventIds.map((id) => {
                const ev = eventMap.get(id);
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#4285F4]/30 bg-[#E8F0FE] px-2.5 py-1 text-[11px] font-semibold text-[#1967D2]"
                  >
                    <span className="max-w-[240px] truncate">{ev ? ev.title : id}</span>
                    <button
                      type="button"
                      onClick={() => setEventIds((prev) => prev.filter((x) => x !== id))}
                      className="rounded-full p-0.5 hover:bg-[#4285F4]/20"
                      aria-label="Retirer cet événement"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Visibility, Global checkbox, Display Order */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DFE4ED] pt-4">
          <div className="flex flex-wrap items-center gap-4">
            <OnOffRadio
              name="sponsor-form-active"
              value={active}
              onChange={setActive}
              onLabel="ON · Visible"
              offLabel="OFF · Masqué"
              ariaLabel="Visibilité du sponsor"
            />

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#161519]">
              <input
                type="checkbox"
                checked={isGlobal}
                onChange={(e) => setIsGlobal(e.target.checked)}
                className="h-4 w-4 rounded accent-[#4285F4]"
              />
              Partenaire général saison GDG Lomé
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#5F6368]">
              Ordre :
              <input
                type="number"
                min={1}
                max={999}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className="w-16 rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2 py-1 text-xs font-bold text-[#161519] outline-none focus:border-[#4285F4]"
              />
            </label>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#2b6ee0]"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? "Mettre à jour" : "Enregistrer le sponsor"}
          </button>
        </div>
      </form>

      {/* Searchable, Filterable, Paginated Table */}
      <DataTableShell
        title="Liste des Sponsors & Partenaires"
        count={filtered.length}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Rechercher nom, niveau, URL..."
        page={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={eventFilter}
              onChange={(e) => {
                setEventFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrer par événement"
              className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#161519] outline-none focus:border-[#4285F4]"
            >
              <option value="all">Tous les événements</option>
              <option value="global">Partenaires généraux</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>

            <select
              value={tierFilter}
              onChange={(e) => {
                setTierFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrer par niveau"
              className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#161519] outline-none focus:border-[#4285F4]"
            >
              <option value="all">Tous les niveaux</option>
              {SPONSOR_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#DFE4ED] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
              <th className="px-4 py-3">Logo &amp; Organisation</th>
              <th className="px-4 py-3">Niveau</th>
              <th className="px-4 py-3">Événements associés</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DFE4ED]">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#5F6368]">
                  Aucun sponsor ou partenaire ne correspond à vos filtres.
                </td>
              </tr>
            ) : (
              paginated.map((sp) => (
                <tr key={sp.id} className="hover:bg-[#F8FAFC]/80">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg border border-[#DFE4ED] bg-white p-1.5">
                        <img
                          src={resolveLogoPreview(sp.logoUrl)}
                          alt={sp.name}
                          className="max-h-7 max-w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[#161519] truncate">{sp.name}</p>
                        {sp.websiteUrl ? (
                          <a
                            href={sp.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-[#4285F4] hover:underline truncate max-w-[180px]"
                          >
                            <Globe className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {sp.websiteUrl.replace(/^https?:\/\//, "")}
                            </span>
                            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-[#5F6368]">Ordre #{sp.displayOrder}</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap " +
                        (TIER_BADGE[sp.tier] || "bg-[#F1F3F4] text-[#5F6368] border-[#DFE4ED]")
                      }
                    >
                      {sp.tier}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1 max-w-[260px]">
                      {sp.isGlobal && (
                        <span className="rounded-full bg-[#111827] px-2 py-0.5 text-[10px] font-bold text-white">
                          Saison GDG
                        </span>
                      )}
                      {(sp.eventIds || []).slice(0, 2).map((eid) => {
                        const ev = eventMap.get(eid);
                        return (
                          <span
                            key={eid}
                            className="rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[10px] font-semibold text-[#1967D2] max-w-[140px] truncate"
                            title={ev ? ev.title : eid}
                          >
                            {ev ? ev.title : eid}
                          </span>
                        );
                      })}
                      {(sp.eventIds || []).length > 2 && (
                        <span className="rounded-full bg-[#F1F3F4] px-2 py-0.5 text-[10px] font-bold text-[#5F6368]">
                          +{sp.eventIds.length - 2}
                        </span>
                      )}
                      {!sp.isGlobal && (sp.eventIds || []).length === 0 && (
                        <span className="text-[11px] text-[#5F6368]">Aucun</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold " +
                        (sp.active
                          ? "bg-[#E6F4EA] text-[#137333]"
                          : "bg-[#FCE8E6] text-[#C5221F]")
                      }
                    >
                      <span
                        className={
                          "h-1.5 w-1.5 rounded-full " +
                          (sp.active ? "bg-[#34A853]" : "bg-[#EA4335]")
                        }
                      />
                      {sp.active ? "Visible" : "Masqué"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(sp)}
                        className="adm-btn-soft inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 text-[11px] font-bold text-[#161519]"
                      >
                        <Edit3 className="h-3 w-3 text-[#4285F4]" />
                        Éditer
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSponsor(sp.id)}
                        className="inline-flex items-center justify-center rounded-lg border border-[#EA4335]/30 bg-white p-1.5 text-[#EA4335] transition-colors hover:bg-[#FCE8E6]"
                        aria-label={"Supprimer " + sp.name}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </DataTableShell>
    </div>
  );
}
