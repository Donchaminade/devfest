"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Edit3,
  Eye,
  Image as ImageIcon,
  Mail,
  Monitor,
  Search,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  X,
  AlertCircle,
  Bot,
  Loader2,
  RotateCcw,
} from "lucide-react";
import type { AutomationCategory, AutomationRule } from "@/lib/admin-store";
import { AiSettingsManager } from "./AiSettingsManager";

interface AutomationsManagerProps {
  automations: AutomationRule[];
  apiUrl: string;
  currentUserEmail: string;
  isReadOnly: boolean;
  onSaveRule: (updated: AutomationRule) => Promise<void> | void;
  onUploadImage: (file: File) => Promise<string>;
  onNotify: (msg: string) => void;
}

type CategoryFilter = "all" | AutomationCategory;

const CATEGORY_META: Record<
  AutomationCategory,
  { label: string; shortLabel: string; dot: string; badgeBg: string; badgeText: string; emailBadge: string; emailColor: string }
> = {
  partners: {
    label: "Partenaires & Sponsors",
    shortLabel: "Partenaires",
    dot: "#F9AB00",
    badgeBg: "#FEF7E0",
    badgeText: "#B06000",
    emailBadge: "Partenaires & Sponsors",
    emailColor: "#F9AB00",
  },
  speakers: {
    label: "Speakers",
    shortLabel: "Speakers",
    dot: "#EA4335",
    badgeBg: "#FCE8E6",
    badgeText: "#C5221F",
    emailBadge: "Speakers · CFP GDG Lomé",
    emailColor: "#EA4335",
  },
  events: {
    label: "Participants & Événements",
    shortLabel: "Événements",
    dot: "#4285F4",
    badgeBg: "#E8F0FE",
    badgeText: "#1967D2",
    emailBadge: "Événements · GDG Lomé",
    emailColor: "#4285F4",
  },
  community: {
    label: "Bénévoles & Communauté",
    shortLabel: "Communauté",
    dot: "#34A853",
    badgeBg: "#E6F4EA",
    badgeText: "#137333",
    emailBadge: "Communauté GDG Lomé",
    emailColor: "#34A853",
  },
  shop: {
    label: "Boutique Goodies",
    shortLabel: "Goodies",
    dot: "#111827",
    badgeBg: "#F1F5F9",
    badgeText: "#111827",
    emailBadge: "Boutique Goodies GDG",
    emailColor: "#4285F4",
  },
};

const CATEGORY_ORDER: AutomationCategory[] = ["partners", "speakers", "events", "community", "shop"];

const DYNAMIC_VARIABLES: { token: string; label: string }[] = [
  { token: "{{prenom}}", label: "{{prenom}}" },
  { token: "{{event_title}}", label: "{{event_title}}" },
  { token: "{{event_date}}", label: "{{event_date}}" },
  { token: "{{event_location}}", label: "{{event_location}}" },
  { token: "{{company}}", label: "{{company}}" },
  { token: "{{talk_title}}", label: "{{talk_title}}" },
  { token: "{{item_name}}", label: "{{item_name}}" },
  { token: "{{goodie_name}}", label: "{{goodie_name}}" },
];

const SAMPLE_VARS: Record<string, string> = {
  prenom: "Kofi",
  name: "Kofi Mensah",
  full_name: "Kofi Mensah",
  email: "kofi.mensah@example.tg",
  event_title: "DevFest Lomé 2027",
  event_date: "Samedi 12 décembre 2027 · 09h00",
  start_time: "09h00",
  event_location: "Blue Zone Canal Olympia, Lomé",
  venue: "Blue Zone Canal Olympia, Lomé",
  company: "TechTogo SARL",
  tier: "Gold Sponsor",
  talk_title: "Construire des agents IA en production",
  time_slot: "11h00 – 11h45 (Salle A)",
  item_name: "Chargeur USB-C 65W",
  item_title: "Chargeur USB-C 65W",
  location_hint: "Salle principale près du stand GDG",
  goodie_name: "T-shirt DevFest Lomé Édition Limitée",
  promo_price: "5 000 FCFA",
  event_url: "https://devfest-beta.vercel.app/agenda",
  gallery_url: "https://devfest-beta.vercel.app/galerie",
  whatsapp_url: "https://chat.whatsapp.com/gdglome",
};

