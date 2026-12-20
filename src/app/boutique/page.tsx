"use client";

import React, { useMemo, useState } from "react";
import { Mail, MessageCircle, ShoppingBag } from "lucide-react";
import { useSiteData } from "@/lib/store";
import { buildWhatsAppUrl, CONTACT_EMAIL } from "@/lib/seed-data";
import type { GoodieStatus } from "@/lib/types";

const STATUS_FILTERS: ("Tous" | GoodieStatus)[] = [
  "Tous",
  "Disponible",
  "Précommande",
  "Épuisé",
];

function statusStyle(status: GoodieStatus) {
  switch (status) {
    case "Disponible":
      return { bg: "#E6F4EA", text: "#137333" };
    case "Précommande":
      return { bg: "#FEF7E0", text: "#B06000" };
    case "Épuisé":
      return { bg: "#FCE8E6", text: "#C5221F" };
  }
}

export default function BoutiquePage() {
  const { goodies } = useSiteData();
  const [statusFilter, setStatusFilter] = useState<"Tous" | GoodieStatus>("Tous");
  const [catFilter, setCatFilter] = useState<string>("Toutes");
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});

  const categories = useMemo(
    () => ["Toutes", ...Array.from(new Set(goodies.map((g) => g.category)))],
    [goodies]
  );

  const filtered = useMemo(() => {
    return goodies.filter((g) => {
      if (statusFilter !== "Tous" && g.status !== statusFilter) return false;
      if (catFilter !== "Toutes" && g.category !== catFilter) return false;
      return true;
    });
  }, [goodies, statusFilter, catFilter]);

  return (
    <div className="cadre py-8 md:py-10 animate-fade-up space-y-8">
      <section className="relative overflow-hidden rounded-[28px] bg-[#111827] text-white px-6 py-8 md:px-10 md:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border-[16px] border-[#F9AB00]/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 -bottom-10 h-20 w-20 rounded-full bg-[#34A853]"
        />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#F9AB00]">
            <span className="h-[2px] w-7 bg-[#F9AB00]" />
            GOODIES OFFICIELS GDG LOMÉ
          </span>
          <h1 className="condensed-banner-title text-5xl md:text-6xl mt-3">
            LA <span className="text-[#8AB4F8]">BOUTIQUE</span>
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed">
            Soutenez les activités communautaires de GDG Lomé avec les goodies
            officiels DevFest et GDG. Commande directe sur WhatsApp ou par email
            dès disponibilité.
          </p>
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_FILTERS.map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? "#4285F4" : "var(--surface)",
                  borderColor: active ? "#4285F4" : "var(--border)",
                  color: active ? "#FFFFFF" : "var(--ink)",
                }}
              >
                {st}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {categories.map((c) => {
            const active = catFilter === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? "#111827" : "var(--surface)",
                  borderColor: active ? "#111827" : "var(--border)",
                  color: active ? "#FFFFFF" : "var(--ink)",
                }}
              >
                {c}
              </button>
            );
          })}
        </div>
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item) => {
          const st = statusStyle(item.status);
          const chosenSize =
            selectedSizes[item.id] || (item.sizes ? item.sizes[0] : "");
          const orderMsg = `Bonjour GDG Lomé, je souhaite commander : ${item.name}${
            chosenSize ? ` (Taille : ${chosenSize})` : ""
          } — ${item.priceLabel}.`;
          const isSoldOut = item.status === "Épuisé";

          return (
            <article
              key={item.id}
              className="flex flex-col overflow-hidden rounded-[24px] card-surface"
            >
              <div className="relative aspect-[4/3] bg-white flex items-center justify-center p-6 border-b" style={{ borderColor: "var(--border)" }}>
                <img
                  src={item.image}
                  alt={item.name}
                  className="max-h-full max-w-full object-contain"
                />
                <span
                  className="etiquette absolute top-3.5 left-3.5 rounded-full px-3 py-1 font-semibold"
                  style={{ backgroundColor: st.bg, color: st.text }}
                >
                  {item.status}
                </span>
                {item.edition && (
                  <span className="etiquette absolute top-3.5 right-3.5 rounded-full bg-slate-100 text-slate-700 px-2.5 py-1">
                    {item.edition}
                  </span>
                )}
              </div>

              <div className="p-6 flex flex-1 flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="etiquette" style={{ color: "var(--muted)" }}>
                      {item.category}
                    </p>
                    <h2
                      className="text-lg font-bold tracking-tight mt-0.5"
                      style={{ color: "var(--title)" }}
                    >
                      {item.name}
                    </h2>
                  </div>
                  <p className="text-base font-extrabold text-[#4285F4] whitespace-nowrap">
                    {item.priceLabel}
                  </p>
                </div>

                <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                  {item.description}
                </p>

                {item.sizes && item.sizes.length > 0 && (
                  <div className="pt-1">
                    <p className="text-xs font-semibold mb-1.5" style={{ color: "var(--muted)" }}>
                      Taille
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {item.sizes.map((sz) => {
                        const active = chosenSize === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() =>
                              setSelectedSizes((prev) => ({
                                ...prev,
                                [item.id]: sz,
                              }))
                            }
                            className="rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: active ? "#4285F4" : "var(--surface)",
                              borderColor: active ? "#4285F4" : "var(--border)",
                              color: active ? "#FFFFFF" : "var(--ink)",
                            }}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-auto pt-4 flex items-center gap-2">
                  {isSoldOut ? (
                    <button
                      type="button"
                      disabled
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold opacity-60 cursor-not-allowed border"
                      style={{
                        borderColor: "var(--border)",
                        color: "var(--muted)",
                      }}
                    >
                      <ShoppingBag className="h-4 w-4" />
                      Actuellement épuisé
                    </button>
                  ) : (
                    <>
                      <a
                        href={buildWhatsAppUrl(orderMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#34A853] hover:bg-[#2a8c44] px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Commander WhatsApp
                      </a>
                      <a
                        href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                          "Commande goodie : " + item.name
                        )}&body=${encodeURIComponent(orderMsg)}`}
                        aria-label={`Commander ${item.name} par email`}
                        title="Commander par email"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors"
                        style={{
                          borderColor: "var(--border)",
                          color: "var(--ink)",
                        }}
                      >
                        <Mail className="h-4 w-4" />
                      </a>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
