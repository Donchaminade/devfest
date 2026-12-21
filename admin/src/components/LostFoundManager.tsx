"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Edit3,
  Image as ImageIcon,
  Mail,
  MapPin,
  PackageSearch,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { AdminEvent } from "@/lib/admin-store";
import { confirmDelete } from "@/lib/swal";

export type LostFoundType = "lost" | "found";
export type LostFoundStatus = "open" | "resolved";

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
  contactNote?: string | null;
  notifiedCount: number;
  createdAt: string;
  updatedAt?: string;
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

  // Form state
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
  const [notifySubscribers, setNotifySubscribers] = useState(true);

  // List filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LostFoundStatus>("all");

  const saveLocalCache = (next: AdminLostFoundItem[]) => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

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
          const list = Array.isArray(json?.data) ? (json.data as AdminLostFoundItem[]) : [];
          setItems(list);
          saveLocalCache(list);
          setLoading(false);
          return;
        }
      } catch {
        // fallback below
      }
    }
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // ignore
    }
    setLoading(false);
  }, [apiUrl]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const resolvedEventTitle = useMemo(() => {
    if (selectedEventSlug === "__custom__") return customEventTitle.trim();
    const match = events.find((e) => e.slug === selectedEventSlug || e.id === selectedEventSlug);
    return match ? match.title : customEventTitle.trim();
  }, [selectedEventSlug, customEventTitle, events]);

  const resetForm = () => {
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
    setNotifySubscribers(true);
  };

  const startEdit = (item: AdminLostFoundItem) => {
    setEditingId(item.id);
    setType(item.type);
    const matchingEv = events.find(
      (e) =>
        (item.eventSlug && (e.slug === item.eventSlug || e.id === item.eventSlug)) ||
        e.title === item.eventTitle
    );
    if (matchingEv) {
      setSelectedEventSlug(matchingEv.slug);
      setCustomEventTitle("");
    } else {
      setSelectedEventSlug("__custom__");
      setCustomEventTitle(item.eventTitle || "");
    }
    setPersonName(item.personName || "");
    setItemTitle(item.itemTitle || "");
    setDescription(item.description || "");
    setLocationHint(item.locationHint || "");
    setContactNote(item.contactNote || "");
    setImages(Array.isArray(item.images) ? item.images : []);
    setManualImageUrl("");
    setNotifySubscribers(false);
  };

  const handleMultiFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    const uploaded: string[] = [];
    try {
      for (const file of Array.from(files)) {
        const url = await onUploadImage(file);
        if (url) uploaded.push(url);
      }
      if (uploaded.length > 0) {
        setImages((prev) => [...prev, ...uploaded]);
        onNotify(`${uploaded.length} photo(s) ajoutée(s).`);
      }
    } catch {
      onNotify("Erreur lors du téléversement d'une photo.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleAddManualUrl = () => {
    const clean = manualImageUrl.trim();
    if (!clean) return;
    setImages((prev) => [...prev, clean]);
    setManualImageUrl("");
  };

  const handleRemoveImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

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
      notifySubscribers,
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
        const saved: AdminLostFoundItem | undefined = json?.data?.item;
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
        if (notifySubscribers && notifyStats) {
          onNotify(
            `Fiche ${isEdit ? "mise à jour" : "publiée"} · ${notifyStats.sent ?? 0}/${notifyStats.total ?? 0} abonné(s) newsletter notifié(s) par email.`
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
          const updated: AdminLostFoundItem | undefined = json?.data?.item;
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
    onNotify(nextStatus === "resolved" ? "Objet marqué comme restitué." : "Objet remis en recherche.");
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
    setItems((prev) => {
      const next = prev.filter((it) => it.id !== item.id);
      saveLocalCache(next);
      return next;
    });
    if (editingId === item.id) resetForm();
    onNotify("Fiche objet supprimée.");
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (statusFilter !== "all" && it.status !== statusFilter) return false;
      if (q) {
        const hay = [
          it.itemTitle,
          it.eventTitle,
          it.personName || "",
          it.description || "",
          it.locationHint || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, statusFilter]);

  const openCount = items.filter((i) => i.status === "open").length;
  const resolvedCount = items.filter((i) => i.status === "resolved").length;

  return (
    <div className="space-y-6">
      {/* Header summary strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
            En recherche
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#EA4335]">{openCount}</p>
          <p className="mt-0.5 text-xs text-[#5F6368]">Affichés en priorité sur /objets-perdus</p>
        </div>
        <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
            Restitués
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#34A853]">{resolvedCount}</p>
          <p className="mt-0.5 text-xs text-[#5F6368]">Objets rendus à leurs propriétaires</p>
        </div>
        <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
            Total publié
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#111827]">{items.length}</p>
          <p className="mt-0.5 text-xs text-[#5F6368]">Synchronisé en direct avec le site public</p>
        </div>
      </div>

      {/* Create / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#DFE4ED] bg-white p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
              <PackageSearch className="h-5 w-5 text-[#EA4335]" />
              {editingId !== null
                ? "Modifier la fiche objet"
                : "Publier un objet perdu ou trouvé"}
            </h2>
            <p className="text-xs text-[#5F6368] mt-0.5">
              Publié immédiatement sur la page publique /objets-perdus avec alerte email newsletter optionnelle.
            </p>
          </div>
          {editingId !== null && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DFE4ED] px-3 py-1.5 text-xs font-semibold text-[#5F6368] hover:text-[#111827]"
            >
              <X className="h-3.5 w-3.5" />
              Annuler la modification
            </button>
          )}
        </div>

        {/* Type toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setType("lost")}
            className={
              "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold border transition-colors " +
              (type === "lost"
                ? "bg-[#EA4335] text-white border-[#EA4335]"
                : "bg-[#F8FAFC] text-[#374151] border-[#DFE4ED] hover:border-[#EA4335]/50")
            }
          >
            <AlertCircle className="h-4 w-4" />
            Objet perdu
          </button>
          <button
            type="button"
            onClick={() => setType("found")}
            className={
              "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold border transition-colors " +
              (type === "found"
                ? "bg-[#34A853] text-white border-[#34A853]"
                : "bg-[#F8FAFC] text-[#374151] border-[#DFE4ED] hover:border-[#34A853]/50")
            }
          >
            <PackageSearch className="h-4 w-4" />
            Objet trouvé / égaré
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          {/* Event select */}
          <div className="sm:col-span-6">
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Événement (X) *
            </label>
            <select
              value={selectedEventSlug}
              onChange={(e) => setSelectedEventSlug(e.target.value)}
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827]"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.slug}>
                  {ev.title}
                </option>
              ))}
              <option value="__custom__">+ Autre événement (saisie libre)</option>
            </select>
            {selectedEventSlug === "__custom__" && (
              <input
                type="text"
                required
                placeholder="Ex: DevFest Lomé 2026"
                value={customEventTitle}
                onChange={(e) => setCustomEventTitle(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-sm text-[#111827]"
              />
            )}
          </div>

          {/* Person name */}
          <div className="sm:col-span-6">
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              {type === "lost"
                ? "Personne concernée (Y)"
                : "Personne / Déclarant (optionnel)"}
            </label>
            <input
              type="text"
              placeholder={
                type === "lost"
                  ? "Ex: Kofi Mensah (laisser vide pour « un participant »)"
                  : "Ex: Équipe accueil GDG Lomé"
              }
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827]"
            />
          </div>

          {/* Item title */}
          <div className="sm:col-span-6">
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Nom de l&apos;objet (Z) *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Chargeur MacBook Pro USB-C 96W, Clés, Badge..."
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827]"
            />
          </div>

          {/* Location hint */}
          <div className="sm:col-span-6">
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Lieu / Précision
            </label>
            <input
              type="text"
              placeholder="Ex: Salle plénière rangée 4, Stand accueil..."
              value={locationHint}
              onChange={(e) => setLocationHint(e.target.value)}
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827]"
            />
          </div>

          {/* Description */}
          <div className="sm:col-span-8">
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Description détaillée
            </label>
            <textarea
              rows={3}
              placeholder="Couleur, signe distinctif, autocollant, marque..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827]"
            />
          </div>

          {/* Contact note */}
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Note de contact / suivi
            </label>
            <textarea
              rows={3}
              placeholder="Ex: Disponible au secrétariat GDG Lomé sur présentation d'une preuve"
              value={contactNote}
              onChange={(e) => setContactNote(e.target.value)}
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#111827]"
            />
          </div>
        </div>

        {/* Multi-image uploader */}
        <div className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                <ImageIcon className="h-4 w-4 text-[#4285F4]" />
                Photos de l&apos;objet ({images.length})
              </p>
              <p className="text-[11px] text-[#5F6368]">
                Ajoutez 1 ou plusieurs photos (JPG, PNG, WebP). Elles apparaîtront sur la page publique et dans l&apos;email newsletter.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#4285F4] px-3.5 py-2 text-xs font-bold text-white hover:opacity-95">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Téléversement..." : "Téléverser des photos"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={uploading || isReadOnly}
                onChange={handleMultiFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex gap-2">
            <input
              type="url"
              placeholder="Ou coller une URL d'image (https://...)"
              value={manualImageUrl}
              onChange={(e) => setManualImageUrl(e.target.value)}
              className="flex-1 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs text-[#111827]"
            />
            <button
              type="button"
              onClick={handleAddManualUrl}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs font-bold text-[#111827] hover:border-[#4285F4]"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter URL
            </button>
          </div>

          {images.length > 0 && (
            <div className="flex flex-wrap gap-3 pt-1">
              {images.map((img, idx) => (
                <div
                  key={`img-${idx}-${img.slice(-12)}`}
                  className="relative h-20 w-24 overflow-hidden rounded-xl border border-[#DFE4ED] bg-white"
                >
                  <img
                    src={resolveImagePreview(img, apiUrl)}
                    alt={`Photo ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    aria-label="Retirer cette photo"
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#111827]/80 text-white hover:bg-[#EA4335]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Newsletter alert checkbox + live message preview */}
        <div className="rounded-xl border border-[#4285F4]/25 bg-[#E8F0FE]/40 p-4 space-y-2.5">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={notifySubscribers}
              onChange={(e) => setNotifySubscribers(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#DFE4ED] text-[#4285F4] focus:ring-[#4285F4]"
            />
            <div>
              <span className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                <Bell className="h-3.5 w-3.5 text-[#4285F4]" />
                Notifier automatiquement les abonnés newsletter par email
              </span>
              <p className="text-[11px] text-[#4B5563] mt-0.5">
                Envoie immédiatement un email aux couleurs GDG Lomé (avec les photos et boutons WhatsApp / fiche publique) à tous les abonnés actifs.
              </p>
            </div>
          </label>

          {notifySubscribers && (
            <div className="rounded-lg border border-[#DFE4ED] bg-white px-3.5 py-2.5 text-xs text-[#374151] leading-relaxed">
              <span className="font-bold text-[#4285F4] uppercase text-[10px] tracking-wider block mb-1">
                Aperçu du message envoyé
              </span>
              {type === "lost" ? (
                <>
                  Lors de l&apos;événement{" "}
                  <strong>{resolvedEventTitle || "Événement X"}</strong>,{" "}
                  <strong>{personName.trim() || "un participant"}</strong> a perdu{" "}
                  <strong>{itemTitle.trim() || "cet objet"}</strong>. Prière de nous envoyer un
                  message si vous l&apos;avez aperçu chez quelqu&apos;un ou si vous-même l&apos;avez
                  pris par erreur.
                </>
              ) : (
                <>
                  Lors de l&apos;événement{" "}
                  <strong>{resolvedEventTitle || "Événement X"}</strong>, un objet égaré a été
                  retrouvé : <strong>{itemTitle.trim() || "cet objet"}</strong>. Si cet objet vous
                  appartient ou si vous reconnaissez son propriétaire, prière de nous contacter
                  rapidement.
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="submit"
            disabled={submitting || isReadOnly}
            className="inline-flex items-center gap-2 rounded-xl bg-[#111827] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1F2937] disabled:opacity-50"
          >
            {submitting ? (
              "Enregistrement..."
            ) : editingId !== null ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Enregistrer les modifications
              </>
            ) : (
              <>
                <Mail className="h-4 w-4" />
                {notifySubscribers
                  ? "Publier & alerter les abonnés"
                  : "Publier sur le site"}
              </>
            )}
          </button>
        </div>
      </form>

      {/* Published items list */}
      <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `Tous (${items.length})` },
                { id: "open", label: `En recherche (${openCount})` },
                { id: "resolved", label: `Restitués (${resolvedCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={
                  "rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors " +
                  (statusFilter === f.id
                    ? "bg-[#4285F4] text-white"
                    : "bg-[#F8FAFC] text-[#5F6368] border border-[#DFE4ED] hover:text-[#111827]")
                }
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher..."
                className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#111827]"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadItems()}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#5F6368] hover:text-[#111827]"
            >
              <RefreshCw className={"h-3.5 w-3.5" + (loading ? " animate-spin" : "")} />
              Actualiser
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-[#5F6368]">Chargement des fiches...</div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFE4ED] py-10 text-center">
            <PackageSearch className="mx-auto h-8 w-8 text-[#94A3B8]" />
            <p className="mt-2 text-sm font-semibold text-[#111827]">Aucune fiche publiée</p>
            <p className="text-xs text-[#5F6368] mt-1">
              Publiez un premier objet perdu ou trouvé via le formulaire ci-dessus.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EEF2F7]">
            {filteredItems.map((item) => {
              const thumb = item.images?.[0]
                ? resolveImagePreview(item.images[0], apiUrl)
                : "";
              const isLost = item.type === "lost";
              const isOpen = item.status === "open";
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] flex items-center justify-center">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={item.itemTitle}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="h-5 w-5 text-[#94A3B8]" />
                      )}
                      {item.images.length > 1 && (
                        <span className="absolute bottom-1 right-1 rounded-md bg-[#111827]/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          +{item.images.length - 1}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={
                            "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold text-white " +
                            (isLost ? "bg-[#EA4335]" : "bg-[#34A853]")
                          }
                        >
                          {isLost ? "Perdu" : "Trouvé"}
                        </span>
                        <span
                          className={
                            "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold border " +
                            (isOpen
                              ? "bg-[#FEF7E0] text-[#B06000] border-[#F9AB00]/40"
                              : "bg-[#E6F4EA] text-[#137333] border-[#34A853]/30")
                          }
                        >
                          {isOpen ? "En recherche" : "Restitué"}
                        </span>
                        <span className="text-[11px] font-semibold text-[#4285F4] truncate">
                          {item.eventTitle}
                        </span>
                      </div>

                      <h3 className="mt-1 text-sm font-bold text-[#111827] truncate">
                        {item.itemTitle}
                      </h3>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5F6368]">
                        {item.personName && <span>Personne : {item.personName}</span>}
                        {item.locationHint && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-[#EA4335]" />
                            {item.locationHint}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[#4285F4] font-semibold">
                          <Mail className="h-3 w-3" />
                          {item.notifiedCount} abonné{item.notifiedCount > 1 ? "s" : ""} notifié
                          {item.notifiedCount > 1 ? "s" : ""}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => void handleToggleStatus(item)}
                      className={
                        "rounded-xl px-3 py-1.5 text-xs font-bold border transition-colors " +
                        (isOpen
                          ? "border-[#34A853]/40 bg-[#E6F4EA] text-[#137333] hover:bg-[#34A853] hover:text-white"
                          : "border-[#F9AB00]/40 bg-[#FEF7E0] text-[#B06000] hover:bg-[#F9AB00] hover:text-white")
                      }
                    >
                      {isOpen ? "Marquer restitué" : "Remettre en recherche"}
                    </button>
                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => startEdit(item)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:border-[#4285F4]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Modifier
                    </button>
                    {canDelete && !isReadOnly && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#FCE8E6] bg-[#FCE8E6]/50 px-2.5 py-1.5 text-xs font-semibold text-[#C5221F] hover:bg-[#EA4335] hover:text-white"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
