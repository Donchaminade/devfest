"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  FileText,
  Mail,
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
  ZoomIn,
} from "lucide-react";
import { ShareMenu } from "@/components/ShareMenu";
import {
  createGoodieOrder,
  validatePromoCode,
  type CreatedGoodieOrder,
} from "@/lib/api";
import {
  computePromoForSubtotal,
  formatFcfa,
  getGoodieSlug,
  resolveGoodiePriceFcfa,
  statusStyle,
} from "@/lib/goodies";
import { buildWhatsAppUrl } from "@/lib/seed-data";
import { getSiteUrl } from "@/lib/site-url";
import type { GoodieItem, PromoCodeValidationData } from "@/lib/types";

export function GoodieDetailClient({
  item,
  relatedItems = [],
}: {
  item: GoodieItem;
  relatedItems?: GoodieItem[];
}) {
  const defaultSize =
    item.sizes && item.sizes.length > 0 ? item.sizes[0] : "Unique";

  const [selectedSize, setSelectedSize] = useState<string>(defaultSize);
  const [qty, setQty] = useState<number>(1);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerNote, setCustomerNote] = useState("");

  // Promo code state
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] =
    useState<PromoCodeValidationData | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);

  // Submission state
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    order: CreatedGoodieOrder;
    emailSent: boolean;
  } | null>(null);

  // Image lightbox state
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const canonicalSlug = getGoodieSlug(item);
  const [shareUrl, setShareUrl] = useState(
    () => `${getSiteUrl()}/boutique/${canonicalSlug}`
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    setShareUrl(`${window.location.origin}/boutique/${canonicalSlug}`);
    setSelectedSize(defaultSize);
    setQty(1);
    setPromoInput("");
    setAppliedPromo(null);
    setPromoError(null);
    setPromoLoading(false);
    setOrderError(null);
    setConfirmedOrder(null);
    setLightboxOpen(false);

    const params = new URLSearchParams(window.location.search);
    const sizeParam = params.get("size");
    if (sizeParam && item.sizes && item.sizes.includes(sizeParam)) {
      setSelectedSize(sizeParam);
    }
    const promoParam = params.get("promo");
    if (promoParam) {
      const clean = promoParam.trim().toUpperCase();
      setPromoInput(clean);
      const base = resolveGoodiePriceFcfa(item);
      void validatePromoCode(clean, base > 0 ? base : 10000).then((res) => {
        if (!cancelled && res.ok) {
          setAppliedPromo(res.data);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [canonicalSlug, defaultSize, item]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  const st = statusStyle(item.status);
  const isSoldOut = item.status === "Épuisé";
  const unitPrice = resolveGoodiePriceFcfa(item);
  const subtotalFcfa = unitPrice * qty;

  const promoCalc = useMemo(() => {
    if (!appliedPromo) {
      return { discountFcfa: 0, finalFcfa: subtotalFcfa };
    }
    return computePromoForSubtotal(appliedPromo, subtotalFcfa);
  }, [appliedPromo, subtotalFcfa]);

  const handleApplyPromo = async () => {
    const clean = promoInput.trim().toUpperCase();
    if (!clean) {
      setPromoError("Saisissez un code promo avant de valider.");
      return;
    }
    setPromoLoading(true);
    setPromoError(null);
    const res = await validatePromoCode(clean, subtotalFcfa > 0 ? subtotalFcfa : 10000);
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

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim()) {
      setOrderError("Merci de remplir votre nom, email et téléphone.");
      return;
    }
    setSubmittingOrder(true);
    setOrderError(null);

    const res = await createGoodieOrder({
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      customerNote: customerNote.trim() || undefined,
      promoCode: appliedPromo?.code || undefined,
      items: [
        {
          goodieId: item.id,
          name: item.name,
          variant: selectedSize || "Unique",
          qty,
          unitPriceFcfa: unitPrice,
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

  const quickWaMsg =
    "Bonjour GDG Lomé ! Je souhaite réserver le goodie : " +
    item.name +
    (item.sizes && item.sizes.length > 0 && selectedSize
      ? " (Taille " + selectedSize + ")"
      : "") +
    ".";

  const displayPrice =
    item.onPromo && item.promoPriceLabel ? item.promoPriceLabel : item.priceLabel;
  const shareText = `Découvrez ${item.name} (${displayPrice}) dans la boutique officielle GDG Lomé !`;

  return (
    <div className="apf-container py-8 sm:py-12">
      {/* Top breadcrumb / back link */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/boutique"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white dark:bg-[#161922] px-4 py-2 text-xs sm:text-sm font-semibold text-[#111827] dark:text-white transition-colors hover:border-[#4285F4] hover:text-[#4285F4]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à la boutique
        </Link>

        <nav
          aria-label="Fil d'Ariane"
          className="hidden sm:flex items-center gap-2 text-xs font-semibold text-[#64748B] dark:text-slate-400"
        >
          <Link href="/" className="hover:text-[#4285F4] transition-colors">
            Accueil
          </Link>
          <span>/</span>
          <Link href="/boutique" className="hover:text-[#4285F4] transition-colors">
            Boutique
          </Link>
          <span>/</span>
          <span className="max-w-[220px] truncate text-[#111827] dark:text-white">
            {item.name}
          </span>
        </nav>
      </div>

      {/* Main 2-column e-commerce layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Product Image & Details */}
        <div className="lg:col-span-6 space-y-5">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-[var(--border)] bg-[#F1F3F4] dark:bg-[#161922]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.image}
              alt={item.name}
              onClick={() => setLightboxOpen(true)}
              className="h-full w-full cursor-zoom-in object-cover transition-transform duration-500 hover:scale-[1.02]"
            />

            <div className="absolute top-4 left-4 flex flex-wrap gap-1.5">
              <span
                className="rounded-full px-3 py-1 text-xs font-bold shadow-sm"
                style={{ backgroundColor: st.bg, color: st.text }}
              >
                {item.status}
              </span>
              {item.onPromo && (
                <span className="rounded-full bg-[#EA4335] px-3 py-1 text-xs font-bold text-white shadow-sm">
                  Promo
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Agrandir la photo du produit"
              className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-[#111827]/80 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-[#111827]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
              Agrandir
            </button>
          </div>

          {/* Product Details & Info Card */}
          <div className="rounded-3xl border border-[var(--border)] bg-white dark:bg-[#161922] p-6 space-y-4">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-2">
                À propos de cet article
              </h2>
              <p className="text-sm leading-relaxed text-[#374151] dark:text-slate-300">
                {item.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-4 text-xs">
              <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#1E2230] p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  Catégorie
                </p>
                <p className="mt-0.5 font-bold text-[#111827] dark:text-white">
                  {item.category}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#1E2230] p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  Édition
                </p>
                <p className="mt-0.5 font-bold text-[#111827] dark:text-white">
                  {item.edition || "Officielle GDG Lomé"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-2xl border border-[#4285F4]/20 bg-[#EFF6FF] dark:bg-[#4285F4]/10 p-3.5 text-xs text-[#1E3A8A] dark:text-[#BFDBFE]">
              <Package className="mt-0.5 h-4 w-4 shrink-0 text-[#4285F4]" />
              <p className="leading-relaxed">
                <strong>Retrait &amp; règlement simple :</strong> aucun paiement en ligne requis.
                Votre reçu PDF officiel est envoyé par e-mail dès la réservation, puis notre équipe
                vous contacte pour le règlement et la remise.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Title, Price, Share & Full-Page Reservation Form */}
        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-[var(--border)] bg-white dark:bg-[#161922] p-6 sm:p-7 space-y-6">
            {/* Header + Price + Share */}
            <div className="space-y-4 border-b border-[var(--border)] pb-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#4285F4]">
                    Boutique officielle GDG Lomé · {item.category}
                  </p>
                  <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold leading-tight text-[#111827] dark:text-white">
                    {item.name}
                  </h1>
                </div>
                <ShareMenu
                  url={shareUrl}
                  title={`${item.name} — Boutique GDG Lomé`}
                  text={shareText}
                  align="right"
                  variant="compact"
                />
              </div>

              <div className="flex flex-wrap items-baseline gap-3">
                {appliedPromo && promoCalc.discountFcfa > 0 ? (
                  <>
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#137333]">
                      {formatFcfa(promoCalc.finalFcfa)}
                    </span>
                    <span className="text-sm font-semibold line-through text-[#64748B]">
                      {formatFcfa(subtotalFcfa)}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-xs font-bold text-[#137333]">
                      <Tag className="h-3 w-3" />
                      {appliedPromo.code}
                    </span>
                  </>
                ) : item.onPromo && item.promoPriceLabel ? (
                  <>
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#EA4335]">
                      {item.promoPriceLabel}
                    </span>
                    <span className="text-sm font-semibold line-through text-[#64748B]">
                      {item.priceLabel}
                    </span>
                  </>
                ) : (
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-white">
                    {item.priceLabel}
                  </span>
                )}
                {qty > 1 && (
                  <span className="text-xs font-semibold text-[#64748B]">
                    ({formatFcfa(unitPrice)} / unité)
                  </span>
                )}
              </div>
            </div>

            {/* Order Area */}
            {isSoldOut ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#EA4335]/25 bg-[#FCE8E6] p-4 text-sm text-[#C5221F]">
                  <p className="font-bold">Cet article est actuellement épuisé.</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    Contactez l&apos;équipe GDG Lomé sur WhatsApp pour être informé(e) du prochain
                    réassort.
                  </p>
                </div>
                <a
                  href={buildWhatsAppUrl(
                    `Bonjour GDG Lomé ! Quand le goodie "${item.name}" sera-t-il de nouveau disponible ?`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#34A853] hover:bg-[#2a8c44] px-5 py-3 text-sm font-bold text-white transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  Demander le prochain réassort sur WhatsApp
                </a>
              </div>
            ) : confirmedOrder ? (
              <div className="space-y-5">
                <div className="flex items-start gap-3 rounded-2xl border border-[#34A853]/30 bg-[#E6F4EA] p-4">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-[#137333] mt-0.5" />
                  <div className="space-y-1 text-sm">
                    <p className="font-bold text-[#137333]">
                      Commande N° {confirmedOrder.order.orderNumber} enregistrée !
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

                <div className="rounded-2xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] p-4 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-[#64748B] dark:text-slate-400">Article</span>
                    <span className="font-bold text-right text-[#111827] dark:text-white">
                      {qty}× {item.name} ({selectedSize})
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#64748B] dark:text-slate-400">Sous-total</span>
                    <span className="font-semibold text-[#111827] dark:text-white">
                      {formatFcfa(confirmedOrder.order.subtotalFcfa)}
                    </span>
                  </div>
                  {confirmedOrder.order.promoCode &&
                    confirmedOrder.order.discountFcfa > 0 && (
                      <div className="flex justify-between gap-3 text-[#137333] font-semibold">
                        <span>Code promo ({confirmedOrder.order.promoCode})</span>
                        <span>-{formatFcfa(confirmedOrder.order.discountFcfa)}</span>
                      </div>
                    )}
                  <div className="flex justify-between gap-3 border-t border-[var(--border)] pt-2.5 text-base font-extrabold text-[#111827] dark:text-white">
                    <span>Net à payer</span>
                    <span>{formatFcfa(confirmedOrder.order.totalFcfa)}</span>
                  </div>
                </div>

                <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                  Pas de paiement en ligne : notre équipe vous appellera au{" "}
                  <strong className="text-[#111827] dark:text-white">
                    {confirmedOrder.order.customerPhone}
                  </strong>{" "}
                  pour confirmer le règlement et la remise. Dès validation, vous recevrez un nouveau
                  reçu PDF portant la mention <strong>PAYÉ</strong>.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={buildWhatsAppUrl(
                      "Bonjour GDG Lomé ! Je viens de réserver ma commande " +
                        confirmedOrder.order.orderNumber +
                        " (" +
                        qty +
                        "x " +
                        item.name +
                        ", Net : " +
                        formatFcfa(confirmedOrder.order.totalFcfa) +
                        ")."
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#34A853] hover:bg-[#2a8c44] px-5 py-3 text-sm font-bold text-white transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Discuter sur WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedOrder(null);
                      setQty(1);
                      setCustomerNote("");
                    }}
                    className="rounded-full border border-[var(--border)] bg-white dark:bg-[#1E2230] px-5 py-3 text-sm font-semibold text-[#111827] dark:text-white hover:border-[#4285F4]"
                  >
                    Nouvelle réservation
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmOrder} className="space-y-5">
                {/* Size & Quantity row */}
                <div className="flex flex-wrap items-end justify-between gap-4">
                  {item.sizes && item.sizes.length > 0 && (
                    <div className="space-y-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                        Taille
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {item.sizes.map((sz) => {
                          const active = selectedSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => setSelectedSize(sz)}
                              className={
                                "gdg-filter rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors" +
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

                  <div className="space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                      Quantité
                    </label>
                    <div className="inline-flex items-center rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230]">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        aria-label="Diminuer la quantité"
                        className="px-3.5 py-2 text-[#5F6368] hover:text-[#111827] dark:hover:text-white"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-[2.5rem] text-center text-sm font-extrabold text-[#111827] dark:text-white">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.min(20, q + 1))}
                        aria-label="Augmenter la quantité"
                        className="px-3.5 py-2 text-[#5F6368] hover:text-[#111827] dark:hover:text-white"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Buyer fields */}
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#111827] dark:text-white mb-1.5">
                      Nom complet *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ex : Kofi Mensah"
                      className="w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3.5 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:bg-white dark:focus:bg-[#161922] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111827] dark:text-white mb-1.5">
                      Email (pour le reçu PDF) *
                    </label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="vous@exemple.com"
                      className="w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3.5 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:bg-white dark:focus:bg-[#161922] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111827] dark:text-white mb-1.5">
                      Téléphone / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+228 90 00 00 00"
                      className="w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3.5 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:bg-white dark:focus:bg-[#161922] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#111827] dark:text-white mb-1.5">
                      Note / Point de retrait (optionnel)
                    </label>
                    <input
                      type="text"
                      value={customerNote}
                      onChange={(e) => setCustomerNote(e.target.value)}
                      placeholder="Ex : Retrait au prochain événement ou livraison Lomé centre"
                      className="w-full rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3.5 py-2.5 text-sm text-[#111827] dark:text-white focus:border-[#4285F4] focus:bg-white dark:focus:bg-[#161922] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Inline Promo Code */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#111827] dark:text-white">
                    Code promo (optionnel)
                  </label>
                  {appliedPromo ? (
                    <div className="flex items-center justify-between rounded-xl border border-[#34A853]/30 bg-[#E6F4EA] px-3.5 py-2 text-xs font-semibold text-[#137333]">
                      <span className="inline-flex items-center gap-1.5">
                        <Tag className="h-3.5 w-3.5" />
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
                        className="rounded-full p-1 hover:bg-[#137333]/10"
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
                        className="flex-1 rounded-xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] px-3.5 py-2.5 text-xs font-mono font-bold tracking-wider text-[#111827] dark:text-white focus:border-[#4285F4] focus:bg-white dark:focus:bg-[#161922] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={promoLoading}
                        onClick={() => void handleApplyPromo()}
                        className="rounded-xl border border-[var(--border)] bg-white dark:bg-[#1E2230] hover:bg-[#E8F0FE] hover:border-[#4285F4] hover:text-[#1967D2] px-4 py-2.5 text-xs font-bold text-[#111827] dark:text-white transition-colors"
                      >
                        {promoLoading ? "..." : "Appliquer"}
                      </button>
                    </div>
                  )}
                  {promoError && (
                    <p className="text-xs font-medium text-[#C5221F]">{promoError}</p>
                  )}
                </div>

                {/* Live Totals Summary */}
                <div className="rounded-2xl border border-[var(--border)] bg-[#F8FAFC] dark:bg-[#1E2230] p-4 space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#64748B] dark:text-slate-400">
                    <span>
                      Sous-total ({qty}× {formatFcfa(unitPrice)})
                    </span>
                    <span className="font-semibold text-[#111827] dark:text-white">
                      {formatFcfa(subtotalFcfa)}
                    </span>
                  </div>
                  {appliedPromo && promoCalc.discountFcfa > 0 && (
                    <div className="flex justify-between text-[#137333] font-semibold">
                      <span>Remise ({appliedPromo.code})</span>
                      <span>-{formatFcfa(promoCalc.discountFcfa)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[var(--border)] pt-2 text-base font-extrabold text-[#111827] dark:text-white">
                    <span>Net à payer</span>
                    <span>{formatFcfa(promoCalc.finalFcfa)}</span>
                  </div>
                </div>

                {orderError && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#EA4335]/30 bg-[#FCE8E6] px-3.5 py-2.5 text-xs font-medium text-[#C5221F]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{orderError}</span>
                  </div>
                )}

                <div className="space-y-2.5">
                  <button
                    type="submit"
                    disabled={submittingOrder}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#4285F4] hover:bg-[#3367D6] disabled:opacity-60 px-6 py-3.5 text-sm font-bold text-white transition-colors"
                  >
                    <FileText className="h-4 w-4" />
                    {submittingOrder
                      ? "Enregistrement & génération du reçu PDF..."
                      : "Confirmer ma réservation (reçu PDF par email)"}
                  </button>

                  <a
                    href={buildWhatsAppUrl(quickWaMsg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-white dark:bg-[#1E2230] hover:border-[#34A853] hover:text-[#137333] px-5 py-2.5 text-xs font-bold text-[#111827] dark:text-white transition-colors"
                  >
                    <MessageCircle className="h-4 w-4 text-[#34A853]" />
                    Ou poser une question rapide sur WhatsApp
                  </a>
                </div>

                <p className="text-center text-[11px] text-[#64748B] dark:text-slate-400 flex items-center justify-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  Aucun paiement en ligne requis — paiement lors de la confirmation avec
                  l&apos;équipe.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Related Goodies */}
      {relatedItems.length > 0 && (
        <section className="mt-14 pt-10 border-t border-[var(--border)]">
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#111827] dark:text-white flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#F9AB00]" />
              Autres goodies de la boutique
            </h2>
            <Link
              href="/boutique"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#4285F4] hover:underline"
            >
              Voir tout
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {relatedItems.map((rel) => {
              const relHref = `/boutique/${getGoodieSlug(rel)}`;
              const relSt = statusStyle(rel.status);
              return (
                <Link
                  key={rel.id}
                  href={relHref}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-white dark:bg-[#161922] transition-all hover:border-[#4285F4]/60 hover:shadow-md"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1F3F4]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={rel.image}
                      alt={rel.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span
                      className="absolute top-3 left-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: relSt.bg, color: relSt.text }}
                    >
                      {rel.status}
                    </span>
                  </div>
                  <div className="flex flex-1 items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        {rel.category}
                      </p>
                      <h3 className="mt-0.5 truncate text-sm font-bold text-[#111827] dark:text-white group-hover:text-[#4285F4]">
                        {rel.name}
                      </h3>
                    </div>
                    <span className="shrink-0 text-sm font-extrabold text-[#111827] dark:text-white">
                      {rel.onPromo && rel.promoPriceLabel
                        ? rel.promoPriceLabel
                        : rel.priceLabel}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Product Image Fullscreen Lightbox */}
      {lightboxOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={item.name}
            onClick={() => setLightboxOpen(false)}
          >
            <div
              className="relative flex max-h-[90vh] max-w-4xl flex-col items-center"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="absolute -top-11 right-0 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/25"
                aria-label="Fermer l'aperçu"
              >
                <X className="h-4 w-4" />
                Fermer
              </button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image}
                alt={item.name}
                className="max-h-[80vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
              />
              <p className="mt-3 text-xs font-semibold text-white/90">
                {item.name} · {displayPrice}
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
