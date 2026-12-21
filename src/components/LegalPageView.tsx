import React from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Mail, ShieldCheck, ScrollText } from "lucide-react";
import { parseLegalMarkdown, type LegalBlock } from "@/lib/legal-content";
import { CONTACT_EMAIL } from "@/lib/seed-data";

type InlineToken = { kind: "text" | "bold" | "link"; value: string; href?: string };

const INLINE_RE = /(\*\*[^*]+\*\*)|(\[[^\]]+\]\((?:https?:\/\/|mailto:)[^)\s]+\))|(https?:\/\/[^\s)]+)|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

function tokenizeInline(text: string): InlineToken[] {
  const out: InlineToken[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ kind: "text", value: text.slice(last, idx) });
    const token = m[0];
    if (m[1]) out.push({ kind: "bold", value: token.slice(2, -2) });
    else if (m[2]) {
      const mm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (mm) out.push({ kind: "link", value: mm[1], href: mm[2] });
    } else if (m[3]) {
      const clean = token.replace(/[.,;:]$/, "");
      out.push({ kind: "link", value: clean, href: clean });
      if (clean.length < token.length) out.push({ kind: "text", value: token.slice(clean.length) });
    } else if (m[4]) out.push({ kind: "link", value: token, href: "mailto:" + token });
    last = idx + token.length;
  }
  if (last < text.length) out.push({ kind: "text", value: text.slice(last) });
  return out;
}

function Inline({ text }: { text: string }) {
  return (
    <>
      {tokenizeInline(text).map((t, i) => {
        if (t.kind === "bold") {
          return (
            <strong key={i} className="font-semibold text-[#202124]">
              <Inline text={t.value} />
            </strong>
          );
        }
        if (t.kind === "link" && t.href) {
          const external = t.href.startsWith("http");
          return (
            <a
              key={i}
              href={t.href}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="break-words font-medium text-[#1A73E8] underline decoration-[#1A73E8]/30 underline-offset-2 hover:decoration-[#1A73E8]"
            >
              {t.value}
            </a>
          );
        }
        return <React.Fragment key={i}>{t.value}</React.Fragment>;
      })}
    </>
  );
}

export interface LegalPageViewProps {
  kind: "legal" | "privacy";
  title: string;
  content: string;
  updatedAt: string | null;
  /** true quand l'API est momentanément injoignable : on n'affiche pas de texte potentiellement obsolète. */
  unavailable?: boolean;
}

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lome" });
}

