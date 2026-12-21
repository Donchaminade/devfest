"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";

type Fields = { name: string; email: string; subject: string; message: string };
type Errors = Partial<Record<keyof Fields, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validate(f: Fields): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = "Indiquez votre nom complet.";
  if (!EMAIL_RE.test(f.email.trim())) e.email = "Indiquez une adresse email valide.";
  if (f.subject.trim().length < 3) e.subject = "Indiquez le sujet de votre message.";
  if (f.message.trim().length < 10) e.message = "Votre message doit contenir au moins 10 caractères.";
  return e;
}

const inputCls =
  "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#202124] placeholder:text-[#9AA0A6] transition-colors focus:outline-none focus:ring-2";

export function ContactForm({ contactEmail }: { contactEmail: string }) {
  const [fields, setFields] = useState<Fields>({ name: "", email: "", subject: "", message: "" });
  const [trap, setTrap] = useState(""); // pot de miel anti-spam
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof Fields, boolean>>>({});
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [sent, setSent] = useState<{ name: string; email: string } | null>(null);

  const update = (key: keyof Fields, value: string) => {
    const next = { ...fields, [key]: value };
    setFields(next);
    if (touched[key]) setErrors(validate(next));
  };

  const blur = (key: keyof Fields) => {
    setTouched((t) => ({ ...t, [key]: true }));
    setErrors(validate(fields));
  };

  const cls = (key: keyof Fields) =>
    inputCls +
    (errors[key] && touched[key]
      ? " border-[#EA4335] focus:border-[#EA4335] focus:ring-[#EA4335]/15"
      : " border-[#DADCE0] focus:border-[#4285F4] focus:ring-[#4285F4]/15");

  const onSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate(fields);
    setErrors(e);
    setTouched({ name: true, email: true, subject: true, message: true });
    if (Object.keys(e).length > 0) {
      const first = (["name", "email", "subject", "message"] as (keyof Fields)[]).find((k) => e[k]);
      if (first) document.getElementById("contact-" + first)?.focus();
      return;
    }
    setSending(true);
    setServerError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: fields.name.trim(),
          email: fields.email.trim(),
          subject: fields.subject.trim(),
          message: fields.message.trim(),
          gdg_extra: trap,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        const msg =
          (typeof json?.error === "string" && json.error) ||
          (res.status === 429
            ? "Trop de messages envoyés. Réessayez dans quelques minutes."
            : "L'envoi a échoué. Réessayez dans un instant.");
        setServerError(msg);
        return;
      }
      setSent({ name: fields.name.trim(), email: fields.email.trim() });
    } catch {
      setServerError("Le service de contact est momentanément indisponible. Réessayez dans un instant.");
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="contact-confirmation"
        className="rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E6F4EA]">
          <CheckCircle2 className="h-6 w-6 text-[#1E8E3E]" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-xl font-bold tracking-tight text-[#202124] sm:text-2xl">Message bien reçu, merci&nbsp;!</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#5F6368]">
          Merci {sent.name.split(" ")[0]}, votre message a bien été transmis à l&apos;équipe GDG Lomé. Nous vous
          répondrons à <span className="font-semibold text-[#202124] break-all">{sent.email}</span> dès que possible.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setSent(null);
              setFields({ name: "", email: "", subject: "", message: "" });
              setTouched({});
              setErrors({});
            }}
            className="inline-flex items-center gap-2 rounded-full border border-[#DADCE0] bg-white px-5 py-2.5 text-sm font-semibold text-[#202124] transition-colors hover:bg-[#F8F9FA]"
          >
            Envoyer un autre message
          </button>
          <Link
            href="/agenda"
            className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1A73E8]"
          >
            Voir l&apos;agenda
          </Link>
        </div>
      </div>
    );
  }

  const err = (key: keyof Fields) =>
    errors[key] && touched[key] ? (
      <p id={"contact-" + key + "-error"} className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#C5221F]">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {errors[key]}
      </p>
    ) : null;

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-8"
      aria-labelledby="contact-form-title"
    >
      <h2 id="contact-form-title" className="text-xl font-bold tracking-tight text-[#202124]">
        Envoyez-nous un message
      </h2>
      <p className="mt-1 text-sm text-[#5F6368]">Tous les champs sont obligatoires. Nous répondons par email.</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-[#202124]">
            Nom complet
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={120}
            placeholder="Votre nom et prénom"
            value={fields.name}
            onChange={(e) => update("name", e.target.value)}
            onBlur={() => blur("name")}
            aria-invalid={Boolean(errors.name && touched.name)}
            aria-describedby={errors.name && touched.name ? "contact-name-error" : undefined}
            className={cls("name")}
          />
          {err("name")}
        </div>
        <div>
          <label htmlFor="contact-email" className="mb-1.5 block text-sm font-medium text-[#202124]">
            Adresse email
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            maxLength={190}
            placeholder="vous@exemple.com"
            value={fields.email}
            onChange={(e) => update("email", e.target.value)}
            onBlur={() => blur("email")}
            aria-invalid={Boolean(errors.email && touched.email)}
            aria-describedby={errors.email && touched.email ? "contact-email-error" : undefined}
            className={cls("email")}
          />
          {err("email")}
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="contact-subject" className="mb-1.5 block text-sm font-medium text-[#202124]">
          Sujet
        </label>
        <input
          id="contact-subject"
          name="subject"
          type="text"
          maxLength={180}
          placeholder="Partenariat, intervention, question sur un événement…"
          value={fields.subject}
          onChange={(e) => update("subject", e.target.value)}
          onBlur={() => blur("subject")}
          aria-invalid={Boolean(errors.subject && touched.subject)}
          aria-describedby={errors.subject && touched.subject ? "contact-subject-error" : undefined}
          className={cls("subject")}
        />
        {err("subject")}
      </div>

      <div className="mt-4">
        <label htmlFor="contact-message" className="mb-1.5 block text-sm font-medium text-[#202124]">
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={6}
          maxLength={5000}
          placeholder="Écrivez votre message ici…"
          value={fields.message}
          onChange={(e) => update("message", e.target.value)}
          onBlur={() => blur("message")}
          aria-invalid={Boolean(errors.message && touched.message)}
          aria-describedby={errors.message && touched.message ? "contact-message-error" : undefined}
          className={cls("message") + " resize-y min-h-[140px]"}
        />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">{err("message")}</div>
          <p className="mt-1.5 shrink-0 text-xs text-[#9AA0A6]">{fields.message.length} / 5000</p>
        </div>
      </div>

      {/* Pot de miel anti-spam : invisible pour les visiteurs, rempli uniquement par les robots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="contact-gdg-extra">Ne pas remplir</label>
        <input
          id="contact-gdg-extra"
          name="gdg_extra"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          data-lpignore="true"
          data-1p-ignore="true"
          data-form-type="other"
          value={trap}
          onChange={(e) => setTrap(e.target.value)}
        />
      </div>

      {serverError && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-[#F5C6C2] bg-[#FCE8E6] px-3.5 py-2.5 text-sm text-[#C5221F]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {serverError}
            {contactEmail && (
              <>
                {" "}
                Vous pouvez aussi écrire à{" "}
                <a href={"mailto:" + contactEmail} className="font-semibold underline">
                  {contactEmail}
                </a>
                .
              </>
            )}
          </span>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-[#5F6368]">
          Vos informations servent uniquement à répondre à votre message.{" "}
          <Link href="/confidentialite" className="font-medium text-[#1A73E8] hover:underline">
            Confidentialité
          </Link>
        </p>
        <button
          type="submit"
          disabled={sending}
          className="inline-flex w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#4285F4] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1A73E8] active:bg-[#1967D2] disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        >
          {sending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Envoi en cours…
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              Envoyer le message
            </>
          )}
        </button>
      </div>
    </form>
  );
}
