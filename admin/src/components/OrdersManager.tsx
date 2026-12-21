"use client";

import { confirmDelete } from "@/lib/swal";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Mail,
  MessageCircle,
  PackageCheck,
  Phone,
  Printer,
  RefreshCw,
  Search,
  ShoppingBag,
  Tag,
  Trash2,
  TrendingUp,
  Bot,
  Loader2,
  X,
} from "lucide-react";

export type OrderPaymentStatus = "pending" | "paid" | "cancelled";
export type OrderDeliveryStatus = "pending" | "delivered";

export interface GoodieOrderItem {
  goodieId?: string;
  name: string;
  variant?: string;
  qty: number;
  unitPriceFcfa: number;
  lineTotalFcfa: number;
}

export interface AdminGoodieOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerNote?: string | null;
  items: GoodieOrderItem[];
  subtotalFcfa: number;
  promoCode?: string | null;
  discountFcfa: number;
  totalFcfa: number;
  paymentStatus: OrderPaymentStatus;
  paidAt?: string | null;
  deliveryStatus: OrderDeliveryStatus;
  deliveredAt?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface OrdersStats {
  totalOrders: number;
  paidCount: number;
  pendingPaymentCount: number;
  deliveredCount: number;
  pendingDeliveryCount: number;
  revenuePaidFcfa: number;
  revenuePendingFcfa: number;
  totalDiscountFcfa: number;
  revenueGrossPaidFcfa: number;
}

interface OrdersManagerProps {
  apiUrl: string;
  canDelete: boolean;
  isReadOnly: boolean;
  onNotify: (msg: string) => void;
}

type OrderFilter = "all" | "pending_payment" | "paid" | "to_deliver" | "delivered";

const LOCAL_CACHE_KEY = "gdg-admin-goodies-orders-cache";

function getAuthHeaders(withJson = true): Record<string, string> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("gdg-admin-token") || "" : "";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (withJson) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = "Bearer " + token;
  return headers;
}

function formatFcfa(amount: number): string {
  return new Intl.NumberFormat("fr-FR").format(Math.round(amount || 0)) + " FCFA";
}

