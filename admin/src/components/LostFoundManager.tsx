"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Edit3,
  Image as ImageIcon,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  PackageSearch,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Upload,
  User,
  Users,
  X,
  XCircle,
} from "lucide-react";
import type { AdminEvent } from "@/lib/admin-store";
import { confirmDelete, promptText } from "@/lib/swal";

export type LostFoundType = "lost" | "found";
export type LostFoundStatus = "open" | "resolved";
export type LostFoundModerationStatus = "pending" | "published" | "rejected";
export type LostFoundSource = "admin" | "public";

export interface AdminLostFoundItem {
  id: number;
  type: LostFoundType;
  eventSlug?: string | null;
  eventTitle: string;
  personName?: string | null;
  itemTitle: string;
  description?: string | null;
  locationHint?: string | null;
  images: string[];
  status: LostFoundStatus;
  moderationStatus: LostFoundModerationStatus;
  source: LostFoundSource;
  reporterName?: string | null;
  reporterEmail?: string | null;
  reporterPhone?: string | null;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  contactNote?: string | null;
  notifiedCount: number;
  returnedAnnouncedAt?: string | null;
  returnedAnnouncedCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface LostFoundRecipient {
  email: string;
  name: string;
  sources: string[];
}

export interface RecipientsDirectory {
  recipients: LostFoundRecipient[];
  sourceCounts: Record<string, number>;
  sourceLabels: Record<string, string>;
  totalUnique: number;
}

interface LostFoundManagerProps {
  apiUrl: string;
  events: AdminEvent[];
  canDelete: boolean;
  isReadOnly: boolean;
  onUploadImage: (file: File) => Promise<string>;
  onNotify: (msg: string) => void;
}

const LOCAL_STORAGE_KEY = "gdg-admin-lost-found-cache";

const DEFAULT_SOURCE_LABELS: Record<string, string> = {
  newsletter: "Abonnés newsletter",
  event_registrations: "Inscrits aux événements",
  volunteers: "Bénévoles",
  call_applications: "Candidatures appels",
  goodies_orders: "Commandes goodies",
  inquiries: "Messages & contacts",
  admins: "Équipe admin",
};

function resolveImagePreview(url: string, apiUrl: string): string {
  const clean = (url || "").trim();
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean) || clean.startsWith("data:")) return clean;
  if (clean.startsWith("/uploads/") && apiUrl) {
    return apiUrl.replace(/\/+$/, "") + clean;
  }
  return clean;
}

function getAuthHeaders(withJson = true): Record<string, string> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (withJson) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = "Bearer " + token;
  return headers;
}

