"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  CheckCircle2,
  ExternalLink,
  Github,
  Globe,
  Inbox,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Reply,
  Save,
  Trash2,
  Eye,
} from "lucide-react";
import { confirmDelete } from "@/lib/swal";

export type ContactStatus = "new" | "read" | "replied" | "archived";

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: ContactStatus;
  emailSent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ContactFields {
  contactEmail: string;
  whatsappUrl: string;
  contactLocation: string;
  linkedinUrl: string;
  xUrl: string;
  instagramUrl: string;
  gdgCommunityUrl: string;
  githubUrl: string;
}

export const DEFAULT_CONTACT_FIELDS: ContactFields = {
  contactEmail: "info@gdglome.org",
  whatsappUrl: "https://wa.me/22899181626",
  contactLocation: "Lomé, Togo",
  linkedinUrl: "https://tg.linkedin.com/company/gdg-lome",
  xUrl: "https://x.com/GDGLome",
  instagramUrl: "https://www.instagram.com/gdglome",
  gdgCommunityUrl: "https://gdg.community.dev/gdg-lome/",
  githubUrl: "",
};

const PUBLIC_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://gdglome.org").replace(/\/+$/, "");

const STATUS_META: Record<ContactStatus, { label: string; cls: string }> = {
  new: { label: "Nouveau", cls: "border-[#4285F4]/30 bg-[#E8F0FE] text-[#1A73E8]" },
  read: { label: "Lu", cls: "border-[#E5E7EB] bg-[#F8F9FA] text-[#5F6368]" },
  replied: { label: "Répondu", cls: "border-[#34A853]/30 bg-[#E6F4EA] text-[#1E8E3E]" },
  archived: { label: "Archivé", cls: "border-[#E5E7EB] bg-white text-[#80868B]" },
};

export function normalizeContactFields(d: Record<string, unknown> | undefined | null): ContactFields {
  const out = { ...DEFAULT_CONTACT_FIELDS };
  if (!d) return out;
  (Object.keys(DEFAULT_CONTACT_FIELDS) as (keyof ContactFields)[]).forEach((k) => {
    const v = d[k];
    if (typeof v === "string") out[k] = v.trim();
  });
  return out;
}

function normalizeMessage(m: Record<string, unknown>): ContactMessage {
  const st = String(m.status ?? "new");
  return {
    id: Number(m.id ?? 0),
    name: String(m.name ?? ""),
    email: String(m.email ?? ""),
    subject: String(m.subject ?? ""),
    message: String(m.message ?? ""),
    status: (["new", "read", "replied", "archived"].includes(st) ? st : "new") as ContactStatus,
    emailSent: m.emailSent === true || m.emailSent === 1,
    createdAt: String(m.createdAt ?? ""),
    updatedAt: String(m.updatedAt ?? m.createdAt ?? ""),
  };
}

