"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Home, ShoppingBag } from "lucide-react";

/** État affiché sur /boutique et /boutique/[slug] quand la boutique est désactivée depuis l'Admin. */
export function BoutiqueClosed() {
  return (
    <section className="apf-container flex min-h-[60vh] items-center justify-center py-16 sm:py-24">
      <div className="mx-auto w-full max-w-lg rounded-3xl border border-[var(--border)] bg-white p-8 text-center shadow-xs dark:bg-[#161922] sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--border)] bg-[#F8FAFC] text-[#5F6368] dark:bg-[#1E2230] dark:text-slate-300">
          <ShoppingBag className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.14em] text-[#4285F4]">Boutique GDG Lomé</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white sm:text-3xl">
          Boutique temporairement fermée
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#5F6368] dark:text-slate-400 sm:text-base">
          Aucun goodie n&apos;est actuellement en vente. Revenez bientôt pour découvrir les
          prochaines collections des éditions GDG Lomé &amp; DevFest.
        </p>
        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#4285F4] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3367D6]"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Retour à l&apos;accueil
          </Link>
          <Link
            href="/agenda"
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] bg-white px-5 py-2.5 text-sm font-semibold text-[#111827] transition-colors hover:border-[#4285F4] hover:text-[#4285F4] dark:bg-[#161922] dark:text-white"
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Voir l&apos;agenda
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