export function LegalPageView({ kind, title, content, updatedAt, unavailable = false }: LegalPageViewProps) {
  const blocks = parseLegalMarkdown(content);
  const sections: { heading: Extract<LegalBlock, { type: "heading" }> | null; blocks: LegalBlock[] }[] = [];
  for (const b of blocks) {
    if (b.type === "heading" && b.level === 2) {
      sections.push({ heading: b, blocks: [] });
      continue;
    }
    if (!sections.length) sections.push({ heading: null, blocks: [] });
    sections[sections.length - 1].blocks.push(b);
  }
  const headings = blocks.filter((b): b is Extract<typeof b, { type: "heading" }> => b.type === "heading" && b.level === 2);
  const updated = formatDate(updatedAt);
  const other =
    kind === "legal"
      ? { href: "/confidentialite", label: "Politique de confidentialité & RGPD", icon: ShieldCheck }
      : { href: "/mentions-legales", label: "Mentions légales", icon: ScrollText };
  const OtherIcon = other.icon;
  const accent = kind === "legal" ? "#4285F4" : "#34A853";

  return (
    <div className="bg-white">
      <header className="border-b border-[#E5E7EB] bg-[#F8F9FA]">
        <div className="cadre pt-10 pb-8 sm:pt-14 sm:pb-10">
          <nav aria-label="Fil d'Ariane" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-[#5F6368]">
            <Link href="/" className="hover:text-[#202124]">
              Accueil
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#202124]">{kind === "legal" ? "Mentions légales" : "Confidentialité & RGPD"}</span>
          </nav>
          <div className="mb-4 flex items-center gap-1" aria-hidden="true">
            <span className="h-1 w-6 rounded-full bg-[#4285F4]" />
            <span className="h-1 w-6 rounded-full bg-[#EA4335]" />
            <span className="h-1 w-6 rounded-full bg-[#FBBC04]" />
            <span className="h-1 w-6 rounded-full bg-[#34A853]" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: accent }}>
            GDG Lomé · Informations légales
          </p>
          <h1 className="mt-2 break-words text-3xl font-bold tracking-tight text-[#202124] sm:text-4xl md:text-5xl">{title}</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5F6368] sm:text-base">
            {kind === "legal"
              ? "Informations légales relatives au site officiel de GDG Lomé (Google Developer Group Lomé), Lomé, Togo."
              : "Comment GDG Lomé collecte, utilise et protège vos données personnelles, et comment exercer vos droits."}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5F6368]">
            {updated && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                Dernière mise à jour : {updated}
              </span>
            )}
            <Link href={other.href} className="inline-flex items-center gap-1.5 font-medium text-[#202124] hover:underline">
              <OtherIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {other.label}
            </Link>
          </div>
        </div>
      </header>

      <div className="cadre grid grid-cols-1 gap-8 py-10 lg:grid-cols-12 lg:gap-12 lg:py-14">
        {!unavailable && headings.length > 1 && (
          <aside className="hidden lg:col-span-4 lg:block xl:col-span-3">
            <nav aria-label="Sommaire" className="rounded-2xl border border-[#E5E7EB] bg-white p-5 lg:sticky lg:top-24">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#5F6368]">Sommaire</p>
              <ol className="space-y-2 text-sm">
                {headings.map((h) => (
                  <li key={h.id}>
                    <a href={"#" + h.id} className="block leading-snug text-[#3C4043] hover:text-[#1A73E8]">
                      {h.text.replace(/\*\*/g, "")}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>
        )}

        <div className={!unavailable && headings.length > 1 ? "min-w-0 lg:col-span-8 xl:col-span-9" : "min-w-0 lg:col-span-12"}>
          {unavailable ? (
            <section className="rounded-2xl border border-[#E5E7EB] bg-white px-5 py-8 text-center sm:px-7 sm:py-10">
              <h2 className="text-lg font-semibold text-[#202124]">Contenu momentanément indisponible</h2>
              <p className="mx-auto mt-2 max-w-lg text-[15px] leading-7 text-[#3C4043]">
                Cette page n&apos;a pas pu être chargée pour le moment. Merci de réessayer dans quelques instants, ou
                d&apos;écrire à{" "}
                <a href={"mailto:" + CONTACT_EMAIL} className="font-medium text-[#1A73E8] underline underline-offset-2">
                  {CONTACT_EMAIL}
                </a>{" "}
                pour obtenir ces informations.
              </p>
            </section>
          ) : (
          <article className="space-y-5">
            {sections.map((sec, si) => (
              <section
                key={si}
                id={sec.heading?.id}
                className="scroll-mt-24 rounded-2xl border border-[#E5E7EB] bg-white px-5 py-5 sm:px-7 sm:py-6"
              >
                {sec.heading && (
                  <h2 className="mb-3 text-lg font-semibold tracking-tight text-[#202124] sm:text-xl">
                    <Inline text={sec.heading.text} />
                  </h2>
                )}
                <div className="space-y-3 text-[15px] leading-7 text-[#3C4043]">
                  {sec.blocks.map((b, bi) => {
                    if (b.type === "heading") {
                      return (
                        <h3 key={bi} id={b.id} className="scroll-mt-24 pt-1 text-base font-semibold text-[#202124]">
                          <Inline text={b.text} />
                        </h3>
                      );
                    }
                    if (b.type === "list") {
                      return (
                        <ul key={bi} className="space-y-2 pl-1">
                          {b.items.map((item, ii) => (
                            <li key={ii} className="flex gap-3">
                              <span
                                className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full"
                                style={{ backgroundColor: accent }}
                                aria-hidden="true"
                              />
                              <span className="min-w-0 break-words">
                                <Inline text={item} />
                              </span>
                            </li>
                          ))}
                        </ul>
                      );
                    }
                    if (b.type === "paragraph") {
                      return (
                        <p key={bi} className="break-words">
                          <Inline text={b.text} />
                        </p>
                      );
                    }
                    return null;
                  })}
                </div>
              </section>
            ))}
          </article>
          )}

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-5 sm:p-6">
              <p className="text-sm font-semibold text-[#202124]">Une question ?</p>
              <p className="mt-1 text-sm leading-relaxed text-[#5F6368]">
                L&apos;équipe GDG Lomé vous répond à l&apos;adresse officielle de la communauté.
              </p>
              <a
                href={"mailto:" + CONTACT_EMAIL}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#202124] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3C4043]"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                {CONTACT_EMAIL}
              </a>
            </div>
            <Link
              href={other.href}
              className="group flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-5 transition-colors hover:border-[#C7CBD1] sm:p-6"
            >
              <div>
                <p className="text-sm font-semibold text-[#202124]">À lire aussi</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5F6368]">{other.label}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1A73E8]">
                Consulter la page
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
