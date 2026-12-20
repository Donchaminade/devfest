"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  MessageCircle,
  ShoppingBag,
  Tag,
  X,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { useSiteData } from "@/lib/store";
import { redeemPromoCode, validatePromoCode } from "@/lib/api";
import { buildWhatsAppUrl, CONTACT_EMAIL } from "@/lib/seed-data";
import type { GoodieItem, GoodieStatus, PromoCodeValidationData } from "@/lib/types";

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

function parseFcfaFromLabel(label?: string): number {
  if (!label) return 0;
  const digits = label.replace(/[^0-9]/g, "");
  return digits ? Number(digits) : 0;
}

function resolveGoodiePriceFcfa(item: GoodieItem): number {
  if (item.onPromo && typeof item.promoPrice === "number" && item.promoPrice > 0) {
    return item.promoPrice;
  }
  if (item.onPromo && item.promoPriceLabel) {
    const p = parseFcfaFromLabel(item.promoPriceLabel);
    if (p > 0) return p;
  }
  if (typeof item.price === "number" && item.price > 0) {
    return item.price;
  }
  return parseFcfaFromLabel(item.priceLabel);
}

function formatFcfa(amount: number): string {
  return Math.max(0, Math.round(amount)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " F CFA";
}

function computePromoForSubtotal(
  promo: PromoCodeValidationData,
  subtotalFcfa: number
): { discountFcfa: number; finalFcfa: number } {
  const safeSubtotal = Math.max(0, Math.round(subtotalFcfa));
  const discountFcfa =
    promo.discountType === "percent"
      ? Math.round((safeSubtotal * promo.discountValue) / 100)
      : Math.min(safeSubtotal, promo.discountValue);
  const finalFcfa = Math.max(0, safeSubtotal - discountFcfa);
  return { discountFcfa, finalFcfa };
}

export default function BoutiquePage() {
  const { goodies } = useSiteData();
  const [statusFilter, setStatusFilter] = useState<"Tous" | GoodieStatus>("Tous");
  const [catFilter, setCatFilter] = useState<string>("Toutes");
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});

  // Promo code state
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeValidationData | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [orderingId, setOrderingId] = useState<string | null>(null);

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

  const referenceSubtotal = useMemo(() => {
    const first = filtered[0] ?? goodies[0];
    return first ? resolveGoodiePriceFcfa(first) : 5000;
  }, [filtered, goodies]);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = promoInput.trim().toUpperCase();
    if (!clean) {
      setPromoError("Veuillez saisir un code promo.");
      return;
    }
    setPromoLoading(true);
    setPromoError(null);
    const res = await validatePromoCode(clean, referenceSubtotal);
    setPromoLoading(false);
    if (!res.ok) {
      setAppliedPromo(null);
      setPromoError(res.error);
      return;
    }
    setAppliedPromo(res.data);
    setPromoInput(res.data.code);
    setPromoError(null);
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoError(null);
    setPromoInput("");
  };

  const buildOrderMessage = (
    item: GoodieItem,
    chosenSize: string,
    basePrice: number,
    promo: PromoCodeValidationData | null
  ) => {
    const sizePart = chosenSize ? ` (Taille : ${chosenSize})` : "";
    if (!promo || basePrice <= 0) {
      return `Bonjour GDG Lomé, je souhaite commander : ${item.name}${sizePart} — ${item.priceLabel}.`;
    }
    const { discountFcfa, finalFcfa } = computePromoForSubtotal(promo, basePrice);
    const discountLabel =
      promo.discountType === "percent"
        ? `-${promo.discountValue}%`
        : `-${formatFcfa(promo.discountValue)}`;
    return `Bonjour GDG Lomé, je souhaite commander : ${item.name}${sizePart}. Prix initial : ${formatFcfa(
      basePrice
    )} | Code promo : ${promo.code} (${discountLabel}, -${formatFcfa(
      discountFcfa
    )}) | Total à payer : ${formatFcfa(finalFcfa)}.`;
  };

  const handleOrder = async (
    item: GoodieItem,
    chosenSize: string,
    channel: "whatsapp" | "email"
  ) => {
    const basePrice = resolveGoodiePriceFcfa(item);
    let activePromo = appliedPromo;

    if (activePromo) {
      setOrderingId(item.id);
      setPromoError(null);
      const redeemRes = await redeemPromoCode(activePromo.code, basePrice);
      setOrderingId(null);
      if (!redeemRes.ok) {
        setAppliedPromo(null);
        setPromoError(redeemRes.error);
        return;
      }
      activePromo = redeemRes.data;
      setAppliedPromo(redeemRes.data);
    }

    const orderMsg = buildOrderMessage(item, chosenSize, basePrice, activePromo);
    if (channel === "whatsapp") {
      window.open(buildWhatsAppUrl(orderMsg), "_blank", "noopener,noreferrer");
    } else {
      window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
        "Commande goodie : " + item.name
      )}&body=${encodeURIComponent(orderMsg)}`;
    }
  };

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle="GOODIES OFFICIELS GDG LOMÉ"
        breadcrumbLabel="Boutique"
        title={
          <>
            La <span className="text-[#4285F4]">Boutique</span> Communautaire
          </>
        }
        subtitle="T-shirts DevFest, tote bags, mugs et stickers officiels GDG Lomé. Soutenez les activités de la communauté en commandant vos goodies."
        accent="yellow"
      />
      <div className="apf-container py-10 space-y-8">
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
                  className={`gdg-filter rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
                    active ? " is-active" : ""
                  }`}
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
                  className={`gdg-filter rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
                    active ? " is-active-ink" : ""
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        {/* Promo Code Bar */}
        <div
          className="rounded-2xl border bg-white p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1967D2]">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold" style={{ color: "var(--title)" }}>
                Vous avez un code promo ?
              </h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                Appliquez votre code de réduction pour mettre à jour les prix et l&apos;inclure dans votre commande.
              </p>
            </div>
          </div>

          <div className="w-full md:w-auto md:min-w-[340px] space-y-2">
            {appliedPromo ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#34A853]/30 bg-[#E6F4EA] px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#137333]" />
                  <div className="text-xs font-semibold text-[#137333] truncate">
                    Code <span className="font-mono font-bold">{appliedPromo.code}</span> appliqué :{" "}
                    {appliedPromo.discountType === "percent"
                      ? `-${appliedPromo.discountValue}%`
                      : `-${formatFcfa(appliedPromo.discountValue)}`}
                    {appliedPromo.discountFcfa > 0
                      ? ` (-${formatFcfa(appliedPromo.discountFcfa)})`
                      : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemovePromo}
                  className="inline-flex items-center gap-1 shrink-0 rounded-lg bg-white/80 hover:bg-white px-2 py-1 text-[11px] font-semibold text-[#137333] border border-[#34A853]/25 transition-colors"
                >
                  <X className="h-3 w-3" />
                  Retirer
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyPromo} className="flex items-center gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => {
                    setPromoInput(e.target.value.toUpperCase());
                    if (promoError) setPromoError(null);
                  }}
                  placeholder="Ex : DEVFEST20"
                  aria-label="Code promo"
                  className="flex-1 min-w-0 rounded-xl border bg-[#F8FAFC] px-3.5 py-2 text-xs font-mono font-bold tracking-wider text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
                  style={{ borderColor: "var(--border)" }}
                />
                <button
                  type="submit"
                  disabled={promoLoading}
                  className="shrink-0 rounded-xl bg-[#4285F4] hover:bg-[#3367D6] disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white transition-colors"
                >
                  {promoLoading ? "Vérification..." : "Appliquer"}
                </button>
              </form>
            )}

            {promoError && (
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#C5221F]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{promoError}</span>
              </div>
            )}
          </div>
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => {
            const st = statusStyle(item.status);
            const chosenSize =
              selectedSizes[item.id] || (item.sizes ? item.sizes[0] : "");
            const isSoldOut = item.status === "Épuisé";
            const basePrice = resolveGoodiePriceFcfa(item);
            const promoCalc =
              appliedPromo && basePrice > 0
                ? computePromoForSubtotal(appliedPromo, basePrice)
                : null;
            const isOrdering = orderingId === item.id;

            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-[24px] card-surface"
              >
                <div
                  className="relative aspect-[4/3] bg-white flex items-center justify-center p-6 border-b"
                  style={{ borderColor: "var(--border)" }}
                >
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
                    <div className="text-right shrink-0">
                      {promoCalc ? (
                        <>
                          <p className="text-xs line-through text-[#5F6368] whitespace-nowrap">
                            {formatFcfa(basePrice)}
                          </p>
                          <p className="text-base font-extrabold text-[#137333] whitespace-nowrap">
                            {formatFcfa(promoCalc.finalFcfa)}
                          </p>
                        </>
                      ) : (
                        <p className="text-base font-extrabold text-[#4285F4] whitespace-nowrap">
                          {item.onPromo && item.promoPriceLabel
                            ? item.promoPriceLabel
                            : item.priceLabel}
                        </p>
                      )}
                    </div>
                  </div>

                  {promoCalc && appliedPromo && (
                    <div className="inline-flex items-center justify-between gap-2 rounded-xl bg-[#E6F4EA] px-3 py-1.5 text-[11px] font-semibold text-[#137333]">
                      <span>Total à payer ({appliedPromo.code})</span>
                      <span className="font-bold">
                        -{formatFcfa(promoCalc.discountFcfa)} → {formatFcfa(promoCalc.finalFcfa)}
                      </span>
                    </div>
                  )}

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
                              className={`gdg-filter rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                                active ? " is-active" : ""
                              }`}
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
                        <button
                          type="button"
                          disabled={isOrdering}
                          onClick={() => void handleOrder(item, chosenSize, "whatsapp")}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#34A853] hover:bg-[#2a8c44] disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                        >
                          <MessageCircle className="h-4 w-4" />
                          {isOrdering ? "Validation..." : "Commander WhatsApp"}
                        </button>
                        <button
                          type="button"
                          disabled={isOrdering}
                          onClick={() => void handleOrder(item, chosenSize, "email")}
                          aria-label={`Commander ${item.name} par email`}
                          title="Commander par email"
                          className="gdg-btn-soft flex h-10 w-10 shrink-0 items-center justify-center rounded-full border disabled:opacity-60"
                        >
                          <Mail className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
