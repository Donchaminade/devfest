"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Eye,
  History,
  Image as ImageIcon,
  Mail,
  Send,
  FlaskConical,
  Settings,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  MailerLiteConfig,
  NewsletterBroadcast,
  NewsletterSubscriber,
} from "@/lib/admin-store";
import { DataTableShell } from "./DataTableShell";
import {
  DEFAULT_NEWSLETTER_TEST_EMAILS,
  MAX_NEWSLETTER_TEST_EMAILS,
  NEWSLETTER_TEST_EMAILS_STORAGE_KEY,
  NewsletterTestResult,
  parseTestEmails,
  sendNewsletterTest,
} from "@/lib/api";

interface NewsletterChatProps {
  subscribers: NewsletterSubscriber[];
  broadcasts: NewsletterBroadcast[];
  mailerLite: MailerLiteConfig;
  onImportSubscribers: (rows: { email: string; name: string }[]) => void;
  onDeleteSubscriber: (id: string) => void;
  onSendBroadcast: (payload: { subject: string; body: string; posterUrl?: string }) => void;
  onUpdateMailerLite: (cfg: MailerLiteConfig) => void;
  onUploadImage: (file: File) => Promise<string>;
}

const PAGE_SIZE = 6;

const SCROLL_STYLE =
  "[scrollbar-width:thin] [scrollbar-color:#CBD5E1_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#CBD5E1]";

function viaLabel(via: NewsletterBroadcast["via"]) {
  if (via === "native+mailerlite") return "Hostinger + MailerLite";
  if (via === "native") return "Hostinger natif";
  if (via === "mailerlite") return "MailerLite";
  return "Mode local";
}

function transportLabel(t: NewsletterTestResult["transport"]) {
  if (t === "smtp") return "SMTP (boîte GDG Lomé)";
  if (t === "native_mail") return "mail natif du serveur";
  if (t === "capture") return "capture locale (aucun envoi réel)";
  return "simulation locale (aucun envoi réel)";
}

function formatSentAt(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(value || "");
  if (!m) return value;
  const months = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  return m[3] + " " + months[Number(m[2]) - 1] + " " + m[1] + " · " + m[4] + ":" + m[5];
}

