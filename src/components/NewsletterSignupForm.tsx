"use client";

import React, { useState } from "react";
import { Mail, CheckCircle2, AlertCircle, Loader2, ArrowRight } from "lucide-react";
import { subscribeToNewsletter } from "@/lib/api";

interface NewsletterSignupFormProps {
  variant?: "footer" | "card";
}

export function NewsletterSignupForm({ variant = "footer" }: NewsletterSignupFormProps) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "already" | "error">("idle");
  const [feedback, setFeedback] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatus("error");
      setFeedback("Veuillez saisir une adresse email valide.");
      return;
    }
    setStatus("loading");
    setFeedback("");

    const res = await subscribeToNewsletter({
      email: trimmed,
      name: name.trim() || undefined,
    });

    if (res.ok) {
      setStatus(res.alreadySubscribed ? "already" : "success");
      setFeedback(res.message);
      if (!res.alreadySubscribed) {
        setEmail("");
        setName("");
      }
    } else {
      setStatus("error");
      setFeedback(res.message);
    }
  };

  const isFooter = variant === "footer";

  return (
    <div
      className={
        isFooter
          ? "rounded-2xl border border-white/10 bg-[#262624] p-5 sm:p-6"
          : "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16181D] p-6 sm:p-8"
      }
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4285F4]">
            <Mail className="h-3.5 w-3.5" />
            <span>Newsletter GDG Lomé</span>
          </div>
          <h3
            className={
              isFooter
                ? "text-lg sm:text-xl font-bold text-white leading-snug"
                : "text-lg sm:text-xl font-bold text-[#111827] dark:text-white leading-snug"
            }
          >
            Recevez nos prochains événements directement par email
          </h3>
          <p
            className={
              isFooter
                ? "text-xs sm:text-sm text-slate-300 leading-relaxed"
                : "text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed"
            }
          >
            DevFest, Build with AI, Study Jams et appels à speakers : soyez alerté(e) dès
            qu&apos;un nouvel événement est publié, avec l&apos;affiche et le lien d&apos;inscription.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="w-full lg:w-auto lg:min-w-[440px] space-y-2.5"
          aria-label="Inscription à la newsletter GDG Lomé"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              name="newsletter_name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Votre prénom (optionnel)"
              aria-label="Votre prénom (optionnel)"
              className={
                isFooter
                  ? "w-full sm:w-40 rounded-xl border border-slate-700 bg-[#1D1D1B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-[#4285F4] focus:outline-none"
                  : "w-full sm:w-40 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111318] px-3.5 py-2.5 text-sm text-[#111827] dark:text-white placeholder:text-slate-400 focus:border-[#4285F4] focus:outline-none"
              }
            />
            <input
              type="email"
              name="newsletter_email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (status !== "idle") setStatus("idle");
              }}
              placeholder="votre@email.com"
              aria-label="Adresse email"
              className={
                isFooter
                  ? "w-full sm:flex-1 rounded-xl border border-slate-700 bg-[#1D1D1B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-[#4285F4] focus:outline-none"
                  : "w-full sm:flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111318] px-3.5 py-2.5 text-sm text-[#111827] dark:text-white placeholder:text-slate-400 focus:border-[#4285F4] focus:outline-none"
              }
            />
            <button
              type="submit"
              disabled={status === "loading"}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#4285F4] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#3367D6] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {status === "loading" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Envoi...</span>
                </>
              ) : (
                <>
                  <span>S&apos;abonner</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>

          {feedback && (
            <div
              role="status"
              aria-live="polite"
              className={
                "flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold " +
                (status === "success"
                  ? "bg-[#34A853]/15 text-[#34A853] border border-[#34A853]/30"
                  : status === "already"
                  ? "bg-[#F9AB00]/15 text-[#F9AB00] border border-[#F9AB00]/30"
                  : "bg-[#EA4335]/15 text-[#EA4335] border border-[#EA4335]/30")
              }
            >
              {status === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback}</span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
