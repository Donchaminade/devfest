"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Eye,
  Mail,
  MessageCircle,
  Save,
  X,
  XCircle,
} from "lucide-react";
import {
  AdminCallApplication,
  AdminCallConfig,
  AdminCallType,
  DecisionTemplates,
} from "@/lib/admin-store";
import { DataTableShell } from "./DataTableShell";
import { SponsoringManager, SponsoringValue } from "./SponsoringManager";
import { OnOffRadio, StatusBadge, computeCallStatus } from "./OnOffRadio";

interface CallsManagerProps {
  calls: AdminCallConfig[];
  applications: AdminCallApplication[];
  whatsappCommunityUrl: string;
  decisionTemplates: DecisionTemplates;
  onUpdateWhatsappUrl: (url: string) => void;
  onUpdateCall: (call: AdminCallConfig) => void;
  onUpdateTemplates: (tpl: DecisionTemplates) => void;
  onDecideApplication: (app: AdminCallApplication, decision: "accepted" | "rejected") => void | Promise<boolean | void>;
  sponsoring: SponsoringValue;
  onUpdateSponsoring: (value: SponsoringValue) => void;
}

const CALL_LABELS: Record<AdminCallType, string> = {
  partenariat: "Partenariat",
  benevoles: "Call for Bénévoles",
  speakers: "Call for Speakers",
  medias: "Call for Médias",
  "community-partners": "Community Partners",
};

const PAGE_SIZE = 6;

function safeHttpHref(raw?: string): string {
  const val = (raw || "").trim();
  if (!val) return "";
  return /^https?:\/\//i.test(val) ? val : "";
}

function extractAppSocials(app: AdminCallApplication): { label: string; href: string }[] {
  const linkedin = safeHttpHref(app.linkedinUrl || app.socials?.linkedin);
  const x = safeHttpHref(app.xUrl || app.socials?.x);
  const instagram = safeHttpHref(app.instagramUrl || app.socials?.instagram);
  const github = safeHttpHref(app.githubUrl || app.socials?.github);
  return [
    ...(linkedin ? [{ label: "LinkedIn", href: linkedin }] : []),
    ...(x ? [{ label: "X", href: x }] : []),
    ...(instagram ? [{ label: "Instagram", href: instagram }] : []),
    ...(github ? [{ label: "GitHub", href: github }] : []),
  ];
}