function formatAdminDate(raw?: string | null): string {
  if (!raw) return "";
  const iso = raw.includes("T") ? raw : raw.replace(" ", "T");
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

function normalizeItem(raw: Partial<AdminLostFoundItem>): AdminLostFoundItem {
  const mod = raw.moderationStatus;
  return {
    id: Number(raw.id ?? 0),
    type: raw.type === "found" ? "found" : "lost",
    eventSlug: raw.eventSlug ?? null,
    eventTitle: raw.eventTitle || "Événement GDG Lomé",
    personName: raw.personName ?? null,
    itemTitle: raw.itemTitle || "Objet",
    description: raw.description ?? null,
    locationHint: raw.locationHint ?? null,
    images: Array.isArray(raw.images) ? raw.images : [],
    status: raw.status === "resolved" ? "resolved" : "open",
    moderationStatus:
      mod === "pending" || mod === "rejected" || mod === "published" ? mod : "published",
    source: raw.source === "public" ? "public" : "admin",
    reporterName: raw.reporterName ?? null,
    reporterEmail: raw.reporterEmail ?? null,
    reporterPhone: raw.reporterPhone ?? null,
    rejectionReason: raw.rejectionReason ?? null,
    reviewedAt: raw.reviewedAt ?? null,
    contactNote: raw.contactNote ?? null,
    notifiedCount: Number(raw.notifiedCount ?? 0),
    returnedAnnouncedAt: raw.returnedAnnouncedAt ?? null,
    returnedAnnouncedCount: Number(raw.returnedAnnouncedCount ?? 0),
    createdAt: raw.createdAt || "",
    updatedAt: raw.updatedAt || "",
  };
}

function RecipientPicker({
  directory,
  loading,
  enabled,
  onEnabledChange,
  selectedEmails,
  onSelectedEmailsChange,
  onRefresh,
  compact = false,
}: {
  directory: RecipientsDirectory;
  loading: boolean;
  enabled: boolean;
  onEnabledChange: (next: boolean) => void;
  selectedEmails: Set<string>;
  onSelectedEmailsChange: (next: Set<string>) => void;
  onRefresh: () => void;
  compact?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(!compact);

  const sourceKeys = useMemo(() => {
    const keys = Object.keys(directory.sourceLabels || DEFAULT_SOURCE_LABELS);
    return keys.length ? keys : Object.keys(DEFAULT_SOURCE_LABELS);
  }, [directory.sourceLabels]);

  const filteredRecipients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return directory.recipients;
    return directory.recipients.filter(
      (r) =>
        r.email.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.sources.some((s) =>
          (directory.sourceLabels[s] || DEFAULT_SOURCE_LABELS[s] || s)
            .toLowerCase()
            .includes(q)
        )
    );
  }, [directory.recipients, directory.sourceLabels, query]);

  const selectAll = () => {
    onSelectedEmailsChange(new Set(directory.recipients.map((r) => r.email)));
  };

  const clearAll = () => {
    onSelectedEmailsChange(new Set());
  };

  const isSourceFullySelected = (sourceKey: string) => {
    const group = directory.recipients.filter((r) => r.sources.includes(sourceKey));
    if (group.length === 0) return false;
    return group.every((r) => selectedEmails.has(r.email));
  };

  const toggleSource = (sourceKey: string) => {
    const group = directory.recipients.filter((r) => r.sources.includes(sourceKey));
    if (group.length === 0) return;
    const allSelected = group.every((r) => selectedEmails.has(r.email));
    const next = new Set(selectedEmails);
    if (allSelected) {
      group.forEach((r) => next.delete(r.email));
    } else {
      group.forEach((r) => next.add(r.email));
    }
    onSelectedEmailsChange(next);
  };

  const toggleEmail = (email: string) => {
    const next = new Set(selectedEmails);
    if (next.has(email)) {
      next.delete(email);
    } else {
      next.add(email);
    }
    onSelectedEmailsChange(next);
  };

  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 sm:p-4 space-y-3">
      {/* Header toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => onEnabledChange(e.target.checked)}
            className="h-4 w-4 rounded border-[#D1D5DB] text-[#4285F4] focus:ring-[#4285F4]"
          />
          <span className="text-xs font-bold text-[#111827] inline-flex items-center gap-1.5">
            <Bell className="h-3.5 w-3.5 text-[#4285F4]" />
            Notifier par e-mail lors de la publication
          </span>
        </label>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8]">
            <Users className="h-3 w-3" />
            {enabled ? selectedEmails.size : 0} / {directory.totalUnique} e-mail
            {directory.totalUnique > 1 ? "s" : ""} sélectionné
            {selectedEmails.size > 1 ? "s" : ""}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Actualiser la liste des e-mails"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#4285F4] hover:text-[#4285F4]"
          >
            <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
          </button>
        </div>
      </div>

      {enabled && (
        <div className="space-y-3 pt-1">
          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="rounded-lg bg-[#4285F4] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#3367D6]"
            >
              Tout sélectionner (tous les e-mails · {directory.totalUnique})
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[11px] font-bold text-[#374151] hover:border-[#D1D5DB]"
            >
              Tout désélectionner
            </button>
            {compact && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="ml-auto text-[11px] font-bold text-[#4285F4] hover:underline"
              >
                {expanded ? "Masquer la liste détaillée" : "Choisir individuellement"}
              </button>
            )}
          </div>

          {/* Group checkboxes by source */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Sélection par source (toute la base)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {sourceKeys.map((key) => {
                const count = directory.sourceCounts[key] ?? 0;
                const label = directory.sourceLabels[key] || DEFAULT_SOURCE_LABELS[key] || key;
                const checked = isSourceFullySelected(key);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={count === 0}
                    onClick={() => toggleSource(key)}
                    className={
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors " +
                      (count === 0
                        ? "border-[#E5E7EB] bg-[#F3F4F6] text-[#9CA3AF] cursor-not-allowed"
                        : checked
                        ? "border-[#4285F4] bg-[#EFF6FF] text-[#1D4ED8]"
                        : "border-[#E5E7EB] bg-white text-[#374151] hover:border-[#4285F4]")
                    }
                  >
                    <span
                      className={
                        "inline-flex h-3.5 w-3.5 items-center justify-center rounded border text-[9px] " +
                        (checked
                          ? "border-[#4285F4] bg-[#4285F4] text-white"
                          : "border-[#CBD5E1] bg-white")
                      }
                    >
                      {checked ? "✓" : ""}
                    </span>
                    <span>{label}</span>
                    <span className="rounded-full bg-black/5 px-1.5 py-0.2 text-[10px] font-bold">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search & individual list */}
          {expanded && (
            <div className="space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtrer par e-mail, nom ou source..."
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white py-2 pl-8 pr-3 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#4285F4] focus:outline-none"
                />
              </div>

              <div className="max-h-48 overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white divide-y divide-[#F3F4F6]">
                {loading && directory.recipients.length === 0 ? (
                  <p className="p-4 text-center text-xs text-[#64748B]">
                    Chargement des adresses e-mail…
                  </p>
                ) : filteredRecipients.length === 0 ? (
                  <p className="p-4 text-center text-xs text-[#64748B]">
                    Aucune adresse e-mail trouvée.
                  </p>
                ) : (
                  filteredRecipients.map((r) => {
                    const isChecked = selectedEmails.has(r.email);
                    return (
                      <label
                        key={r.email}
                        className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleEmail(r.email)}
                          className="h-3.5 w-3.5 shrink-0 rounded border-[#D1D5DB] text-[#4285F4] focus:ring-[#4285F4]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-[#111827]">{r.email}</p>
                          {r.name && (
                            <p className="truncate text-[11px] text-[#64748B]">{r.name}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap justify-end gap-1 shrink-0">
                          {r.sources.slice(0, 2).map((s) => (
                            <span
                              key={s}
                              className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-medium text-[#4B5563]"
                            >
                              {directory.sourceLabels[s] || DEFAULT_SOURCE_LABELS[s] || s}
                            </span>
                          ))}
                          {r.sources.length > 2 && (
                            <span className="rounded-full bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] font-medium text-[#4B5563]">
                              +{r.sources.length - 2}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function LostFoundManager({
  apiUrl,
  events,
  canDelete,
  isReadOnly,
  onUploadImage,
  onNotify,
}: LostFoundManagerProps) {
  const [items, setItems] = useState<AdminLostFoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Recipients directory (all DB emails)
  const [directory, setDirectory] = useState<RecipientsDirectory>({
    recipients: [],
    sourceCounts: {},
    sourceLabels: DEFAULT_SOURCE_LABELS,
    totalUnique: 0,
  });
  const [loadingRecipients, setLoadingRecipients] = useState(false);

  // Direct create/edit form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [type, setType] = useState<LostFoundType>("lost");
  const [selectedEventSlug, setSelectedEventSlug] = useState<string>(
    events[0]?.slug || "__custom__"
  );
  const [customEventTitle, setCustomEventTitle] = useState("");
  const [personName, setPersonName] = useState("");
  const [itemTitle, setItemTitle] = useState("");
  const [description, setDescription] = useState("");
  const [locationHint, setLocationHint] = useState("");
  const [contactNote, setContactNote] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [manualImageUrl, setManualImageUrl] = useState("");
  const [formNotifyEnabled, setFormNotifyEnabled] = useState(true);
  const [formSelectedEmails, setFormSelectedEmails] = useState<Set<string>>(new Set());

  // Publish pending item modal state
  const [publishingItem, setPublishingItem] = useState<AdminLostFoundItem | null>(null);
  const [publishNotifyEnabled, setPublishNotifyEnabled] = useState(true);
  const [publishSelectedEmails, setPublishSelectedEmails] = useState<Set<string>>(new Set());
  const [publishingBusy, setPublishingBusy] = useState(false);

  // List filters
  const [search, setSearch] = useState("");
  const [viewFilter, setViewFilter] = useState<
    "all" | "pending" | "published" | "rejected" | "resolved"
  >("all");

  const saveLocalCache = (next: AdminLostFoundItem[]) => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const loadRecipients = useCallback(async () => {
    if (!apiUrl) return;
    setLoadingRecipients(true);
    try {
      const res = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/admin/lost-found/recipients`,
        {
          headers: getAuthHeaders(false),
          cache: "no-store",
        }
      );
      if (res.ok) {
        const json = await res.json();
        const data = json?.data;
        if (data && Array.isArray(data.recipients)) {
          const dir: RecipientsDirectory = {
            recipients: data.recipients,
            sourceCounts: data.sourceCounts || {},
            sourceLabels: data.sourceLabels || DEFAULT_SOURCE_LABELS,
            totalUnique: Number(data.totalUnique ?? data.recipients.length),
          };
          setDirectory(dir);
          // By default pre-select all newsletter subscribers when first loaded
          setFormSelectedEmails((prev) => {
            if (prev.size > 0) return prev;
            const news = dir.recipients
              .filter((r) => r.sources.includes("newsletter"))
              .map((r) => r.email);
            return new Set(news.length ? news : dir.recipients.map((r) => r.email));
          });
        }
      }
    } catch {
      // non-blocking
    } finally {
      setLoadingRecipients(false);
    }
  }, [apiUrl]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    if (apiUrl) {
      try {
        const res = await fetch(`${apiUrl.replace(/\/+$/, "")}/admin/lost-found`, {
          headers: getAuthHeaders(false),
          cache: "no-store",
        });
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json?.data)
            ? (json.data as Partial<AdminLostFoundItem>[]).map(normalizeItem)
            : [];
          setItems(list);
          saveLocalCache(list);
          setLoading(false);
          return;
        }
      } catch {
        // fallback to cache
      }
    }
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed.map(normalizeItem));
        }
      }
    } catch {
      // ignore
    }
    setLoading(false);
  }, [apiUrl]);

  useEffect(() => {
    loadItems();
    loadRecipients();
  }, [loadItems, loadRecipients]);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setType("lost");
    setSelectedEventSlug(events[0]?.slug || "__custom__");
    setCustomEventTitle("");
    setPersonName("");
    setItemTitle("");
    setDescription("");
    setLocationHint("");
    setContactNote("");
    setImages([]);
    setManualImageUrl("");
    setFormNotifyEnabled(true);
    const defaultEmails = directory.recipients
      .filter((r) => r.sources.includes("newsletter"))
      .map((r) => r.email);
    setFormSelectedEmails(
      new Set(defaultEmails.length ? defaultEmails : directory.recipients.map((r) => r.email))
    );
  }, [events, directory.recipients]);

  const startEdit = (item: AdminLostFoundItem) => {
    setEditingId(item.id);
    setType(item.type);
    const matched = events.find(
      (ev) =>
        (item.eventSlug && ev.slug === item.eventSlug) ||
        ev.title.toLowerCase() === item.eventTitle.toLowerCase()
    );
    if (matched) {
      setSelectedEventSlug(matched.slug);
      setCustomEventTitle("");
    } else {
      setSelectedEventSlug("__custom__");
      setCustomEventTitle(item.eventTitle);
    }
    setPersonName(item.personName || "");
    setItemTitle(item.itemTitle || "");
    setDescription(item.description || "");
    setLocationHint(item.locationHint || "");
    setContactNote(item.contactNote || "");
    setImages(item.images || []);
    setFormNotifyEnabled(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setUploading(true);
    try {
      for (const file of files) {
        const url = await onUploadImage(file);
        if (url) {
          setImages((prev) => [...prev, url]);
        }
      }
    } catch {
      onNotify("Erreur lors du téléversement d'une photo.");
    } finally {
      setUploading(false);
    }
  };

  const addManualImage = () => {
    const clean = manualImageUrl.trim();
    if (!clean) return;
    setImages((prev) => [...prev, clean]);
    setManualImageUrl("");
  };

  const resolvedEventTitle = useMemo(() => {
    if (selectedEventSlug === "__custom__") return customEventTitle.trim();
    const matched = events.find((ev) => ev.slug === selectedEventSlug);
    return matched?.title || customEventTitle.trim();
  }, [selectedEventSlug, customEventTitle, events]);

  // Live email preview — resets cleanly when form is empty / right after publish!
  const previewMessage = useMemo(() => {
    const cleanItem = itemTitle.trim();
    const cleanEvent = resolvedEventTitle.trim();
    if (!cleanItem) return null;
    const evLabel = cleanEvent || "l'événement GDG Lomé";
    if (type === "lost") {
      const who = personName.trim() || "un participant";
      return `Lors de l'événement ${evLabel}, ${who} a perdu ${cleanItem}. Prière de nous envoyer un message si vous l'avez aperçu chez quelqu'un ou si vous-même l'avez pris par erreur.`;
    }
    return `Lors de l'événement ${evLabel}, un objet égaré a été retrouvé : ${cleanItem}. Si cet objet vous appartient ou si vous reconnaissez son propriétaire, prière de nous contacter rapidement.`;
  }, [type, resolvedEventTitle, personName, itemTitle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) {
      onNotify("Action bloquée : le rôle Lecteur est en consultation seule.");
      return;
    }
    if (!resolvedEventTitle || !itemTitle.trim()) {
      onNotify("Veuillez renseigner l'événement et le nom de l'objet.");
      return;
    }

    const recipientEmails = formNotifyEnabled ? Array.from(formSelectedEmails) : [];
    const payload = {
      type,
      eventSlug: selectedEventSlug === "__custom__" ? "" : selectedEventSlug,
      eventTitle: resolvedEventTitle,
      personName: personName.trim(),
      itemTitle: itemTitle.trim(),
      description: description.trim(),
      locationHint: locationHint.trim(),
      contactNote: contactNote.trim(),
      images,
      notifySubscribers: formNotifyEnabled,
      recipientEmails,
    };

    setSubmitting(true);
    try {
      if (apiUrl) {
        const isEdit = editingId !== null;
        const url = isEdit
          ? `${apiUrl.replace(/\/+$/, "")}/admin/lost-found/${editingId}`
          : `${apiUrl.replace(/\/+$/, "")}/admin/lost-found`;
        const res = await fetch(url, {
          method: isEdit ? "PUT" : "POST",
          headers: getAuthHeaders(true),
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          onNotify(json?.error || "Impossible d'enregistrer la fiche objet.");
          setSubmitting(false);
          return;
        }
        const saved: AdminLostFoundItem | undefined = json?.data?.item
          ? normalizeItem(json.data.item)
          : undefined;
        const notifyStats = json?.data?.notify;
        if (saved) {
          setItems((prev) => {
            const next = isEdit
              ? prev.map((it) => (it.id === saved.id ? saved : it))
              : [saved, ...prev];
            saveLocalCache(next);
            return next;
          });
        } else {
          await loadItems();
        }
        if (formNotifyEnabled && notifyStats && recipientEmails.length > 0) {
          onNotify(
            `Fiche ${isEdit ? "mise à jour" : "publiée"} · ${notifyStats.sent ?? 0}/${notifyStats.total ?? 0} destinataire(s) notifié(s) par e-mail.`
          );
        } else {
          onNotify(isEdit ? "Fiche objet mise à jour." : "Fiche objet publiée.");
        }
        resetForm();
        setSubmitting(false);
        return;
      }

      // Offline/local fallback
      const now = new Date().toISOString();
      if (editingId !== null) {
        const next = items.map((it) =>
          it.id === editingId ? { ...it, ...payload, updatedAt: now } : it
        );
        setItems(next);
        saveLocalCache(next);
        onNotify("Fiche objet mise à jour (mode local).");
      } else {
        const created: AdminLostFoundItem = {
          id: Date.now(),
          ...payload,
          status: "open",
          moderationStatus: "published",
          source: "admin",
          notifiedCount: 0,
          createdAt: now,
        };
        const next = [created, ...items];
        setItems(next);
        saveLocalCache(next);
        onNotify("Fiche objet publiée (mode local).");
      }
      resetForm();
    } catch {
      onNotify("Erreur réseau lors de l'enregistrement.");
    } finally {
      setSubmitting(false);
    }
  };

  const openPublishModal = (item: AdminLostFoundItem) => {
    setPublishingItem(item);
    setPublishNotifyEnabled(true);
    const defaultEmails = directory.recipients
      .filter((r) => r.sources.includes("newsletter"))
      .map((r) => r.email);
    setPublishSelectedEmails(
      new Set(defaultEmails.length ? defaultEmails : directory.recipients.map((r) => r.email))
    );
  };

  const handleConfirmPublish = async () => {
    if (!publishingItem || isReadOnly) return;
    setPublishingBusy(true);
    const recipientEmails = publishNotifyEnabled ? Array.from(publishSelectedEmails) : [];
    try {
      const res = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/admin/lost-found/${publishingItem.id}/publish`,
        {
          method: "POST",
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            recipientEmails,
            notifySubscribers: publishNotifyEnabled,
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(json?.error || "Impossible de publier cette déclaration.");
        setPublishingBusy(false);
        return;
      }
      const updated = json?.data?.item ? normalizeItem(json.data.item) : null;
      const reporterNotified = Boolean(json?.data?.reporterNotified);
      const notifyStats = json?.data?.notify;
      if (updated) {
        setItems((prev) => {
          const next = prev.map((it) => (it.id === updated.id ? updated : it));
          saveLocalCache(next);
          return next;
        });
      } else {
        await loadItems();
      }
      const parts = ["Déclaration validée et publiée"];
      if (reporterNotified) parts.push("déclarant notifié par e-mail");
      if (publishNotifyEnabled && notifyStats && recipientEmails.length > 0) {
        parts.push(`${notifyStats.sent ?? 0}/${notifyStats.total ?? 0} alerte(s) envoyée(s)`);
      }
      onNotify(parts.join(" · ") + ".");
      setPublishingItem(null);
    } catch {
      onNotify("Erreur réseau lors de la publication.");
    } finally {
      setPublishingBusy(false);
    }
  };

  const handleReject = async (item: AdminLostFoundItem) => {
    if (isReadOnly) {
      onNotify("Action bloquée : le rôle Lecteur est en consultation seule.");
      return;
    }
    const reason = await promptText({
      title: "Refuser cette déclaration ?",
      text: `Indiquez clairement la raison du refus pour « ${item.itemTitle} ». Ce commentaire sera envoyé par e-mail à ${item.reporterEmail || "la personne déclarante"}.`,
      inputLabel: "Motif du refus (obligatoire)",
      placeholder:
        "Ex: Informations insuffisantes pour identifier l'objet, merci de préciser la couleur ou le lieu exact.",
      confirmText: "Refuser et notifier",
      cancelText: "Annuler",
      requiredMessage: "Veuillez saisir un motif de refus avant de confirmer.",
      danger: true,
    });
    if (!reason) return;

    try {
      const res = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/admin/lost-found/${item.id}/reject`,
        {
          method: "POST",
          headers: getAuthHeaders(true),
          body: JSON.stringify({ rejectionReason: reason }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(json?.error || "Impossible de refuser cette déclaration.");
        return;
      }
      const updated = json?.data?.item ? normalizeItem(json.data.item) : null;
      const reporterNotified = Boolean(json?.data?.reporterNotified);
      if (updated) {
        setItems((prev) => {
          const next = prev.map((it) => (it.id === updated.id ? updated : it));
          saveLocalCache(next);
          return next;
        });
      } else {
        await loadItems();
      }
      onNotify(
        reporterNotified
          ? "Déclaration refusée · le déclarant a été notifié par e-mail avec votre motif."
          : "Déclaration refusée."
      );
    } catch {
      onNotify("Erreur réseau lors du refus.");
    }
  };

  // Annonce de restitution à toute la communauté
  const [announceItem, setAnnounceItem] = useState<AdminLostFoundItem | null>(null);
  const [announceCount, setAnnounceCount] = useState<number | null>(null);
  const [announceLoading, setAnnounceLoading] = useState(false);
  const [announceBusy, setAnnounceBusy] = useState(false);
  const [announceError, setAnnounceError] = useState<string | null>(null);

  const openAnnounceModal = async (item: AdminLostFoundItem) => {
    if (isReadOnly) {
      onNotify("Action bloquée : le rôle Lecteur est en consultation seule.");
      return;
    }
    setAnnounceItem(item);
    setAnnounceCount(null);
    setAnnounceError(null);
    setAnnounceLoading(true);
    try {
      const res = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/admin/lost-found/${item.id}/announce-returned`,
        { headers: getAuthHeaders(false), cache: "no-store" }
      );
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setAnnounceCount(Number(json?.data?.recipientCount ?? 0));
      } else {
        setAnnounceError(
          json?.error || "Impossible de récupérer le nombre de destinataires pour le moment."
        );
      }
    } catch {
      setAnnounceError("Connexion à l'API impossible. Réessayez dans un instant.");
    } finally {
      setAnnounceLoading(false);
    }
  };

  const handleAnnounceReturned = async () => {
    if (!announceItem || announceBusy) return;
    setAnnounceBusy(true);
    setAnnounceError(null);
    try {
      const res = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/admin/lost-found/${announceItem.id}/announce-returned`,
        { method: "POST", headers: getAuthHeaders(true), body: JSON.stringify({}) }
      );
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        const updated: AdminLostFoundItem | undefined = json?.data?.item
          ? normalizeItem(json.data.item)
          : undefined;
        const sent = Number(json?.data?.totalSent ?? json?.data?.sent ?? 0);
        const remaining = Number(json?.data?.remaining ?? 0);
        setItems((prev) => {
          const next = prev.map((it) =>
            it.id === announceItem.id
              ? updated || { ...it, returnedAnnouncedAt: new Date().toISOString(), returnedAnnouncedCount: sent }
              : it
          );
          saveLocalCache(next);
          return next;
        });
        if (remaining > 0) {
          onNotify(
            `Annonce partiellement envoyée : ${sent} personne${sent > 1 ? "s" : ""} notifiée${sent > 1 ? "s" : ""}, ${remaining} échec${remaining > 1 ? "s" : ""}. Relancez « Annoncer la restitution » pour les destinataires restants (sans doublon).`
          );
        } else {
          onNotify(
            `Restitution annoncée : ${sent} personne${sent > 1 ? "s" : ""} notifiée${sent > 1 ? "s" : ""} par e-mail.`
          );
        }
        setAnnounceItem(null);
      } else {
        setAnnounceError(json?.error || "L'annonce n'a pas pu être envoyée.");
      }
    } catch {
      setAnnounceError("Connexion à l'API impossible. Aucun e-mail n'a été confirmé.");
    } finally {
      setAnnounceBusy(false);
    }
  };

  const handleToggleStatus = async (item: AdminLostFoundItem) => {
    if (isReadOnly) {
      onNotify("Action bloquée : le rôle Lecteur est en consultation seule.");
      return;
    }
    const nextStatus: LostFoundStatus = item.status === "open" ? "resolved" : "open";
    if (apiUrl) {
      try {
        const res = await fetch(
          `${apiUrl.replace(/\/+$/, "")}/admin/lost-found/${item.id}`,
          {
            method: "PUT",
            headers: getAuthHeaders(true),
            body: JSON.stringify({ status: nextStatus, notifySubscribers: false }),
          }
        );
        if (res.ok) {
          const json = await res.json().catch(() => ({}));
          const updated: AdminLostFoundItem | undefined = json?.data?.item
            ? normalizeItem(json.data.item)
            : undefined;
          setItems((prev) => {
            const next = prev.map((it) =>
              it.id === item.id ? updated || { ...it, status: nextStatus } : it
            );
            saveLocalCache(next);
            return next;
          });
          onNotify(
            nextStatus === "resolved"
              ? "Objet marqué comme restitué."
              : "Objet remis en recherche."
          );
          if (nextStatus === "resolved" && !(updated?.returnedAnnouncedAt)) {
            void openAnnounceModal(updated || { ...item, status: "resolved" });
          }
          return;
        }
      } catch {
        // fallback below
      }
    }
    const next = items.map((it) =>
      it.id === item.id ? { ...it, status: nextStatus } : it
    );
    setItems(next);
    saveLocalCache(next);
    onNotify(
      nextStatus === "resolved" ? "Objet marqué comme restitué." : "Objet remis en recherche."
    );
  };

  const handleDelete = async (item: AdminLostFoundItem) => {
    if (isReadOnly || !canDelete) {
      onNotify("Vous n'avez pas la permission de supprimer cet élément.");
      return;
    }
    const confirmed = await confirmDelete({
      title: "Supprimer la fiche ?",
      subject: "la fiche objet trouvé / perdu",
      itemName: item.itemTitle,
    });
    if (!confirmed) return;
    if (apiUrl) {
      try {
        const res = await fetch(
          `${apiUrl.replace(/\/+$/, "")}/admin/lost-found/${item.id}`,
          {
            method: "DELETE",
            headers: getAuthHeaders(false),
          }
        );
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          onNotify(json?.error || "Impossible de supprimer la fiche.");
          return;
        }
      } catch {
        onNotify("Erreur réseau lors de la suppression.");
        return;
      }
    }
    const next = items.filter((it) => it.id !== item.id);
    setItems(next);
    saveLocalCache(next);
    if (editingId === item.id) resetForm();
    onNotify("Fiche objet supprimée.");
  };

  const stats = useMemo(() => {
    return {
      pending: items.filter((i) => i.moderationStatus === "pending").length,
      published: items.filter((i) => i.moderationStatus === "published").length,
      rejected: items.filter((i) => i.moderationStatus === "rejected").length,
      resolved: items.filter((i) => i.status === "resolved").length,
      total: items.length,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (viewFilter === "pending" && it.moderationStatus !== "pending") return false;
      if (viewFilter === "published" && it.moderationStatus !== "published") return false;
      if (viewFilter === "rejected" && it.moderationStatus !== "rejected") return false;
      if (viewFilter === "resolved" && it.status !== "resolved") return false;
      if (q) {
        const hay = [
          it.itemTitle,
          it.eventTitle,
          it.personName || "",
          it.reporterName || "",
          it.reporterEmail || "",
          it.description || "",
          it.locationHint || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, viewFilter, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#111827] flex items-center gap-2">
            <PackageSearch className="h-5 w-5 text-[#4285F4]" />
            Objets perdus &amp; trouvés
          </h2>
          <p className="mt-0.5 text-sm text-[#64748B]">
            Modérez les déclarations publiques, notifiez les déclarants et publiez vos annonces aux e-mails de votre choix.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadItems();
            loadRecipients();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-bold text-[#374151] hover:border-[#4285F4] hover:text-[#4285F4]"
        >
          <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
          Actualiser
        </button>
      </div>

      {/* Pending Alert Banner when there are items waiting */}
      {stats.pending > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D97706]">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#92400E]">
                {stats.pending} déclaration{stats.pending > 1 ? "s" : ""} en attente de modération
              </p>
              <p className="text-xs text-[#B45309]">
                Ces annonces restent invisibles sur le site public tant que vous ne les validez pas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setViewFilter("pending")}
            className="rounded-xl bg-[#D97706] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#B45309]"
          >
            Voir les demandes en attente
          </button>
        </div>
      )}

      {/* Create / Edit Form */}
      {!isReadOnly && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-sm space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-3.5">
            <h3 className="text-base font-bold text-[#111827] flex items-center gap-2">
              {editingId ? (
                <>
                  <Edit3 className="h-4 w-4 text-[#4285F4]" />
                  Modifier la fiche objet #{editingId}
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 text-[#4285F4]" />
                  Publier un objet perdu ou trouvé
                </>
              )}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-[#64748B] hover:text-[#111827]"
              >
                Annuler la modification
              </button>
            )}
          </div>

          {/* Type selector */}
          <div className="grid grid-cols-2 gap-2.5 sm:max-w-md">
            <button
              type="button"
              onClick={() => setType("lost")}
              className={
                "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors " +
                (type === "lost"
                  ? "border-[#EA4335] bg-[#FEF2F2] text-[#DC2626]"
                  : "border-[#E5E7EB] bg-[#F8FAFC] text-[#4B5563]")
              }
            >
              <AlertCircle className="h-4 w-4" />
              Objet perdu
            </button>
            <button
              type="button"
              onClick={() => setType("found")}
              className={
                "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors " +
                (type === "found"
                  ? "border-[#34A853] bg-[#ECFDF5] text-[#059669]"
                  : "border-[#E5E7EB] bg-[#F8FAFC] text-[#4B5563]")
              }
            >
              <CheckCircle2 className="h-4 w-4" />
              Objet trouvé / égaré
            </button>
          </div>

          {/* Main fields */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1.5">
                Événement *
              </label>
              <select
                value={selectedEventSlug}
                onChange={(e) => setSelectedEventSlug(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827] focus:border-[#4285F4] focus:outline-none"
              >
                {events.map((ev) => (
                  <option key={ev.slug} value={ev.slug}>
                    {ev.title}
                  </option>
                ))}
                <option value="__custom__">Autre événement…</option>
              </select>
              {selectedEventSlug === "__custom__" && (
                <input
                  type="text"
                  value={customEventTitle}
                  onChange={(e) => setCustomEventTitle(e.target.value)}
                  placeholder="Ex: DevFest Lomé 2026"
                  className="mt-2 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#4285F4] focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1.5">
                Nom de l&apos;objet *
              </label>
              <input
                type="text"
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                placeholder="Ex: Écouteurs AirPods Pro blancs"
                required
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827] focus:border-[#4285F4] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1.5">
                Personne concernée (affiché publiquement, optionnel)
              </label>
              <input
                type="text"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="Ex: Prénom ou participant"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827] focus:border-[#4285F4] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1.5">
                Lieu / Indice (optionnel)
              </label>
              <input
                type="text"
                value={locationHint}
                onChange={(e) => setLocationHint(e.target.value)}
                placeholder="Ex: Salle plénière ou stand accueil"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827] focus:border-[#4285F4] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#374151] mb-1.5">
                Note de contact publique (optionnel)
              </label>
              <input
                type="text"
                value={contactNote}
                onChange={(e) => setContactNote(e.target.value)}
                placeholder="Ex: Disponible au bureau d'accueil GDG Lomé"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827] focus:border-[#4285F4] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1.5">
              Description détaillée (optionnel)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Couleur, marque, détails utiles pour reconnaître l'objet..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827] focus:border-[#4285F4] focus:outline-none"
            />
          </div>

          {/* Images */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-[#374151]">
              Photos de l&apos;objet (optionnel)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {images.map((url, idx) => (
                <div
                  key={url + idx}
                  className="relative h-20 w-24 overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]"
                >
                  <img
                    src={resolveImagePreview(url, apiUrl)}
                    alt={`Photo ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
                    aria-label="Retirer cette photo"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              <label className="flex h-20 w-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold text-[#4B5563] hover:border-[#4285F4] hover:text-[#4285F4]">
                <Upload className="h-4 w-4" />
                <span>{uploading ? "Envoi…" : "Importer"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={uploading}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:max-w-lg">
              <input
                type="url"
                value={manualImageUrl}
                onChange={(e) => setManualImageUrl(e.target.value)}
                placeholder="Ou coller une URL d'image (https://...)"
                className="flex-1 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] focus:border-[#4285F4] focus:outline-none"
              />
              <button
                type="button"
                onClick={addManualImage}
                className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-bold text-[#374151] hover:border-[#4285F4] hover:text-[#4285F4]"
              >
                Ajouter l&apos;URL
              </button>
            </div>
          </div>

          {/* Live Message Preview — resets cleanly when empty or after publish */}
          <div
            data-testid="lf-message-preview"
            className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-4"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Aperçu du message envoyé
            </p>
            {previewMessage ? (
              <p className="mt-1.5 text-sm leading-relaxed text-[#111827]">
                {previewMessage}
              </p>
            ) : (
              <p className="mt-1.5 text-xs italic text-[#94A3B8]">
                Remplissez l&apos;événement et le nom de l&apos;objet pour voir l&apos;aperçu du message.
              </p>
            )}
          </div>

          {/* All-DB Recipient Picker */}
          <RecipientPicker
            directory={directory}
            loading={loadingRecipients}
            enabled={formNotifyEnabled}
            onEnabledChange={setFormNotifyEnabled}
            selectedEmails={formSelectedEmails}
            onSelectedEmailsChange={setFormSelectedEmails}
            onRefresh={loadRecipients}
            compact
          />

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-bold text-[#374151]"
              >
                Annuler
              </button>
            )}
            <button
              type="submit"
              disabled={submitting || uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#4285F4] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#3367D6] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting
                ? "Enregistrement…"
                : editingId
                ? "Enregistrer les modifications"
                : "Publier la fiche objet"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs + Search */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "Tous", count: stats.total },
                { id: "pending", label: "En attente", count: stats.pending, highlight: stats.pending > 0 },
                { id: "published", label: "Publiés", count: stats.published },
                { id: "rejected", label: "Refusés", count: stats.rejected },
                { id: "resolved", label: "Restitués", count: stats.resolved },
              ] as const
            ).map((tab) => {
              const active = viewFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewFilter(tab.id)}
                  className={
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors " +
                    (active
                      ? tab.id === "pending"
                        ? "bg-[#D97706] text-white"
                        : tab.id === "rejected"
                        ? "bg-[#EA4335] text-white"
                        : "bg-[#111827] text-white"
                      : "highlight" in tab && tab.highlight
                      ? "border border-[#FCD34D] bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]"
                      : "border border-[#E5E7EB] bg-[#F8FAFC] text-[#374151] hover:border-[#4285F4]")
                  }
                >
                  <span>{tab.label}</span>
                  <span
                    className={
                      "rounded-full px-1.5 py-0.2 text-[10px] font-bold " +
                      (active ? "bg-white/20 text-white" : "bg-black/5 text-current")
                    }
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une fiche ou un déclarant..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-2 pl-8 pr-3 text-xs text-[#111827] focus:border-[#4285F4] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Items List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-2xl border border-[#E5E7EB] bg-white" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center">
          <PackageSearch className="mx-auto h-8 w-8 text-[#94A3B8]" />
          <p className="mt-2 text-sm font-bold text-[#111827]">Aucune fiche dans cette vue</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Changez de filtre ou créez une nouvelle fiche objet ci-dessus.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredItems.map((item) => {
            const isPending = item.moderationStatus === "pending";
            const isRejected = item.moderationStatus === "rejected";
            const isLost = item.type === "lost";
            return (
              <div
                key={item.id}
                className={
                  "flex flex-col rounded-2xl border bg-white p-4 sm:p-5 shadow-sm transition-colors " +
                  (isPending
                    ? "border-[#FCD34D] ring-1 ring-[#FDE68A]"
                    : isRejected
                    ? "border-[#FECACA]"
                    : "border-[#E5E7EB]")
                }
              >
                {/* Top Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={
                        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold " +
                        (isLost
                          ? "bg-[#FEF2F2] text-[#DC2626]"
                          : "bg-[#ECFDF5] text-[#059669]")
                      }
                    >
                      {isLost ? "Objet perdu" : "Objet trouvé"}
                    </span>

                    {isPending && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                        <Clock className="h-3 w-3" />
                        En attente de modération
                      </span>
                    )}
                    {item.moderationStatus === "published" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                        Publié
                      </span>
                    )}
                    {isRejected && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-bold text-[#B91C1C]">
                        <XCircle className="h-3 w-3" />
                        Refusé
                      </span>
                    )}

                    {item.source === "public" && (
                      <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-semibold text-[#4B5563]">
                        Déclaration publique
                      </span>
                    )}

                    {item.moderationStatus === "published" && (
                      <span
                        className={
                          "rounded-full px-2 py-0.5 text-[10px] font-bold " +
                          (item.status === "resolved"
                            ? "bg-[#F3F4F6] text-[#4B5563]"
                            : "bg-[#ECFDF5] text-[#059669]")
                        }
                      >
                        {item.status === "resolved" ? "Restitué" : "En recherche"}
                      </span>
                    )}
                  </div>

                  {item.status === "resolved" && item.returnedAnnouncedAt && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#1E8E3E]">
                      <Megaphone className="h-3 w-3" />
                      Annoncé le {formatAdminDate(item.returnedAnnouncedAt)}
                      {item.returnedAnnouncedCount ? ` · ${item.returnedAnnouncedCount} pers.` : ""}
                    </span>
                  )}

                  {item.notifiedCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748B]">
                      <Mail className="h-3 w-3" />
                      {item.notifiedCount} notifié{item.notifiedCount > 1 ? "s" : ""}
                    </span>
                  )}
                </div>

                {/* Title & Content */}
                <div className="mt-3 flex gap-3.5">
                  {item.images[0] ? (
                    <img
                      src={resolveImagePreview(item.images[0], apiUrl)}
                      alt={item.itemTitle}
                      className="h-20 w-24 shrink-0 rounded-xl border border-[#E5E7EB] object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-[#94A3B8]">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#4285F4] truncate">
                      {item.eventTitle}
                    </p>
                    <h4 className="mt-0.5 text-base font-bold text-[#111827] leading-snug">
                      {item.itemTitle}
                    </h4>
                    {item.locationHint && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-[#64748B]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.locationHint}</span>
                      </p>
                    )}
                    {item.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#4B5563]">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Private Reporter Details (visible only in admin) */}
                {(item.reporterName || item.reporterEmail || item.reporterPhone) && (
                  <div className="mt-3.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs space-y-1">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                      <Lock className="h-3 w-3 text-[#4285F4]" />
                      Coordonnées privées du déclarant
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#111827]">
                      {item.reporterName && (
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <User className="h-3 w-3 text-[#64748B]" />
                          {item.reporterName}
                        </span>
                      )}
                      {item.reporterEmail && (
                        <a
                          href={`mailto:${item.reporterEmail}`}
                          className="inline-flex items-center gap-1 font-medium text-[#4285F4] hover:underline"
                        >
                          <Mail className="h-3 w-3" />
                          {item.reporterEmail}
                        </a>
                      )}
                      {item.reporterPhone && (
                        <a
                          href={`tel:${item.reporterPhone}`}
                          className="inline-flex items-center gap-1 font-medium text-[#374151] hover:underline"
                        >
                          <Phone className="h-3 w-3 text-[#64748B]" />
                          {item.reporterPhone}
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Rejection reason if rejected */}
                {isRejected && item.rejectionReason && (
                  <div className="mt-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                    <span className="font-bold">Motif du refus : </span>
                    {item.rejectionReason}
                  </div>
                )}

                {/* Actions */}
                {!isReadOnly && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F3F4F6] pt-3">
                    {(isPending || isRejected) && (
                      <button
                        type="button"
                        onClick={() => openPublishModal(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#34A853] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2D9147]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Valider &amp; Publier
                      </button>
                    )}

                    {isPending && (
                      <button
                        type="button"
                        onClick={() => handleReject(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA4335] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#D33426]"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Refuser
                      </button>
                    )}

                    {item.moderationStatus === "published" && (
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-bold text-[#374151] hover:border-[#4285F4] hover:text-[#4285F4]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {item.status === "open" ? "Marquer restitué" : "Remettre en recherche"}
                      </button>
                    )}

                    {item.moderationStatus === "published" &&
                      item.status === "resolved" &&
                      !item.returnedAnnouncedAt && (
                        <button
                          type="button"
                          onClick={() => openAnnounceModal(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#34A853] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2D9147]"
                        >
                          <Megaphone className="h-3.5 w-3.5" />
                          Annoncer la restitution
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-bold text-[#374151] hover:border-[#4285F4] hover:text-[#4285F4]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Modifier
                    </button>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="ml-auto inline-flex items-center gap-1 rounded-xl border border-[#FECACA] bg-white px-3 py-2 text-xs font-bold text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Supprimer
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Announce Returned Modal */}
      {announceItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Annoncer la restitution"
          onClick={() => !announceBusy && setAnnounceItem(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5 border-b border-[#E5E7EB] px-5 py-4 sm:px-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F0FDF4] text-[#1E8E3E] ring-1 ring-[#E5E7EB]">
                <Megaphone className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#111827]">Annoncer la restitution</h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  « {announceItem.itemTitle} » — {announceItem.eventTitle}
                </p>
              </div>
            </div>

            <div className="space-y-4 px-5 py-5 sm:px-6">
              <p className="text-sm leading-relaxed text-[#374151]">
                Un e-mail GDG Lomé « Bonne nouvelle » sera envoyé à toute la communauté (inscrits aux
                événements et abonnés newsletter actifs, dédoublonnés) pour annoncer que cet objet a
                été restitué à son propriétaire.
              </p>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs text-[#4B5563]">
                <p className="font-bold text-[#111827]">
                  Objet : Bonne nouvelle — « {announceItem.itemTitle} » a été restitué à son propriétaire !
                </p>
                <p className="mt-1">
                  Aucune photo ni donnée personnelle du propriétaire n&apos;est incluse dans l&apos;e-mail.
                  L&apos;annonce ne peut être envoyée qu&apos;une seule fois.
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
                <Users className="h-4 w-4 text-[#4285F4]" />
                {announceLoading
                  ? "Calcul du nombre de destinataires…"
                  : announceCount !== null
                  ? `${announceCount} destinataire${announceCount > 1 ? "s" : ""} unique${announceCount > 1 ? "s" : ""}`
                  : "Nombre de destinataires indisponible"}
              </div>
              {announceError && (
                <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B]">
                  {announceError}
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[#E5E7EB] px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
              <button
                type="button"
                disabled={announceBusy}
                onClick={() => setAnnounceItem(null)}
                className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-bold text-[#374151] hover:border-[#4285F4]"
              >
                Plus tard
              </button>
              <button
                type="button"
                disabled={announceBusy || announceLoading || announceCount === 0}
                onClick={handleAnnounceReturned}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#34A853] px-4 py-2 text-xs font-bold text-white hover:bg-[#2D9147] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Megaphone className="h-3.5 w-3.5" />
                {announceBusy ? "Envoi en cours…" : "Envoyer l'annonce à tout le monde"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Publish & Notify Modal for Pending/Rejected Items */}
      {publishingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Valider et publier la déclaration"
          onClick={() => !publishingBusy && setPublishingItem(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:px-6">
              <div>
                <h3 className="text-base font-bold text-[#111827]">
                  Valider et publier cette déclaration
                </h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  « {publishingItem.itemTitle} » — {publishingItem.eventTitle}
                </p>
              </div>
              <button
                type="button"
                disabled={publishingBusy}
                onClick={() => setPublishingItem(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] text-[#4B5563] hover:border-[#4285F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-4 sm:px-6 space-y-4">
              {publishingItem.reporterEmail && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs text-[#166534]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34A853]" />
                  <span>
                    Un e-mail de confirmation avec le lien direct de l&apos;annonce sera automatiquement envoyé au déclarant (
                    <strong>{publishingItem.reporterEmail}</strong>).
                  </span>
                </div>
              )}

              <RecipientPicker
                directory={directory}
                loading={loadingRecipients}
                enabled={publishNotifyEnabled}
                onEnabledChange={setPublishNotifyEnabled}
                selectedEmails={publishSelectedEmails}
                onSelectedEmailsChange={setPublishSelectedEmails}
                onRefresh={loadRecipients}
              />
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-[#E5E7EB] px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
              <button
                type="button"
                disabled={publishingBusy}
                onClick={() => setPublishingItem(null)}
                className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-bold text-[#374151]"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={publishingBusy}
                onClick={handleConfirmPublish}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#34A853] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2D9147] disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {publishingBusy ? "Publication en cours…" : "Confirmer et publier"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