function formatDateShort(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function computeStatsFromOrders(orders: AdminGoodieOrder[]): OrdersStats {
  let paidCount = 0;
  let pendingPaymentCount = 0;
  let deliveredCount = 0;
  let pendingDeliveryCount = 0;
  let revenuePaidFcfa = 0;
  let revenuePendingFcfa = 0;
  let totalDiscountFcfa = 0;
  let revenueGrossPaidFcfa = 0;

  for (const o of orders) {
    if (o.paymentStatus === "paid") {
      paidCount += 1;
      revenuePaidFcfa += o.totalFcfa || 0;
      revenueGrossPaidFcfa += o.subtotalFcfa || 0;
    } else if (o.paymentStatus === "pending") {
      pendingPaymentCount += 1;
      revenuePendingFcfa += o.totalFcfa || 0;
    }
    if (o.paymentStatus !== "cancelled") {
      totalDiscountFcfa += o.discountFcfa || 0;
      if (o.deliveryStatus === "delivered") {
        deliveredCount += 1;
      } else {
        pendingDeliveryCount += 1;
      }
    }
  }

  return {
    totalOrders: orders.length,
    paidCount,
    pendingPaymentCount,
    deliveredCount,
    pendingDeliveryCount,
    revenuePaidFcfa,
    revenuePendingFcfa,
    totalDiscountFcfa,
    revenueGrossPaidFcfa,
  };
}

function normalizePhoneForWhatsApp(phone: string): string {
  const digits = (phone || "").replace(/[^d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("228")) return digits;
  if (digits.length === 8) return "228" + digits;
  return digits;
}

export default function OrdersManager({
  apiUrl,
  canDelete,
  isReadOnly,
  onNotify,
}: OrdersManagerProps) {
  const [orders, setOrders] = useState<AdminGoodieOrder[]>([]);
  const [stats, setStats] = useState<OrdersStats>(() => computeStatsFromOrders([]));
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [offlineMode, setOfflineMode] = useState(false);
  const [aiSummary, setAiSummary] = useState<{ text: string; mode: string } | null>(null);
  const [aiSummaryLoading, setAiSummaryLoading] = useState(false);

  const handleSummarizeOrders = async () => {
    if (aiSummaryLoading) return;
    setAiSummaryLoading(true);
    try {
      const res = await fetch(apiUrl + "/admin/ai/summarize-orders", {
        method: "POST",
        headers: getAuthHeaders(true),
      });
      const json = await res.json().catch(() => ({}));
      const d = json?.data ?? json;
      if (res.ok && typeof d?.summary === "string" && d.summary.trim() !== "") {
        setAiSummary({ text: d.summary.trim(), mode: d.mode || "fallback" });
        return;
      }
      throw new Error("fallback");
    } catch {
      const fmt = (n: number) => n.toLocaleString("fr-FR") + " FCFA";
      const fallback =
        stats.totalOrders === 0
          ? "Aucune commande de goodies enregistrée pour le moment."
          : `${stats.totalOrders} commande(s) active(s) : ${fmt(stats.revenuePaidFcfa)} encaissé net (${stats.paidCount} payée(s)), ${fmt(stats.revenuePendingFcfa)} en attente sur ${stats.pendingPaymentCount} commande(s) à appeler, et ${stats.deliveredCount}/${stats.totalOrders} livrée(s).`;
      setAiSummary({ text: fallback, mode: "fallback" });
    } finally {
      setAiSummaryLoading(false);
    }
  };

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl + "/admin/orders", {
        headers: getAuthHeaders(false),
        cache: "no-store",
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      const list: AdminGoodieOrder[] = Array.isArray(json?.data?.orders)
        ? json.data.orders
        : Array.isArray(json?.data)
        ? json.data
        : [];
      setOrders(list);
      setStats(json?.data?.stats ? json.data.stats : computeStatsFromOrders(list));
      setOfflineMode(false);
      if (typeof window !== "undefined") {
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(list));
      }
    } catch {
      setOfflineMode(true);
      if (typeof window !== "undefined") {
        const cached = localStorage.getItem(LOCAL_CACHE_KEY);
        if (cached) {
          try {
            const parsed = JSON.parse(cached) as AdminGoodieOrder[];
            if (Array.isArray(parsed)) {
              setOrders(parsed);
              setStats(computeStatsFromOrders(parsed));
            }
          } catch {
            // ignore corrupt cache
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === "pending_payment" && o.paymentStatus !== "pending") return false;
      if (filter === "paid" && o.paymentStatus !== "paid") return false;
      if (
        filter === "to_deliver" &&
        (o.deliveryStatus === "delivered" || o.paymentStatus === "cancelled")
      ) {
        return false;
      }
      if (filter === "delivered" && o.deliveryStatus !== "delivered") return false;
      if (!q) return true;
      const itemsText = o.items
        .map((it) => it.name + " " + (it.variant || ""))
        .join(" ")
        .toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        (o.promoCode || "").toLowerCase().includes(q) ||
        itemsText.includes(q)
      );
    });
  }, [orders, search, filter]);

  const handleTogglePayment = async (order: AdminGoodieOrder) => {
    if (isReadOnly || busyId) return;
    const nextStatus: OrderPaymentStatus = order.paymentStatus === "paid" ? "pending" : "paid";
    setBusyId(order.id);
    try {
      const res = await fetch(apiUrl + "/admin/orders/" + encodeURIComponent(order.id), {
        method: "PUT",
        headers: getAuthHeaders(true),
        body: JSON.stringify({ paymentStatus: nextStatus }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Mise à jour impossible");
      }
      const updated: AdminGoodieOrder = json.data?.order || {
        ...order,
        paymentStatus: nextStatus,
        paidAt: nextStatus === "paid" ? new Date().toISOString() : null,
      };
      setOrders((prev) => {
        const nextList = prev.map((item) => (item.id === order.id ? updated : item));
        setStats(computeStatsFromOrders(nextList));
        if (typeof window !== "undefined") {
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(nextList));
        }
        return nextList;
      });
      if (nextStatus === "paid") {
        if (json.data?.paymentEmailSent) {
          onNotify(
            "Paiement confirmé (" +
              order.orderNumber +
              ") — reçu PDF Payé envoyé à " +
              order.customerEmail +
              "."
          );
        } else {
          onNotify("Paiement confirmé (" + order.orderNumber + ") — Chiffre d'affaires mis à jour.");
        }
      } else {
        onNotify("Commande " + order.orderNumber + " remise en attente de paiement.");
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Erreur lors de la mise à jour du paiement.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleDelivery = async (order: AdminGoodieOrder) => {
    if (isReadOnly || busyId) return;
    const nextStatus: OrderDeliveryStatus =
      order.deliveryStatus === "delivered" ? "pending" : "delivered";
    setBusyId(order.id);
    try {
      const res = await fetch(apiUrl + "/admin/orders/" + encodeURIComponent(order.id), {
        method: "PUT",
        headers: getAuthHeaders(true),
        body: JSON.stringify({ deliveryStatus: nextStatus }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Mise à jour impossible");
      }
      const updated: AdminGoodieOrder = json.data?.order || {
        ...order,
        deliveryStatus: nextStatus,
        deliveredAt: nextStatus === "delivered" ? new Date().toISOString() : null,
      };
      setOrders((prev) => {
        const nextList = prev.map((item) => (item.id === order.id ? updated : item));
        setStats(computeStatsFromOrders(nextList));
        if (typeof window !== "undefined") {
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(nextList));
        }
        return nextList;
      });
      if (nextStatus === "delivered") {
        if (json.data?.deliveryEmailSent) {
          onNotify(
            "Commande livrée (" +
              order.orderNumber +
              ") — email de remerciement + reçu PDF envoyé à " +
              order.customerEmail +
              "."
          );
        } else {
          onNotify("Commande " + order.orderNumber + " marquée comme livrée.");
        }
      } else {
        onNotify("Commande " + order.orderNumber + " remise en attente de livraison.");
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Erreur lors de la mise à jour de la livraison.");
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenReceiptPdf = async (order: AdminGoodieOrder) => {
    try {
      const res = await fetch(
        apiUrl + "/admin/orders/" + encodeURIComponent(order.id) + "/receipt.pdf",
        {
          headers: {
            Authorization: getAuthHeaders(false).Authorization || "",
            Accept: "application/pdf",
          },
        }
      );
      if (!res.ok) throw new Error("Impossible de télécharger le reçu (HTTP " + res.status + ")");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const win = window.open(url, "_blank", "noopener,noreferrer");
      if (!win) {
        const a = document.createElement("a");
        a.href = url;
        a.download = "recu-" + order.orderNumber + ".pdf";
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Téléchargement du reçu PDF impossible.");
    }
  };

  const handleDeleteOrder = async (order: AdminGoodieOrder) => {
    if (!canDelete || isReadOnly || busyId) return;
    const confirmed = await confirmDelete({
      title: "Supprimer la commande ?",
      text:
        "Supprimer définitivement la commande " +
        order.orderNumber +
        " (" +
        order.customerName +
        ") ? Cette action est irréversible.",
    });
    if (!confirmed) {
      return;
    }
    setBusyId(order.id);
    try {
      const res = await fetch(apiUrl + "/admin/orders/" + encodeURIComponent(order.id), {
        method: "DELETE",
        headers: getAuthHeaders(false),
      });
      if (!res.ok) throw new Error("Suppression impossible");
      setOrders((prev) => {
        const nextList = prev.filter((item) => item.id !== order.id);
        setStats(computeStatsFromOrders(nextList));
        if (typeof window !== "undefined") {
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(nextList));
        }
        return nextList;
      });
      onNotify("Commande " + order.orderNumber + " supprimée.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Erreur lors de la suppression.");
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      "N° Commande",
      "Date",
      "Acheteur",
      "Téléphone",
      "Email",
      "Articles",
      "Sous-total (FCFA)",
      "Code promo",
      "Remise (FCFA)",
      "Net (FCFA)",
      "Statut Paiement",
      "Statut Livraison",
      "Note",
    ];
    const escapeCell = (val: unknown) => {
      const s = String(val ?? "").replace(/"/g, '""');
      return '"' + s + '"';
    };
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      formatDateShort(o.createdAt),
      o.customerName,
      o.customerPhone,
      o.customerEmail,
      o.items.map((i) => i.qty + "x " + i.name + (i.variant ? " (" + i.variant + ")" : "")).join(" | "),
      o.subtotalFcfa,
      o.promoCode || "",
      o.discountFcfa,
      o.totalFcfa,
      o.paymentStatus === "paid" ? "Payé" : o.paymentStatus === "cancelled" ? "Annulé" : "En attente",
      o.deliveryStatus === "delivered" ? "Livré" : "En attente",
      o.customerNote || "",
    ]);
    const csv = "﻿" + [header, ...rows].map((r) => r.map(escapeCell).join(";")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "commandes-goodies-gdg-lome-" + new Date().toISOString().slice(0, 10) + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    onNotify(filteredOrders.length + " commande(s) exportée(s) en CSV.");
  };

  const handlePrintList = () => {
    window.print();
  };

  const filterPills: { id: OrderFilter; label: string; count: number }[] = [
    { id: "all", label: "Toutes", count: orders.length },
    { id: "pending_payment", label: "À appeler / En attente", count: stats.pendingPaymentCount },
    { id: "paid", label: "Payées", count: stats.paidCount },
    { id: "to_deliver", label: "À livrer", count: stats.pendingDeliveryCount },
    { id: "delivered", label: "Livrées", count: stats.deliveredCount },
  ];

  return (
    <div className="space-y-6">
      {/* === SCREEN VIEW (hidden during A4 print) === */}
      <div className="space-y-6 print:hidden">
        {/* Top Revenue KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="kpi-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                Chiffre d&apos;affaires encaissé
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#137333]">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#137333]">
              {formatFcfa(stats.revenuePaidFcfa)}
            </div>
            <p className="mt-1 text-xs text-[#5F6368]">
              {stats.paidCount} payée(s) · brut {formatFcfa(stats.revenueGrossPaidFcfa)}
            </p>
          </div>

          <div className="kpi-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                En attente de paiement
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF7E0] text-[#B06000]">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#B06000]">
              {formatFcfa(stats.revenuePendingFcfa)}
            </div>
            <p className="mt-1 text-xs text-[#5F6368]">
              {stats.pendingPaymentCount} commande(s) à appeler / confirmer
            </p>
          </div>

          <div className="kpi-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                Remises codes promo
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1967D2]">
                <Tag className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#161519]">
              {formatFcfa(stats.totalDiscountFcfa)}
            </div>
            <p className="mt-1 text-xs text-[#5F6368]">
              Réductions déduites automatiquement du CA
            </p>
          </div>

          <div className="kpi-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                Livraisons &amp; Retraits
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#161519]">
                <PackageCheck className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#161519]">
              {stats.deliveredCount} / {stats.totalOrders}
            </div>
            <p className="mt-1 text-xs text-[#5F6368]">
              {stats.pendingDeliveryCount} commande(s) encore à remettre
            </p>
          </div>
        </div>

        {/* Toolbar */}
        <div className="rounded-2xl border border-[#DFE4ED] bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[230px] max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6368]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher acheteur, téléphone, email, n° ou code promo..."
                className="w-full rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] pl-9 pr-3 py-2 text-xs text-[#161519] focus:border-[#4285F4] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSummarizeOrders()}
                disabled={aiSummaryLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#4285F4] bg-[#E8F0FE] px-3 py-2 text-xs font-semibold text-[#1967D2] transition-colors hover:bg-[#D2E3FC] disabled:opacity-50"
              >
                {aiSummaryLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Bot className="h-3.5 w-3.5" />
                )}
                Résumé IA
              </button>
              <button
                type="button"
                onClick={() => void loadOrders()}
                disabled={loading}
                className="adm-btn-soft inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs font-semibold text-[#161519]"
              >
                <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
                Actualiser
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredOrders.length === 0}
                className="adm-btn-soft inline-flex items-center gap-1.5 rounded-xl border border-[#DFE4ED] bg-white px-3 py-2 text-xs font-semibold text-[#161519]"
              >
                <Download className="h-3.5 w-3.5" />
                Exporter CSV
              </button>
              <button
                type="button"
                onClick={handlePrintList}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#161519] hover:bg-[#2B2A30] px-4 py-2 text-xs font-semibold text-white transition-colors"
              >
                <Printer className="h-3.5 w-3.5" />
                Imprimer la liste (A4)
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#F1F5F9]">
            <div className="flex flex-wrap items-center gap-1.5">
              {filterPills.map((pill) => {
                const active = filter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setFilter(pill.id)}
                    className={
                      "rounded-full px-3 py-1 text-xs font-semibold transition-colors " +
                      (active
                        ? "bg-[#4285F4] text-white"
                        : "bg-[#F8FAFC] text-[#5F6368] hover:bg-[#E8F0FE] hover:text-[#1967D2]")
                    }
                  >
                    {pill.label}{" "}
                    <span className={active ? "opacity-90" : "opacity-70"}>({pill.count})</span>
                  </button>
                );
              })}
            </div>
            {offlineMode && (
              <span className="text-[11px] font-medium text-[#B06000]">
                Mode cache local (API indisponible)
              </span>
            )}
          </div>
        </div>

        {aiSummary && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#D2E3FC] bg-[#F8FAFC] px-4 py-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#4285F4] text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#111827]">
                    Synthèse IA des commandes
                  </span>
                  <span className="rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[10px] font-bold text-[#1967D2]">
                    {aiSummary.mode === "xai" ? "Grok" : "Synthèse locale"}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#374151]">
                  {aiSummary.text}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAiSummary(null)}
              aria-label="Fermer la synthèse IA"
              className="shrink-0 rounded-lg p-1 text-[#5F6368] hover:bg-[#E5E7EB] hover:text-[#111827]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Orders Table */}
        <div className="rounded-2xl border border-[#DFE4ED] bg-white overflow-hidden">
          {loading && orders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#5F6368]">
              Chargement des commandes Goodies...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F8FAFC] text-[#5F6368]">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-[#161519]">Aucune commande trouvée</p>
              <p className="text-xs text-[#5F6368]">
                Les réservations passées sur /boutique apparaîtront ici automatiquement avec leur reçu PDF.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DFE4ED] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                    <th className="py-3 px-2.5">Commande</th>
                    <th className="py-3 px-2.5">Acheteur &amp; Contact</th>
                    <th className="py-3 px-2.5">Articles</th>
                    <th className="py-3 px-2.5">Promo &amp; Net</th>
                    <th className="py-3 px-2 text-center">Payé</th>
                    <th className="py-3 px-2 text-center">Livré</th>
                    <th className="py-3 px-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F6] text-xs">
                  {filteredOrders.map((order) => {
                    const isPaid = order.paymentStatus === "paid";
                    const isDelivered = order.deliveryStatus === "delivered";
                    const isBusy = busyId === order.id;
                    const waDigits = normalizePhoneForWhatsApp(order.customerPhone);
                    const waText = encodeURIComponent(
                      "Bonjour " +
                        order.customerName +
                        ", c'est l'équipe GDG Lomé au sujet de votre commande " +
                        order.orderNumber +
                        " (" +
                        formatFcfa(order.totalFcfa) +
                        ")."
                    );

                    return (
                      <tr key={order.id} className="hover:bg-[#FAFCFF] transition-colors align-top">
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <div className="font-bold text-[#161519]">{order.orderNumber}</div>
                          <div className="mt-0.5 text-[11px] text-[#5F6368]">
                            {formatDateShort(order.createdAt)}
                          </div>
                          {isPaid && isDelivered ? (
                            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-bold text-[#137333]">
                              <CheckCircle2 className="h-3 w-3" /> Soldée &amp; livrée
                            </span>
                          ) : isPaid ? (
                            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[10px] font-bold text-[#1967D2]">
                              Payée · À livrer
                            </span>
                          ) : (
                            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-2 py-0.5 text-[10px] font-bold text-[#B06000]">
                              En attente paiement
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-2.5 max-w-[205px]">
                          <div className="font-bold text-[#161519]">{order.customerName}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                            <a
                              href={"tel:" + order.customerPhone}
                              className="inline-flex items-center gap-1 font-medium text-[#1967D2] hover:underline"
                            >
                              <Phone className="h-3 w-3" />
                              {order.customerPhone}
                            </a>
                            {waDigits && (
                              <a
                                href={"https://wa.me/" + waDigits + "?text=" + waText}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#137333] hover:bg-[#D2EBD9]"
                                title="Contacter sur WhatsApp"
                              >
                                <MessageCircle className="h-2.5 w-2.5" />
                                WhatsApp
                              </a>
                            )}
                          </div>
                          <a
                            href={"mailto:" + order.customerEmail}
                            className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#5F6368] hover:text-[#161519]"
                          >
                            <Mail className="h-3 w-3" />
                            {order.customerEmail}
                          </a>
                          {order.customerNote && (
                            <p className="mt-1 text-[11px] text-[#5F6368] italic">
                              Note : {order.customerNote}
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-2.5 max-w-[185px]">
                          <ul className="space-y-1">
                            {order.items.map((it, idx) => (
                              <li key={idx} className="text-[#161519]">
                                <span className="font-bold">{it.qty}×</span> {it.name}
                                {it.variant && (
                                  <span className="ml-1 rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#5F6368]">
                                    {it.variant}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </td>

                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <div className="font-extrabold text-[#161519]">
                            {formatFcfa(order.totalFcfa)}
                          </div>
                          {order.promoCode && order.discountFcfa > 0 ? (
                            <div className="mt-1 space-y-0.5">
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-bold text-[#137333]">
                                <Tag className="h-2.5 w-2.5" />
                                {order.promoCode} (-{formatFcfa(order.discountFcfa)})
                              </span>
                              <div className="text-[10px] text-[#5F6368] line-through">
                                Brut : {formatFcfa(order.subtotalFcfa)}
                              </div>
                            </div>
                          ) : (
                            <div className="mt-0.5 text-[10px] text-[#5F6368]">Sans code promo</div>
                          )}
                        </td>

                        {/* 1-click Payé checkbox */}
                        <td className="py-3 px-1.5 text-center">
                          <button
                            type="button"
                            disabled={isReadOnly || isBusy}
                            onClick={() => void handleTogglePayment(order)}
                            title={
                              isPaid
                                ? "Marqué Payé (cliquer pour remettre en attente)"
                                : "Cocher Payé et envoyer le reçu PDF Payé par email"
                            }
                            className={
                              "inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors " +
                              (isPaid
                                ? "border-[#34A853] bg-[#34A853] text-white hover:bg-[#2a8c44]"
                                : "border-[#DFE4ED] bg-white text-[#5F6368] hover:border-[#34A853] hover:text-[#137333]")
                            }
                          >
                            <span
                              className={
                                "flex h-4 w-4 items-center justify-center rounded " +
                                (isPaid
                                  ? "bg-white/20 text-white"
                                  : "border border-[#CBD5E1] bg-[#F8FAFC]")
                              }
                            >
                              {isPaid && <Check className="h-3 w-3" />}
                            </span>
                            Payé
                          </button>
                        </td>

                        {/* 1-click Livré checkbox */}
                        <td className="py-3 px-1.5 text-center">
                          <button
                            type="button"
                            disabled={isReadOnly || isBusy}
                            onClick={() => void handleToggleDelivery(order)}
                            title={
                              isDelivered
                                ? "Marqué Livré (cliquer pour remettre en attente)"
                                : "Cocher Livré et envoyer l'email automatique de livraison"
                            }
                            className={
                              "inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors " +
                              (isDelivered
                                ? "border-[#4285F4] bg-[#4285F4] text-white hover:bg-[#3367D6]"
                                : "border-[#DFE4ED] bg-white text-[#5F6368] hover:border-[#4285F4] hover:text-[#1967D2]")
                            }
                          >
                            <span
                              className={
                                "flex h-4 w-4 items-center justify-center rounded " +
                                (isDelivered
                                  ? "bg-white/20 text-white"
                                  : "border border-[#CBD5E1] bg-[#F8FAFC]")
                              }
                            >
                              {isDelivered && <Check className="h-3 w-3" />}
                            </span>
                            Livré
                          </button>
                        </td>

                        <td className="py-3 px-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleOpenReceiptPdf(order)}
                              className="adm-btn-soft inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#161519]"
                              title="Ouvrir / télécharger le reçu PDF"
                            >
                              <FileText className="h-3.5 w-3.5 text-[#4285F4]" />
                              PDF
                            </button>
                            {canDelete && !isReadOnly && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteOrder(order)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DFE4ED] bg-white text-[#5F6368] hover:border-[#EA4335] hover:bg-[#FCE8E6] hover:text-[#C5221F] transition-colors"
                                title="Supprimer la commande"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* === DEDICATED CLEAN A4 PRINT SHEET (visible only when printing) === */}
      <div className="hidden print:block text-black bg-white">
        <div className="flex items-start justify-between border-b-2 border-black pb-3 mb-4">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">
              GDG Lomé — Liste des commandes Goodies
            </h1>
            <p className="text-[11px] text-gray-700">
              Suivi des appels, encaissements &amp; remises · {filteredOrders.length} commande(s)
              affichée(s)
            </p>
          </div>
          <div className="text-right text-[11px]">
            <div className="font-bold">Imprimé le {formatDateShort(new Date().toISOString())}</div>
            <div>info@gdglome.org · +228 99 18 16 25</div>
          </div>
        </div>

        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr className="border-b border-black bg-gray-100">
              <th className="border border-gray-400 px-1.5 py-1.5 text-left">N°</th>
              <th className="border border-gray-400 px-1.5 py-1.5 text-left">Acheteur</th>
              <th className="border border-gray-400 px-1.5 py-1.5 text-left">Téléphone</th>
              <th className="border border-gray-400 px-1.5 py-1.5 text-left">Email</th>
              <th className="border border-gray-400 px-1.5 py-1.5 text-left">Articles</th>
              <th className="border border-gray-400 px-1.5 py-1.5 text-left">Promo</th>
              <th className="border border-gray-400 px-1.5 py-1.5 text-right">Net FCFA</th>
              <th className="border border-gray-400 px-1.5 py-1.5 text-center">Payé</th>
              <th className="border border-gray-400 px-1.5 py-1.5 text-center">Livré</th>
            </tr>
          </thead>
          <tbody>
            {filteredOrders.map((o) => (
              <tr key={o.id}>
                <td className="border border-gray-400 px-1.5 py-1 font-bold whitespace-nowrap">
                  {o.orderNumber}
                </td>
                <td className="border border-gray-400 px-1.5 py-1 font-semibold">
                  {o.customerName}
                </td>
                <td className="border border-gray-400 px-1.5 py-1 whitespace-nowrap">
                  {o.customerPhone}
                </td>
                <td className="border border-gray-400 px-1.5 py-1">{o.customerEmail}</td>
                <td className="border border-gray-400 px-1.5 py-1">
                  {o.items
                    .map((i) => i.qty + "x " + i.name + (i.variant ? " (" + i.variant + ")" : ""))
                    .join(", ")}
                </td>
                <td className="border border-gray-400 px-1.5 py-1 whitespace-nowrap">
                  {o.promoCode ? o.promoCode + " (-" + o.discountFcfa + ")" : "—"}
                </td>

                <td className="border border-gray-400 px-1.5 py-1 text-right font-bold whitespace-nowrap">
                  {formatFcfa(o.totalFcfa)}
                </td>
                <td className="border border-gray-400 px-1.5 py-1 text-center font-mono whitespace-nowrap">
                  {o.paymentStatus === "paid" ? "[X]" : "[ ]"}
                </td>
                <td className="border border-gray-400 px-1.5 py-1 text-center font-mono whitespace-nowrap">
                  {o.deliveryStatus === "delivered" ? "[X]" : "[ ]"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 border-t-2 border-black pt-3 flex items-center justify-between text-xs">
          <div className="space-y-0.5">
            <div>
              <strong>Total commandes :</strong> {stats.totalOrders} ({stats.paidCount} payées ·{" "}
              {stats.pendingPaymentCount} en attente · {stats.deliveredCount} livrées)
            </div>
            <div>
              <strong>Remises codes promo cumulées :</strong> {formatFcfa(stats.totalDiscountFcfa)}
            </div>
          </div>
          <div className="text-right space-y-0.5">
            <div className="text-sm font-extrabold">
              CHIFFRE D&apos;AFFAIRES ENCAISSÉ : {formatFcfa(stats.revenuePaidFcfa)}
            </div>
            <div className="text-[11px]">
              En attente de règlement : {formatFcfa(stats.revenuePendingFcfa)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