export function CallsManager({
  calls,
  applications,
  whatsappCommunityUrl,
  decisionTemplates,
  onUpdateWhatsappUrl,
  onUpdateCall,
  onUpdateTemplates,
  onDecideApplication,
  sponsoring,
  onUpdateSponsoring,
}: CallsManagerProps) {
  const [waDraft, setWaDraft] = useState(whatsappCommunityUrl);
  const [tplDraft, setTplDraft] = useState(decisionTemplates);
  const [showTemplates, setShowTemplates] = useState(false);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [selectedApp, setSelectedApp] = useState<AdminCallApplication | null>(null);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((a) => {
      if (typeFilter !== "all" && a.callType !== typeFilter) return false;
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.organization.toLowerCase().includes(q) ||
        a.roleOrTitle.toLowerCase().includes(q)
      );
    });
  }, [applications, search, typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredApps.length / PAGE_SIZE));
  const paginatedApps = filteredApps.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const statusBadge = (s: AdminCallApplication["status"]) => {
    if (s === "accepted")
      return <span className="rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-bold text-[#137333]">Retenu</span>;
    if (s === "rejected")
      return <span className="rounded-full bg-[#FCE8E6] px-2.5 py-0.5 text-[11px] font-bold text-[#C5221F]">Recalé</span>;
    return <span className="rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-bold text-[#B06000]">En attente</span>;
  };

  return (
    <div className="space-y-6">
      {/* Top Bar: WhatsApp Community URL + Email Templates Toggle */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-[#DFE4ED] bg-white p-4 flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#161519] mb-1.5">
              <MessageCircle className="h-4 w-4 text-[#34A853]" />
              Lien de la Communauté WhatsApp (affiché sur /nous-rejoindre)
            </label>
            <input
              type="url"
              value={waDraft}
              onChange={(e) => setWaDraft(e.target.value)}
              placeholder="https://chat.whatsapp.com/..."
              className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] outline-none focus:border-[#34A853]"
            />
          </div>
          <button
            type="button"
            onClick={() => onUpdateWhatsappUrl(waDraft.trim())}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#34A853] px-4 py-2 text-xs font-bold text-white hover:bg-[#2a8f46]"
          >
            <Save className="h-3.5 w-3.5" />
            Enregistrer le lien
          </button>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-[#DFE4ED] bg-white p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#161519]">Emails auto Retenu / Recalé</p>
            <p className="text-[11px] text-[#5F6368]">Modèles envoyés en 1 clic</p>
          </div>
          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            className="adm-btn-soft inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#161519] "
          >
            <Mail className="h-3.5 w-3.5 text-[#4285F4]" />
            {showTemplates ? "Masquer" : "Modèles"}
          </button>
        </div>
      </div>

      {/* Editable Retenu / Recale Email Templates */}
      {showTemplates && (
        <div className="rounded-2xl border border-[#DFE4ED] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#161519]">
                Modèles d&apos;emails automatiques (Retenu / Recalé)
              </h3>
              <p className="text-xs text-[#5F6368]">
                Variables disponibles : <code>{"{{full_name}}"}</code>, <code>{"{{call_title}}"}</code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateTemplates(tplDraft)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-bold text-white hover:bg-[#2b6ee0]"
            >
              <Save className="h-3.5 w-3.5" />
              Sauvegarder modèles
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#E6F4EA] bg-[#E6F4EA]/30 p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#137333]">Modèle RETENU</p>
              <input
                type="text"
                value={tplDraft.acceptedSubject}
                onChange={(e) => setTplDraft({ ...tplDraft, acceptedSubject: e.target.value })}
                className="w-full rounded-lg border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs"
                placeholder="Objet email retenu"
              />
              <textarea
                rows={4}
                value={tplDraft.acceptedBody}
                onChange={(e) => setTplDraft({ ...tplDraft, acceptedBody: e.target.value })}
                className="w-full rounded-lg border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs"
              />
            </div>

            <div className="rounded-xl border border-[#FCE8E6] bg-[#FCE8E6]/30 p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#C5221F]">Modèle RECALÉ</p>
              <input
                type="text"
                value={tplDraft.rejectedSubject}
                onChange={(e) => setTplDraft({ ...tplDraft, rejectedSubject: e.target.value })}
                className="w-full rounded-lg border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs"
                placeholder="Objet email recalé"
              />
              <textarea
                rows={4}
                value={tplDraft.rejectedBody}
                onChange={(e) => setTplDraft({ ...tplDraft, rejectedBody: e.target.value })}
                className="w-full rounded-lg border border-[#DFE4ED] bg-white px-3 py-1.5 text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* Dossier de Sponsoring & Grille Tarifaire */}
      <SponsoringManager value={sponsoring} onSave={onUpdateSponsoring} />

      {/* 5 Call Config Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {calls.map((c) => (
          <div
            key={c.type}
            className="rounded-2xl border border-[#DFE4ED] bg-white p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className="inline-block h-1.5 w-8 rounded-full mb-1.5"
                  style={{ backgroundColor: c.accentColor }}
                />
                <h3 className="text-sm font-bold text-[#161519]">{c.title}</h3>
              </div>
            </div>

            <OnOffRadio
              name={"call-active-" + c.type}
              value={c.active}
              onChange={(next) => onUpdateCall({ ...c, active: next })}
              onLabel="ON · Ouvert"
              offLabel="OFF · Fermé"
              ariaLabel={"Activation de " + c.title}
            />

            {(() => {
              const st = computeCallStatus(c);
              return (
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    variant={
                      st.state === "open"
                        ? "positive"
                        : st.state === "upcoming"
                        ? "warning"
                        : "negative"
                    }
                  >
                    Statut actuel : {st.label}
                  </StatusBadge>
                  {st.detail && <span className="text-[11px] text-[#5F6368]">({st.detail})</span>}
                </div>
              );
            })()}

            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5F6368] mb-1">
                  Début
                </label>
                <input
                  type="datetime-local"
                  value={c.startsAt}
                  onChange={(e) => onUpdateCall({ ...c, startsAt: e.target.value })}
                  className="w-full rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2 py-1.5 text-[11px]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5F6368] mb-1">
                  Fin
                </label>
                <input
                  type="datetime-local"
                  value={c.endsAt}
                  onChange={(e) => onUpdateCall({ ...c, endsAt: e.target.value })}
                  className="w-full rounded-lg border border-[#DFE4ED] bg-[#F8FAFC] px-2 py-1.5 text-[11px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#5F6368] mb-1">
                Message si fermé
              </label>
              <textarea
                rows={2}
                value={c.closedNotice}
                onChange={(e) => onUpdateCall({ ...c, closedNotice: e.target.value })}
                className="w-full resize-none rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-medium leading-relaxed text-[#991B1B] disabled:opacity-100 focus:border-[#EA4335] focus:outline-none"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Candidatures Paginated Searchable Table */}
      <DataTableShell
        title="Candidatures reçues"
        count={filteredApps.length}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Rechercher nom, email, organisation..."
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        filters={
          <>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#161519]"
            >
              <option value="all">Tous les Calls</option>
              {Object.entries(CALL_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#161519]"
            >
              <option value="all">Tous les statuts</option>
              <option value="pending">En attente</option>
              <option value="accepted">Retenu</option>
              <option value="rejected">Recalé</option>
            </select>
          </>
        }
      >
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#DFE4ED] bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-[#5F6368]">
            <tr>
              <th className="px-4 py-3 font-bold">Candidat</th>
              <th className="px-4 py-3 font-bold">Call</th>
              <th className="px-4 py-3 font-bold">Rôle / Proposition</th>
              <th className="px-4 py-3 font-bold">Statut</th>
              <th className="px-4 py-3 font-bold text-right">Actions rapides</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DFE4ED]">
            {paginatedApps.map((app) => (
              <tr key={app.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3">
                  <p className="font-bold text-[#161519]">{app.fullName}</p>
                  <p className="text-[11px] text-[#5F6368]">
                    {app.email} · {app.organization || "Indépendant"}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1A56DB]">
                    {CALL_LABELS[app.callType]}
                  </span>
                </td>
                <td className="px-4 py-3 max-w-xs">
                  <p className="font-medium text-[#161519] line-clamp-1">{app.roleOrTitle}</p>
                  <p className="text-[11px] text-[#5F6368]">{app.createdAt}</p>
                  {extractAppSocials(app).length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {extractAppSocials(app).map((s) => (
                        <a
                          key={s.label}
                          href={s.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-[#DFE4ED] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1A56DB] hover:border-[#4285F4]"
                        >
                          {s.label}
                        </a>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">{statusBadge(app.status)}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedApp(app)}
                    className="adm-btn-soft inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#161519] "
                  >
                    <Eye className="h-3 w-3" />
                    Détails
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecideApplication(app, "accepted")}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#34A853] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#2a8f46]"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Retenir
                  </button>
                  <button
                    type="button"
                    disabled={app.status === "rejected"}
                    onClick={() => onDecideApplication(app, "rejected")}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#EA4335] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#d33426] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <XCircle className="h-3 w-3" />
                    Refuser
                  </button>
                </td>
              </tr>
            ))}
            {paginatedApps.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#5F6368]">
                  Aucune candidature trouvée.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </DataTableShell>

      {/* Application Detail Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-bold text-[#1A56DB]">
                  {CALL_LABELS[selectedApp.callType]}
                </span>
                <h3 className="mt-2 text-lg font-bold text-[#161519]">{selectedApp.fullName}</h3>
                <p className="text-xs text-[#5F6368]">
                  {selectedApp.email} · {selectedApp.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="rounded-lg p-1.5 text-[#5F6368] hover:bg-[#F1F3F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#DFE4ED] p-4 space-y-2 text-xs">
              <p><strong>Organisation :</strong> {selectedApp.organization || "—"}</p>
              <p><strong>Proposition / Rôle :</strong> {selectedApp.roleOrTitle}</p>
              {extractAppSocials(selectedApp).length > 0 && (
                <div className="pt-2 border-t border-[#DFE4ED] space-y-1.5">
                  <p className="font-bold text-[#161519]">Réseaux sociaux du candidat :</p>
                  <div className="flex flex-wrap gap-1.5">
                    {extractAppSocials(selectedApp).map((s) => (
                      <a
                        key={s.label}
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-[#4285F4]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1A56DB] hover:bg-[#E8F0FE]"
                      >
                        {s.label} ↗
                      </a>
                    ))}
                  </div>
                </div>
              )}
              {selectedApp.extra &&
                Object.entries(selectedApp.extra)
                  .filter(
                    ([k]) =>
                      ![
                        "linkedinUrl",
                        "linkedin_url",
                        "linkedin",
                        "xUrl",
                        "x_url",
                        "x",
                        "twitterUrl",
                        "twitter_url",
                        "twitter",
                        "instagramUrl",
                        "instagram_url",
                        "instagram",
                        "githubUrl",
                        "github_url",
                        "github",
                      ].includes(k)
                  )
                  .map(([k, v]) => (
                  <p key={k}><strong>{k} :</strong> {v}</p>
                ))}
              {selectedApp.links && (
                <p>
                  <strong>Lien :</strong>{" "}
                  <a href={selectedApp.links} target="_blank" rel="noopener noreferrer" className="text-[#4285F4] underline">
                    {selectedApp.links}
                  </a>
                </p>
              )}
              <div className="pt-2 border-t border-[#DFE4ED]">
                <p className="font-bold mb-1">Détails & Motivation :</p>
                <p className="leading-relaxed text-[#161519]">{selectedApp.details}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div>{statusBadge(selectedApp.status)}</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={selectedApp.status === "rejected"}
                  onClick={async () => {
                    const ok = await onDecideApplication(selectedApp, "rejected");
                    if (ok !== false) setSelectedApp({ ...selectedApp, status: "rejected" });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA4335] px-4 py-2 text-xs font-bold text-white hover:bg-[#d33426] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Refuser &amp; remercier
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDecideApplication(selectedApp, "accepted");
                    setSelectedApp({ ...selectedApp, status: "accepted" });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#34A853] px-4 py-2 text-xs font-bold text-white hover:bg-[#2a8f46]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Retenir &amp; notifier
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
