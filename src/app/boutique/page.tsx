"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  ShoppingBag,
  Tag,
  X,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { BoutiqueClosed } from "@/components/BoutiqueClosed";
import { ShareMenu } from "@/components/ShareMenu";
import { useSiteData } from "@/lib/store";
import { validatePromoCode } from "@/lib/api";
import {
  computePromoForSubtotal,
  formatFcfa,
  getGoodieSlug,
  resolveGoodiePriceFcfa,
  statusStyle,
} from "@/lib/goodies";
import { getSiteUrl } from "@/lib/site-url";
import type { GoodieItem, GoodieStatus, PromoCodeValidationData } from "@/lib/types";

const STATUS_FILTERS: ("Tous" | GoodieStatus)[] = [
  "Tous",
  "Disponible",
  "Précommande",
  "Épuisé",
];

export default function BoutiquePage() {
  const router = useRouter();
  const { goodies, settings } = useSiteData();
  const [statusFilter, setStatusFilter] = useState<"Tous" | GoodieStatus>("Tous");
  const [catFilter, setCatFilter] = useState<string>("Toutes");
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [origin, setOrigin] = useState(() => getSiteUrl());

  // Promo code banner state (forwarded via ?promo= when opening a product page)
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeValidationData | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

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

  const handleApplyPromo = async () => {
    const clean = promoInput.trim().toUpperCase();
    if (!clean) {
      setPromoError("Saisissez un code promo avant de valider.");
      return;
    }
    setPromoLoading(true);
    setPromoError(null);
    const res = await validatePromoCode(clean, 10000);
    setPromoLoading(false);
    if (!res.ok) {
      setAppliedPromo(null);
      setPromoError(res.error);
      return;
    }
    setAppliedPromo(res.data);
    setPromoInput(res.data.code);
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError(null);
  };

  // Hooks appelés avant ce retour anticipé.
  if (settings.boutiqueEnabled === false) {
    return <BoutiqueClosed />;
  }

  const buildProductHref = (item: GoodieItem, chosenSize?: string): string => {
    const base = `/boutique/${getGoodieSlug(item)}`;
    const qp = new URLSearchParams();
    if (chosenSize && item.sizes && item.sizes.includes(chosenSize)) {
      qp.set("size", chosenSize);
    }
    if (appliedPromo?.code) {
      qp.set("promo", appliedPromo.code);
    }
    const qs = qp.toString();
    return qs ? `${base}?${qs}` : base;
  };

  return (
    <div className="animate-fade-up">
      <PageHero
        preTitle="BOUTIQUE OFFICIELLE"
        breadcrumbLabel="Boutique"
        accent="yellow"
        title={
          <>
            Goodies <span className="text-[#4285F4]">GDG Lomé</span> &amp; DevFest
          </>
        }
        subtitle="Portez fièrement les couleurs de la communauté. Sélectionnez un article pour voir ses détails, choisir votre taille et réserver votre reçu PDF officiel par e-mail."
      />

      <div className="apf-container py-12 space-y-8">
        {/* Promo Code Banner */}
        <section className="rounded-3xl border border-[#DFE4ED] bg-white dark:bg-[#161922] p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E8F0FE] text-[#4285F4]">
                <Tag className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#161519] dark:text-white">
                  Vous avez un code promo ?
                </h2>
                <p className="text-xs text-[#5F6368] dark:text-slate-400">
                  Appliquez-le pour prévisualiser votre réduction sur tous les goodies et
                  l&apos;emporter automatiquement sur la page de commande.
                </p>
              </div>
            </div>

            {appliedPromo ? (
              <div className="flex items-center gap-2 rounded-full border border-[#34A853]/30 bg-[#E6F4EA] px-4 py-2 text-xs font-semibold text-[#137333]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Code <strong>{appliedPromo.code}</strong> appliqué (-
                  {appliedPromo.discountType === "percent"
                    ? `${appliedPromo.discountValue}%`
                    : formatFcfa(appliedPromo.discountValue)}
                  )
                </span>
                <button
                  type="button"
                  onClick={handleRemovePromo}
                  aria-label="Retirer le code promo"
                  className="ml-1 rounded-full p-0.5 hover:bg-[#137333]/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleApplyPromo();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => {
                    setPromoInput(e.target.value.toUpperCase());
                    if (promoError) setPromoError(null);
                  }}
                  placeholder="Ex : DEVFEST20"
                  className="w-40 sm:w-48 rounded-full border border-[#DFE4ED] bg-[#F8FAFC] dark:bg-[#1E2230] px-4 py-2 text-xs font-mono font-bold tracking-wider text-[#161519] dark:text-white focus:border-[#4285F4] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={promoLoading}
                  className="rounded-full bg-[#4285F4] hover:bg-[#3367D6] disabled:opacity-60 px-4 py-2 text-xs font-bold text-white transition-colors"
                >
                  {promoLoading ? "..." : "Appliquer"}
                </button>
              </form>
            )}
          </div>
          {promoError && (
            <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#C5221F]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {promoError}
            </p>
          )}
        </section>

        {/* Filters */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={
                  "gdg-filter rounded-full border px-4 py-1.5 text-xs font-bold" +
                  (statusFilter === st ? " is-active" : "")
                }
              >
                {st}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={
                  "gdg-filter rounded-full border px-3.5 py-1.5 text-xs font-semibold" +
                  (catFilter === c ? " is-active" : "")
                }
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const st = statusStyle(item.status);
            const chosenSize =
              selectedSizes[item.id] ||
              (item.sizes && item.sizes.length > 0 ? item.sizes[0] : undefined);
            const isSoldOut = item.status === "Épuisé";
            const basePrice = resolveGoodiePriceFcfa(item);
            const promoCalc =
              appliedPromo && basePrice > 0
                ? computePromoForSubtotal(appliedPromo, basePrice)
                : null;

            const productHref = buildProductHref(item, chosenSize);
            const canonicalUrl = `${origin}/boutique/${getGoodieSlug(item)}`;
            const displayPrice =
              item.onPromo && item.promoPriceLabel
                ? item.promoPriceLabel
                : item.priceLabel;
            const shareText = `Découvrez ${item.name} (${displayPrice}) dans la boutique officielle GDG Lomé !`;

            return (
              <article
                key={item.id}
                role="link"
                tabIndex={0}
                onClick={() => router.push(productHref)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(productHref);
                  }
                }}
                className="group flex flex-col rounded-[24px] card-surface transition-all duration-200 hover:border-[#4285F4]/60 hover:shadow-md cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4285F4]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-t-[24px] bg-[#F1F3F4]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={item.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: st.bg, color: st.text }}
                    >
                      {item.status}
                    </span>
                    {item.onPromo && (
                      <span className="rounded-full bg-[#EA4335] px-2.5 py-0.5 text-[11px] font-bold text-white">
                        Promo
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                        {item.category}
                      </p>
                      <h3 className="mt-0.5 text-base font-bold text-[#161519] dark:text-white group-hover:text-[#4285F4] transition-colors">
                        <Link
                          href={productHref}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {item.name}
                        </Link>
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      {promoCalc && promoCalc.discountFcfa > 0 ? (
                        <>
                          <div className="text-xs line-through text-[#5F6368]">
                            {formatFcfa(basePrice)}
                          </div>
                          <div className="text-sm font-extrabold text-[#137333]">
                            {formatFcfa(promoCalc.finalFcfa)}
                          </div>
                        </>
                      ) : item.onPromo && item.promoPriceLabel ? (
                        <>
                          <div className="text-xs line-through text-[#5F6368]">
                            {item.priceLabel}
                          </div>
                          <div className="text-sm font-extrabold text-[#EA4335]">
                            {item.promoPriceLabel}
                          </div>
                        </>
                      ) : (
                        <div className="text-sm font-extrabold text-[#161519] dark:text-white">
                          {item.priceLabel}
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                    {item.description}
                  </p>

                  {item.sizes && item.sizes.length > 0 && (
                    <div
                      className="pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <p
                        className="text-xs font-semibold mb-1.5"
                        style={{ color: "var(--muted)" }}
                      >
                        Taille
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {item.sizes.map((sz) => {
                          const active = chosenSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedSizes((prev) => ({
                                  ...prev,
                                  [item.id]: sz,
                                }));
                              }}
                              className={
                                "gdg-filter rounded-lg border px-2.5 py-1 text-xs font-semibold" +
                                (active ? " is-active" : "")
                              }
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[var(--border)]">
                    <Link
                      href={productHref}
                      onClick={(e) => e.stopPropagation()}
                      className={
                        isSoldOut
                          ? "flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border)] px-4 py-2 text-xs font-bold text-[#64748B] hover:border-[#4285F4] hover:text-[#4285F4] transition-colors"
                          : "flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#4285F4] hover:bg-[#3367D6] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors"
                      }
                    >
                      <ShoppingBag className="h-4 w-4" />
                      {isSoldOut ? "Voir le produit" : "Commander"}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>

                    <ShareMenu
                      url={canonicalUrl}
                      title={`${item.name} — Boutique GDG Lomé`}
                      text={shareText}
                      align="right"
                      variant="compact"
                    />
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
