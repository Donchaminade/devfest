"use client";

import Swal, { type SweetAlertIcon } from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";

/**
 * Modales SweetAlert2 de la Console GDG Lomé.
 * Remplace les boîtes de dialogue natives du navigateur (confirmation, alerte, saisie).
 * Palette admin : surface blanche, bordure fine #E5E7EB, bleu #4285F4, rouge #EA4335.
 */

const STYLE_ID = "gdg-swal-styles";

function ensureStyles() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
.gdg-swal-container { background: rgba(17, 19, 24, 0.38) !important; padding: 16px !important; }
.gdg-swal-popup {
  width: min(420px, calc(100vw - 32px)) !important;
  max-width: calc(100vw - 32px) !important;
  padding: 28px 24px 22px !important;
  border: 1px solid #E5E7EB !important;
  border-radius: 20px !important;
  background: #FFFFFF !important;
  box-shadow: 0 20px 48px -16px rgba(17, 24, 39, 0.22), 0 2px 6px rgba(17, 24, 39, 0.06) !important;
  font-family: var(--font-barlow), ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif !important;
  color: #111827 !important;
}
.gdg-swal-title {
  padding: 0 !important;
  margin: 0 0 8px !important;
  font-size: 19px !important;
  font-weight: 700 !important;
  line-height: 1.3 !important;
  letter-spacing: -0.01em !important;
  color: #111827 !important;
}
.gdg-swal-text {
  padding: 0 !important;
  margin: 0 !important;
  font-size: 14.5px !important;
  line-height: 1.55 !important;
  color: #4B5563 !important;
  overflow-wrap: anywhere;
}
.gdg-swal-icon { margin: 4px auto 18px !important; transform: scale(0.86); }
.gdg-swal-actions {
  margin: 22px 0 0 !important;
  gap: 10px !important;
  width: 100% !important;
}
.gdg-swal-btn {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  min-height: 42px !important;
  padding: 0 18px !important;
  border-radius: 12px !important;
  border: 1px solid transparent !important;
  font-family: inherit !important;
  font-size: 14px !important;
  font-weight: 600 !important;
  line-height: 1.2 !important;
  cursor: pointer !important;
  white-space: nowrap !important;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease !important;
  outline: none !important;
}
.gdg-swal-btn:focus-visible { box-shadow: 0 0 0 3px rgba(66, 133, 244, 0.28) !important; }
.gdg-swal-btn-cancel { background: #FFFFFF !important; border-color: #E5E7EB !important; color: #374151 !important; }
.gdg-swal-btn-cancel:hover { background: #F6F8FB !important; border-color: #D1D5DB !important; }
.gdg-swal-btn-cancel:focus-visible { box-shadow: 0 0 0 3px rgba(17, 24, 39, 0.12) !important; }
.gdg-swal-btn-primary { background: #4285F4 !important; color: #FFFFFF !important; }
.gdg-swal-btn-primary:hover { background: #3367D6 !important; }
.gdg-swal-btn-danger { background: #EA4335 !important; color: #FFFFFF !important; }
.gdg-swal-btn-danger:hover { background: #D33426 !important; }
.gdg-swal-btn-danger:focus-visible { box-shadow: 0 0 0 3px rgba(234, 67, 53, 0.28) !important; }
@keyframes gdg-swal-in { from { opacity: 0; transform: translateY(6px) scale(0.98); } to { opacity: 1; transform: none; } }
@keyframes gdg-swal-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateY(4px) scale(0.98); } }
.gdg-swal-in { animation: gdg-swal-in 0.18s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
.gdg-swal-out { animation: gdg-swal-out 0.12s ease-in both; }
@media (max-width: 480px) {
  .gdg-swal-popup { padding: 24px 18px 18px !important; border-radius: 18px !important; }
  .gdg-swal-title { font-size: 17.5px !important; }
  .gdg-swal-actions { flex-direction: column-reverse !important; }
  .gdg-swal-actions .gdg-swal-btn { width: 100% !important; margin: 0 !important; }
}
@media (prefers-reduced-motion: reduce) {
  .gdg-swal-in, .gdg-swal-out { animation-duration: 0.01s !important; }
}
`;
  document.head.appendChild(style);
}

const baseClasses = {
  container: "gdg-swal-container",
  popup: "gdg-swal-popup",
  title: "gdg-swal-title",
  htmlContainer: "gdg-swal-text",
  icon: "gdg-swal-icon",
  actions: "gdg-swal-actions",
};

const base = {
  buttonsStyling: false,
  reverseButtons: true,
  heightAuto: false,
  showClass: { popup: "gdg-swal-in", backdrop: "swal2-backdrop-show" },
  hideClass: { popup: "gdg-swal-out", backdrop: "swal2-backdrop-hide" },
};

export interface ConfirmOptions {
  title: string;
  text?: string;
  confirmText?: string;
  cancelText?: string;
  icon?: SweetAlertIcon;
  /** Action destructive : bouton rouge + focus sur « Annuler ». */
  danger?: boolean;
}

/** Confirmation générique. Renvoie true si l'utilisateur confirme. */
export async function confirmAction(options: ConfirmOptions): Promise<boolean> {
  if (typeof window === "undefined") return false;
  ensureStyles();
  const danger = options.danger === true;
  const result = await Swal.fire({
    ...base,
    title: options.title,
    text: options.text,
    icon: options.icon ?? (danger ? "warning" : "question"),
    showCancelButton: true,
    confirmButtonText: options.confirmText ?? "Confirmer",
    cancelButtonText: options.cancelText ?? "Annuler",
    focusCancel: danger,
    focusConfirm: !danger,
    customClass: {
      ...baseClasses,
      confirmButton: "gdg-swal-btn " + (danger ? "gdg-swal-btn-danger" : "gdg-swal-btn-primary"),
      cancelButton: "gdg-swal-btn gdg-swal-btn-cancel",
    },
  });
  return result.isConfirmed;
}

export interface ConfirmDeleteOptions {
  /** Nom de l'élément, affiché entre guillemets (ex. « cham »). */
  itemName?: string;
  /** Libellé de ce qui est supprimé (ex. « le compte administrateur »). */
  subject?: string;
  title?: string;
  text?: string;
  confirmText?: string;
}

/** Confirmation de suppression définitive (rouge, focus sur « Annuler »). */
export async function confirmDelete(options: ConfirmDeleteOptions = {}): Promise<boolean> {
  const subject = options.subject ?? "cet élément";
  const name = options.itemName ? ` « ${options.itemName} »` : "";
  return confirmAction({
    title: options.title ?? "Supprimer définitivement ?",
    text:
      options.text ??
      `Vous êtes sur le point de supprimer ${subject}${name}. Cette action est irréversible.`,
    confirmText: options.confirmText ?? "Supprimer définitivement",
    icon: "warning",
    danger: true,
  });
}

export interface AlertOptions {
  title: string;
  text?: string;
  icon?: SweetAlertIcon;
  confirmText?: string;
}

/** Alerte simple (remplace la boîte native). */
export async function showAlert(options: AlertOptions | string): Promise<void> {
  if (typeof window === "undefined") return;
  ensureStyles();
  const opts: AlertOptions = typeof options === "string" ? { title: options } : options;
  await Swal.fire({
    ...base,
    title: opts.title,
    text: opts.text,
    icon: opts.icon ?? "info",
    showCancelButton: false,
    confirmButtonText: opts.confirmText ?? "OK",
    customClass: { ...baseClasses, confirmButton: "gdg-swal-btn gdg-swal-btn-primary" },
  });
}

export interface PromptTextOptions {
  title: string;
  text?: string;
  inputLabel?: string;
  placeholder?: string;
  confirmText?: string;
  cancelText?: string;
  requiredMessage?: string;
  danger?: boolean;
}

/** Saisie de texte obligatoire (textarea) avec SweetAlert2. Renvoie la chaîne saisie ou null si annulé. */
export async function promptText(options: PromptTextOptions): Promise<string | null> {
  if (typeof window === "undefined") return null;
  ensureStyles();
  const danger = options.danger === true;
  const result = await Swal.fire({
    ...base,
    title: options.title,
    text: options.text,
    input: "textarea",
    inputLabel: options.inputLabel,
    inputPlaceholder: options.placeholder ?? "",
    inputAttributes: {
      rows: "4",
      style:
        "width:100%;margin:8px 0 0;padding:10px 12px;border:1px solid #D1D5DB;border-radius:12px;font-size:14px;font-family:inherit;color:#111827;resize:vertical;box-sizing:border-box;",
    },
    showCancelButton: true,
    confirmButtonText: options.confirmText ?? "Confirmer",
    cancelButtonText: options.cancelText ?? "Annuler",
    focusCancel: false,
    inputValidator: (value) => {
      if (!value || !value.trim()) {
        return options.requiredMessage ?? "Ce champ est obligatoire.";
      }
      return null;
    },
    customClass: {
      ...baseClasses,
      confirmButton: "gdg-swal-btn " + (danger ? "gdg-swal-btn-danger" : "gdg-swal-btn-primary"),
      cancelButton: "gdg-swal-btn gdg-swal-btn-cancel",
    },
  });
  if (!result.isConfirmed) return null;
  return String(result.value ?? "").trim();
}

export interface ConfirmRejectionOptions {
  /** Nom du candidat, affiché dans le texte. */
  candidateName?: string;
  /** Adresse email du candidat, à qui l'email de remerciement sera envoyé. */
  candidateEmail?: string;
  /** Libellé de l'appel (ex. « Call for Speakers »). */
  callLabel?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Confirmation de refus d'une candidature (Calls) avec message personnalisé optionnel.
 * Renvoie { confirmed: false } si annulé, sinon { confirmed: true, note } (note éventuellement vide).
 */
export async function confirmRejectionEmail(
  options: ConfirmRejectionOptions = {}
): Promise<{ confirmed: boolean; note: string }> {
  if (typeof window === "undefined") return { confirmed: false, note: "" };
  ensureStyles();
  const name = options.candidateName ? escapeHtml(options.candidateName) : "ce candidat";
  const email = options.candidateEmail
    ? ` (<strong>${escapeHtml(options.candidateEmail)}</strong>)`
    : "";
  const call = options.callLabel ? ` pour ${escapeHtml(options.callLabel)}` : "";
  const result = await Swal.fire({
    ...base,
    title: "Refuser cette candidature ?",
    html:
      `<p style="margin:0 0 12px;">La candidature de <strong>${name}</strong>${call} sera marquée comme refusée.</p>` +
      `<p style="margin:0 0 16px;">Un email de remerciement chaleureux sera envoyé automatiquement à ${name}${email}. Ce message l'invite à rester dans la communauté GDG Lomé.</p>` +
      `<label for="gdg-reject-note" style="display:block;text-align:left;font-size:13px;font-weight:600;color:#374151;margin:0 0 6px;">Message personnalisé (optionnel)</label>` +
      `<textarea id="gdg-reject-note" rows="3" maxlength="2000" placeholder="Ajoutez un mot personnel qui sera inclus dans l'email…" style="display:block;width:100%;margin:0;padding:10px 12px;border:1px solid #D1D5DB;border-radius:12px;font-size:14px;font-family:inherit;color:#111827;resize:vertical;box-sizing:border-box;outline:none;"></textarea>`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Refuser et envoyer l'email",
    cancelButtonText: "Annuler",
    focusCancel: true,
    preConfirm: () => {
      const el = document.getElementById("gdg-reject-note") as HTMLTextAreaElement | null;
      return (el?.value ?? "").trim();
    },
    customClass: {
      ...baseClasses,
      confirmButton: "gdg-swal-btn gdg-swal-btn-danger",
      cancelButton: "gdg-swal-btn gdg-swal-btn-cancel",
    },
    didOpen: () => {
      const el = document.getElementById("gdg-reject-note") as HTMLTextAreaElement | null;
      el?.addEventListener("focus", () => {
        el.style.borderColor = "#4285F4";
        el.style.boxShadow = "0 0 0 3px rgba(66, 133, 244, 0.18)";
      });
      el?.addEventListener("blur", () => {
        el.style.borderColor = "#D1D5DB";
        el.style.boxShadow = "none";
      });
    },
  });
  if (!result.isConfirmed) return { confirmed: false, note: "" };
  return { confirmed: true, note: String(result.value ?? "").trim() };
}
