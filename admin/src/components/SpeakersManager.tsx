"use client";

import React, { useMemo, useState } from "react";
import { Clock, Edit3, Mic, Plus, Trash2, Upload } from "lucide-react";
import { AdminEvent, AdminSpeaker } from "@/lib/admin-store";
import { DataTableShell } from "./DataTableShell";

interface SpeakersManagerProps {
  speakers: AdminSpeaker[];
  events: AdminEvent[];
  onSaveSpeaker: (speaker: AdminSpeaker) => void;
  onDeleteSpeaker: (id: string) => void;
  onUploadImage: (file: File) => Promise<string>;
}

const PAGE_SIZE = 6;

export function SpeakersManager({
  speakers,
  events,
  onSaveSpeaker,
  onDeleteSpeaker,
  onUploadImage,
}: SpeakersManagerProps) {
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    eventId: events[0]?.id || "",
    name: "",
    role: "",
    company: "",
    topic: "",
    timeSlot: "10:00 - 10:45",
    bio: "",
    photo: "",
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return speakers.filter((s) => {
      if (eventFilter !== "all" && s.eventId !== eventFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.topic.toLowerCase().includes(q) ||
        s.company.toLowerCase().includes(q)
      );
    });
  }, [speakers, search, eventFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      eventId: events[0]?.id || "",
      name: "",
      role: "",
      company: "",
      topic: "",
      timeSlot: "10:00 - 10:45",
      bio: "",
      photo: "",
    });
  };

  const startEdit = (s: AdminSpeaker) => {
    setEditingId(s.id);
    setForm({
      eventId: s.eventId,
      name: s.name,
      role: s.role,
      company: s.company,
      topic: s.topic,
      timeSlot: s.timeSlot,
      bio: s.bio,
      photo: s.photo,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.eventId) return;
    onSaveSpeaker({
      id: editingId || "spk-" + Date.now(),
      eventId: form.eventId,
      name: form.name.trim(),
      role: form.role.trim() || "Speaker GDG Lomé",
      company: form.company.trim(),
      topic: form.topic.trim(),
      timeSlot: form.timeSlot.trim(),
      bio: form.bio.trim(),
      photo: form.photo.trim(),
    });
    resetForm();
  };

  const getEventTitle = (id: string) =>
    events.find((e) => e.id === id)?.title || "Événement inconnu";

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF7E0] text-[#B06000]">
              <Mic className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#161519]">
                {editingId ? "Modifier le speaker" : "Ajouter un speaker à un événement"}
              </h2>
              <p className="text-xs text-[#5F6368]">
                Chaque speaker est rattaché à un événement précis de l&apos;Agenda.
              </p>
            </div>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-[#DFE4ED] px-3 py-1 text-xs font-semibold text-[#5F6368] hover:text-[#161519]"
            >
              Annuler
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Événement lié *
            </label>
            <select
              required
              value={form.eventId}
              onChange={(e) => setForm({ ...form, eventId: e.target.value })}
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4]"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.date})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Nom complet *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex. Dr. Akossiwa Agbeko"
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Rôle / Titre
            </label>
            <input
              type="text"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              placeholder="Ex. ML Engineer / GDE"
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Entreprise / Communauté
            </label>
            <input
              type="text"
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
              placeholder="Ex. AI Lab Lomé"
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Titre du talk / atelier *
            </label>
            <input
              type="text"
              required
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              placeholder="Ex. Agents Gemini en production"
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Créneau horaire
            </label>
            <input
              type="text"
              value={form.timeSlot}
              onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
              placeholder="Ex. 10:30 - 11:15"
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4]"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Bio courte
            </label>
            <textarea
              rows={2}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Parcours et domaines d'expertise..."
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5F6368] mb-1">
              Photo (URL ou upload)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={form.photo}
                onChange={(e) => setForm({ ...form, photo: e.target.value })}
                placeholder="https://..."
                className="flex-1 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#4285F4]"
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs font-semibold text-[#161519] hover:border-[#4285F4]">
                <Upload className="h-3.5 w-3.5 text-[#4285F4]" />
                Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const url = await onUploadImage(f);
                      setForm((prev) => ({ ...prev, photo: url }));
                    }
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0]"
        >
          <Plus className="h-3.5 w-3.5" />
          {editingId ? "Mettre à jour le speaker" : "Enregistrer le speaker"}
        </button>
      </form>

      <DataTableShell
        title="Speakers par événement"
        count={filtered.length}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Rechercher un speaker, talk..."
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        filters={
          <select
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#161519] outline-none focus:border-[#4285F4]"
          >
            <option value="all">Tous les événements</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        }
      >
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#DFE4ED] bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-[#5F6368]">
            <tr>
              <th className="px-4 py-3 font-bold">Speaker</th>
              <th className="px-4 py-3 font-bold">Événement</th>
              <th className="px-4 py-3 font-bold">Sujet / Talk</th>
              <th className="px-4 py-3 font-bold">Créneau</th>
              <th className="px-4 py-3 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DFE4ED]">
            {paginated.map((s) => (
              <tr key={s.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    {s.photo ? (
                      <img
                        src={s.photo}
                        alt={s.name}
                        className="h-9 w-9 rounded-full object-cover border border-[#DFE4ED]"
                      />
                    ) : (
                      <div className="h-9 w-9 rounded-full bg-[#4285F4] text-white font-bold flex items-center justify-center">
                        {s.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-[#161519]">{s.name}</p>
                      <p className="text-[11px] text-[#5F6368]">
                        {s.role}
                        {s.company ? " · " + s.company : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1A56DB]">
                    {getEventTitle(s.eventId)}
                  </span>
                </td>
                <td className="px-4 py-3 max-w-xs">
                  <p className="font-medium text-[#161519] line-clamp-2">{s.topic}</p>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-[#5F6368]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-[#F9AB00]" />
                    {s.timeSlot || "—"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => startEdit(s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#161519] hover:border-[#4285F4] mr-1.5"
                  >
                    <Edit3 className="h-3 w-3" />
                    Éditer
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSpeaker(s.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#FCE8E6] bg-[#FCE8E6]/60 px-2.5 py-1 text-[11px] font-semibold text-[#C5221F] hover:bg-[#FCE8E6]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </td>
              </tr>
            ))}
            {paginated.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#5F6368]">
                  Aucun speaker trouvé pour ces critères.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </DataTableShell>
    </div>
  );
}
