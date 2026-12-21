"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from "lucide-react";
import { API_URL } from "@/lib/admin-store";
import { AdminUserProfile, normalizeAdminUser } from "@/lib/rbac";
import { setAlertBlocked } from "@/lib/swal";

interface ChangePasswordDialogProps {
  open: boolean;
  /** true : première connexion avec mot de passe temporaire, la fenêtre ne peut pas être fermée. */
  forced: boolean;
  userEmail: string;
  onClose: () => void;
  onChanged: (user: AdminUserProfile | null) => void;
  onLogout: () => void;
  onUnauthorized: () => void;
}

export function ChangePasswordDialog({
  open,
  forced,
  userEmail,
  onClose,
  onChanged,
  onLogout,
  onUnauthorized,
}: ChangePasswordDialogProps) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrent("");
      setNext("");
      setConfirm("");
      setShow(false);
      setError("");
      setDone(false);
    }
  }, [open]);

  useEffect(() => {
    setAlertBlocked(open && forced);
    return () => setAlertBlocked(false);
  }, [open, forced]);

  useEffect(() => {
    if (!open || forced) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, forced, onClose]);

  if (!open) return null;

  const rules = [
    { ok: next.length >= 8, label: "Au moins 8 caractères" },
    { ok: next.length > 0 && next !== current, label: "Différent du mot de passe actuel" },
    { ok: confirm.length > 0 && next === confirm, label: "Les deux saisies sont identiques" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!current) {
      setError(forced ? "Saisissez le mot de passe temporaire reçu par e-mail." : "Saisissez votre mot de passe actuel.");
      return;
    }
    if (next.length < 8) {
      setError("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (next !== confirm) {
      setError("La confirmation ne correspond pas au nouveau mot de passe.");
      return;
    }
    if (next === current) {
      setError("Le nouveau mot de passe doit être différent du mot de passe actuel.");
      return;
    }

    setSaving(true);
    try {
      if (!API_URL) {
        await new Promise((r) => setTimeout(r, 400));
        setDone(true);
        onChanged(null);
        return;
      }
      const token = localStorage.getItem("gdg-admin-token") || "";
      const res = await fetch(API_URL + "/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ current_password: current, new_password: next }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(
          res.status === 404
            ? "Le changement de mot de passe n'est pas encore disponible sur le serveur."
            : json?.error || "Le changement de mot de passe a échoué."
        );
        return;
      }
      setDone(true);
      onChanged(json?.data?.user ? normalizeAdminUser(json.data.user) : null);
    } catch {
      setError("Erreur réseau lors du changement de mot de passe.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-[#DFE4ED] bg-white pl-9 pr-10 py-2.5 text-sm text-[#111827] outline-none focus:border-[#4285F4]";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#111318]/50 px-4 py-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
      onMouseDown={(e) => {
        if (!forced && !done && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[440px] rounded-2xl bg-white border border-[#DFE4ED] shadow-lg my-auto">
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-5 sm:pt-6">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl " +
                (done ? "bg-[#E6F4EA] text-[#1E8E3E]" : forced ? "bg-[#FEF7E0] text-[#B06000]" : "bg-[#E8F0FE] text-[#4285F4]")
              }
            >
              {done ? <CheckCircle2 className="h-5 w-5" /> : forced ? <AlertTriangle className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <h2 id="change-password-title" className="text-base font-bold text-[#111827]">
                {done ? "Mot de passe modifié" : forced ? "Modifiez votre mot de passe" : "Changer mon mot de passe"}
              </h2>
              <p className="text-xs text-[#5F6368] mt-0.5 truncate">{userEmail}</p>
            </div>
          </div>
          {!forced && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5F6368] hover:bg-[#F5F7FD] hover:text-[#111827]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {done ? (
          <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-4 space-y-4">
            <p className="text-sm text-[#3C4043]">
              Votre nouveau mot de passe est enregistré. Utilisez-le lors de vos prochaines connexions.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2B6EE0]"
              >
                Continuer
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="px-5 sm:px-6 pb-5 sm:pb-6 pt-4 space-y-4" autoComplete="off">
            {forced && (
              <div className="rounded-xl border border-[#F9AB00]/50 bg-[#FEF7E0] px-3.5 py-3 text-xs leading-relaxed text-[#5F4300]">
                <strong>Attention :</strong> vous êtes connecté avec un mot de passe temporaire. Pour la sécurité de
                votre compte, modifiez-le maintenant avant d&apos;accéder à la console.
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-3.5 py-2.5 text-xs font-semibold text-[#C5221F]">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="cp-current" className="block text-xs font-semibold text-[#111827]">
                {forced ? "Mot de passe temporaire (reçu par e-mail)" : "Mot de passe actuel"}
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5F6368]" />
                <input
                  id="cp-current"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  className={inputClass}
                  autoFocus
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cp-new" className="block text-xs font-semibold text-[#111827]">
                Nouveau mot de passe
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5F6368]" />
                <input
                  id="cp-new"
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? "Masquer les mots de passe" : "Afficher les mots de passe"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg text-[#5F6368] hover:bg-[#F5F7FD] hover:text-[#111827]"
                >
                  {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cp-confirm" className="block text-xs font-semibold text-[#111827]">
                Confirmer le nouveau mot de passe
              </label>
              <div className="relative">
                <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5F6368]" />
                <input
                  id="cp-confirm"
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <ul className="space-y-1">
              {rules.map((r) => (
                <li key={r.label} className={"flex items-center gap-1.5 text-[11px] " + (r.ok ? "text-[#1E8E3E]" : "text-[#5F6368]")}>
                  <span
                    className={
                      "flex h-3.5 w-3.5 items-center justify-center rounded-full border " +
                      (r.ok ? "border-[#1E8E3E] bg-[#E6F4EA]" : "border-[#DFE4ED]")
                    }
                  >
                    {r.ok && <Check className="h-2.5 w-2.5" />}
                  </span>
                  {r.label}
                </li>
              ))}
            </ul>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
              {forced ? (
                <button
                  type="button"
                  onClick={onLogout}
                  className="text-xs font-semibold text-[#5F6368] hover:text-[#111827] hover:underline text-left"
                >
                  Se déconnecter
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-[#DFE4ED] px-4 py-2 text-xs font-semibold text-[#5F6368] hover:bg-[#F5F7FD] hover:text-[#111827]"
                >
                  Annuler
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2B6EE0] disabled:opacity-60"
              >
                {saving ? "Enregistrement…" : "Enregistrer le nouveau mot de passe"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
