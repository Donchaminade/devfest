import React from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Lock, ShieldCheck } from "lucide-react";
import type { LostFoundItem } from "@/lib/types";

function formatDateFr(raw?: string): string {
  if (!raw) return "";
  const iso = raw.includes("T") ? raw : raw.replace(" ", "T");
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Écran affiché à la place de la fiche détaillée lorsqu'un objet a été restitué.
 * Aucune photo, galerie, description sensible ni coordonnée n'est rendue.
 */
export function ReturnedItemNotice({
  item,
}: {
  item: Pick<LostFoundItem, "itemTitle" | "eventTitle" | "type" | "createdAt" | "updatedAt">;
}) {
  const returnedOn = formatDateFr(item.updatedAt || item.createdAt);
  return (
    <div className="apf-container py-12 sm:py-20">
      <div className="mx-auto w-full max-w-xl rounded-3xl border border-[#E5E7EB] bg-white p-6 text-center sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F0FDF4] text-[#1E8E3E] ring-1 ring-[#E5E7EB]">
          <ShieldCheck className="h-8 w-8" strokeWidth={2} />
        </div>

        <div className="mt-5 flex justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F0FDF4] px-3 py-1 text-xs font-bold text-[#1E8E3E]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Objet restitué
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold leading-tight text-[#111827] sm:text-3xl">
          {item.itemTitle}
        </h1>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-semibold text-[#64748B] sm:text-sm">
          <span className="text-[#4285F4]">{item.eventTitle}</span>
          {returnedOn && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#94A3B8]" />
              Restitué · mis à jour le {returnedOn}
            </span>
          )}
        </div>

        <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed text-[#4B5563] sm:text-[15px]">
          Cet objet a déjà été restitué à son propriétaire. Par mesure de confidentialité, les
          photos et les détails ne sont plus consultables publiquement.
        </p>

        <div className="mt-8 flex justify-center">
          <Link
            href="/objets-perdus"
            className="inline-flex items-center gap-2 rounded-full bg-[#4285F4] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#3367D6]"
          >
            Voir les autres objets perdus
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <p className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
          <Lock className="h-3.5 w-3.5" />
          Restitué à son propriétaire · Photos et détails masqués
        </p>
      </div>
    </div>
  );
}