export function NewsletterChat({
  subscribers,
  broadcasts,
  mailerLite,
  onImportSubscribers,
  onDeleteSubscriber,
  onSendBroadcast,
  onUpdateMailerLite,
  onUploadImage,
}: NewsletterChatProps) {
  const [showSubscribers, setShowSubscribers] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [cfgDraft, setCfgDraft] = useState(mailerLite);

  // Subscribers table state
  const [subSearch, setSubSearch] = useState("");
  const [subPage, setSubPage] = useState(1);

  // Composer state
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Envoi de test ciblé (adresses de test uniquement)
  const [showTestPanel, setShowTestPanel] = useState(false);
  const [testEmailsInput, setTestEmailsInput] = useState(DEFAULT_NEWSLETTER_TEST_EMAILS.join(", "));
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<NewsletterTestResult | null>(null);
  const testSendingRef = useRef(false);
  const testRequestIdRef = useRef(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(NEWSLETTER_TEST_EMAILS_STORAGE_KEY);
      if (saved !== null && saved.trim() !== "") setTestEmailsInput(saved);
    } catch {
      /* localStorage indisponible */
    }
  }, []);

  const updateTestEmails = (value: string) => {
    testRequestIdRef.current += 1;
    setTestEmailsInput(value);
    setTestResult(null);
    try {
      localStorage.setItem(NEWSLETTER_TEST_EMAILS_STORAGE_KEY, value);
    } catch {
      /* localStorage indisponible */
    }
  };

  const parsedTestEmails = useMemo(() => parseTestEmails(testEmailsInput), [testEmailsInput]);
  const testEmailsOk =
    parsedTestEmails.invalid.length === 0 &&
    parsedTestEmails.valid.length >= 1 &&
    parsedTestEmails.valid.length <= MAX_NEWSLETTER_TEST_EMAILS;

  const handleSendTest = async () => {
    if (!canSend || !testEmailsOk || testSendingRef.current) return;
    testSendingRef.current = true;
    const requestId = ++testRequestIdRef.current;
    setTestSending(true);
    setTestResult(null);
    try {
      const res = await sendNewsletterTest({
        subject: subject.trim(),
        message: body.trim(),
        posterUrl: posterUrl.trim() || undefined,
        testEmails: parsedTestEmails.valid,
      });
      if (testRequestIdRef.current === requestId) {
        setTestResult(res);
      }
    } finally {
      testSendingRef.current = false;
      setTestSending(false);
    }
  };

  // History state
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const activeCount = subscribers.filter((s) => s.active).length;

  // Historique : la diffusion la plus récente en premier (tri d'affichage uniquement)
  const sortedBroadcasts = useMemo(() => {
    return broadcasts
      .map((bc, i) => ({ bc, i }))
      .sort((a, b) => {
        const ta = Date.parse((a.bc.sentAt || "").replace(" ", "T"));
        const tb = Date.parse((b.bc.sentAt || "").replace(" ", "T"));
        if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) return tb - ta;
        return a.i - b.i;
      })
      .map((x) => x.bc);
  }, [broadcasts]);

  const filteredSubs = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return subscribers.filter((s) => {
      if (!q) return true;
      return s.email.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
    });
  }, [subscribers, subSearch]);

  const subTotalPages = Math.max(1, Math.ceil(filteredSubs.length / PAGE_SIZE));
  const paginatedSubs = filteredSubs.slice((subPage - 1) * PAGE_SIZE, subPage * PAGE_SIZE);

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const parsed: { email: string; name: string }[] = [];
    for (const line of lines) {
      const cols = line.split(/[,;]/).map((c) => c.replace(/^"|"$/g, "").trim());
      const emailCol = cols.find((c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c));
      if (!emailCol) continue;
      const nameCol = cols.find((c) => c !== emailCol) || emailCol.split("@")[0];
      parsed.push({ email: emailCol.toLowerCase(), name: nameCol });
    }
    if (parsed.length > 0) {
      onImportSubscribers(parsed);
    }
    e.target.value = "";
  };

  const exportCsv = () => {
    const header = "email,name,source,subscribedAt\n";
    const rows = subscribers
      .map((s) => [s.email, s.name, s.source, s.subscribedAt].map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(","))
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gdg-lome-abonnés.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePosterFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    try {
      const url = await onUploadImage(f);
      if (url) setPosterUrl(url);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const canSend = Boolean(subject.trim() && body.trim()) && !uploading;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) return;
    onSendBroadcast({
      subject: subject.trim(),
      body: body.trim(),
      posterUrl: posterUrl.trim() || undefined,
    });
    setSubject("");
    setBody("");
    setPosterUrl("");
    setShowPreview(false);
  };

  const senderName = mailerLite.senderName || "GDG Lomé";
  const senderEmail = mailerLite.senderEmail || "info@gdglome.org";

  return (
    <div className="space-y-5">
      {/* Top Broadcast Toolbar */}
      <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E8F0FE] text-[#4285F4]">
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#161519]">
                Newsletter (Hostinger natif + MailerLite optionnel)
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-bold text-[#137333]">
                <Users className="h-3 w-3" />
                {activeCount} abonnés
              </span>
            </div>
            <p className="text-xs text-[#5F6368]">
              Base d&apos;abonnés illimitée sur Hostinger + diffusion native HTML avec affiche (synchro MailerLite optionnelle).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#4285F4] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0]">
            <Upload className="h-3.5 w-3.5" />
            Importer CSV
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFile} />
          </label>

          <button
            type="button"
            onClick={() => setShowSubscribers((v) => !v)}
            className={
              "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors " +
              (showSubscribers
                ? "border-[#4285F4] bg-[#E8F0FE] text-[#1A56DB]"
                : "adm-btn-soft border-[#DFE4ED] bg-white text-[#161519]")
            }
          >
            <Users className="h-3.5 w-3.5" />
            Abonnés ({subscribers.length})
          </button>

          <button
            type="button"
            onClick={() => setShowConfig((v) => !v)}
            className="adm-btn-soft inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2 text-xs font-bold text-[#161519] "
          >
            <Settings className="h-3.5 w-3.5 text-[#5F6368]" />
            MailerLite (optionnel)
          </button>
        </div>
      </div>

      {/* MailerLite API Config Drawer */}
      {showConfig && (
        <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#161519]">Synchronisation MailerLite v2 (optionnelle)</h3>
              <p className="text-xs text-[#5F6368]">
                Les envois et automatisations fonctionnent en natif sur Hostinger sans limite. MailerLite peut rester connecté en parallèle pour vos campagnes.
              </p>
            </div>
            <button type="button" onClick={() => setShowConfig(false)} className="text-[#5F6368]">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                MAILERLITE_API_KEY
              </label>
              <input
                type="password"
                value={cfgDraft.apiKey}
                onChange={(e) => setCfgDraft({ ...cfgDraft, apiKey: e.target.value })}
                placeholder="eyJ0eXAiOiJKV1Qi..."
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                MAILERLITE_GROUP_ID
              </label>
              <input
                type="text"
                value={cfgDraft.groupId}
                onChange={(e) => setCfgDraft({ ...cfgDraft, groupId: e.target.value })}
                placeholder="Ex. 1234567890"
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                Nom expéditeur
              </label>
              <input
                type="text"
                value={cfgDraft.senderName}
                onChange={(e) => setCfgDraft({ ...cfgDraft, senderName: e.target.value })}
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
                Email expéditeur
              </label>
              <input
                type="email"
                value={cfgDraft.senderEmail}
                onChange={(e) => setCfgDraft({ ...cfgDraft, senderEmail: e.target.value })}
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onUpdateMailerLite(cfgDraft);
              setShowConfig(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#34A853] px-4 py-2 text-xs font-bold text-white hover:bg-[#2a8f46]"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Enregistrer la config MailerLite
          </button>
        </div>
      )}

      {/* Searchable Paginated Subscribers Table */}
      {showSubscribers && (
        <DataTableShell
          title="Abonnés Newsletter"
          count={filteredSubs.length}
          search={subSearch}
          onSearchChange={setSubSearch}
          searchPlaceholder="Filtrer par email ou nom..."
          page={subPage}
          totalPages={subTotalPages}
          onPageChange={setSubPage}
          filters={
            <button
              type="button"
              onClick={exportCsv}
              className="adm-btn-soft inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-bold text-[#161519] "
            >
              <Download className="h-3.5 w-3.5 text-[#4285F4]" />
              Exporter CSV
            </button>
          }
        >
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DFE4ED] bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-[#5F6368]">
              <tr>
                <th className="px-4 py-3 font-bold">Nom</th>
                <th className="px-4 py-3 font-bold">Email</th>
                <th className="px-4 py-3 font-bold">Source</th>
                <th className="px-4 py-3 font-bold">Inscrit le</th>
                <th className="px-4 py-3 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE4ED]">
              {paginatedSubs.map((sub) => (
                <tr key={sub.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-2.5 font-bold text-[#161519]">{sub.name}</td>
                  <td className="px-4 py-2.5 text-[#4285F4] font-medium">{sub.email}</td>
                  <td className="px-4 py-2.5">
                    <span className="rounded-full bg-[#F1F3F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#5F6368] uppercase">
                      {sub.source}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-[#5F6368]">{sub.subscribedAt}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteSubscriber(sub.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FCE8E6] bg-[#FCE8E6]/60 px-2 py-1 text-[11px] text-[#C5221F] hover:bg-[#FCE8E6]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      )}

      {/* Editorial 2-column layout: composer (left) + history (right) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* LEFT — Nouvelle diffusion */}
        <form
          onSubmit={handleSend}
          className="lg:col-span-7 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#4285F4]">
                <Send className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#111827]">Nouvelle diffusion</h3>
                <p className="truncate text-xs text-[#5F6368]">
                  Expéditeur : <span className="font-semibold text-[#111827]">{senderName}</span> · {senderEmail}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CEEAD6] bg-[#E6F4EA] px-2.5 py-1 text-[11px] font-bold text-[#137333]">
              <Users className="h-3 w-3" />
              {activeCount} abonné{activeCount > 1 ? "s" : ""} actif{activeCount > 1 ? "s" : ""}
            </span>
          </div>

          <div className="flex-1 space-y-5 px-5 py-5 sm:px-6">
            <div>
              <label htmlFor="nl-subject" className="mb-1.5 block text-xs font-bold text-[#111827]">
                Objet
              </label>
              <input
                id="nl-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ex. Rappel Build with AI Lomé 2027"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-sm font-semibold text-[#111827] placeholder:font-normal placeholder:text-[#9AA0A6] outline-none transition-colors focus:border-[#4285F4] focus:bg-white"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="nl-body" className="block text-xs font-bold text-[#111827]">
                  Message
                </label>
                <span className="text-[11px] text-[#5F6368]">{body.length} caractères</span>
              </div>
              <textarea
                id="nl-body"
                required
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Rédigez votre message pour toute la communauté GDG Lomé..."
                className={
                  "w-full min-h-[190px] resize-y rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-sm leading-relaxed text-[#111827] placeholder:text-[#9AA0A6] outline-none transition-colors focus:border-[#4285F4] focus:bg-white " +
                  SCROLL_STYLE
                }
              />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-bold text-[#111827]">
                Affiche / Visuel <span className="font-normal text-[#5F6368]">(optionnel)</span>
              </p>
              {posterUrl ? (
                <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                  <img
                    src={posterUrl}
                    alt="Aperçu de l'affiche"
                    className="h-16 w-28 shrink-0 rounded-lg border border-slate-200 bg-white object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#111827]">Affiche jointe</p>
                    <p className="text-[11px] text-[#5F6368]">Elle sera intégrée en haut de l&apos;email envoyé.</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <label className="adm-btn-soft inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#111827]">
                      Changer
                      <input type="file" accept="image/*" className="hidden" onChange={handlePosterFile} />
                    </label>
                    <button
                      type="button"
                      onClick={() => setPosterUrl("")}
                      aria-label="Retirer l'affiche"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FCE8E6] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#EA4335] hover:bg-[#FCE8E6]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Retirer
                    </button>
                  </div>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-6 text-center transition-colors hover:border-[#4285F4] hover:bg-[#F3F7FE]">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#4285F4] border border-slate-200">
                    <ImageIcon className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-bold text-[#111827]">
                    {uploading ? "Envoi de l'image en cours..." : "Ajouter une affiche"}
                  </span>
                  <span className="text-[11px] text-[#5F6368]">PNG ou JPG · affichée en haut de l&apos;email</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handlePosterFile} />
                </label>
              )}
            </div>

            {showPreview && (
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">Aperçu de l&apos;email</p>
                  <button type="button" onClick={() => setShowPreview(false)} className="text-[#5F6368]" aria-label="Fermer l'aperçu">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-4 py-3">
                    <p className="text-[11px] text-[#5F6368]">
                      De : <span className="font-semibold text-[#111827]">{senderName}</span> ({senderEmail})
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-[#111827]">{subject.trim() || "(Objet de la newsletter)"}</p>
                  </div>
                  {posterUrl && <img src={posterUrl} alt="Affiche" onError={(e) => { e.currentTarget.style.display = "none"; }} className="max-h-64 w-full object-cover" />}
                  <p className="whitespace-pre-line px-4 py-4 text-sm leading-relaxed text-[#3C4043]">
                    {body.trim() || "(Votre message apparaîtra ici)"}
                  </p>
                </div>
              </div>
            )}
          </div>

          {showTestPanel && (
            <div id="nl-test-panel" className="border-t border-slate-200 bg-white px-5 py-4 sm:px-6">
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F0FE] text-[#4285F4]">
                      <FlaskConical className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111827]">Envoi de test</p>
                      <p className="text-[11px] text-[#5F6368]">Le sujet sera préfixé par [TEST].</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      testRequestIdRef.current += 1;
                      setShowTestPanel(false);
                      setTestResult(null);
                    }}
                    aria-label="Fermer l'envoi de test"
                    className="shrink-0 rounded-lg p-1 text-[#5F6368] hover:bg-[#F1F3F6]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <label htmlFor="nl-test-emails" className="mb-1.5 block text-xs font-bold text-[#111827]">
                  Adresses de test
                </label>
                <textarea
                  id="nl-test-emails"
                  rows={3}
                  inputMode="email"
                  autoComplete="off"
                  spellCheck={false}
                  value={testEmailsInput}
                  onChange={(e) => updateTestEmails(e.target.value)}
                  placeholder="adresse1@exemple.com, adresse2@exemple.com"
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#111827] placeholder:font-normal placeholder:text-[#9AA0A6] outline-none transition-colors focus:border-[#4285F4]"
                />
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#5F6368]">
                  Envoie uniquement à ces adresses (max 5) — aucun des {activeCount} abonnés ne sera contacté.
                </p>
                {parsedTestEmails.invalid.length > 0 && (
                  <p className="mt-1 text-[11px] font-semibold text-[#C5221F]">
                    Adresse invalide : {parsedTestEmails.invalid.join(", ")}
                  </p>
                )}
                {parsedTestEmails.invalid.length === 0 && parsedTestEmails.valid.length > MAX_NEWSLETTER_TEST_EMAILS && (
                  <p className="mt-1 text-[11px] font-semibold text-[#C5221F]">Maximum 5 adresses de test.</p>
                )}
                {parsedTestEmails.invalid.length === 0 && parsedTestEmails.valid.length === 0 && (
                  <p className="mt-1 text-[11px] font-semibold text-[#C5221F]">Indiquez au moins une adresse de test.</p>
                )}

                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[11px] text-[#5F6368]">
                    {!canSend
                      ? "Renseignez l'objet et le message pour envoyer un test."
                      : parsedTestEmails.valid.length + " adresse" + (parsedTestEmails.valid.length > 1 ? "s" : "") + " de test"}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSendTest()}
                    disabled={!canSend || !testEmailsOk || testSending}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#4285F4] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#2b6ee0] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    {testSending ? "Envoi du test..." : "Confirmer l'envoi test"}
                  </button>
                </div>

                {testResult && (
                  <div
                    role="status"
                    className={
                      "mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px] font-semibold " +
                      (testResult.ok && testResult.failed === 0
                        ? "border-[#CEEAD6] bg-[#E6F4EA] text-[#137333]"
                        : "border-[#FCE8E6] bg-[#FCE8E6]/60 text-[#C5221F]")
                    }
                  >
                    {testResult.ok && testResult.failed === 0 ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="min-w-0 break-words">
                      {testResult.ok
                        ? "Test envoyé à " +
                          testResult.sent +
                          " adresse" +
                          (testResult.sent > 1 ? "s" : "") +
                          (testResult.failed > 0 ? " · " + testResult.failed + " échec" + (testResult.failed > 1 ? "s" : "") : "") +
                          " · transport : " +
                          transportLabel(testResult.transport) +
                          (testResult.simulated ? " · mode démonstration" : "")
                        : testResult.error || "L'envoi du test a échoué."}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t border-slate-200 bg-[#F8FAFC] px-5 py-4 sm:px-6">
            <p className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] text-[#5F6368]">
              <Mail className="h-3.5 w-3.5" />
              Envoi natif Hostinger · {activeCount} destinataire{activeCount > 1 ? "s" : ""}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="adm-btn-soft inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#111827]"
              >
                <Eye className="h-3.5 w-3.5 text-[#4285F4]" />
                {showPreview ? "Masquer l'aperçu" : "Aperçu"}
              </button>
              <button
                type="button"
                onClick={() => {
                  testRequestIdRef.current += 1;
                  setShowTestPanel((v) => !v);
                  setTestResult(null);
                }}
                aria-expanded={showTestPanel}
                aria-controls="nl-test-panel"
                className={
                  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors " +
                  (showTestPanel
                    ? "border-[#4285F4] bg-[#E8F0FE] text-[#1A56DB]"
                    : "adm-btn-soft border-slate-200 bg-white text-[#111827]")
                }
              >
                <FlaskConical className="h-3.5 w-3.5 text-[#4285F4]" />
                Envoyer un test
              </button>
              <button
                type="submit"
                disabled={!canSend}
                className="col-span-2 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#4285F4] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#2b6ee0] disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-1"
              >
                <Send className="h-4 w-4" />
                Envoyer à tous ({activeCount})
              </button>
            </div>
          </div>
        </form>

        {/* RIGHT — Historique des diffusions */}
        <section className="lg:col-span-5 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F1F3F6] text-[#5F6368]">
                <History className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#111827]">Historique des diffusions</h3>
                <p className="text-xs text-[#5F6368]">
                  {broadcasts.length} diffusion{broadcasts.length > 1 ? "s" : ""} envoyée{broadcasts.length > 1 ? "s" : ""}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#F1F3F6] px-2.5 py-1 text-[11px] font-bold text-[#111827]">
              {broadcasts.length}
            </span>
          </div>

          <div className={"max-h-[520px] space-y-3 overflow-y-auto bg-[#F8FAFC] p-4 lg:max-h-[640px] " + SCROLL_STYLE}>
            {broadcasts.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
                <p className="text-xs font-bold text-[#111827]">Aucune diffusion pour le moment</p>
                <p className="mt-1 text-[11px] text-[#5F6368]">Vos newsletters envoyées apparaîtront ici.</p>
              </div>
            )}

            {sortedBroadcasts.map((bc) => {
              const open = expandedId === bc.id;
              return (
                <article
                  key={bc.id}
                  className={
                    "w-full overflow-hidden rounded-xl border bg-white transition-colors " +
                    (open ? "border-[#4285F4]/40" : "border-slate-200 hover:border-slate-300")
                  }
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : bc.id)}
                    aria-expanded={open}
                    className="block w-full p-4 text-left"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-bold text-[#137333]">
                        <CheckCircle2 className="h-3 w-3" />
                        {viaLabel(bc.via)} · {bc.recipientCount} destinataire{bc.recipientCount > 1 ? "s" : ""}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#5F6368]">
                        <Clock className="h-3 w-3" />
                        {formatSentAt(bc.sentAt)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex gap-3">
                      <div className="min-w-0 flex-1">
                        <h4 className={"text-sm font-bold leading-snug text-[#111827] " + (open ? "" : "line-clamp-2")}>
                          {bc.subject}
                        </h4>
                        {!open && (
                          <p className="mt-1 line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-[#5F6368]">
                            {bc.body}
                          </p>
                        )}
                      </div>
                      {!open && bc.posterUrl && (
                        <img
                          src={bc.posterUrl}
                          alt="Affiche jointe"
                          onError={(e) => { e.currentTarget.style.display = "none"; }}
                          className="h-16 w-24 shrink-0 rounded-lg border border-slate-200 object-cover"
                        />
                      )}
                    </div>

                    <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#4285F4]">
                      {open ? "Réduire" : "Voir le contenu complet"}
                      <ChevronDown className={"h-3.5 w-3.5 transition-transform " + (open ? "rotate-180" : "")} />
                    </span>
                  </button>

                  {open && (
                    <div className="border-t border-slate-200 px-4 pb-4 pt-3">
                      {bc.posterUrl && (
                        <img
                          src={bc.posterUrl}
                          alt="Affiche jointe"
                          onError={(e) => { e.currentTarget.style.display = "none"; }}
                          className="mb-3 max-h-72 w-full rounded-lg border border-slate-200 object-cover"
                        />
                      )}
                      <p className="whitespace-pre-line text-sm leading-relaxed text-[#3C4043]">{bc.body}</p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
