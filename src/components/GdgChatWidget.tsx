"use client";

import React, { useEffect, useRef, useState } from "react";
import { MessageCircle, RotateCcw, Send, X } from "lucide-react";
import { SEED_EVENTS, SEED_GOODIES, buildWhatsAppUrl } from "@/lib/seed-data";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: "faq" | "xai" | "fallback";
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

const QUICK_CHIPS = [
  "Prochain événement ?",
  "Comment réserver un goodie ?",
  "Devenir bénévole ou speaker",
  "Objets perdus",
];

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Bonjour ! Je suis l'assistant GDG Lomé. Posez-moi une question sur nos prochains événements, le DevFest, la boutique goodies, les candidatures ou les objets perdus.",
};

function buildLocalFallbackReply(question: string): string {
  const q = question.toLowerCase();

  if (/(goodie|boutique|t-shirt|tee|sweat|casquette|command|promo|acheter|r[eé]serv)/.test(q)) {
    const sample = SEED_GOODIES.slice(0, 3)
      .map((g) => `${g.name}${g.price ? ` (${g.price.toLocaleString("fr-FR")} FCFA)` : ""}`)
      .join(", ");
    return `Vous pouvez réserver vos goodies officiels sur la page Boutique (/boutique), sans paiement en ligne. Choisissez votre taille, appliquez éventuellement un code promo et recevez aussitôt votre numéro de commande et reçu PDF par email. Articles phares : ${sample}.`;
  }

  if (/(perdu|trouv|objet|badge|cl[eé]|t[eé]l[eé]phone)/.test(q)) {
    return "Pour signaler ou retrouver un objet perdu lors d'un événement GDG Lomé, rendez-vous sur la page Objets perdus (/objets-perdus). Vous pouvez consulter la liste des objets déclarés ou soumettre un signalement.";
  }

  if (/(b[eé]n[eé]vole|volontaire|speaker|conf[eé]renc|sponsor|partenair|rejoindre)/.test(q)) {
    return "Vous pouvez rejoindre la communauté en proposant un talk sur /call-for-speakers, en postulant comme bénévole sur /call-for-benevoles ou en devenant partenaire sur /partenariat. Pour toute question directe : info@gdglome.org.";
  }

  if (/(prochain|[eé]v[eé]nement|agenda|devfest|date|quand|lieu|programme|inscri)/.test(q)) {
    const upcoming = SEED_EVENTS.filter((e) => e.status === "upcoming").slice(0, 2);
    if (upcoming.length > 0) {
      const list = upcoming
        .map((e) => `${e.title} le ${e.date} (${e.venue})`)
        .join(" · ");
      return `Voici les prochains rendez-vous GDG Lomé : ${list}. Tous les détails et liens d'inscription sont disponibles sur la page Agenda (/agenda).`;
    }
    return "Retrouvez le calendrier à jour des meetups, ateliers et du DevFest sur la page Agenda (/agenda).";
  }

  return "Je peux vous aider sur les prochains événements (/agenda), la réservation de goodies (/boutique), les appels à speakers et bénévoles (/call-for-speakers, /call-for-benevoles) et les objets perdus (/objets-perdus). Vous pouvez aussi écrire à info@gdglome.org.";
}

