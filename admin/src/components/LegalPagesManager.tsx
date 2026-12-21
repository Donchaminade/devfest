"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ExternalLink, Eye, Pencil, RotateCcw, Save, Scale, ScrollText, ShieldCheck } from "lucide-react";
import { confirmAction } from "@/lib/swal";

type LegalKey = "legalNoticeTitle" | "legalNoticeContent" | "privacyPolicyTitle" | "privacyPolicyContent";
type LegalFields = Record<LegalKey, string>;

interface LegalPayload extends LegalFields {
  legalUpdatedAt: string | null;
  legalDefaults?: Partial<LegalFields>;
}

const FALLBACK_DEFAULTS: LegalFields = {
  legalNoticeTitle: "Mentions légales",
  legalNoticeContent: "",
  privacyPolicyTitle: "Politique de confidentialité & RGPD",
  privacyPolicyContent: "",
};

const PUBLIC_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://gdglome.org").replace(/\/+$/, "");

export interface LegalPagesManagerProps {
  apiUrl: string;
  authHeaders: () => Record<string, string>;
  canEdit: boolean;
  onNotify: (msg: string) => void;
  onUnauthorized?: () => void;
}

function normalize(d: Partial<LegalPayload> | undefined): LegalPayload {
  const defaults = { ...FALLBACK_DEFAULTS, ...(d?.legalDefaults || {}) } as LegalFields;
  const pick = (k: LegalKey) => {
    const v = d?.[k];
    return typeof v === "string" && v.trim() ? v : defaults[k];
  };
  return {
    legalNoticeTitle: pick("legalNoticeTitle"),
    legalNoticeContent: pick("legalNoticeContent"),
    privacyPolicyTitle: pick("privacyPolicyTitle"),
    privacyPolicyContent: pick("privacyPolicyContent"),
    legalUpdatedAt: typeof d?.legalUpdatedAt === "string" ? d.legalUpdatedAt : null,
    legalDefaults: defaults,
  };
}

