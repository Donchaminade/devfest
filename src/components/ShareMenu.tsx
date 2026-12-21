"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, Share2 } from "lucide-react";

interface ShareMenuProps {
  url: string;
  title: string;
  text: string;
  align?: "left" | "right";
  variant?: "compact" | "button";
  label?: string;
}

export function ShareMenu({
  url,
  title,
  text,
  align = "right",
  variant = "compact",
  label = "Partager",
}: ShareMenuProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleNativeShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.share({
        title,
        text,
        url,
      });
      setOpen(false);
    } catch {
      // cancelled by user
    }
  };

  const links = [
    {
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`,
      dot: "#25D366",
    },
    {
      label: "X (Twitter)",
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
      dot: "#111827",
    },
    {
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      dot: "#1877F2",
    },
    {
      label: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
      dot: "#0A66C2",
    },
  ];

  return (
    <div
      ref={rootRef}
      className="relative inline-block"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${label} : ${title}`}
        className={
          variant === "button"
            ? "inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-white dark:bg-[#1E2230] px-4 py-2.5 text-sm font-semibold text-[#111827] dark:text-white transition-colors hover:border-[#4285F4] hover:text-[#4285F4]"
            : "inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-white dark:bg-[#1E2230] px-3 py-1.5 text-xs font-semibold text-[#374151] dark:text-slate-200 transition-colors hover:border-[#4285F4] hover:text-[#4285F4]"
        }
      >
        <Share2 className={variant === "button" ? "h-4 w-4" : "h-3.5 w-3.5"} />
        <span>{label}</span>
      </button>

      {open && (
        <div
          role="menu"
          className={
            "absolute z-[90] mt-2 w-56 rounded-2xl border border-[var(--border)] bg-white dark:bg-[#161922] p-1.5 shadow-xl " +
            (align === "left" ? "left-0" : "right-0")
          }
        >
          <button
            type="button"
            onClick={handleCopy}
            className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#111827] dark:text-white transition-colors hover:bg-[#F3F4F6] dark:hover:bg-[#1E2230]"
          >
            <span className="inline-flex items-center gap-2">
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#34A853]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#4285F4]" />
              )}
              {copied ? "Lien copié !" : "Copier le lien"}
            </span>
          </button>

          <div className="my-1 border-t border-[var(--border)]" />

          {links.map((lk) => (
            <a
              key={lk.label}
              href={lk.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold text-[#111827] dark:text-white transition-colors hover:bg-[#F3F4F6] dark:hover:bg-[#1E2230]"
            >
              <span className="inline-flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: lk.dot }}
                />
                {lk.label}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#94A3B8]" />
            </a>
          ))}

          {canNativeShare && (
            <>
              <div className="my-1 border-t border-[var(--border)]" />
              <button
                type="button"
                onClick={handleNativeShare}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#4285F4] transition-colors hover:bg-[#EFF6FF] dark:hover:bg-[#1E2230]"
              >
                <Share2 className="h-3.5 w-3.5" />
                Autres options…
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
