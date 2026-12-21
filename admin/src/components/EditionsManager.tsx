"use client";

import { confirmAction } from "@/lib/swal";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Circle,
  Edit3,
  Image as ImageIcon,
  Layers,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";

export type EditionStatus = "draft" | "upcoming" | "active" | "archived";

export interface EditionSession {
  time: string;
  title: string;
  speaker?: string;
}

export interface EditionDay {
  label: string;
  date: string;
  venue: string;
  hours: string;
  note?: string;
  slots: EditionSession[];
}

export interface EditionGalleryItem {
  src: string;
  caption: string;
}

export interface EditionFeedbackItem {
  author: string;
  role?: string;
  quote: string;
}

export interface AdminEdition {
  id: number;
  year: number;
  slug: string;
  name: string;
  theme: string;
  tagline: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
  location: string;
  coverImage: string;
  registrationUrl: string;
  status: EditionStatus;
  effectiveStatus: EditionStatus;
  isEnded?: boolean;
  program: { days?: EditionDay[]; sessions?: EditionSession[] } | EditionSession[];
  programCount?: number;
  gallery: (EditionGalleryItem | string)[];
  stats: Record<string, unknown>;
  feedback: EditionFeedbackItem[];
  isComingSoon: boolean;
  missingFields: string[];
  completeness?: { checks: Record<string, boolean>; percent: number };
}

interface Props {
  apiUrl: string;
  authHeaders: () => Record<string, string>;
  onUploadImage?: (file: File) => Promise<string>;
  onNotify: (msg: string) => void;
  onUnauthorized?: () => void;
  isReadOnly?: boolean;
}

const MISSING_LABELS: Record<string, string> = {
  theme: "Thème",
  program: "Programme",
  images: "Images",
};

const inputCls =
  "w-full rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2.5 text-sm text-[#161519] outline-none transition focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/15 disabled:bg-[#F6F8FB]";
const labelCls = "block text-xs font-semibold text-[#3C4043] mb-1.5";

function sessionsOf(p: AdminEdition["program"]): EditionSession[] {
  if (Array.isArray(p)) return p;
  return Array.isArray(p?.sessions) ? p.sessions! : [];
}
function daysOf(p: AdminEdition["program"]): EditionDay[] {
  if (Array.isArray(p)) return [];
  return Array.isArray(p?.days) ? p.days! : [];
}
function galleryOf(g: AdminEdition["gallery"]): EditionGalleryItem[] {
  return (Array.isArray(g) ? g : []).map((x) => (typeof x === "string" ? { src: x, caption: "" } : { src: x.src || "", caption: x.caption || "" }));
}
function toLocalInput(v: string | null): string {
  if (!v) return "";
  return v.replace(" ", "T").slice(0, 16);
}
function fmtDate(v: string | null): string {
  if (!v) return "—";
  const d = new Date(v.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }) + " · " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function isEditionEnded(ed: AdminEdition): boolean {
  if (typeof ed.isEnded === "boolean") return ed.isEnded;
  if (ed.status === "archived") return true;
  if (!ed.endDate) return false;
  const ts = Date.parse(ed.endDate.replace(" ", "T"));
  return !Number.isNaN(ts) && ts < Date.now();
}

function StatusPill({ ed }: { ed: AdminEdition }) {
  const base = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border whitespace-nowrap";
  if (ed.status === "draft") return <span className={base + " border-[#DFE4ED] bg-[#F6F8FB] text-[#5F6368]"}>Brouillon</span>;
  if (isEditionEnded(ed))
    return (
      <span className={base + " border-[#D1D5DB] bg-[#F3F4F6] text-[#374151]"}>
        <Archive className="h-3 w-3" /> Édition terminée
      </span>
    );
  if (ed.isComingSoon)
    return (
      <span className={base + " border-[#F9AB00]/50 bg-[#FEF7E0] text-[#8a6100]"}>
        <CalendarClock className="h-3 w-3" /> Prochainement
      </span>
    );
  if (ed.effectiveStatus === "active" || ed.status === "active")
    return <span className={base + " border-[#34A853]/40 bg-[#E6F4EA] text-[#1e7a3a]"}>En cours</span>;
  return <span className={base + " border-[#4285F4]/40 bg-[#E8F0FE] text-[#1A56DB]"}>En cours / À venir</span>;
}

