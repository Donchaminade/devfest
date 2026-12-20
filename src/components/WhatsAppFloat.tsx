"use client";

import React from "react";
import { MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/seed-data";

export function WhatsAppFloat() {
  return (
    <a
      href={buildWhatsAppUrl("Bonjour GDG Lomé, je souhaite rejoindre la communauté.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Écrire à GDG Lomé sur WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#34A853] text-white shadow-[0_10px_24px_rgba(52,168,83,0.35)] transition-transform hover:scale-105"
    >
      <MessageCircle className="h-7 w-7" />
    </a>
  );
}
