"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Mail,
  Send,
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

  // Chat composer state
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [posterUrl, setPosterUrl] = useState("");

  const activeCount = subscribers.filter((s) => s.active).length;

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
  };

  return (
    <div className="space-y-5">
      {/* Top Broadcast Toolbar */}
      <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E8F0FE] text-[#4285F4]">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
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

      {/* Chat-like Broadcast Feed + Bottom Compose Bar */}
      <div className="rounded-2xl border border-[#DFE4ED] bg-white overflow-hidden flex flex-col">
        <div className="border-b border-[#DFE4ED] bg-[#F8FAFC] px-4 py-3 flex items-center justify-between text-xs">
          <span className="font-bold text-[#161519]">
            Fil des diffusions envoyées ({broadcasts.length})
          </span>
          <span className="text-[#5F6368]">
            Expéditeur : <strong>{mailerLite.senderName}</strong> ({mailerLite.senderEmail})
          </span>
        </div>

        {/* Chronological Broadcast Messages */}
        <div className="p-5 space-y-4 bg-[#F5F7FD]/70 max-h-[460px] overflow-y-auto">
          {broadcasts.map((bc) => (
            <div key={bc.id} className="flex justify-end">
              <div className="w-full max-w-2xl rounded-2xl rounded-tr-sm border border-[#DFE4ED] bg-white p-4 shadow-sm space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#161519]">{bc.subject}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[10px] font-bold text-[#137333]">
                      {bc.via === "native+mailerlite" ? "Hostinger + MailerLite" : bc.via === "native" ? "Hostinger natif" : bc.via === "mailerlite" ? "MailerLite" : "Mode local"} · {bc.recipientCount} destinataires
                    </span>
                    <span className="text-[11px] text-[#5F6368]">{bc.sentAt}</span>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[#3C4043] whitespace-pre-line">
                  {bc.body}
                </p>
                {bc.posterUrl && (
                  <div className="overflow-hidden rounded-xl border border-[#DFE4ED] max-w-xs">
                    <img src={bc.posterUrl} alt="Affiche jointe" className="w-full h-36 object-cover" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Chat Composer */}
        <form onSubmit={handleSend} className="border-t border-[#DFE4ED] bg-white p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Objet de la newsletter (ex. Rappel Build with AI Lomé 2027)..."
              className="flex-1 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#161519] outline-none focus:border-[#4285F4] focus:bg-white"
            />
            <label className="adm-btn-soft inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3.5 py-2 text-xs font-bold text-[#161519] ">
              <ImageIcon className="h-3.5 w-3.5 text-[#F9AB00]" />
              {posterUrl ? "Affiche jointe" : "Joindre affiche"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const url = await onUploadImage(f);
                    setPosterUrl(url);
                  }
                }}
              />
            </label>
          </div>

          {posterUrl && (
            <div className="flex items-center gap-2 rounded-xl bg-[#F8FAFC] border border-[#DFE4ED] p-2">
              <img src={posterUrl} alt="Aperçu affiche" className="h-10 w-16 rounded-lg object-cover" />
              <span className="text-[11px] text-[#5F6368] flex-1 truncate">Affiche prête à être jointe à l&apos;email</span>
              <button type="button" onClick={() => setPosterUrl("")} className="text-[#EA4335] p-1">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Rédigez votre message pour toute la communauté GDG Lomé..."
              className="flex-1 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#161519] outline-none focus:border-[#4285F4] focus:bg-white resize-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4285F4] px-5 py-3 text-xs font-bold text-white hover:bg-[#2b6ee0] shrink-0"
            >
              <Send className="h-4 w-4" />
              Envoyer à tous ({activeCount})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