function CompletenessBar({ ed }: { ed: AdminEdition }) {
  const checks = ed.completeness?.checks ?? {};
  const items: [string, boolean][] = [
    ["Thème", !!checks.theme],
    ["Programme", !!checks.program],
    ["Images", !!checks.images],
    ["Stats", !!checks.stats],
  ];
  const pct = ed.completeness?.percent ?? Math.round((items.filter(([, ok]) => ok).length / 4) * 100);
  return (
    <div className="space-y-1.5 min-w-[180px]">
      <div className="flex items-center justify-between text-[11px] text-[#5F6368]">
        <span>Complétude</span>
        <span className="font-semibold text-[#161519]">{pct}%</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-[#EEF1F6] overflow-hidden">
        <div className="h-full rounded-full bg-[#4285F4] transition-all" style={{ width: pct + "%" }} />
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {items.map(([label, ok]) => (
          <span key={label} className={"inline-flex items-center gap-1 text-[11px] " + (ok ? "text-[#1e7a3a]" : "text-[#9AA0A6]")}>
            {ok ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

interface Draft {
  year: number;
  name: string;
  theme: string;
  tagline: string;
  description: string;
  startDate: string;
  endDate: string;
  location: string;
  coverImage: string;
  registrationUrl: string;
  status: EditionStatus;
  sessions: EditionSession[];
  days: EditionDay[];
  gallery: EditionGalleryItem[];
  attendees: string;
  speakersCount: string;
  sessionsCount: string;
  partnersCount: string;
  feedback: EditionFeedbackItem[];
  statsRest: Record<string, unknown>;
}

function toDraft(ed: AdminEdition): Draft {
  const s = ed.stats || {};
  const { attendees, speakersCount, sessionsCount, partnersCount, ...rest } = s as Record<string, unknown>;
  return {
    year: ed.year,
    name: ed.name || "",
    theme: ed.theme || "",
    tagline: ed.tagline || "",
    description: ed.description || "",
    startDate: toLocalInput(ed.startDate),
    endDate: toLocalInput(ed.endDate),
    location: ed.location || "",
    coverImage: ed.coverImage || "",
    registrationUrl: ed.registrationUrl || "",
    status: ed.status,
    sessions: sessionsOf(ed.program).map((x) => ({ time: x.time || "", title: x.title || "", speaker: x.speaker || "" })),
    days: daysOf(ed.program),
    gallery: galleryOf(ed.gallery),
    attendees: attendees !== undefined && attendees !== null ? String(attendees) : "",
    speakersCount: speakersCount !== undefined && speakersCount !== null ? String(speakersCount) : "",
    sessionsCount: sessionsCount !== undefined && sessionsCount !== null ? String(sessionsCount) : "",
    partnersCount: partnersCount !== undefined && partnersCount !== null ? String(partnersCount) : "",
    feedback: (ed.feedback || []).map((f) => ({ author: f.author || "", role: f.role || "", quote: f.quote || "" })),
    statsRest: rest,
  };
}

function draftMissing(d: Draft): string[] {
  const missing: string[] = [];
  if (!d.theme.trim()) missing.push("theme");
  const slots = d.sessions.filter((s) => s.title.trim()).length + d.days.reduce((n, day) => n + (day.slots?.length || 0), 0);
  if (slots === 0) missing.push("program");
  if (!d.coverImage.trim() && d.gallery.filter((g) => g.src.trim()).length === 0) missing.push("images");
  return missing;
}

function draftPayload(d: Draft) {
  const num = (v: string) => (v.trim() === "" ? undefined : Number.isNaN(Number(v)) ? v.trim() : Number(v));
  return {
    year: Number(d.year),
    name: d.name.trim(),
    theme: d.theme.trim(),
    tagline: d.tagline.trim(),
    description: d.description.trim(),
    startDate: d.startDate || null,
    endDate: d.endDate || null,
    location: d.location.trim(),
    coverImage: d.coverImage.trim(),
    registrationUrl: d.registrationUrl.trim(),
    status: d.status,
    program: {
      days: d.days,
      sessions: d.sessions.filter((s) => s.title.trim()).map((s) => ({ time: s.time.trim(), title: s.title.trim(), speaker: (s.speaker || "").trim() })),
    },
    gallery: d.gallery.filter((g) => g.src.trim()).map((g) => ({ src: g.src.trim(), caption: g.caption.trim() })),
    stats: {
      ...d.statsRest,
      attendees: d.attendees.trim(),
      speakersCount: num(d.speakersCount) ?? 0,
      sessionsCount: num(d.sessionsCount) ?? 0,
      partnersCount: num(d.partnersCount) ?? 0,
    },
    feedback: d.feedback.filter((f) => f.quote.trim()).map((f) => ({ author: f.author.trim(), role: (f.role || "").trim(), quote: f.quote.trim() })),
  };
}

type EditorTab = "identity" | "visuals" | "program" | "stats" | "feedback";

export function EditionsManager({ apiUrl, authHeaders, onUploadImage, onNotify, onUnauthorized, isReadOnly = false }: Props) {
  const [editions, setEditions] = useState<AdminEdition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminEdition | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editorTab, setEditorTab] = useState<EditorTab>("identity");

  const call = useCallback(
    async (path: string, method = "GET", body?: unknown) => {
      if (!apiUrl) throw new Error("Service momentanément indisponible.");
      const res = await fetch(apiUrl + path, {
        method,
        headers: authHeaders(),
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: "no-store",
      });
      if (res.status === 401) {
        onUnauthorized?.();
        throw new Error("Session expirée.");
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || (res.status === 404 ? "Fonction Éditions pas encore disponible côté serveur." : "Erreur serveur."));
      }
      return json.data;
    },
    [apiUrl, authHeaders, onUnauthorized]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await call("/admin/editions");
      setEditions(Array.isArray(data) ? (data as AdminEdition[]) : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, [call]);

  useEffect(() => {
    load();
  }, [load]);

  const kpis = useMemo(() => {
    const total = editions.length;
    const drafts = editions.filter((e) => e.status === "draft").length;
    const published = editions.filter((e) => e.status === "upcoming" || e.status === "active").length;
    const archived = editions.filter((e) => e.status === "archived").length;
    return { total, drafts, published, archived };
  }, [editions]);

  const nextYear = useMemo(() => {
    const max = editions.reduce((m, e) => Math.max(m, e.year), 0);
    return max > 0 ? max + 1 : new Date().getFullYear() + 1;
  }, [editions]);

  const openEditor = (ed: AdminEdition) => {
    setEditing(ed);
    setDraft(toDraft(ed));
    setEditorTab("identity");
  };
  const closeEditor = () => {
    setEditing(null);
    setDraft(null);
  };

  const createDraft = async () => {
    if (isReadOnly) return;
    setBusy("create");
    try {
      const created = (await call("/admin/editions", "POST", { year: nextYear, name: "DevFest Lomé " + nextYear, status: "draft" })) as AdminEdition;
      onNotify("Édition " + created.year + " créée en brouillon.");
      await load();
      openEditor(created);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Création impossible.");
    } finally {
      setBusy(null);
    }
  };

  const save = async (publishAfter = false) => {
    if (!editing || !draft || isReadOnly) return;
    setBusy("save");
    try {
      let saved = (await call("/admin/editions/" + editing.id, "PUT", draftPayload(draft))) as AdminEdition;
      if (publishAfter && saved.status === "draft") {
        saved = (await call("/admin/editions/" + editing.id + "/publish", "POST")) as AdminEdition;
      }
      onNotify(
        publishAfter
          ? saved.isComingSoon
            ? "Édition " + saved.year + " publiée · état public : Prochainement."
            : "Édition " + saved.year + " publiée."
          : "Édition " + saved.year + " enregistrée."
      );
      await load();
      if (publishAfter) closeEditor();
      else {
        setEditing(saved);
        setDraft(toDraft(saved));
      }
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(null);
    }
  };

  const publish = async (ed: AdminEdition) => {
    if (isReadOnly) return;
    setBusy("publish-" + ed.id);
    try {
      const saved = (await call("/admin/editions/" + ed.id + "/publish", "POST")) as AdminEdition;
      onNotify(saved.isComingSoon ? "Édition " + saved.year + " publiée · état public : Prochainement." : "Édition " + saved.year + " publiée.");
      await load();
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Publication impossible.");
    } finally {
      setBusy(null);
    }
  };

  const archive = async (ed: AdminEdition) => {
    if (isReadOnly) return;
    const confirmed = await confirmAction({
      title: "Archiver l'édition " + ed.year + " ?",
      text: "Elle restera consultable en permanence dans les archives publiques.",
      confirmText: "Archiver",
      icon: "question",
    });
    if (!confirmed) return;
    setBusy("archive-" + ed.id);
    try {
      await call("/admin/editions/" + ed.id + "/archive", "POST");
      onNotify("Édition " + ed.year + " archivée (archive permanente).");
      await load();
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Archivage impossible.");
    } finally {
      setBusy(null);
    }
  };

  const upload = async (file: File, apply: (url: string) => void) => {
    if (!onUploadImage) return;
    try {
      const url = await onUploadImage(file);
      if (url) apply(url);
    } catch {
      onNotify("Téléversement impossible.");
    }
  };

  const previewMissing = draft ? draftMissing(draft) : [];

  return (
    <div className="space-y-6">
      {/* En-tête + action principale */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4285F4]">Cycle de vie</p>
          <h2 className="mt-1 text-xl font-bold text-[#161519]">Éditions GDG Lomé / DevFest</h2>
          <p className="mt-1 text-sm text-[#5F6368] max-w-2xl">
            Créez une édition en brouillon, publiez-la (état « Prochainement » tant que thème, programme ou images manquent),
            puis elle bascule automatiquement en archive permanente après sa date de fin.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFE4ED] bg-white px-3.5 py-2 text-xs font-semibold text-[#3C4043] hover:bg-[#F6F8FB]"
          >
            <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
            Actualiser
          </button>
          {!isReadOnly && (
            <button
              type="button"
              onClick={createDraft}
              disabled={busy === "create"}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#4285F4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2b6ee0] disabled:opacity-60 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Nouvelle édition (brouillon)
            </button>
          )}
        </div>
      </div>

      {/* KPI cycle de vie */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total éditions", value: kpis.total, color: "#4285F4", icon: Layers },
          { label: "Brouillons", value: kpis.drafts, color: "#5F6368", icon: Edit3 },
          { label: "Publiée / Active", value: kpis.published, color: "#34A853", icon: Rocket },
          { label: "Archives permanentes", value: kpis.archived, color: "#EA4335", icon: Archive },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-[#DFE4ED] bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#5F6368]">{k.label}</p>
              <k.icon className="h-4 w-4" style={{ color: k.color }} />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#161519]">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Liste */}
      <div className="rounded-2xl border border-[#DFE4ED] bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EEF1F6] px-5 py-3.5">
          <h3 className="text-sm font-bold text-[#161519]">Toutes les éditions</h3>
          <span className="text-xs text-[#5F6368]">{editions.length} édition{editions.length > 1 ? "s" : ""}</span>
        </div>
        {error ? (
          <div className="px-5 py-8 text-center text-sm text-[#EA4335]">{error}</div>
        ) : loading ? (
          <div className="px-5 py-8 text-center text-sm text-[#5F6368]">Chargement des éditions…</div>
        ) : editions.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#5F6368]">Aucune édition. Créez la première en brouillon.</div>
        ) : (
          <ul className="divide-y divide-[#EEF1F6]">
            {editions.map((ed) => (
              <li key={ed.id} className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center">
                <div className="flex items-center gap-4 lg:w-[300px] shrink-0">
                  <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#EEF1F6] bg-[#F6F8FB]">
                    {ed.coverImage ? (
                      <img src={ed.coverImage} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-sm font-bold text-[#9AA0A6]">{ed.year}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#161519] truncate">{ed.name}</p>
                    </div>
                    <p className="mt-0.5 text-xs text-[#5F6368] truncate">{ed.theme || "Thème à définir"}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <StatusPill ed={ed} />
                      {!isEditionEnded(ed) && ed.status !== "archived" && !ed.registrationUrl?.trim() && (
                        <span className="inline-flex items-center rounded-full border border-[#F9AB00]/40 bg-[#FEF7E0] px-2.5 py-1 text-[11px] font-semibold text-[#8a6100] whitespace-nowrap">
                          Lien en attente
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <CompletenessBar ed={ed} />
                  {(ed.startDate || ed.endDate) && (
                    <p className="mt-2 text-[11px] text-[#5F6368]">
                      {fmtDate(ed.startDate)} → {fmtDate(ed.endDate)}
                      {ed.status !== "archived" && ed.endDate ? " · archive auto après la fin" : ""}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                  <button
                    type="button"
                    onClick={() => openEditor(ed)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#3C4043] hover:bg-[#F6F8FB]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {isReadOnly ? "Consulter" : "Modifier"}
                  </button>
                  {!isReadOnly && ed.status === "draft" && (
                    <button
                      type="button"
                      onClick={() => publish(ed)}
                      disabled={busy === "publish-" + ed.id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#34A853] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2c8e46] disabled:opacity-60"
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      Publier
                    </button>
                  )}
                  {!isReadOnly && ed.status !== "archived" && (
                    <button
                      type="button"
                      onClick={() => archive(ed)}
                      disabled={busy === "archive-" + ed.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#3C4043] hover:bg-[#F6F8FB] disabled:opacity-60"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archiver
                    </button>
                  )}
                  {/* Jamais de suppression : les archives sont permanentes. */}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Éditeur */}
      {editing && draft && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#111318]/40" role="dialog" aria-modal="true" aria-label={"Édition " + editing.year}>
          <div className="flex h-full w-full max-w-3xl flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#EEF1F6] px-5 py-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4285F4]">Édition {editing.year}</p>
                <h3 className="truncate text-base font-bold text-[#161519]">{draft.name || editing.name}</h3>
              </div>
              <div className="flex items-center gap-2">
                <StatusPill ed={editing} />
                <button type="button" onClick={closeEditor} aria-label="Fermer" className="rounded-full p-2 text-[#5F6368] hover:bg-[#F6F8FB]">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Aperçu état public */}
            <div className="border-b border-[#EEF1F6] px-5 py-3">
              {draft.status === "archived" || editing.status === "archived" ? (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3C4043]">
                  <Archive className="h-3.5 w-3.5" /> Archive permanente · consultable publiquement
                </p>
              ) : previewMissing.length > 0 ? (
                <p className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#8a6100]">
                  <CalendarClock className="h-3.5 w-3.5" />
                  État public : Prochainement
                  <span className="font-normal text-[#5F6368]">
                    · à compléter : {previewMissing.map((m) => MISSING_LABELS[m] || m).join(", ")}
                  </span>
                </p>
              ) : (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1e7a3a]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Prête · Complète
                </p>
              )}
            </div>

            <div className="flex gap-1 overflow-x-auto border-b border-[#EEF1F6] px-5 py-2 [scrollbar-width:none]">
              {(
                [
                  ["identity", "Identité & Dates"],
                  ["visuals", "Visuels & Galerie"],
                  ["program", "Programme"],
                  ["stats", "Statistiques"],
                  ["feedback", "Retours & Témoignages"],
                ] as [EditorTab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEditorTab(id)}
                  className={
                    "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold " +
                    (editorTab === id ? "bg-[#E8F0FE] text-[#1A56DB]" : "text-[#5F6368] hover:bg-[#F6F8FB]")
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            <fieldset disabled={isReadOnly} className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
              {editorTab === "identity" && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className={labelCls}>Année</label>
                    <input type="number" className={inputCls} value={draft.year} onChange={(e) => setDraft({ ...draft, year: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className={labelCls}>Nom</label>
                    <input className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls}>Thème</label>
                    <input className={inputCls} value={draft.theme} onChange={(e) => setDraft({ ...draft, theme: e.target.value })} placeholder="Ex. Bâtir l'avenir…" />
                  </div>
                  <div>
                    <label className={labelCls}>Slogan</label>
                    <input className={inputCls} value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelCls}>Description</label>
                    <textarea rows={4} className={inputCls} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls}>Date de début</label>
                    <input type="datetime-local" className={inputCls} value={draft.startDate} onChange={(e) => setDraft({ ...draft, startDate: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls}>Date de fin</label>
                    <input type="datetime-local" className={inputCls} value={draft.endDate} onChange={(e) => setDraft({ ...draft, endDate: e.target.value })} />
                    <p className="mt-1 text-[11px] text-[#5F6368]">Bascule automatiquement en « Édition terminée » après la date de fin et désactive les boutons d&apos;inscription.</p>
                  </div>
                  <div>
                    <label className={labelCls}>Lieu</label>
                    <input className={inputCls} value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls}>Lien d&apos;inscription (facultatif)</label>
                    <input className={inputCls} value={draft.registrationUrl} onChange={(e) => setDraft({ ...draft, registrationUrl: e.target.value })} placeholder="https://gdg.community.dev/..." />
                    <p className="mt-1 text-[11px] text-[#5F6368]">Laissez vide si le lien n&apos;est pas encore prêt — le bouton restera désactivé sur le site public jusqu&apos;à ce que vous le renseigniez.</p>
                  </div>
                  <div>
                    <label className={labelCls}>Statut</label>
                    <select className={inputCls} value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as EditionStatus })}>
                      <option value="draft">Brouillon</option>
                      <option value="upcoming">Publiée · Prochainement / À venir</option>
                      <option value="active">Active</option>
                      <option value="archived">Archivée · Permanente</option>
                    </select>
                  </div>
                </div>
              )}

              {editorTab === "visuals" && (
                <div className="space-y-5">
                  <div>
                    <label className={labelCls}>Image de couverture (URL)</label>
                    <div className="flex gap-2">
                      <input className={inputCls} value={draft.coverImage} onChange={(e) => setDraft({ ...draft, coverImage: e.target.value })} placeholder="/images/… ou https://" />
                      {onUploadImage && !isReadOnly && (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFE4ED] px-3 text-xs font-semibold text-[#3C4043] hover:bg-[#F6F8FB] whitespace-nowrap">
                          <Upload className="h-3.5 w-3.5" /> Importer
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) upload(f, (url) => setDraft((d) => (d ? { ...d, coverImage: url } : d)));
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                    </div>
                    {draft.coverImage && (
                      <div className="mt-3 aspect-[16/7] w-full overflow-hidden rounded-xl border border-[#EEF1F6] bg-[#F6F8FB]">
                        <img src={draft.coverImage} alt="Couverture" className="h-full w-full object-cover" />
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label className={labelCls}>Galerie photos</label>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => setDraft({ ...draft, gallery: [...draft.gallery, { src: "", caption: "" }] })}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#4285F4]"
                        >
                          <Plus className="h-3.5 w-3.5" /> Ajouter une image
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      {draft.gallery.length === 0 && <p className="text-xs text-[#9AA0A6]">Aucune image de galerie.</p>}
                      {draft.gallery.map((g, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <div className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#EEF1F6] bg-[#F6F8FB]">
                            {g.src ? <img src={g.src} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="h-4 w-4 text-[#9AA0A6]" />}
                          </div>
                          <input
                            className={inputCls}
                            value={g.src}
                            placeholder="URL de l'image"
                            onChange={(e) => setDraft({ ...draft, gallery: draft.gallery.map((x, j) => (j === i ? { ...x, src: e.target.value } : x)) })}
                          />
                          <input
                            className={inputCls}
                            value={g.caption}
                            placeholder="Légende"
                            onChange={(e) => setDraft({ ...draft, gallery: draft.gallery.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)) })}
                          />
                          {!isReadOnly && (
                            <button
                              type="button"
                              aria-label="Retirer l'image"
                              onClick={() => setDraft({ ...draft, gallery: draft.gallery.filter((_, j) => j !== i) })}
                              className="rounded-full p-2 text-[#5F6368] hover:bg-[#F6F8FB]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {editorTab === "program" && (
                <div className="space-y-4">
                  {draft.days.length > 0 && (
                    <div className="rounded-xl border border-[#EEF1F6] bg-[#F6F8FB] p-3 text-xs text-[#5F6368]">
                      Programme détaillé conservé : {draft.days.length} journée{draft.days.length > 1 ? "s" : ""} ·{" "}
                      {draft.days.reduce((n, d) => n + (d.slots?.length || 0), 0)} créneaux.
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <label className={labelCls + " mb-0"}>Sessions & temps forts</label>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, sessions: [...draft.sessions, { time: "", title: "", speaker: "" }] })}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#4285F4]"
                      >
                        <Plus className="h-3.5 w-3.5" /> Ajouter une session
                      </button>
                    )}
                  </div>
                  {draft.sessions.length === 0 && <p className="text-xs text-[#9AA0A6]">Aucune session. Le programme sera annoncé comme « Prochainement ».</p>}
                  {draft.sessions.map((s, i) => (
                    <div key={i} className="grid grid-cols-[90px_1fr] gap-2 md:grid-cols-[100px_1.4fr_1fr_auto]">
                      <input
                        className={inputCls}
                        value={s.time}
                        placeholder="09:00"
                        onChange={(e) => setDraft({ ...draft, sessions: draft.sessions.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)) })}
                      />
                      <input
                        className={inputCls}
                        value={s.title}
                        placeholder="Titre de la session"
                        onChange={(e) => setDraft({ ...draft, sessions: draft.sessions.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })}
                      />
                      <input
                        className={inputCls + " col-span-2 md:col-span-1"}
                        value={s.speaker || ""}
                        placeholder="Speaker"
                        onChange={(e) => setDraft({ ...draft, sessions: draft.sessions.map((x, j) => (j === i ? { ...x, speaker: e.target.value } : x)) })}
                      />
                      {!isReadOnly && (
                        <button
                          type="button"
                          aria-label="Retirer la session"
                          onClick={() => setDraft({ ...draft, sessions: draft.sessions.filter((_, j) => j !== i) })}
                          className="hidden rounded-full p-2 text-[#5F6368] hover:bg-[#F6F8FB] md:inline-flex"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {editorTab === "stats" && (
                <div className="grid grid-cols-2 gap-4">
                  <p className="col-span-2 text-xs text-[#5F6368]">Statistiques prévisionnelles avant l&apos;édition, finales une fois archivée.</p>
                  {(
                    [
                      ["attendees", "Participants"],
                      ["speakersCount", "Speakers"],
                      ["sessionsCount", "Sessions"],
                      ["partnersCount", "Partenaires"],
                    ] as [keyof Draft, string][]
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className={labelCls}>{label}</label>
                      <input
                        className={inputCls}
                        value={String(draft[key] ?? "")}
                        placeholder={key === "attendees" ? "Ex. 500+" : "0"}
                        onChange={(e) => setDraft({ ...draft, [key]: e.target.value } as Draft)}
                      />
                    </div>
                  ))}
                </div>
              )}

              {editorTab === "feedback" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#5F6368]">Retours de la communauté affichés sur l&apos;archive permanente.</p>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, feedback: [...draft.feedback, { author: "", role: "", quote: "" }] })}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#4285F4] whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" /> Ajouter un retour
                      </button>
                    )}
                  </div>
                  {draft.feedback.length === 0 && <p className="text-xs text-[#9AA0A6]">Aucun retour pour le moment.</p>}
                  {draft.feedback.map((f, i) => (
                    <div key={i} className="rounded-xl border border-[#EEF1F6] p-3 space-y-2">
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        <input
                          className={inputCls}
                          value={f.author}
                          placeholder="Auteur"
                          onChange={(e) => setDraft({ ...draft, feedback: draft.feedback.map((x, j) => (j === i ? { ...x, author: e.target.value } : x)) })}
                        />
                        <input
                          className={inputCls}
                          value={f.role || ""}
                          placeholder="Rôle"
                          onChange={(e) => setDraft({ ...draft, feedback: draft.feedback.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)) })}
                        />
                      </div>
                      <textarea
                        rows={2}
                        className={inputCls}
                        value={f.quote}
                        placeholder="Citation"
                        onChange={(e) => setDraft({ ...draft, feedback: draft.feedback.map((x, j) => (j === i ? { ...x, quote: e.target.value } : x)) })}
                      />
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => setDraft({ ...draft, feedback: draft.feedback.filter((_, j) => j !== i) })}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA4335]"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Retirer
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </fieldset>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EEF1F6] px-5 py-4">
              <button type="button" onClick={closeEditor} className="rounded-full border border-[#DFE4ED] bg-white px-4 py-2 text-xs font-semibold text-[#3C4043] hover:bg-[#F6F8FB]">
                Fermer
              </button>
              {!isReadOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => save(false)}
                    disabled={busy === "save"}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#4285F4] bg-white px-4 py-2 text-xs font-semibold text-[#1A56DB] hover:bg-[#E8F0FE] disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" /> Enregistrer
                  </button>
                  {editing.status === "draft" && (
                    <button
                      type="button"
                      onClick={() => save(true)}
                      disabled={busy === "save"}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#34A853] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2c8e46] disabled:opacity-60"
                    >
                      <Rocket className="h-3.5 w-3.5" /> Enregistrer & publier
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default EditionsManager;