function inferCategory(rule: AutomationRule): AutomationCategory {
  if (rule.category && CATEGORY_META[rule.category]) return rule.category;
  const key = (rule.rule_key || rule.trigger_type || "").toLowerCase();
  if (key.includes("sponsor") || key.includes("partner")) return "partners";
  if (key.includes("speaker")) return "speakers";
  if (key.includes("goodie")) return "shop";
  if (key.includes("volunteer") || key.includes("newsletter") || key.includes("lost_found")) return "community";
  return "events";
}

function interpolateTemplate(tpl: string): string {
  let out = tpl || "";
  for (const [k, v] of Object.entries(SAMPLE_VARS)) {
    out = out.split("{{" + k + "}}").join(v);
  }
  return out;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolvePosterForPreview(url: string | null | undefined, apiUrl: string): string {
  const clean = (url || "").trim();
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean) || clean.startsWith("data:")) return clean;
  if (clean.startsWith("/uploads/") && apiUrl) {
    return apiUrl.replace(/\/+$/, "") + clean;
  }
  return clean;
}

function buildLiveEmailHtml(opts: {
  subject: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  posterUrl: string;
  category: AutomationCategory;
}): string {
  const meta = CATEGORY_META[opts.category] || CATEGORY_META.events;
  const safeTitle = escapeHtml(opts.subject || "GDG Lomé");
  const safeBadge = escapeHtml(meta.emailBadge);
  const badgeColor = meta.emailColor;
  const ctaColor = badgeColor === "#F9AB00" ? "#111827" : badgeColor;
  const bodyHtml = escapeHtml(opts.body || "").replace(/\r?\n/g, "<br />");

  const posterBlock = opts.posterUrl
    ? `<div style="margin:0 0 18px 0;"><img src="${escapeHtml(opts.posterUrl)}" alt="${safeTitle}" style="width:100%;max-height:260px;object-fit:cover;border-radius:12px;display:block;border:1px solid #E5E7EB;" /></div>`
    : "";

  const ctaBlock =
    opts.ctaLabel.trim() && opts.ctaUrl.trim()
      ? `<div style="margin:22px 0 6px 0;"><a href="${escapeHtml(opts.ctaUrl.trim())}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:${ctaColor};color:#FFFFFF;font-size:13px;font-weight:700;text-decoration:none;padding:11px 18px;border-radius:10px;">${escapeHtml(opts.ctaLabel.trim())}</a></div>`
      : "";

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
</head>
<body style="margin:0;padding:18px 10px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;overflow:hidden;">
    <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;height:4px;border-collapse:collapse;">
      <tr>
        <td style="background:#4285F4;width:25%;"></td>
        <td style="background:#EA4335;width:25%;"></td>
        <td style="background:#F9AB00;width:25%;"></td>
        <td style="background:#34A853;width:25%;"></td>
      </tr>
    </table>
    <div style="padding:24px 22px 22px 22px;">
      <div style="margin:0 0 12px 0;">
        <span style="display:inline-block;font-size:10px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:${badgeColor};background:#F1F5F9;padding:4px 10px;border-radius:999px;">${safeBadge}</span>
      </div>
      <h1 style="margin:0 0 16px 0;font-size:19px;line-height:1.3;font-weight:800;color:#111827;">${safeTitle}</h1>
      ${posterBlock}
      <div style="font-size:14px;line-height:1.65;color:#1F2937;">${bodyHtml}</div>
      ${ctaBlock}
    </div>
    <div style="padding:14px 22px;background:#F9FAFB;border-top:1px solid #E5E7EB;font-size:11px;line-height:1.5;color:#6B7280;">
      GDG Lomé · Google Developer Group Lomé, Togo · <a href="#" style="color:#6B7280;text-decoration:underline;">Se désinscrire</a>
    </div>
  </div>
</body>
</html>`;
}

function formatTimingBadge(daysBefore: number | null | undefined): string | null {
  if (daysBefore === null || daysBefore === undefined) return null;
  if (daysBefore === 0) return "Jour J";
  if (daysBefore > 0) return "J-" + daysBefore;
  return "J+" + Math.abs(daysBefore);
}

function getAuthHeaders(): Record<string, string> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (token) headers["Authorization"] = "Bearer " + token;
  return headers;
}

export function AutomationsManager({
  automations,
  apiUrl,
  currentUserEmail,
  isReadOnly,
  onSaveRule,
  onUploadImage,
  onNotify,
}: AutomationsManagerProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyActive, setOnlyActive] = useState(false);

  // Slide-over / Modal Editor state
  const [editingRule, setEditingRule] = useState<AutomationRule | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftEnabled, setDraftEnabled] = useState(true);
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftCtaLabel, setDraftCtaLabel] = useState("");
  const [draftCtaUrl, setDraftCtaUrl] = useState("");
  const [draftPosterUrl, setDraftPosterUrl] = useState("");
  const [draftRequirePoster, setDraftRequirePoster] = useState(false);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [saving, setSaving] = useState(false);
  const [uploadingPoster, setUploadingPoster] = useState(false);

  // Sub-tab state (Catalogue & Éditeur vs Configuration IA Grok)
  const [activeSubTab, setActiveSubTab] = useState<"catalog" | "ai-settings">("catalog");

  // Grok email optimizer state
  const [aiTone, setAiTone] = useState<"variante" | "chaleureux" | "dynamique" | "professionnel">("variante");
  const [aiOptimizing, setAiOptimizing] = useState(false);
  const [prevAiDraft, setPrevAiDraft] = useState<{ subject: string; body: string; ctaLabel: string } | null>(null);
  const [aiNotice, setAiNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Test email state
  const [testEmail, setTestEmail] = useState(currentUserEmail || "info@gdglome.org");
  const [sendingTest, setSendingTest] = useState(false);
  const [testStatus, setTestStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Cursor-aware variable insertion
  const [activeField, setActiveField] = useState<"subject" | "body">("body");
  const subjectInputRef = useRef<HTMLInputElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const testEmailInputRef = useRef<HTMLInputElement | null>(null);

  const countsByCategory = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: automations.length,
      partners: 0,
      speakers: 0,
      events: 0,
      community: 0,
      shop: 0,
    };
    for (const rule of automations) {
      counts[inferCategory(rule)] += 1;
    }
    return counts;
  }, [automations]);

  const activeCount = useMemo(
    () => automations.filter((r) => r.enabled).length,
    [automations]
  );

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return automations.filter((rule) => {
      if (categoryFilter !== "all" && inferCategory(rule) !== categoryFilter) return false;
      if (onlyActive && !rule.enabled) return false;
      if (q) {
        const hay = [rule.name, rule.description || "", rule.template_subject, rule.template_body]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [automations, categoryFilter, onlyActive, searchQuery]);

  const openEditor = (rule: AutomationRule, focusTest = false) => {
    setEditingRule(rule);
    setDraftName(rule.name);
    setDraftEnabled(Boolean(rule.enabled));
    setDraftSubject(rule.template_subject || "");
    setDraftBody(rule.template_body || "");
    setDraftCtaLabel(rule.cta_label || "");
    setDraftCtaUrl(rule.cta_url || "");
    setDraftPosterUrl(rule.poster_url || "");
    setDraftRequirePoster(Boolean(rule.require_poster));
    setTestEmail(currentUserEmail || "info@gdglome.org");
    setTestStatus(null);
    setPrevAiDraft(null);
    setAiNotice(null);
    setPreviewMode("desktop");
    if (focusTest) {
      setTimeout(() => {
        testEmailInputRef.current?.focus();
      }, 120);
    }
  };

  const closeEditor = () => {
    setEditingRule(null);
    setTestStatus(null);
    setPrevAiDraft(null);
    setAiNotice(null);
  };

  const handleOptimizeWithGrok = async () => {
    if (!editingRule || isReadOnly || aiOptimizing) return;
    setAiOptimizing(true);
    setAiNotice(null);
    const snapshot = {
      subject: draftSubject,
      body: draftBody,
      ctaLabel: draftCtaLabel,
    };
    try {
      const token =
        typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
      const res = await fetch(`${apiUrl}/admin/ai/optimize-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify({
          subject: draftSubject,
          body: draftBody,
          ctaLabel: draftCtaLabel,
          tone: aiTone,
          ruleTitle: editingRule.name,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.ok === false) {
        setAiNotice({
          kind: "err",
          text: json?.error || "Optimisation indisponible pour le moment.",
        });
        return;
      }
      const d = json?.data ?? json;
      setPrevAiDraft(snapshot);
      if (typeof d.subject === "string" && d.subject.trim()) setDraftSubject(d.subject);
      if (typeof d.body === "string" && d.body.trim()) setDraftBody(d.body);
      if (typeof d.ctaLabel === "string") setDraftCtaLabel(d.ctaLabel);
      setAiNotice({
        kind: "ok",
        text:
          d.mode === "xai"
            ? `Variante Grok (${d.model || "grok"}) appliquée · variables conservées.`
            : "Variante locale appliquée (ajoutez votre clé xAI dans Configuration IA pour Grok).",
      });
    } catch {
      setAiNotice({
        kind: "err",
        text: "Erreur réseau lors du rafraîchissement avec Grok.",
      });
    } finally {
      setAiOptimizing(false);
    }
  };

  const handleRevertAiDraft = () => {
    if (!prevAiDraft) return;
    setDraftSubject(prevAiDraft.subject);
    setDraftBody(prevAiDraft.body);
    setDraftCtaLabel(prevAiDraft.ctaLabel);
    setPrevAiDraft(null);
    setAiNotice(null);
  };

  const insertVariable = (token: string) => {
    if (isReadOnly) return;
    if (activeField === "subject" && subjectInputRef.current) {
      const el = subjectInputRef.current;
      const start = el.selectionStart ?? draftSubject.length;
      const end = el.selectionEnd ?? draftSubject.length;
      const next = draftSubject.slice(0, start) + token + draftSubject.slice(end);
      setDraftSubject(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      });
      return;
    }
    const el = bodyTextareaRef.current;
    const start = el?.selectionStart ?? draftBody.length;
    const end = el?.selectionEnd ?? draftBody.length;
    const next = draftBody.slice(0, start) + token + draftBody.slice(end);
    setDraftBody(next);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      }
    });
  };

  const handleSaveEditor = async () => {
    if (!editingRule || isReadOnly) return;
    setSaving(true);
    try {
      const updated: AutomationRule = {
        ...editingRule,
        name: draftName.trim() || editingRule.name,
        enabled: draftEnabled,
        template_subject: draftSubject,
        template_body: draftBody,
        cta_label: draftCtaLabel.trim() || null,
        cta_url: draftCtaUrl.trim() || null,
        poster_url: draftPosterUrl.trim() || null,
        require_poster: draftRequirePoster,
      };
      await onSaveRule(updated);
      setEditingRule(updated);
      onNotify("Automatisation enregistrée avec succès.");
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!editingRule) return;
    const to = testEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      setTestStatus({ kind: "err", text: "Veuillez saisir une adresse email valide." });
      return;
    }
    setSendingTest(true);
    setTestStatus(null);
    try {
      if (!apiUrl) {
        setTestStatus({ kind: "err", text: "Connexion serveur indisponible pour l'envoi d'un test réel." });
        return;
      }
      const res = await fetch(`${apiUrl.replace(/\/+$/, "")}/admin/automations/${editingRule.id}/test`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          to,
          subject: draftSubject,
          body: draftBody,
          ctaLabel: draftCtaLabel,
          ctaUrl: draftCtaUrl,
          posterUrl: draftPosterUrl || null,
          category: inferCategory(editingRule),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setTestStatus({
          kind: "err",
          text: json?.error || "Impossible d'envoyer l'email de test pour le moment.",
        });
        return;
      }
      setTestStatus({
        kind: "ok",
        text: `Email de test envoyé à ${to}.`,
      });
      onNotify(`Email de test envoyé à ${to}.`);
    } catch {
      setTestStatus({ kind: "err", text: "Erreur réseau lors de l'envoi de l'email de test." });
    } finally {
      setSendingTest(false);
    }
  };

  const liveSubject = useMemo(() => interpolateTemplate(draftSubject), [draftSubject]);
  const livePreviewHtml = useMemo(() => {
    if (!editingRule) return "";
    return buildLiveEmailHtml({
      subject: interpolateTemplate(draftSubject),
      body: interpolateTemplate(draftBody),
      ctaLabel: interpolateTemplate(draftCtaLabel),
      ctaUrl: interpolateTemplate(draftCtaUrl),
      posterUrl: resolvePosterForPreview(draftPosterUrl, apiUrl),
      category: inferCategory(editingRule),
    });
  }, [editingRule, draftSubject, draftBody, draftCtaLabel, draftCtaUrl, draftPosterUrl, apiUrl]);

  return (
    <div className="space-y-5">
      {/* Sous-onglets Automatisations & Configuration IA (Grok) */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#DFE4ED] bg-white p-1.5">
        <button
          type="button"
          onClick={() => setActiveSubTab("catalog")}
          className={
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition " +
            (activeSubTab === "catalog"
              ? "bg-[#111827] text-white"
              : "text-[#4B5563] hover:bg-[#F8FAFC] hover:text-[#111827]")
          }
        >
          <Mail className="h-3.5 w-3.5" />
          Catalogue &amp; Éditeur ({automations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab("ai-settings")}
          className={
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition " +
            (activeSubTab === "ai-settings"
              ? "bg-[#111827] text-white"
              : "text-[#4B5563] hover:bg-[#F8FAFC] hover:text-[#111827]")
          }
        >
          <Bot className="h-3.5 w-3.5" />
          Configuration IA (Grok)
        </button>
      </div>

      {activeSubTab === "ai-settings" ? (
        <AiSettingsManager
          apiUrl={apiUrl}
          isReadOnly={isReadOnly}
          onNotify={onNotify}
        />
      ) : (
      <>
      {/* Top summary & search bar */}
      <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#111827]">
                Catalogue des automatisations email
              </h2>
              <span className="rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-bold text-[#137333]">
                {activeCount} actives / {automations.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#5F6368]">
              Modifiez le contenu, insérez des variables dynamiques, prévisualisez le rendu Gmail et envoyez un test en 1 clic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[230px] flex-1 md:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher une règle..."
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] py-2 pl-8 pr-3 text-xs text-[#111827] placeholder:text-[#6B7280] focus:border-[#4285F4] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setOnlyActive((v) => !v)}
              className={
                "rounded-xl border px-3 py-2 text-xs font-semibold transition " +
                (onlyActive
                  ? "border-[#34A853] bg-[#E6F4EA] text-[#137333]"
                  : "border-[#DFE4ED] bg-white text-[#4B5563] hover:bg-[#F8FAFC]")
              }
            >
              Actives uniquement
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition " +
              (categoryFilter === "all"
                ? "bg-[#111827] text-white"
                : "border border-[#DFE4ED] bg-white text-[#374151] hover:bg-[#F8FAFC]")
            }
          >
            Toutes
            <span
              className={
                "rounded-full px-1.5 py-0.5 text-[10px] font-bold " +
                (categoryFilter === "all" ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#4B5563]")
              }
            >
              {countsByCategory.all}
            </span>
          </button>

          {CATEGORY_ORDER.map((cat) => {
            const meta = CATEGORY_META[cat];
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition " +
                  (active
                    ? "bg-[#111827] text-white"
                    : "border border-[#DFE4ED] bg-white text-[#374151] hover:bg-[#F8FAFC]")
                }
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? "#FFFFFF" : meta.dot }}
                />
                {meta.label}
                <span
                  className={
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold " +
                    (active ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#4B5563]")
                  }
                >
                  {countsByCategory[cat]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Automation Cards Grid */}
      {filteredRules.length === 0 ? (
        <div className="rounded-2xl border border-[#DFE4ED] bg-white p-10 text-center">
          <p className="text-sm font-semibold text-[#111827]">Aucune automatisation trouvée</p>
          <p className="mt-1 text-xs text-[#5F6368]">
            Essayez une autre catégorie ou effacez le filtre de recherche.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredRules.map((rule) => {
            const cat = inferCategory(rule);
            const meta = CATEGORY_META[cat];
            const timing = formatTimingBadge(rule.days_before);
            const showPosterControls =
              rule.trigger_type === "event_j_minus" || Boolean(rule.poster_url);

            return (
              <div
                key={rule.id}
                className="flex flex-col justify-between rounded-2xl border border-[#DFE4ED] bg-white p-4 transition hover:border-[#C5D0E0]"
              >
                <div className="space-y-3">
                  {/* Card Top Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        style={{ backgroundColor: meta.badgeBg, color: meta.badgeText }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: meta.dot }}
                        />
                        {meta.shortLabel}
                      </span>
                      {timing && (
                        <span className="rounded-full border border-[#DFE4ED] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-bold text-[#374151]">
                          {timing}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => {
                        void onSaveRule({ ...rule, enabled: !rule.enabled });
                      }}
                      className={
                        "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition " +
                        (rule.enabled
                          ? "bg-[#E6F4EA] text-[#137333] hover:bg-[#CEEAD6]"
                          : "bg-[#FCE8E6] text-[#C5221F] hover:bg-[#FAD2CF]") +
                        (isReadOnly ? " opacity-60 cursor-not-allowed" : "")
                      }
                    >
                      {rule.enabled ? "Actif" : "Inactif"}
                    </button>
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h3 className="text-sm font-bold text-[#111827] leading-snug">{rule.name}</h3>
                    {rule.description && (
                      <p className="mt-1 text-xs text-[#5F6368] leading-relaxed">
                        {rule.description}
                      </p>
                    )}
                  </div>

                  {/* Subject Preview Pill */}
                  <div className="rounded-xl border border-[#EAEEF5] bg-[#F8FAFC] px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Objet de l&apos;email
                    </p>
                    <p className="mt-0.5 truncate text-xs font-medium text-[#1F2937]">
                      {rule.template_subject}
                    </p>
                  </div>

                  {/* Poster controls for J- rules or rules with a poster */}
                  {showPosterControls && (
                    <div className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label className="inline-flex items-center gap-1.5 font-semibold text-[#374151]">
                          <input
                            type="checkbox"
                            disabled={isReadOnly}
                            checked={Boolean(rule.require_poster)}
                            onChange={(e) => {
                              void onSaveRule({ ...rule, require_poster: e.target.checked });
                            }}
                          />
                          Attendre l&apos;affiche
                        </label>
                        {!isReadOnly && (
                          <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-[#4285F4] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#3367D6]">
                            <Upload className="h-3 w-3" />
                            Affiche
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  const url = await onUploadImage(f);
                                  await onSaveRule({ ...rule, poster_url: url });
                                  onNotify("Affiche ajoutée à la règle.");
                                }
                              }}
                            />
                          </label>
                        )}
                      </div>
                      {rule.poster_url && (
                        <img
                          src={resolvePosterForPreview(rule.poster_url, apiUrl)}
                          alt="Affiche automatisation"
                          className="h-20 w-full rounded-lg object-cover border border-[#DFE4ED]"
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="mt-4 flex items-center gap-2 pt-3 border-t border-[#F1F3F6]">
                  <button
                    type="button"
                    onClick={() => openEditor(rule, false)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#111827] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#1F2937]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Modifier &amp; Aperçu
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditor(rule, true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs font-semibold text-[#111827] transition hover:bg-[#F8FAFC]"
                  >
                    <Send className="h-3.5 w-3.5 text-[#4285F4]" />
                    Tester
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Width Modal / Slide-Over Editor + Live HTML Preview */}
      {editingRule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Éditeur d'automatisation et aperçu en direct"
        >
          <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#DFE4ED] bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE4ED] px-5 py-3.5">
              <div className="min-w-0 flex items-center gap-2.5">
                <span
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: CATEGORY_META[inferCategory(editingRule)].badgeBg,
                    color: CATEGORY_META[inferCategory(editingRule)].badgeText,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: CATEGORY_META[inferCategory(editingRule)].dot }}
                  />
                  {CATEGORY_META[inferCategory(editingRule)].label}
                </span>
                <h3 className="truncate text-sm font-bold text-[#111827]">
                  {editingRule.name}
                </h3>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => setDraftEnabled((v) => !v)}
                  className={
                    "rounded-full px-3 py-1 text-xs font-bold transition " +
                    (draftEnabled
                      ? "bg-[#E6F4EA] text-[#137333]"
                      : "bg-[#FCE8E6] text-[#C5221F]")
                  }
                >
                  {draftEnabled ? "Règle active" : "Règle inactive"}
                </button>
                <button
                  type="button"
                  onClick={closeEditor}
                  aria-label="Fermer l'éditeur"
                  className="rounded-lg p-1.5 text-[#5F6368] hover:bg-[#F1F3F6] hover:text-[#111827]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 2-Column Body: Editor (Left) + Live Preview (Right) */}
            <div className="grid flex-1 overflow-y-auto lg:grid-cols-12">
              {/* LEFT: Editor */}
              <div className="space-y-4 border-b border-[#DFE4ED] p-5 lg:col-span-6 lg:border-b-0 lg:border-r lg:overflow-y-auto">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#111827]">
                    Objet de l&apos;email
                  </label>
                  <input
                    ref={subjectInputRef}
                    type="text"
                    disabled={isReadOnly}
                    value={draftSubject}
                    onFocus={() => setActiveField("subject")}
                    onChange={(e) => setDraftSubject(e.target.value)}
                    placeholder="Ex. [GDG Lomé] Bienvenue dans la communauté !"
                    className="w-full rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#4285F4] focus:outline-none"
                  />
                </div>

                {/* Clickable Dynamic Variables */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4B5563]">
                      <Sparkles className="h-3 w-3 text-[#4285F4]" />
                      Variables dynamiques (clic pour insérer dans {activeField === "subject" ? "l'objet" : "le corps"})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {DYNAMIC_VARIABLES.map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => insertVariable(v.token)}
                        className="rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2 py-1 font-mono text-[11px] font-semibold text-[#1967D2] transition hover:border-[#4285F4] hover:bg-[#E8F0FE] disabled:opacity-50"
                      >
                        + {v.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optimiser / Rafraîchir avec Grok */}
                <div className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#111827]">
                      <Bot className="h-3.5 w-3.5 text-[#4285F4]" />
                      Optimiser / Rafraîchir avec Grok
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        aria-label="Ton de réécriture Grok"
                        value={aiTone}
                        disabled={isReadOnly || aiOptimizing}
                        onChange={(e) =>
                          setAiTone(
                            e.target.value as "variante" | "chaleureux" | "dynamique" | "professionnel"
                          )
                        }
                        className="rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#111827] focus:border-[#4285F4] focus:outline-none"
                      >
                        <option value="variante">Variante fraîche</option>
                        <option value="chaleureux">Chaleureux</option>
                        <option value="dynamique">Dynamique</option>
                        <option value="professionnel">Professionnel</option>
                      </select>
                      <button
                        type="button"
                        disabled={isReadOnly || aiOptimizing}
                        onClick={() => void handleOptimizeWithGrok()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#4285F4] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#1967D2] disabled:opacity-50"
                      >
                        {aiOptimizing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Bot className="h-3.5 w-3.5" />
                        )}
                        Rafraîchir le texte (Grok)
                      </button>
                    </div>
                  </div>
                  {(aiNotice || prevAiDraft) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5E7EB]">
                      {aiNotice && (
                        <span
                          className={
                            "text-[11px] font-semibold " +
                            (aiNotice.kind === "ok" ? "text-[#137333]" : "text-[#C5221F]")
                          }
                        >
                          {aiNotice.text}
                        </span>
                      )}
                      {prevAiDraft && (
                        <button
                          type="button"
                          onClick={handleRevertAiDraft}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111827] hover:bg-[#F1F5F9]"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Annuler la variante
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Body Textarea */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#111827]">
                    Corps du message
                  </label>
                  <textarea
                    ref={bodyTextareaRef}
                    rows={7}
                    disabled={isReadOnly}
                    value={draftBody}
                    onFocus={() => setActiveField("body")}
                    onChange={(e) => setDraftBody(e.target.value)}
                    placeholder="Rédigez le message envoyé par email..."
                    className="w-full rounded-xl border border-[#DFE4ED] bg-white px-3 py-2.5 text-xs leading-relaxed text-[#111827] focus:border-[#4285F4] focus:outline-none"
                  />
                </div>

                {/* CTA Label & URL */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[#111827]">
                      Texte du bouton CTA
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={draftCtaLabel}
                      onChange={(e) => setDraftCtaLabel(e.target.value)}
                      placeholder="Ex. Voir le programme"
                      className="w-full rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#4285F4] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[#111827]">
                      Lien du bouton CTA
                    </label>
                    <input
                      type="url"
                      disabled={isReadOnly}
                      value={draftCtaUrl}
                      onChange={(e) => setDraftCtaUrl(e.target.value)}
                      placeholder="https://devfest-beta.vercel.app/agenda"
                      className="w-full rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#4285F4] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Poster Upload & Option */}
                <div className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111827]">
                      <ImageIcon className="h-3.5 w-3.5 text-[#4285F4]" />
                      Affiche visuelle (optionnelle)
                    </span>
                    <div className="flex items-center gap-2">
                      {!isReadOnly && (
                        <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-[#4285F4] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#3367D6]">
                          <Upload className="h-3 w-3" />
                          {uploadingPoster ? "Envoi..." : "Téléverser"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                setUploadingPoster(true);
                                try {
                                  const url = await onUploadImage(f);
                                  setDraftPosterUrl(url);
                                } finally {
                                  setUploadingPoster(false);
                                }
                              }
                            }}
                          />
                        </label>
                      )}
                      {draftPosterUrl && !isReadOnly && (
                        <button
                          type="button"
                          onClick={() => setDraftPosterUrl("")}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#C5221F] hover:bg-[#FCE8E6]"
                        >
                          <Trash2 className="h-3 w-3" />
                          Retirer
                        </button>
                      )}
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-[#374151]">
                    <input
                      type="checkbox"
                      disabled={isReadOnly}
                      checked={draftRequirePoster}
                      onChange={(e) => setDraftRequirePoster(e.target.checked)}
                    />
                    Attendre qu&apos;une affiche soit attachée avant l&apos;envoi automatique
                  </label>
                </div>

                {/* Inline Test Send Bar */}
                <div className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-3.5 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#111827]">
                    <Mail className="h-3.5 w-3.5 text-[#34A853]" />
                    Envoyer un email de test
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      ref={testEmailInputRef}
                      type="email"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="destinataire@exemple.com"
                      className="flex-1 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#4285F4] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={sendingTest}
                      onClick={() => void handleSendTest()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#34A853] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#2B8A44] disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {sendingTest ? "Envoi..." : "Envoyer un test"}
                    </button>
                  </div>
                  {testStatus && (
                    <div
                      className={
                        "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium " +
                        (testStatus.kind === "ok"
                          ? "bg-[#E6F4EA] text-[#137333]"
                          : "bg-[#FCE8E6] text-[#C5221F]")
                      }
                    >
                      {testStatus.kind === "ok" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{testStatus.text}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT: Live HTML Preview (Desktop / Mobile) */}
              <div className="flex flex-col bg-[#F1F5F9] p-5 lg:col-span-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111827]">
                    <Eye className="h-3.5 w-3.5 text-[#4285F4]" />
                    Aperçu en direct (rendu Gmail)
                  </div>
                  <div className="inline-flex rounded-xl border border-[#DFE4ED] bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewMode("desktop")}
                      className={
                        "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition " +
                        (previewMode === "desktop"
                          ? "bg-[#111827] text-white"
                          : "text-[#4B5563] hover:text-[#111827]")
                      }
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      Ordinateur
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("mobile")}
                      className={
                        "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition " +
                        (previewMode === "mobile"
                          ? "bg-[#111827] text-white"
                          : "text-[#4B5563] hover:text-[#111827]")
                      }
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      Mobile (375px)
                    </button>
                  </div>
                </div>

                {/* Gmail-style Envelope Frame */}
                <div
                  className={
                    "mx-auto flex w-full flex-1 flex-col overflow-hidden rounded-2xl border border-[#DFE4ED] bg-white shadow-sm transition-all " +
                    (previewMode === "mobile" ? "max-w-[375px]" : "max-w-full")
                  }
                >
                  <div className="border-b border-[#EAEEF5] bg-[#F8FAFC] px-4 py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#111827]">
                        De : GDG Lomé &lt;info@gdglome.org&gt;
                      </span>
                      <span className="text-[#6B7280]">À l&apos;instant</span>
                    </div>
                    <div className="text-[11px] text-[#5F6368]">
                      À : Kofi Mensah &lt;kofi.mensah@example.tg&gt;
                    </div>
                    <div className="pt-1 text-xs font-bold text-[#111827]">
                      Objet : {liveSubject || "(Sans objet)"}
                    </div>
                  </div>
                  <iframe
                    title="Aperçu HTML de l'email"
                    sandbox="allow-popups"
                    srcDoc={livePreviewHtml}
                    className="min-h-[420px] w-full flex-1 border-0 bg-[#F8FAFC]"
                  />
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-[#DFE4ED] bg-white px-5 py-3.5">
              <p className="hidden text-[11px] text-[#6B7280] sm:block">
                Aperçu généré avec des données d&apos;exemple GDG Lomé (Kofi · DevFest Lomé 2027 · TechTogo SARL).
              </p>
              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeEditor}
                  className="rounded-xl border border-[#DFE4ED] bg-white px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F8FAFC]"
                >
                  Fermer
                </button>
                {!isReadOnly && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveEditor()}
                    className="rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#3367D6] disabled:opacity-60"
                  >
                    {saving ? "Enregistrement..." : "Enregistrer les modifications"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
