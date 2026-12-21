import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ExternalLink, Github, Globe, Instagram, Linkedin, Mail, MapPin, MessageCircle } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";
import { fetchContactInfo, withWhatsAppText } from "@/lib/contact-info";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact · GDG Lomé",
  description:
    "Contactez l'équipe GDG Lomé (Google Developer Group Lomé), Lomé, Togo : formulaire de contact, email, WhatsApp et réseaux sociaux (LinkedIn, X, Instagram).",
  alternates: { canonical: "/contact" },
};

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function handleFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/+$/, "");
    if (/wa\.me|whatsapp\.com/.test(u.hostname)) return "";
    if (/linkedin\.com/.test(u.hostname)) return "GDG Lomé";
    const last = path.split("/").filter(Boolean).pop() || "";
    return last ? "@" + last.replace(/^@/, "") : u.hostname;
  } catch {
    return "";
  }
}

export default async function ContactPage() {
  const info = await fetchContactInfo();
  const waHref = withWhatsAppText(info.whatsappUrl, "Bonjour GDG Lomé, je souhaite entrer en contact avec la communauté.");

  const socials = [
    { key: "whatsapp", label: "WhatsApp", hint: info.contactPhone || "Écrire sur WhatsApp", href: waHref, icon: <MessageCircle className="h-5 w-5" aria-hidden="true" />, color: "#1E8E3E" },
    { key: "linkedin", label: "LinkedIn", hint: handleFromUrl(info.linkedinUrl), href: info.linkedinUrl, icon: <Linkedin className="h-5 w-5" aria-hidden="true" />, color: "#1A73E8" },
    { key: "x", label: "X (Twitter)", hint: handleFromUrl(info.xUrl), href: info.xUrl, icon: <XIcon className="h-4 w-4" />, color: "#202124" },
    { key: "instagram", label: "Instagram", hint: handleFromUrl(info.instagramUrl), href: info.instagramUrl, icon: <Instagram className="h-5 w-5" aria-hidden="true" />, color: "#EA4335" },
    { key: "gdg", label: "GDG Community", hint: "Chapitre Lomé", href: info.gdgCommunityUrl, icon: <Globe className="h-5 w-5" aria-hidden="true" />, color: "#4285F4" },
    { key: "github", label: "GitHub", hint: handleFromUrl(info.githubUrl), href: info.githubUrl, icon: <Github className="h-5 w-5" aria-hidden="true" />, color: "#202124" },
  ].filter((s) => s.href);

  const coords = [
    info.contactEmail && {
      key: "email",
      label: "Email",
      value: info.contactEmail,
      href: "mailto:" + info.contactEmail,
      external: false,
      icon: <Mail className="h-5 w-5" aria-hidden="true" />,
      color: "#4285F4",
    },
    info.whatsappUrl && {
      key: "whatsapp",
      label: "WhatsApp",
      value: info.contactPhone || "Écrire sur WhatsApp",
      href: waHref,
      external: true,
      icon: <MessageCircle className="h-5 w-5" aria-hidden="true" />,
      color: "#1E8E3E",
    },
    info.contactLocation && {
      key: "location",
      label: "Localisation",
      value: info.contactLocation,
      href: "",
      external: false,
      icon: <MapPin className="h-5 w-5" aria-hidden="true" />,
      color: "#EA4335",
    },
  ].filter(Boolean) as { key: string; label: string; value: string; href: string; external: boolean; icon: ReactNode; color: string }[];

  return (
    <div className="bg-white">
      <header className="border-b border-[#E5E7EB] bg-[#F8F9FA]">
        <div className="cadre pt-10 pb-8 sm:pt-14 sm:pb-10">
          <nav aria-label="Fil d'Ariane" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-[#5F6368]">
            <Link href="/" className="hover:text-[#202124]">
              Accueil
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#202124]">Contact</span>
          </nav>
          <div className="mb-4 flex items-center gap-1" aria-hidden="true">
            <span className="h-1 w-6 rounded-full bg-[#4285F4]" />
            <span className="h-1 w-6 rounded-full bg-[#EA4335]" />
            <span className="h-1 w-6 rounded-full bg-[#FBBC04]" />
            <span className="h-1 w-6 rounded-full bg-[#34A853]" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4285F4]">GDG Lomé · Contact</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#202124] sm:text-4xl md:text-5xl">Contactez-nous</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5F6368] sm:text-base">
            Une question, une proposition de partenariat ou d&apos;intervention ? Écrivez à l&apos;équipe GDG Lomé
            (Google Developer Group Lomé) : nous vous répondons dans les meilleurs délais.
          </p>
        </div>
      </header>

      <div className="cadre grid grid-cols-1 gap-6 py-10 lg:grid-cols-12 lg:gap-8 lg:py-14">
        <div className="lg:col-span-7">
          <ContactForm contactEmail={info.contactEmail} />
        </div>

        <aside className="space-y-6 lg:col-span-5" aria-label="Coordonnées et réseaux sociaux GDG Lomé">
          {coords.length > 0 && (
            <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6" aria-labelledby="contact-coords-title">
              <h2 id="contact-coords-title" className="text-base font-bold text-[#202124]">
                Coordonnées directes
              </h2>
              <p className="mt-1 text-sm text-[#5F6368]">GDG Lomé · Google Developer Group Lomé</p>
              <ul className="mt-4 divide-y divide-[#E5E7EB]">
                {coords.map((c) => {
                  const inner = (
                    <>
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#F8F9FA]"
                        style={{ color: c.color }}
                      >
                        {c.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-medium text-[#5F6368]">{c.label}</span>
                        <span className="block break-words text-sm font-semibold text-[#202124]">{c.value}</span>
                      </span>
                      {c.href && <ArrowUpRight className="h-4 w-4 shrink-0 text-[#9AA0A6]" aria-hidden="true" />}
                    </>
                  );
                  return (
                    <li key={c.key}>
                      {c.href ? (
                        <a
                          href={c.href}
                          {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                          className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[#F8F9FA]"
                        >
                          {inner}
                        </a>
                      ) : (
                        <div className="-mx-2 flex items-center gap-3 px-2 py-3">{inner}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {socials.length > 0 && (
            <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6" aria-labelledby="contact-socials-title">
              <h2 id="contact-socials-title" className="text-base font-bold text-[#202124]">
                Réseaux sociaux
              </h2>
              <p className="mt-1 text-sm text-[#5F6368]">Suivez l&apos;actualité de la communauté GDG Lomé.</p>
              <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {socials.map((s) => (
                  <li key={s.key}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-full items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-3 transition-colors hover:border-[#DADCE0] hover:bg-[#F8F9FA]"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F8F9FA]" style={{ color: s.color }}>
                        {s.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-[#202124]">{s.label}</span>
                        {s.hint && <span className="block truncate text-xs text-[#5F6368]">{s.hint}</span>}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#9AA0A6]" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
