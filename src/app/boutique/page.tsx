"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  X,
} from "lucide-react";
import { PageHero } from "@/components/apf/PageHero";
import { useSiteData } from "@/lib/store";
import {
  createGoodieOrder,
  validatePromoCode,
  type CreatedGoodieOrder,
} from "@/lib/api";
import { buildWhatsAppUrl } from "@/lib/seed-data";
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
  return (
    Math.max(0, Math.round(amount))
      .toString()
      .replace(/B(?=(d{3})+(?!d))/g, " ") + " FCFA"
  );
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

  // Promo code state (shared between banner & reservation modal)
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeValidationData | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);

  // Reservation modal state
  const [modalItem, setModalItem] = useState<GoodieItem | null>(null);
  const [modalSize, setModalSize] = useState<string>("");
  const [modalQty, setModalQty] = useState<number>(1);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    order: CreatedGoodieOrder;
    emailSent: boolean;
  } | null>(null);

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
    if (modalItem) {
      return resolveGoodiePriceFcfa(modalItem) * modalQty;
    }
    const first = filtered[0] ?? goodies[0];
    return first ? resolveGoodiePriceFcfa(first) : 5000;
  }, [modalItem, modalQty, filtered, goodies]);

  const handleApplyPromo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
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

  const openReservationModal = (item: GoodieItem, chosenSize: string) => {
    setModalItem(item);
    setModalSize(chosenSize || (item.sizes && item.sizes[0]) || "Standard");
    setModalQty(1);
    setOrderError(null);
    setConfirmedOrder(null);
  };

  const closeReservationModal = () => {
    setModalItem(null);
    setOrderError(null);
    setConfirmedOrder(null);
  };

  const modalUnitPrice = modalItem ? resolveGoodiePriceFcfa(modalItem) : 0;
  const modalSubtotal = modalUnitPrice * modalQty;
  const modalPromoCalc =
    appliedPromo && modalSubtotal > 0
      ? computePromoForSubtotal(appliedPromo, modalSubtotal)
      : { discountFcfa: 0, finalFcfa: modalSubtotal };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalItem) return;
    setOrderError(null);
    setSubmittingOrder(true);

    const res = await createGoodieOrder({
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      customerNote: customerNote.trim() || undefined,
      promoCode: appliedPromo ? appliedPromo.code : undefined,
      items: [
        {
          goodieId: modalItem.id,
          name: modalItem.name,
          variant: modalSize || "Standard",
          qty: modalQty,
          unitPriceFcfa: modalUnitPrice,
        },
      ],
    });

    setSubmittingOrder(false);
    if (!res.ok) {
      setOrderError(res.error);
      return;
    }
    setConfirmedOrder(res.data);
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
        subtitle="T-shirts DevFest, tote bags, mugs et stickers officiels GDG Lomé. Réservez vos goodies en ligne, recevez immédiatement votre reçu PDF par email et réglez lors de la confirmation."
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
                  className={
                    "gdg-filter rounded-full px-3.5 py-1.5 text-xs font-semibold border" +
                    (active ? " is-active" : "")
                  }
                >
                  {st}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => {
              const active = catFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={
                    "gdg-filter rounded-full px-3 py-1.5 text-xs font-medium border" +
                    (active ? " is-active" : "")
                  }
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Promo Code Banner */}
        <div
          className="rounded-2xl border bg-white p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1967D2]">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#161519]">
                Vous avez un code promo GDG Lomé ?
              </p>
              <p className="text-xs text-[#5F6368]">
                Appliquez votre code pour voir le prix remisé sur tous les articles et sur votre reçu PDF.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 w-full md:w-auto md:min-w-[320px]">
            {appliedPromo ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#34A853]/30 bg-[#E6F4EA] px-3.5 py-2 text-xs font-semibold text-[#137333]">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    Code <strong>{appliedPromo.code}</strong> appliqué (
                    {appliedPromo.discountType === "percent"
                      ? "-" + appliedPromo.discountValue + "%"
                      : "-" + formatFcfa(appliedPromo.discountValue)}
                    )
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRemovePromo}
                  aria-label="Retirer le code promo"
                  className="shrink-0 rounded-full p-1 hover:bg-[#137333]/10 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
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
            const quickWaMsg =
              "Bonjour GDG Lomé, je souhaite un renseignement sur : " +
              item.name +
              (chosenSize ? " (Taille " + chosenSize + ")" : "") +
              ".";

            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-[24px] card-surface"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1F3F4]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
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
                      <h3 className="mt-0.5 text-base font-bold text-[#161519]">
                        {item.name}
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
                        <div className="text-sm font-extrabold text-[#161519]">
                          {item.priceLabel}
                        </div>
                      )}
                    </div>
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
                          onClick={() => openReservationModal(item, chosenSize)}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#4285F4] hover:bg-[#3367D6] px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                        >
                          <ShoppingBag className="h-4 w-4" />
                          Réserver (reçu PDF)
                        </button>
                        <a
                          href={buildWhatsAppUrl(quickWaMsg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={"Poser une question WhatsApp sur " + item.name}
                          title="Discuter sur WhatsApp"
                          className="gdg-btn-soft flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-[#137333]"
                        >
                          <MessageCircle className="h-4 w-4" />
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

      {/* === RESERVATION MODAL === */}
      {modalItem && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reservation-modal-title"
        >
          <div className="relative w-full max-w-lg max-h-[90vh] flex flex-col rounded-3xl bg-white border border-[#DFE4ED] shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#EEF2F6] px-5 py-3.5 shrink-0">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#4285F4]">
                  Boutique officielle GDG Lomé
                </p>
                <h2 id="reservation-modal-title" className="text-base font-extrabold text-[#161519]">
                  {confirmedOrder ? "Réservation confirmée !" : "Réserver votre goodie"}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeReservationModal}
                aria-label="Fermer la fenêtre"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DFE4ED] text-[#5F6368] hover:bg-[#F8FAFC] hover:text-[#161519]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {confirmedOrder ? (
              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="flex items-start gap-3 rounded-2xl border border-[#34A853]/30 bg-[#E6F4EA] p-4">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-[#137333] mt-0.5" />
                  <div className="space-y-1 text-sm">
                    <p className="font-bold text-[#137333]">
                      Commande N° {confirmedOrder.order.orderNumber} enregistrée
                    </p>
                    <p className="text-xs text-[#1E4620]">
                      {confirmedOrder.emailSent
                        ? "Votre reçu PDF officiel a été envoyé à " +
                          confirmedOrder.order.customerEmail +
                          "."
                        : "Votre réservation est enregistrée. Un reçu PDF sera envoyé à " +
                          confirmedOrder.order.customerEmail +
                          "."}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#DFE4ED] bg-[#F8FAFC] p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#5F6368]">Article</span>
                    <span className="font-bold text-[#161519]">
                      {modalQty}× {modalItem.name} ({modalSize})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5F6368]">Sous-total</span>
                    <span className="font-semibold text-[#161519]">
                      {formatFcfa(confirmedOrder.order.subtotalFcfa)}
                    </span>
                  </div>
                  {confirmedOrder.order.promoCode && confirmedOrder.order.discountFcfa > 0 && (
                    <div className="flex justify-between text-[#137333] font-semibold">
                      <span>Code promo ({confirmedOrder.order.promoCode})</span>
                      <span>-{formatFcfa(confirmedOrder.order.discountFcfa)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[#DFE4ED] pt-2 text-sm font-extrabold text-[#161519]">
                    <span>Net à payer</span>
                    <span>{formatFcfa(confirmedOrder.order.totalFcfa)}</span>
                  </div>
                </div>

                <p className="text-xs text-[#5F6368] leading-relaxed">
                  Pas de paiement en ligne : notre équipe vous appellera au{" "}
                  <strong>{confirmedOrder.order.customerPhone}</strong> pour confirmer le règlement
                  et la remise. Dès validation, vous recevrez un nouveau reçu PDF portant la mention{" "}
                  <strong>PAYÉ</strong>.
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <a
                    href={buildWhatsAppUrl(
                      "Bonjour GDG Lomé ! Je viens de réserver ma commande " +
                        confirmedOrder.order.orderNumber +
                        " (" +
                        modalQty +
                        "x " +
                        modalItem.name +
                        ", Net : " +
                        formatFcfa(confirmedOrder.order.totalFcfa) +
                        ")."
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#34A853] hover:bg-[#2a8c44] px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Discuter sur WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={closeReservationModal}
                    className="rounded-full border border-[#DFE4ED] bg-white px-5 py-2.5 text-sm font-semibold text-[#161519] hover:bg-[#F8FAFC]"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmOrder} className="p-5 space-y-3 overflow-y-auto">
                {/* Selected product summary */}
                <div className="flex items-center gap-3 rounded-2xl border border-[#DFE4ED] bg-[#F8FAFC] p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={modalItem.image}
                    alt={modalItem.name}
                    className="h-14 w-14 rounded-xl object-cover shrink-0 border border-[#DFE4ED]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-xs text-[#161519] truncate">{modalItem.name}</div>
                    <div className="text-[11px] text-[#5F6368]">
                      Prix unitaire : <strong>{formatFcfa(modalUnitPrice)}</strong>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                      {modalItem.sizes && modalItem.sizes.length > 0 && (
                        <select
                          value={modalSize}
                          onChange={(e) => setModalSize(e.target.value)}
                          aria-label="Taille"
                          className="rounded-lg border border-[#DFE4ED] bg-white px-2 py-1 text-[11px] font-semibold text-[#161519]"
                        >
                          {modalItem.sizes.map((sz) => (
                            <option key={sz} value={sz}>
                              Taille : {sz}
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="inline-flex items-center rounded-lg border border-[#DFE4ED] bg-white">
                        <button
                          type="button"
                          onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                          aria-label="Diminuer la quantité"
                          className="px-2 py-0.5 text-[#5F6368] hover:text-[#161519]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2 text-xs font-bold text-[#161519]">{modalQty}</span>
                        <button
                          type="button"
                          onClick={() => setModalQty((q) => Math.min(20, q + 1))}
                          aria-label="Augmenter la quantité"
                          className="px-2 py-0.5 text-[#5F6368] hover:text-[#161519]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Buyer fields */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#161519] mb-1">
                      Nom complet *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ex : Kofi Mensah"
                      className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#161519] mb-1">
                      Email (pour le reçu PDF) *
                    </label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="vous@exemple.com"
                      className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#161519] mb-1">
                      Téléphone / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+228 90 00 00 00"
                      className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#161519] mb-1">
                      Note / Point de retrait (optionnel)
                    </label>
                    <input
                      type="text"
                      value={customerNote}
                      onChange={(e) => setCustomerNote(e.target.value)}
                      placeholder="Ex : Retrait au prochain événement ou livraison Lomé centre"
                      className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-2 text-xs text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Inline Promo Code inside Modal */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#161519]">
                    Code promo (optionnel)
                  </label>
                  {appliedPromo ? (
                    <div className="flex items-center justify-between rounded-xl border border-[#34A853]/30 bg-[#E6F4EA] px-3 py-1.5 text-xs font-semibold text-[#137333]">
                      <span>
                        Code <strong>{appliedPromo.code}</strong> appliqué (-
                        {formatFcfa(modalPromoCalc.discountFcfa)})
                      </span>
                      <button
                        type="button"
                        onClick={handleRemovePromo}
                        className="rounded-full p-0.5 hover:bg-[#137333]/10"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value.toUpperCase());
                          if (promoError) setPromoError(null);
                        }}
                        placeholder="Ex : DEVFEST20"
                        className="flex-1 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] px-3 py-1.5 text-xs font-mono font-bold tracking-wider text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={promoLoading}
                        onClick={() => void handleApplyPromo()}
                        className="rounded-xl border border-[#DFE4ED] bg-white hover:bg-[#E8F0FE] hover:border-[#4285F4] hover:text-[#1967D2] px-3.5 py-1.5 text-xs font-semibold text-[#161519] transition-colors"
                      >
                        {promoLoading ? "..." : "Appliquer"}
                      </button>
                    </div>
                  )}
                  {promoError && (
                    <p className="text-[11px] font-medium text-[#C5221F]">{promoError}</p>
                  )}
                </div>

                {/* Live Totals Summary */}
                <div className="rounded-2xl border border-[#DFE4ED] bg-[#F8FAFC] p-3 space-y-1 text-xs">
                  <div className="flex justify-between text-[#5F6368]">
                    <span>Sous-total ({modalQty} article{modalQty > 1 ? "s" : ""})</span>
                    <span className="font-semibold text-[#161519]">{formatFcfa(modalSubtotal)}</span>
                  </div>
                  {appliedPromo && modalPromoCalc.discountFcfa > 0 && (
                    <div className="flex justify-between text-[#137333] font-semibold">
                      <span>Remise ({appliedPromo.code})</span>
                      <span>-{formatFcfa(modalPromoCalc.discountFcfa)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[#DFE4ED] pt-1.5 text-sm font-extrabold text-[#161519]">
                    <span>Net à payer</span>
                    <span>{formatFcfa(modalPromoCalc.finalFcfa)}</span>
                  </div>
                </div>

                {orderError && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-3 py-2 text-xs font-medium text-[#C5221F]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{orderError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingOrder}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#4285F4] hover:bg-[#3367D6] disabled:opacity-60 px-5 py-2.5 text-sm font-bold text-white transition-colors"
                >
                  <FileText className="h-4 w-4" />
                  {submittingOrder
                    ? "Enregistrement & génération du reçu PDF..."
                    : "Confirmer ma réservation (reçu PDF par email)"}
                </button>
                <p className="text-center text-[11px] text-[#5F6368] flex items-center justify-center gap-1">
                  <Mail className="h-3 w-3" />
                  Aucun paiement en ligne requis — paiement lors de la confirmation avec l&apos;équipe.
                </p>
              </form>
            )}
          </div>
        </div>
        , document.body
      )}
    </div>
  );
}