export function LegalPagesManager({ apiUrl, authHeaders, canEdit, onNotify, onUnauthorized }: LegalPagesManagerProps) {
  const [doc, setDoc] = useState<"legal" | "privacy">("legal");
  const [saved, setSaved] = useState<LegalPayload | null>(null);
  const [draft, setDraft] = useState<LegalFields>({ ...FALLBACK_DEFAULTS });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch((apiUrl || "") + "/legal", { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      const data = normalize((json?.data ?? json) as Partial<LegalPayload>);
      setSaved(data);
      setDraft({
        legalNoticeTitle: data.legalNoticeTitle,
        legalNoticeContent: data.legalNoticeContent,
        privacyPolicyTitle: data.privacyPolicyTitle,
        privacyPolicyContent: data.privacyPolicyContent,
      });
    } catch {
      setError(apiUrl ? "Impossible de charger les pages légales depuis l'API." : "API non configurée : édition indisponible.");
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    void load();
  }, [load]);

  const titleKey: LegalKey = doc === "legal" ? "legalNoticeTitle" : "privacyPolicyTitle";
  const contentKey: LegalKey = doc === "legal" ? "legalNoticeContent" : "privacyPolicyContent";
  const publicPath = doc === "legal" ? "/mentions-legales" : "/confidentialite";

  const dirty = useMemo(() => {
    if (!saved) return false;
    return (Object.keys(draft) as LegalKey[]).some((k) => draft[k] !== saved[k]);
  }, [draft, saved]);

  const defaults = saved?.legalDefaults || FALLBACK_DEFAULTS;
  const isDefaultDoc =
    draft[titleKey] === defaults[titleKey] && draft[contentKey] === (defaults[contentKey] || draft[contentKey]);

  const save = async (fields: Partial<LegalFields> & { resetLegalDefaults?: boolean }, message: string) => {
    if (!canEdit) return;
    setSaving(true);
    try {
      const res = await fetch(apiUrl + "/settings", {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(fields),
      });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (res.status === 403) {
        onNotify("Action refusée : permission « Paramètres du site » requise.");
        return;
      }
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json().catch(() => ({}));
      const payload = (json?.data ?? json) as Partial<LegalPayload>;
      const data = payload && typeof payload.legalNoticeContent === "string" ? normalize(payload) : null;
      if (data) {
        setSaved(data);
        setDraft({
          legalNoticeTitle: data.legalNoticeTitle,
          legalNoticeContent: data.legalNoticeContent,
          privacyPolicyTitle: data.privacyPolicyTitle,
          privacyPolicyContent: data.privacyPolicyContent,
        });
      } else {
        await load();
      }
      onNotify(message);
    } catch {
      onNotify("Échec de l'enregistrement des pages légales. Réessayez.");
    } finally {
      setSaving(false);
    }
  };

  const resetCurrent = async () => {
    const ok = await confirmAction({
      title: doc === "legal" ? "Rétablir les mentions légales par défaut ?" : "Rétablir la politique de confidentialité par défaut ?",
      text: "Le modèle GDG Lomé d'origine remplacera le texte actuel de cette page.",
      confirmText: "Rétablir le modèle",
    });
    if (!ok) return;
    await save(
      { [titleKey]: "", [contentKey]: "" } as Partial<LegalFields>,
      doc === "legal" ? "Mentions légales rétablies au modèle GDG Lomé." : "Politique de confidentialité rétablie au modèle GDG Lomé."
    );
  };

  const updated = saved?.legalUpdatedAt
    ? new Date(saved.legalUpdatedAt).toLocaleString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Lome",
      })
    : null;

  const tabClass = (active: boolean) =>
    "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors " +
    (active ? "bg-[#111827] text-white" : "border border-[#DFE4ED] bg-white text-[#3C4043] hover:bg-[#F8FAFC]");

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111827] text-white">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111827]">Mentions légales &amp; Confidentialité</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5F6368]">
                Modifiez le titre et le contenu des pages publiques <span className="font-semibold">/mentions-legales</span> et{" "}
                <span className="font-semibold">/confidentialite</span>. Mise en forme : <code>## Titre de section</code>,{" "}
                <code>- élément de liste</code>, <code>**gras**</code>.
              </p>
              {updated && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-[#5F6368]">
                  <CalendarDays className="h-3.5 w-3.5" /> Dernière modification : {updated}
                </p>
              )}
            </div>
          </div>
          <a
            href={PUBLIC_SITE_URL + publicPath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F8FAFC]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Voir la page publique
          </a>
        </div>

        <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Page légale à modifier">
          <button type="button" role="tab" aria-selected={doc === "legal"} onClick={() => setDoc("legal")} className={tabClass(doc === "legal")}>
            <ScrollText className="h-3.5 w-3.5" />
            Mentions légales
          </button>
          <button type="button" role="tab" aria-selected={doc === "privacy"} onClick={() => setDoc("privacy")} className={tabClass(doc === "privacy")}>
            <ShieldCheck className="h-3.5 w-3.5" />
            Politique de confidentialité (RGPD)
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-[#F4C7C3] bg-[#FCE8E6] px-4 py-3 text-xs font-semibold text-[#C5221F]">{error}</div>
      )}

      <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#111827]">
            {doc === "legal" ? "Mentions légales" : "Politique de confidentialité (RGPD)"}
          </h3>
          <div className="flex items-center gap-2">
            {isDefaultDoc && (
              <span className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-bold text-[#1967D2]">Modèle GDG Lomé</span>
            )}
            <button
              type="button"
              onClick={() => setPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F8FAFC]"
            >
              {preview ? <Pencil className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {preview ? "Modifier" : "Aperçu"}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="legal-title" className="block text-xs font-bold text-[#111827]">
            Titre de la page
          </label>
          <input
            id="legal-title"
            type="text"
            value={draft[titleKey]}
            maxLength={200}
            disabled={!canEdit || loading}
            onChange={(e) => setDraft((d) => ({ ...d, [titleKey]: e.target.value }))}
            className="w-full rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2.5 text-sm text-[#111827] outline-none focus:border-[#4285F4] disabled:bg-[#F8FAFC]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="legal-content" className="block text-xs font-bold text-[#111827]">
            Contenu (Markdown simple)
          </label>
          {preview ? (
            <div className="max-h-[560px] overflow-y-auto rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-4 text-sm leading-relaxed text-[#3C4043]">
              <MarkdownPreview source={draft[contentKey]} />
            </div>
          ) : (
            <textarea
              id="legal-content"
              value={draft[contentKey]}
              disabled={!canEdit || loading}
              onChange={(e) => setDraft((d) => ({ ...d, [contentKey]: e.target.value }))}
              rows={22}
              spellCheck
              className="w-full resize-y rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-[#111827] outline-none focus:border-[#4285F4] disabled:bg-[#F8FAFC]"
            />
          )}
          <p className="text-[11px] text-[#5F6368]">{draft[contentKey].length.toLocaleString("fr-FR")} caractères</p>
        </div>

        <div className="flex flex-col gap-2 border-t border-[#DFE4ED] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={resetCurrent}
            disabled={!canEdit || saving || loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#3C4043] hover:bg-[#F8FAFC] disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Rétablir le modèle GDG Lomé
          </button>
          <div className="flex items-center gap-3">
            {dirty && <span className="text-[11px] font-semibold text-[#B06000]">Modifications non enregistrées</span>}
            <button
              type="button"
              onClick={() => {
                const payload: Partial<LegalFields> = {};
                for (const k of [titleKey, contentKey]) {
                  if (!saved || draft[k] !== saved[k]) {
                    payload[k] = draft[k].trim() === (defaults[k] || "").trim() ? "" : draft[k];
                  }
                }
                void save(
                  payload,
                  doc === "legal" ? "Mentions légales enregistrées et publiées sur le site." : "Politique de confidentialité enregistrée et publiée sur le site."
                );
              }}
              disabled={!canEdit || saving || loading || !dirty}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#111827] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1F2937] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </div>
        {!canEdit && (
          <p className="text-[11px] text-[#5F6368]">Consultation seule : la permission « Paramètres du site » est nécessaire pour modifier ces pages.</p>
        )}
      </div>
    </div>
  );
}

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="font-semibold text-[#111827]">
        {p.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={i}>{p}</React.Fragment>
    )
  );
}

function MarkdownPreview({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const out: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      out.push(
        <ul key={"l" + out.length} className="my-2 list-disc space-y-1 pl-5">
          {list.map((it, i) => (
            <li key={i}>{renderInline(it)}</li>
          ))}
        </ul>
      );
      list = [];
    }
  };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) {
      flush();
      return;
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      flush();
      out.push(
        <p key={i} className="mt-4 mb-1 text-sm font-bold text-[#111827]">
          {renderInline(h[2])}
        </p>
      );
      return;
    }
    const li = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) {
      list.push(li[1]);
      return;
    }
    flush();
    out.push(
      <p key={i} className="my-1.5">
        {renderInline(line)}
      </p>
    );
  });
  flush();
  return <>{out}</>;
}
