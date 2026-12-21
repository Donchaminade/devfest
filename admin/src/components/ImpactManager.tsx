"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { confirmDelete } from "@/lib/swal";

export interface ImpactEdition {
  id: number;
  year: number;
  label: string;
  membersCount: number;
  eventsCount: number;
  attendeesCount: number;
  speakersCount: number;
  volunteersCount: number;
  highlight: string;
  isPublished: boolean;
  updatedAt: string;
}

interface ImpactSummary {
  members: number;
  events: number;
  attendees: number;
  speakers: number;
  volunteers: number;
  latestYear: number | null;
  previousYear: number | null;
  attendeesGrowthPct: number | null;
  eventsGrowthPct: number | null;
  membersGrowthPct: number | null;
}

export interface ImpactManagerProps {
  apiUrl: string;
  authHeaders: () => Record<string, string>;
  canEdit: boolean;
  canDelete?: boolean;
  onNotify: (msg: string) => void;
  onUnauthorized?: () => void;
}

interface FormState {
  year: string;
  label: string;
  membersCount: string;
  eventsCount: string;
  attendeesCount: string;
  speakersCount: string;
  volunteersCount: string;
  highlight: string;
  isPublished: boolean;
}

const PUBLIC_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://gdglome.org").replace(/\/+$/, "");

const EMPTY_FORM: FormState = {
  year: String(new Date().getFullYear()),
  label: "",
  membersCount: "0",
  eventsCount: "0",
  attendeesCount: "0",
  speakersCount: "0",
  volunteersCount: "0",
  highlight: "",
  isPublished: true,
};

const COUNT_FIELDS: { key: keyof FormState; label: string }[] = [
  { key: "membersCount", label: "Membres" },
  { key: "eventsCount", label: "Événements" },
  { key: "attendeesCount", label: "Participants" },
  { key: "speakersCount", label: "Speakers" },
  { key: "volunteersCount", label: "Bénévoles" },
];

function toNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function toPct(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

const pick = (r: Record<string, unknown>, camel: string, snake: string): unknown => (r[camel] !== undefined ? r[camel] : r[snake]);

function normalizeEdition(r: Record<string, unknown>): ImpactEdition {
  const pub = pick(r, "isPublished", "is_published");
  return {
    id: toNum(r.id),
    year: toNum(r.year),
    label: typeof r.label === "string" ? r.label : "",
    membersCount: toNum(pick(r, "membersCount", "members_count")),
    eventsCount: toNum(pick(r, "eventsCount", "events_count")),
    attendeesCount: toNum(pick(r, "attendeesCount", "attendees_count")),
    speakersCount: toNum(pick(r, "speakersCount", "speakers_count")),
    volunteersCount: toNum(pick(r, "volunteersCount", "volunteers_count")),
    highlight: typeof r.highlight === "string" ? r.highlight : "",
    isPublished: pub === true || pub === 1 || pub === "1",
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : "",
  };
}

function normalizeSummary(s: Record<string, unknown> | undefined): ImpactSummary {
  const d = s ?? {};
  return {
    members: toNum(d.members),
    events: toNum(d.events),
    attendees: toNum(d.attendees),
    speakers: toNum(d.speakers),
    volunteers: toNum(d.volunteers),
    latestYear: d.latestYear == null ? null : toNum(d.latestYear),
    previousYear: d.previousYear == null ? null : toNum(d.previousYear),
    attendeesGrowthPct: toPct(d.attendeesGrowthPct),
    eventsGrowthPct: toPct(d.eventsGrowthPct),
    membersGrowthPct: toPct(d.membersGrowthPct),
  };
}

const nf = (n: number) => new Intl.NumberFormat("fr-FR").format(n);

function pctLabel(v: number | null): string {
  if (v === null) return "—";
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  const abs = Math.abs(v);
  return sign + (Number.isInteger(abs) ? String(abs) : abs.toFixed(1).replace(".", ",")) + " %";
}

function formFromEdition(e: ImpactEdition): FormState {
  return {
    year: String(e.year),
    label: e.label,
    membersCount: String(e.membersCount),
    eventsCount: String(e.eventsCount),
    attendeesCount: String(e.attendeesCount),
    speakersCount: String(e.speakersCount),
    volunteersCount: String(e.volunteersCount),
    highlight: e.highlight,
    isPublished: e.isPublished,
  };
}

const inputCls =
  "w-full rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2.5 text-sm text-[#161519] placeholder:text-slate-400 focus:border-[#4285F4] focus:outline-none focus:ring-2 focus:ring-[#4285F4]/20 disabled:bg-slate-50 disabled:text-slate-500";

export function ImpactManager({ apiUrl, authHeaders, canEdit, canDelete = false, onNotify, onUnauthorized }: ImpactManagerProps) {
  const allowDelete = canEdit && canDelete;
  const [editions, setEditions] = useState<ImpactEdition[]>([]);
  const [summary, setSummary] = useState<ImpactSummary>(normalizeSummary(undefined));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const cbRef = useRef({ authHeaders, onUnauthorized });
  cbRef.current = { authHeaders, onUnauthorized };

  const applyPayload = (d: Record<string, unknown>) => {
    const list = Array.isArray(d.editions) ? (d.editions as Record<string, unknown>[]).map(normalizeEdition) : [];
    list.sort((a, b) => b.year - a.year);
    setEditions(list);
    setSummary(normalizeSummary(d.summary as Record<string, unknown> | undefined));
  };

  const load = useCallback(async () => {
    if (!apiUrl) {
      setLoading(false);
      setError("Mode démonstration : aucune API configurée.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(apiUrl + "/admin/impact", { headers: cbRef.current.authHeaders(), cache: "no-store" });
      if (res.status === 401) {
        cbRef.current.onUnauthorized?.();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(
          res.status === 404
            ? "Le tableau d'impact n'est pas encore disponible sur le serveur (API à mettre à jour)."
            : (typeof json?.error === "string" && json.error) || "Impossible de charger les chiffres d'impact."
        );
      }
      applyPayload((json.data ?? {}) as Record<string, unknown>);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de charger les chiffres d'impact.");
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    void load();
  }, [load]);

  const publishedCount = useMemo(() => editions.filter((e) => e.isPublished).length, [editions]);

  const openCreate = () => {
    const maxYear = editions.reduce((m, e) => Math.max(m, e.year), 0);
    setEditingId(null);
    setForm({ ...EMPTY_FORM, year: String(maxYear ? maxYear + 1 : new Date().getFullYear()), label: "" });
    setFormError("");
    setEditorOpen(true);
  };

  const openEdit = (e: ImpactEdition) => {
    setEditingId(e.id);
    setForm(formFromEdition(e));
    setFormError("");
    setEditorOpen(true);
  };

  const closeEditor = () => {
    if (saving) return;
    setEditorOpen(false);
    setEditingId(null);
  };

  const setField = (key: keyof FormState, value: string | boolean) => setForm((f) => ({ ...f, [key]: value }));

  const validate = (): string => {
    if (!/^\d{4}$/.test(form.year.trim())) return "Indiquez une année sur 4 chiffres (ex. 2027).";
    const y = Number(form.year);
    if (y < 2000 || y > 2100) return "L'année doit être comprise entre 2000 et 2100.";
    for (const f of COUNT_FIELDS) {
      const v = String(form[f.key]).replace(/\s/g, "");
      if (v !== "" && !/^\d+$/.test(v)) return "« " + f.label + " » doit être un nombre entier positif.";
    }
    if (form.highlight.length > 255) return "Le temps fort est limité à 255 caractères.";
    if (form.label.length > 120) return "Le libellé est limité à 120 caractères.";
    return "";
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!canEdit) return;
    const v = validate();
    if (v) {
      setFormError(v);
      return;
    }
    setSaving(true);
    setFormError("");
    const body = {
      year: Number(form.year),
      label: form.label.trim(),
      membersCount: Number(form.membersCount.replace(/\s/g, "") || 0),
      eventsCount: Number(form.eventsCount.replace(/\s/g, "") || 0),
      attendeesCount: Number(form.attendeesCount.replace(/\s/g, "") || 0),
      speakersCount: Number(form.speakersCount.replace(/\s/g, "") || 0),
      volunteersCount: Number(form.volunteersCount.replace(/\s/g, "") || 0),
      highlight: form.highlight.trim(),
      isPublished: form.isPublished,
    };
    try {
      const isEdit = editingId !== null;
      const res = await fetch(apiUrl + (isEdit ? "/admin/impact/" + editingId : "/admin/impact"), {
        method: isEdit ? "PUT" : "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error((typeof json?.error === "string" && json.error) || "L'enregistrement a échoué.");
      applyPayload((json.data ?? {}) as Record<string, unknown>);
      onNotify(isEdit ? "Édition " + body.year + " mise à jour." : json.data?.created === false ? "Édition " + body.year + " mise à jour." : "Édition " + body.year + " ajoutée.");
      setEditorOpen(false);
      setEditingId(null);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (e: ImpactEdition) => {
    if (!canEdit) return;
    setBusyId(e.id);
    try {
      const res = await fetch(apiUrl + "/admin/impact/" + e.id, {
        method: "PUT",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !e.isPublished }),
      });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error((typeof json?.error === "string" && json.error) || "La mise à jour a échoué.");
      applyPayload((json.data ?? {}) as Record<string, unknown>);
      onNotify(e.isPublished ? "Édition " + e.year + " passée en brouillon." : "Édition " + e.year + " publiée.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "La mise à jour a échoué.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (e: ImpactEdition) => {
    if (!allowDelete) return;
    const ok = await confirmDelete({
      title: "Supprimer l'édition " + e.year + " ?",
      text: "Les chiffres d'impact " + e.year + " seront retirés de la page publique /impact.",
    });
    if (!ok) return;
    setBusyId(e.id);
    try {
      const res = await fetch(apiUrl + "/admin/impact/" + e.id, { method: "DELETE", headers: authHeaders() });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error((typeof json?.error === "string" && json.error) || "La suppression a échoué.");
      applyPayload((json.data ?? {}) as Record<string, unknown>);
      onNotify("Édition " + e.year + " supprimée.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "La suppression a échoué.");
    } finally {
      setBusyId(null);
    }
  };

  const kpis = [
    { label: "Membres" + (summary.latestYear ? " (" + summary.latestYear + ")" : ""), value: nf(summary.members), delta: summary.membersGrowthPct, icon: Users, color: "#4285F4" },
    { label: "Événements cumulés", value: nf(summary.events), delta: summary.eventsGrowthPct, icon: CalendarDays, color: "#EA4335" },
    { label: "Participants cumulés", value: nf(summary.attendees), delta: summary.attendeesGrowthPct, icon: TrendingUp, color: "#B06000" },
    { label: "Speakers cumulés", value: nf(summary.speakers), delta: null, icon: GraduationCap, color: "#1E8E3E" },
    { label: "Éditions publiées", value: publishedCount + " / " + editions.length, delta: null, icon: CheckCircle2, color: "#5F6368" },
  ];

  const statusBadge = (published: boolean) =>
    published ? (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#34A853]/30 bg-[#E6F4EA] px-2 py-0.5 text-[11px] font-semibold text-[#1E8E3E]">
        <Eye className="h-3 w-3" aria-hidden="true" /> Publié
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#E5E7EB] bg-[#F8F9FA] px-2 py-0.5 text-[11px] font-semibold text-[#5F6368]">
        <EyeOff className="h-3 w-3" aria-hidden="true" /> Brouillon
      </span>
    );

  return (
    <div className="space-y-6" data-testid="impact-manager">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Impact communautaire</h1>
          <p className="mt-1 text-sm text-slate-500">
            Gérez les chiffres clés de GDG Lomé par édition (membres, événements, participants, speakers, bénévoles) affichés sur la page publique Notre impact.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={PUBLIC_SITE_URL + "/impact"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Voir la page Impact
          </a>
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#4285F4] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2b6ee0] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Ajouter une édition
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-4 py-3 text-sm text-[#C5221F]">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-lg border border-[#EA4335]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#C5221F] cursor-pointer">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Réessayer
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Icon className="h-4 w-4" style={{ color: k.color }} aria-hidden="true" />
                <span className="truncate">{k.label}</span>
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{loading ? "…" : k.value}</p>
              {k.delta !== null && summary.previousYear && (
                <p className="mt-1 text-[11px] text-slate-500">
                  <span className={k.delta >= 0 ? "font-semibold text-[#1E8E3E]" : "font-semibold text-[#C5221F]"}>{pctLabel(k.delta)}</span> vs {summary.previousYear}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {editorOpen && (
        <form onSubmit={save} className="rounded-2xl border border-[#4285F4]/40 bg-white p-5 sm:p-6" aria-labelledby="impact-editor-title" data-testid="impact-editor">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="impact-editor-title" className="text-base font-bold text-slate-900">
                {editingId !== null ? "Modifier l'édition " + form.year : "Ajouter une édition"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {editingId !== null ? "Modifiez les chiffres, le temps fort ou la visibilité de cette édition." : "Si l'année existe déjà, ses chiffres seront mis à jour."}
              </p>
            </div>
            <button type="button" onClick={closeEditor} aria-label="Fermer l'éditeur" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            <div>
              <label htmlFor="impact-year" className="mb-1.5 block text-xs font-semibold text-slate-700">Année</label>
              <input id="impact-year" inputMode="numeric" maxLength={4} value={form.year} onChange={(e) => setField("year", e.target.value.replace(/\D/g, ""))} className={inputCls} disabled={!canEdit} />
            </div>
            <div className="col-span-1 md:col-span-3">
              <label htmlFor="impact-label" className="mb-1.5 block text-xs font-semibold text-slate-700">Libellé</label>
              <input id="impact-label" value={form.label} maxLength={120} placeholder={"Saison " + (form.year || "2027")} onChange={(e) => setField("label", e.target.value)} className={inputCls} disabled={!canEdit} />
            </div>
            {COUNT_FIELDS.map((f) => (
              <div key={f.key}>
                <label htmlFor={"impact-" + f.key} className="mb-1.5 block text-xs font-semibold text-slate-700">{f.label}</label>
                <input
                  id={"impact-" + f.key}
                  inputMode="numeric"
                  value={String(form[f.key])}
                  onChange={(e) => setField(f.key, e.target.value.replace(/[^\d\s]/g, ""))}
                  className={inputCls}
                  disabled={!canEdit}
                />
              </div>
            ))}
            <div className="col-span-2 md:col-span-3">
              <label htmlFor="impact-highlight" className="mb-1.5 block text-xs font-semibold text-slate-700">Temps fort</label>
              <textarea id="impact-highlight" value={form.highlight} maxLength={255} rows={2} placeholder="Ex. DevFest Lomé : 500+ participants" onChange={(e) => setField("highlight", e.target.value)} className={inputCls + " resize-y"} disabled={!canEdit} />
              <p className="mt-1 text-[11px] text-slate-400">{form.highlight.length}/255 caractères</p>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">Visibilité</span>
              <div role="radiogroup" aria-label="Visibilité" className="inline-flex rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-1">
                {[
                  { v: true, label: "Publié" },
                  { v: false, label: "Brouillon" },
                ].map((o) => (
                  <button
                    key={o.label}
                    type="button"
                    role="radio"
                    aria-checked={form.isPublished === o.v}
                    onClick={() => setField("isPublished", o.v)}
                    disabled={!canEdit}
                    className={
                      "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer " +
                      (form.isPublished === o.v ? "border border-[#E5E7EB] bg-white text-[#1A73E8]" : "border border-transparent text-slate-600")
                    }
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {formError && <p className="mt-3 text-sm text-[#C5221F]" role="alert">{formError}</p>}

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={closeEditor} className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              Annuler
            </button>
            <button type="submit" disabled={saving || !canEdit} className="inline-flex items-center gap-1.5 rounded-lg bg-[#4285F4] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2b6ee0] disabled:opacity-60 cursor-pointer">
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </form>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white" aria-labelledby="impact-table-title">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-5 py-4">
          <h2 id="impact-table-title" className="text-base font-bold text-slate-900">Éditions par année</h2>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">
            <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} aria-hidden="true" /> Actualiser
          </button>
        </div>

        {loading ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">Chargement des chiffres d&apos;impact…</p>
        ) : editions.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-semibold text-slate-700">Aucune édition enregistrée</p>
            <p className="mt-1 text-xs text-slate-500">Ajoutez une première édition pour alimenter la page publique Notre impact.</p>
          </div>
        ) : (
          <>
            {/* Mobile : cartes */}
            <ul className="divide-y divide-[#E5E7EB] md:hidden">
              {editions.map((e) => (
                <li key={e.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{e.year}</p>
                      <p className="text-xs text-slate-500">{e.label}</p>
                    </div>
                    {statusBadge(e.isPublished)}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    {COUNT_FIELDS.map((f) => (
                      <div key={f.key} className="flex justify-between gap-2">
                        <dt className="text-slate-500">{f.label}</dt>
                        <dd className="font-semibold tabular-nums text-slate-900">{nf(e[f.key as keyof ImpactEdition] as number)}</dd>
                      </div>
                    ))}
                  </dl>
                  {e.highlight && <p className="mt-2 text-xs text-slate-600">{e.highlight}</p>}
                  {canEdit && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => openEdit(e)} className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Modifier
                      </button>
                      <button type="button" disabled={busyId === e.id} onClick={() => void togglePublished(e)} className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                        {e.isPublished ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                        {e.isPublished ? "Dépublier" : "Publier"}
                      </button>
                      {allowDelete && (
                      <button type="button" disabled={busyId === e.id} onClick={() => void remove(e)} className="inline-flex items-center gap-1 rounded-lg border border-[#EA4335]/30 px-2.5 py-1.5 text-xs font-semibold text-[#C5221F] cursor-pointer">
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Supprimer
                      </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>

            {/* Desktop : tableau */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8F9FA] text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">Année</th>
                    <th scope="col" className="px-3 py-3 text-right">Membres</th>
                    <th scope="col" className="px-3 py-3 text-right">Événements</th>
                    <th scope="col" className="px-3 py-3 text-right">Participants</th>
                    <th scope="col" className="px-3 py-3 text-right">Speakers</th>
                    <th scope="col" className="px-3 py-3 text-right">Bénévoles</th>
                    <th scope="col" className="px-4 py-3">Temps fort</th>
                    <th scope="col" className="px-3 py-3">Statut</th>
                    {canEdit && <th scope="col" className="px-5 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {editions.map((e) => (
                    <tr key={e.id} className={"align-top " + (editingId === e.id ? "bg-[#F8F9FA]" : "")}>
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-slate-900">{e.year}</p>
                        <p className="text-xs text-slate-500">{e.label}</p>
                      </td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-slate-800">{nf(e.membersCount)}</td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-slate-800">{nf(e.eventsCount)}</td>
                      <td className="px-3 py-3.5 text-right tabular-nums font-semibold text-slate-900">{nf(e.attendeesCount)}</td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-slate-800">{nf(e.speakersCount)}</td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-slate-800">{nf(e.volunteersCount)}</td>
                      <td className="max-w-[260px] px-4 py-3.5 text-xs leading-relaxed text-slate-600">{e.highlight || "—"}</td>
                      <td className="px-3 py-3.5">{statusBadge(e.isPublished)}</td>
                      {canEdit && (
                        <td className="px-5 py-3.5">
                          <div className="flex justify-end gap-1">
                            <button type="button" onClick={() => openEdit(e)} title="Modifier" aria-label={"Modifier l'édition " + e.year} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 cursor-pointer">
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button type="button" disabled={busyId === e.id} onClick={() => void togglePublished(e)} title={e.isPublished ? "Passer en brouillon" : "Publier"} aria-label={(e.isPublished ? "Passer en brouillon l'édition " : "Publier l'édition ") + e.year} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 cursor-pointer">
                              {e.isPublished ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                            </button>
                            {allowDelete && (
                            <button type="button" disabled={busyId === e.id} onClick={() => void remove(e)} title="Supprimer" aria-label={"Supprimer l'édition " + e.year} className="rounded-lg p-2 text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer">
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {!canEdit && (
        <p className="text-xs text-slate-500">Lecture seule : la modification des chiffres d&apos;impact nécessite la permission « Gérer les paramètres » ou la gestion des éditions.</p>
      )}
    </div>
  );
}