function formatDateTime(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso.includes("T") ? iso : iso.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("fr-FR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function StatusBadge({ status }: { status: ContactStatus }) {
  const m = STATUS_META[status];
  return (
    <span className={"inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold " + m.cls}>
      {m.label}
    </span>
  );
}

export interface ContactManagerProps {
  apiUrl: string;
  authHeaders: () => Record<string, string>;
  canEdit: boolean;
  onNotify: (msg: string) => void;
  onUnauthorized?: () => void;
  onUnreadChange?: (count: number) => void;
}

type SubTab = "messages" | "settings";
type Filter = "all" | ContactStatus;

export function ContactManager({ apiUrl, authHeaders, canEdit, onNotify, onUnauthorized, onUnreadChange }: ContactManagerProps) {
  const [subTab, setSubTab] = useState<SubTab>("messages");
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [unread, setUnread] = useState(0);
  const [loadingMsgs, setLoadingMsgs] = useState(true);
  const [msgError, setMsgError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [saved, setSaved] = useState<ContactFields | null>(null);
  const [draft, setDraft] = useState<ContactFields>(DEFAULT_CONTACT_FIELDS);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoError, setInfoError] = useState("");
  const [infoLoadFailed, setInfoLoadFailed] = useState(false);

  // Les fonctions reçues de la console (authHeaders, onUnauthorized, onUnreadChange) changent à chaque rendu :
  // on les lit via une ref pour ne pas relancer les chargements (et écraser une saisie en cours).
  const cbRef = useRef({ authHeaders, onUnauthorized, onUnreadChange });
  cbRef.current = { authHeaders, onUnauthorized, onUnreadChange };
  const savedRef = useRef<ContactFields | null>(null);
  const draftRef = useRef<ContactFields>(DEFAULT_CONTACT_FIELDS);
  savedRef.current = saved;
  draftRef.current = draft;

  const loadMessages = useCallback(async () => {
    if (!apiUrl) {
      setLoadingMsgs(false);
      setMsgError("Mode démonstration : aucune API configurée.");
      return;
    }
    setLoadingMsgs(true);
    setMsgError("");
    try {
      const res = await fetch(apiUrl + "/admin/contact-messages", { headers: cbRef.current.authHeaders(), cache: "no-store" });
      if (res.status === 401) {
        cbRef.current.onUnauthorized?.();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(
          res.status === 404
            ? "La gestion des messages de contact n'est pas encore disponible sur le serveur (API à mettre à jour)."
            : (typeof json?.error === "string" && json.error) || "Impossible de charger les messages."
        );
      }
      const d = json.data ?? {};
      const list = Array.isArray(d.messages) ? d.messages.map((m: Record<string, unknown>) => normalizeMessage(m)) : [];
      setMessages(list);
      const u = typeof d.unreadCount === "number" ? d.unreadCount : list.filter((m: ContactMessage) => m.status === "new").length;
      setUnread(u);
      cbRef.current.onUnreadChange?.(u);
    } catch (e) {
      setMsgError(e instanceof Error ? e.message : "Impossible de charger les messages.");
    } finally {
      setLoadingMsgs(false);
    }
  }, [apiUrl]);

  const loadInfo = useCallback(async () => {
    if (!apiUrl) {
      setLoadingInfo(false);
      return;
    }
    setLoadingInfo(true);
    setInfoError("");
    setInfoLoadFailed(false);
    try {
      const res = await fetch(apiUrl + "/contact-info?_=" + Date.now(), { headers: { Accept: "application/json" }, cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error("Impossible de lire les coordonnées.");
      const next = normalizeContactFields((json.data ?? json) as Record<string, unknown>);
      const prevSaved = savedRef.current;
      const keys = Object.keys(DEFAULT_CONTACT_FIELDS) as (keyof ContactFields)[];
      const dirtyNow = !!prevSaved && keys.some((k) => draftRef.current[k] !== prevSaved[k]);
      setSaved(next);
      // Ne remplace pas une saisie en cours non enregistrée.
      if (!dirtyNow) setDraft(next);
    } catch (e) {
      setInfoError(e instanceof Error ? e.message : "Impossible de lire les coordonnées.");
      setInfoLoadFailed(true);
    } finally {
      setLoadingInfo(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    void loadMessages();
    void loadInfo();
  }, [loadMessages, loadInfo]);

  const filtered = useMemo(() => (filter === "all" ? messages : messages.filter((m) => m.status === filter)), [messages, filter]);
  const selected = useMemo(() => messages.find((m) => m.id === selectedId) ?? null, [messages, selectedId]);

  const setStatus = async (m: ContactMessage, status: ContactStatus, silent = false) => {
    if (!canEdit || m.status === status) return;
    setBusyId(m.id);
    try {
      const res = await fetch(apiUrl + "/admin/contact-messages/" + m.id, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ status }),
      });
      if (res.status === 401) {
        cbRef.current.onUnauthorized?.();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error((typeof json?.error === "string" && json.error) || "La mise à jour a échoué.");
      const updated = normalizeMessage(json.data as Record<string, unknown>);
      setMessages((prev) => {
        const next = prev.map((x) => (x.id === m.id ? { ...x, ...updated } : x));
        const u = next.filter((x) => x.status === "new").length;
        setUnread(u);
        onUnreadChange?.(u);
        return next;
      });
      if (!silent) onNotify("Message marqué « " + STATUS_META[status].label + " ».");
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "La mise à jour a échoué.");
    } finally {
      setBusyId(null);
    }
  };

  const openMessage = (m: ContactMessage) => {
    setSelectedId(m.id);
    if (m.status === "new" && canEdit) void setStatus(m, "read", true);
  };

  const removeMessage = async (m: ContactMessage) => {
    if (!canEdit) return;
    const ok = await confirmDelete({
      title: "Supprimer ce message ?",
      text: "Le message de " + m.name + " sera définitivement supprimé.",
    });
    if (!ok) return;
    setBusyId(m.id);
    try {
      const res = await fetch(apiUrl + "/admin/contact-messages/" + m.id, { method: "DELETE", headers: authHeaders() });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error((typeof json?.error === "string" && json.error) || "La suppression a échoué.");
      setMessages((prev) => {
        const next = prev.filter((x) => x.id !== m.id);
        const u = next.filter((x) => x.status === "new").length;
        setUnread(u);
        onUnreadChange?.(u);
        return next;
      });
      if (selectedId === m.id) setSelectedId(null);
      onNotify("Message supprimé.");
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "La suppression a échoué.");
    } finally {
      setBusyId(null);
    }
  };

  const allKeys = Object.keys(DEFAULT_CONTACT_FIELDS) as (keyof ContactFields)[];
  const dirty = saved
    ? allKeys.some((k) => draft[k] !== saved[k])
    : infoLoadFailed && allKeys.some((k) => draft[k] !== DEFAULT_CONTACT_FIELDS[k]);

  const saveInfo = async () => {
    if (!canEdit) return;
    setSavingInfo(true);
    setInfoError("");
    try {
      const res = await fetch(apiUrl + "/settings", {
        method: "PUT",
        headers: authHeaders(),
        // Si la lecture initiale a échoué, n'envoie que les champs modifiés pour ne pas écraser les autres.
        body: JSON.stringify(
          saved
            ? { ...draft, contactOnly: true }
            : { ...Object.fromEntries(allKeys.filter((k) => draft[k] !== DEFAULT_CONTACT_FIELDS[k]).map((k) => [k, draft[k]])), contactOnly: true }
        ),
      });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(
          (typeof json?.error === "string" && json.error) ||
            (res.status === 403 ? "Accès refusé : permission « Gérer les paramètres » requise." : "L'enregistrement a échoué.")
        );
      }
      const next = normalizeContactFields((json.data ?? json) as Record<string, unknown>);
      setSaved(next);
      setDraft(next);
      onNotify("Coordonnées et réseaux sociaux enregistrés.");
    } catch (e) {
      setInfoError(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    } finally {
      setSavingInfo(false);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-[#DFE4ED] bg-white px-3.5 py-2.5 text-sm text-[#161519] placeholder:text-slate-400 focus:border-[#4285F4] focus:outline-none focus:ring-2 focus:ring-[#4285F4]/20 disabled:bg-slate-50 disabled:text-slate-500";

  const fieldDefs: { key: keyof ContactFields; label: string; placeholder: string; hint: string; icon: React.ReactNode; type?: string }[] = [
    { key: "contactEmail", label: "Email de contact", placeholder: "info@gdglome.org", hint: "Affiché sur la page Contact et dans le pied de page. Reçoit les messages du formulaire.", icon: <Mail className="h-4 w-4" aria-hidden="true" />, type: "email" },
    { key: "whatsappUrl", label: "WhatsApp (numéro ou lien)", placeholder: "+228 99 18 16 26 ou https://wa.me/22899181626", hint: "Un numéro est converti automatiquement en lien wa.me.", icon: <MessageCircle className="h-4 w-4" aria-hidden="true" /> },
    { key: "contactLocation", label: "Localisation", placeholder: "Lomé, Togo", hint: "Affichée dans la carte des coordonnées.", icon: <MapPin className="h-4 w-4" aria-hidden="true" /> },
    { key: "linkedinUrl", label: "LinkedIn", placeholder: "https://tg.linkedin.com/company/gdg-lome", hint: "", icon: <Linkedin className="h-4 w-4" aria-hidden="true" /> },
    { key: "xUrl", label: "X (Twitter)", placeholder: "https://x.com/GDGLome", hint: "", icon: <MessageSquare className="h-4 w-4" aria-hidden="true" /> },
    { key: "instagramUrl", label: "Instagram", placeholder: "https://www.instagram.com/gdglome", hint: "", icon: <Instagram className="h-4 w-4" aria-hidden="true" /> },
    { key: "gdgCommunityUrl", label: "GDG Community", placeholder: "https://gdg.community.dev/gdg-lome/", hint: "", icon: <Globe className="h-4 w-4" aria-hidden="true" /> },
    { key: "githubUrl", label: "GitHub (optionnel)", placeholder: "https://github.com/…", hint: "", icon: <Github className="h-4 w-4" aria-hidden="true" /> },
  ];

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "Tous" },
    { id: "new", label: "Nouveaux" },
    { id: "read", label: "Lus" },
    { id: "replied", label: "Répondus" },
    { id: "archived", label: "Archivés" },
  ];

  const mailtoFor = (m: ContactMessage) =>
    "mailto:" +
    encodeURIComponent(m.email) +
    "?subject=" +
    encodeURIComponent("Re: " + (m.subject || "Votre message à GDG Lomé")) +
    "&body=" +
    encodeURIComponent("Bonjour " + m.name + ",\n\n\n\n— L'équipe GDG Lomé\n\n---------- Message d'origine ----------\n" + m.message);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Contact &amp; Réseaux</h1>
          <p className="mt-1 text-sm text-slate-500">
            Consultez les messages envoyés depuis la page Contact du site et gérez les coordonnées et réseaux sociaux de GDG Lomé.
          </p>
        </div>
        <a
          href={PUBLIC_SITE_URL + "/contact"}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 self-start whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          Voir la page Contact
        </a>
      </div>

      <div role="tablist" aria-label="Sections Contact & Réseaux" className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-1">
        {(
          [
            { id: "messages" as SubTab, label: "Messages reçus", icon: Inbox },
            { id: "settings" as SubTab, label: "Coordonnées & Réseaux sociaux", icon: Globe },
          ]
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(t.id)}
              className={
                "inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer " +
                (active ? "bg-white text-[#1A73E8] border border-[#E5E7EB]" : "border border-transparent text-slate-600 hover:text-slate-900")
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {t.label}
              {t.id === "messages" && unread > 0 && (
                <span className="rounded-full bg-[#EA4335] px-1.5 text-[10.5px] font-semibold leading-[18px] text-white">{unread}</span>
              )}
            </button>
          );
        })}
      </div>

      {subTab === "messages" && (
        <section className="space-y-4" aria-label="Messages reçus">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {filters.map((f) => {
                const count = f.id === "all" ? messages.length : messages.filter((m) => m.status === f.id).length;
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={
                      "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer " +
                      (active ? "border-[#4285F4] bg-[#E8F0FE] text-[#1A73E8]" : "border-[#E5E7EB] bg-white text-slate-600 hover:bg-slate-50")
                    }
                  >
                    {f.label}
                    <span className="text-[11px] opacity-80">{count}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => void loadMessages()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={"h-3.5 w-3.5 " + (loadingMsgs ? "animate-spin" : "")} aria-hidden="true" />
              Actualiser
            </button>
          </div>

          {msgError && (
            <div role="alert" className="rounded-xl border border-[#F5C6C2] bg-[#FCE8E6] px-4 py-3 text-sm text-[#C5221F]">
              {msgError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white lg:col-span-5">
              {loadingMsgs && messages.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-slate-500">Chargement des messages…</p>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center px-5 py-12 text-center">
                  <Inbox className="h-8 w-8 text-slate-300" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">Aucun message</p>
                  <p className="mt-1 text-xs text-slate-500">Les messages envoyés depuis la page Contact apparaîtront ici.</p>
                </div>
              ) : (
                <ul className="divide-y divide-[#E5E7EB]">
                  {filtered.map((m) => {
                    const active = m.id === selectedId;
                    return (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => openMessage(m)}
                          aria-current={active ? "true" : undefined}
                          className={
                            "flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors cursor-pointer " +
                            (active ? "bg-[#F1F6FE]" : "hover:bg-[#F8F9FA]")
                          }
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className={"truncate text-sm " + (m.status === "new" ? "font-bold text-slate-900" : "font-semibold text-slate-700")}>{m.name}</span>
                            <StatusBadge status={m.status} />
                          </span>
                          <span className={"truncate text-[13px] " + (m.status === "new" ? "font-semibold text-slate-800" : "text-slate-600")}>{m.subject || "(sans sujet)"}</span>
                          <span className="flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="truncate">{m.email}</span>
                            <span className="shrink-0">{formatDateTime(m.createdAt)}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-[#E5E7EB] bg-white lg:col-span-7">
              {!selected ? (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center px-6 py-12 text-center">
                  <MessageSquare className="h-8 w-8 text-slate-300" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">Sélectionnez un message</p>
                  <p className="mt-1 text-xs text-slate-500">Le contenu complet s&apos;affichera ici.</p>
                </div>
              ) : (
                <article className="flex h-full flex-col" data-testid="contact-message-reader">
                  <div className="border-b border-[#E5E7EB] px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="min-w-0 break-words text-lg font-bold text-slate-900">{selected.subject || "(sans sujet)"}</h2>
                      <StatusBadge status={selected.status} />
                    </div>
                    <p className="mt-1.5 text-sm text-slate-600">
                      <span className="font-semibold text-slate-800">{selected.name}</span>
                      {" · "}
                      <a href={"mailto:" + selected.email} className="break-all text-[#1A73E8] hover:underline">
                        {selected.email}
                      </a>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Reçu le {formatDateTime(selected.createdAt)}
                      {selected.emailSent ? " · Notification email envoyée" : " · Notification email non envoyée"}
                    </p>
                  </div>
                  <div className="flex-1 whitespace-pre-wrap break-words px-5 py-4 text-sm leading-relaxed text-slate-800">{selected.message}</div>
                  <div className="flex flex-wrap gap-2 border-t border-[#E5E7EB] px-5 py-3">
                    <a
                      href={mailtoFor(selected)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#4285F4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1A73E8]"
                    >
                      <Reply className="h-3.5 w-3.5" aria-hidden="true" />
                      Répondre par email
                    </a>
                    {canEdit && selected.status !== "read" && (
                      <button
                        type="button"
                        disabled={busyId === selected.id}
                        onClick={() => void setStatus(selected, "read")}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Marquer comme lu
                      </button>
                    )}
                    {canEdit && selected.status !== "replied" && (
                      <button
                        type="button"
                        disabled={busyId === selected.id}
                        onClick={() => void setStatus(selected, "replied")}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Marquer comme répondu
                      </button>
                    )}
                    {canEdit && selected.status !== "archived" && (
                      <button
                        type="button"
                        disabled={busyId === selected.id}
                        onClick={() => void setStatus(selected, "archived")}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        Archiver
                      </button>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        disabled={busyId === selected.id}
                        onClick={() => void removeMessage(selected)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#F5C6C2] bg-white px-3 py-1.5 text-xs font-semibold text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer disabled:opacity-60 sm:ml-auto"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Supprimer
                      </button>
                    )}
                  </div>
                </article>
              )}
            </div>
          </div>
        </section>
      )}

      {subTab === "settings" && (
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6" aria-label="Coordonnées et réseaux sociaux">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-bold text-slate-900">Coordonnées &amp; Réseaux sociaux</h2>
            <p className="text-sm text-slate-500">
              Ces informations alimentent la page Contact et le pied de page du site public. Laissez un champ vide pour le masquer.
            </p>
          </div>

          {infoError && (
            <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F5C6C2] bg-[#FCE8E6] px-4 py-3 text-sm text-[#C5221F]">
              <span>{infoError}</span>
              {infoLoadFailed && (
                <button
                  type="button"
                  onClick={() => void loadInfo()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#F5C6C2] bg-white px-3 py-1.5 text-xs font-semibold text-[#C5221F] hover:bg-[#FFF5F4] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Réessayer
                </button>
              )}
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {fieldDefs.map((f) => (
              <div key={f.key} className={f.key === "contactLocation" ? "" : ""}>
                <label htmlFor={"contact-field-" + f.key} className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <span className="text-slate-500">{f.icon}</span>
                  {f.label}
                </label>
                <input
                  id={"contact-field-" + f.key}
                  type={f.type || "text"}
                  value={draft[f.key]}
                  placeholder={f.placeholder}
                  disabled={!canEdit || loadingInfo}
                  onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                  className={inputCls}
                />
                {f.hint && <p className="mt-1 text-[11px] text-slate-500">{f.hint}</p>}
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
            <p className="text-xs text-slate-500">
              {!canEdit ? "Lecture seule : permission « Gérer les paramètres » requise." : dirty ? "Modifications non enregistrées." : "Tout est enregistré."}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!dirty || savingInfo}
                onClick={() => saved && setDraft(saved)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={!canEdit || !dirty || savingInfo}
                onClick={() => void saveInfo()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#4285F4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A73E8] cursor-pointer disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {savingInfo ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
