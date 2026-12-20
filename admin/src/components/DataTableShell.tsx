"use client";

import React from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

interface DataTableShellProps {
  title: string;
  count: number;
  search: string;
  onSearchChange: (v: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
  children: React.ReactNode;
}

export function DataTableShell({
  title,
  count,
  search,
  onSearchChange,
  searchPlaceholder = "Rechercher...",
  filters,
  page,
  totalPages,
  onPageChange,
  children,
}: DataTableShellProps) {
  const safeTotal = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotal);

  return (
    <div className="rounded-2xl border border-[#DFE4ED] bg-white overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[#DFE4ED] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <h3 className="text-sm font-bold text-[#161519]">{title}</h3>
          <span className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-xs font-bold text-[#1A56DB]">
            {count}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6368]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                onSearchChange(e.target.value);
                onPageChange(1);
              }}
              placeholder={searchPlaceholder}
              className="w-full sm:w-56 rounded-xl border border-[#DFE4ED] bg-[#F8FAFC] pl-8 pr-3 py-1.5 text-xs text-[#161519] outline-none focus:border-[#4285F4] focus:bg-white"
            />
          </div>
          {filters}
        </div>
      </div>

      <div className="overflow-x-auto">{children}</div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DFE4ED] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#5F6368]">
        <span>
          Page <strong className="text-[#161519]">{safePage}</strong> sur{" "}
          <strong className="text-[#161519]">{safeTotal}</strong> ({count} élément{count > 1 ? "s" : ""})
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 font-semibold text-[#161519] hover:border-[#4285F4] disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Précédent
          </button>
          <button
            type="button"
            disabled={safePage >= safeTotal}
            onClick={() => onPageChange(safePage + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DFE4ED] bg-white px-2.5 py-1 font-semibold text-[#161519] hover:border-[#4285F4] disabled:opacity-40"
          >
            Suivant
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