function AnimatedBotFace() {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="h-11 w-11 overflow-visible"
    >
      {/* Bras qui salue */}
      <g className="bot-hand-wave">
        <path
          d="M47 40c4-1 6.5-4 7-8"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="54.4" cy="29.6" r="3.1" fill="#F9AB00" />
      </g>
      {/* Bras gauche au repos */}
      <path
        d="M17 40c-3.5-0.8-5.5-3-6-6"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="10.6" cy="32.2" r="2.6" fill="#FFFFFF" />

      <g className="bot-head-bob">
        {/* Antenne */}
        <g className="bot-antenna-sway">
          <path d="M32 15V9" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <circle cx="32" cy="6.6" r="2.8" fill="#4285F4" />
        </g>
        {/* Oreilles */}
        <rect x="9.5" y="27" width="4.5" height="10" rx="2.25" fill="#34A853" />
        <rect x="50" y="27" width="4.5" height="10" rx="2.25" fill="#EA4335" />
        {/* Tête */}
        <rect x="13" y="15" width="38" height="33" rx="12" fill="#FFFFFF" />
        {/* Visière */}
        <rect x="17.5" y="21" width="29" height="17" rx="8.5" fill="#1F2937" />
        {/* Yeux */}
        <g className="bot-eye-blink">
          <circle cx="26.5" cy="29.5" r="3" fill="#8AB4F8" />
          <circle cx="37.5" cy="29.5" r="3" fill="#81C995" />
          <circle cx="27.4" cy="28.6" r="1" fill="#FFFFFF" />
          <circle cx="38.4" cy="28.6" r="1" fill="#FFFFFF" />
        </g>
        {/* Sourire */}
        <path
          d="M27 41.5c1.6 1.8 3.4 2.6 5 2.6s3.4-0.8 5-2.6"
          fill="none"
          stroke="#111827"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function GdgChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, loading]);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [open]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: "u-" + Date.now(),
      role: "user",
      content: text,
    };

    const historyForApi = messages
      .filter((m) => m.id !== "welcome")
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      if (!API_BASE) {
        const reply = buildLocalFallbackReply(text);
        setMessages((prev) => [
          ...prev,
          { id: "a-" + Date.now(), role: "assistant", content: reply, mode: "faq" },
        ]);
        return;
      }

      const res = await fetch(`${API_BASE}/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ message: text, history: historyForApi }),
      });

      if (!res.ok) {
        throw new Error("HTTP " + res.status);
      }

      const json = await res.json();
      const replyText =
        typeof json?.data?.reply === "string" && json.data.reply.trim() !== ""
          ? json.data.reply.trim()
          : buildLocalFallbackReply(text);

      const modeRaw = json?.data?.mode;
      const mode: "faq" | "xai" | "fallback" =
        modeRaw === "faq" || modeRaw === "xai" ? modeRaw : "fallback";

      setMessages((prev) => [
        ...prev,
        { id: "a-" + Date.now(), role: "assistant", content: replyText, mode },
      ]);
    } catch {
      const fallback = buildLocalFallbackReply(text);
      setMessages((prev) => [
        ...prev,
        { id: "a-" + Date.now(), role: "assistant", content: fallback, mode: "fallback" },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setInput("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <>
      {/* Bot animé « Hello » : unique lanceur flottant en bas à droite */}
      <div className="fixed bottom-5 right-5 z-40 flex flex-col items-center">
        {!open && (
          <span aria-hidden="true" className="bot-hello-float relative mb-1.5">
            <span className="block rounded-full border border-neutral-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold tracking-tight text-[#111827] shadow-sm">
              Hello
            </span>
            <span className="absolute left-1/2 top-full -mt-[4px] h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-neutral-200 bg-white" />
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Fermer l'assistant GDG Lomé" : "Ouvrir l'assistant GDG Lomé"}
          aria-expanded={open}
          className="flex h-14 w-14 items-center justify-center rounded-full border border-[#1F2937] bg-[#111827] text-white shadow-[0_8px_20px_rgba(17,24,39,0.18)] transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#4285F4] focus:ring-offset-2"
        >
          {open ? <X className="h-6 w-6" /> : <AnimatedBotFace />}
        </button>
      </div>

      {/* Fenêtre du chatbot */}
      {open && (
        <section
          role="dialog"
          aria-label="Assistant GDG Lomé"
          className="fixed bottom-24 right-4 sm:right-6 z-50 flex w-[min(368px,calc(100vw-2rem))] max-h-[min(560px,calc(100vh-7.5rem))] flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_20px_50px_rgba(17,24,39,0.16)]"
        >
          {/* Barre d'accent Google 4 couleurs (2px, sans dégradé) */}
          <div className="grid h-[3px] w-full grid-cols-4 shrink-0">
            <span className="bg-[#4285F4]" />
            <span className="bg-[#EA4335]" />
            <span className="bg-[#F9AB00]" />
            <span className="bg-[#34A853]" />
          </div>

          {/* En-tête */}
          <header className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#111827] text-white [&>svg]:h-8 [&>svg]:w-8">
                <AnimatedBotFace />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-tight text-[#111827]">
                  Assistant GDG Lomé
                </p>
                <p className="truncate text-[11px] font-medium text-[#5F6368]">
                  Propulsé par Grok
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                aria-label="Réinitialiser la conversation"
                title="Nouvelle conversation"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5F6368] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer l'assistant"
                title="Fermer"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5F6368] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto bg-white px-4 py-3.5 space-y-3">
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={isUser ? "flex justify-end" : "flex justify-start"}
                >
                  <div className={isUser ? "max-w-[85%]" : "max-w-[88%] space-y-1"}>
                    <div
                      className={
                        isUser
                          ? "rounded-2xl rounded-br-sm bg-[#111827] px-3.5 py-2.5 text-[13px] leading-relaxed text-white"
                          : "rounded-2xl rounded-bl-sm border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#111827] whitespace-pre-line"
                      }
                    >
                      {msg.content}
                    </div>
                    {!isUser && msg.mode && (
                      <div className="flex items-center pl-1">
                        <span
                          className={
                            "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold " +
                            (msg.mode === "faq"
                              ? "bg-[#E6F4EA] text-[#137333]"
                              : msg.mode === "xai"
                              ? "bg-[#E8F0FE] text-[#1967D2]"
                              : "bg-[#F1F5F9] text-[#5F6368]")
                          }
                        >
                          {msg.mode === "faq"
                            ? "FAQ instantanée"
                            : msg.mode === "xai"
                            ? "Grok IA"
                            : "Assistant local"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#5F6368]">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#4285F4]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#EA4335] [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#F9AB00] [animation-delay:240ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#34A853] [animation-delay:360ms]" />
                </div>
              </div>
            )}

            {/* Suggestions rapides visibles au démarrage */}
            {messages.length <= 2 && !loading && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void sendMessage(chip)}
                    className="rounded-full border border-[#DFE4ED] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111827] transition-colors hover:border-[#4285F4] hover:bg-[#F8FAFC] hover:text-[#1967D2]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Zone de saisie */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[#E5E7EB] bg-white px-3 py-2.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Posez votre question..."
              maxLength={1000}
              disabled={loading}
              className="flex-1 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-[13px] text-[#111827] placeholder:text-[#6B7280] focus:border-[#4285F4] focus:bg-white focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || input.trim() === ""}
              aria-label="Envoyer"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4285F4] text-white transition-colors hover:bg-[#1967D2] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>

          {/* Lien WhatsApp discret pour parler à un humain */}
          <div className="flex items-center justify-center border-t border-[#F1F3F4] bg-white px-3 py-2">
            <a
              href={buildWhatsAppUrl("Bonjour GDG Lomé, je souhaite rejoindre la communauté.")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#5F6368] transition-colors hover:text-[#137333]"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#34A853]" aria-hidden="true" />
              Besoin d&apos;un humain ? WhatsApp →
            </a>
          </div>
        </section>
      )}
    </>
  );
}
