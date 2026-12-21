import React from "react";
import Link from "next/link";
import { Mail, MessageCircle, Calendar, ExternalLink, Instagram } from "lucide-react";
import { fetchContactInfo, withWhatsAppText } from "@/lib/contact-info";
import { NewsletterSignupForm } from "./NewsletterSignupForm";
import { FooterBoutiqueLink } from "./FooterBoutiqueLink";

export async function Footer() {
  // Coordonnées & réseaux éditables depuis l'admin (Contact & Réseaux) ; repli sur les valeurs GDG Lomé par défaut.
  const contact = await fetchContactInfo();
  const waHref = withWhatsAppText(
    contact.whatsappUrl,
    "Bonjour GDG Lomé, je souhaite entrer en contact avec la communauté."
  );
  return (
    <footer className="mt-20 bg-[#1D1D1B] text-slate-300 pb-0">
      <div className="cadre pt-12 pb-2">
        <NewsletterSignupForm variant="footer" />
      </div>
      <div className="cadre py-12 grid grid-cols-1 gap-10 md:grid-cols-12">
        <div className="md:col-span-5 space-y-4">
          <div className="flex items-center gap-3">
            <img
              src="/images/logos/gdg-mark.png"
              alt="GDG Lomé"
              className="h-8 w-auto"
            />
            <div>
              <p className="text-lg font-bold text-white leading-tight">
                GDG Lomé
              </p>
              <p className="text-xs text-slate-400">
                Google Developer Group · Togo
              </p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-slate-400 max-w-sm">
            Communauté ouverte de développeurs, designers et passionnés des
            technologies Google à Lomé depuis 2011. Conférences DevFest,
            ateliers pratiques, Build with AI et Study Jams tout au long de
            l&apos;année.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-semibold text-white hover:border-[#34A853] hover:text-[#34A853] transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp{contact.contactPhone ? " · " + contact.contactPhone : ""}
              </a>
            )}
            {contact.contactEmail && (
              <a
                href={`mailto:${contact.contactEmail}`}
                className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-semibold text-white hover:border-[#4285F4] hover:text-[#4285F4] transition-colors"
              >
                <Mail className="h-3.5 w-3.5" />
                {contact.contactEmail}
              </a>
            )}
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-semibold text-white hover:border-[#FBBC04] hover:text-[#FBBC04] transition-colors"
            >
              Nous contacter
            </Link>
          </div>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white">
            Navigation
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/" className="hover:text-white transition-colors">
                Accueil
              </Link>
            </li>
            <li>
              <Link href="/agenda" className="hover:text-white transition-colors">
                Agenda des événements
              </Link>
            </li>
            <li>
              <Link
                href="/archives"
                className="hover:text-white transition-colors"
              >
                Archives DevFest
              </Link>
            </li>
            <FooterBoutiqueLink />
            <li>
              <Link
                href="/benevoles"
                className="hover:text-white transition-colors"
              >
                Communauté &amp; Bénévoles
              </Link>
            </li>
            <li>
              <Link
                href="/objets-perdus"
                className="hover:text-white transition-colors"
              >
                Objets perdus &amp; trouvés
              </Link>
            </li>
            <li>
              <Link href="/impact" className="hover:text-white transition-colors">
                Notre impact
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-white transition-colors">
                Contact
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white">
            Ressources &amp; Réseaux
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <a
                href="/api/agenda.ics"
                className="inline-flex items-center gap-2 hover:text-white transition-colors"
              >
                <Calendar className="h-4 w-4 text-[#F9AB00]" />
                S&apos;abonner à l&apos;agenda (iCal)
              </a>
            </li>
            {contact.gdgCommunityUrl && (
              <li>
                <a
                  href={contact.gdgCommunityUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  GDG Community Dev · Chapitre Lomé
                  <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                </a>
              </li>
            )}
            {contact.linkedinUrl && (
              <li>
                <a
                  href={contact.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  LinkedIn GDG Lomé
                  <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                </a>
              </li>
            )}
            {contact.xUrl && (
              <li>
                <a
                  href={contact.xUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  X (Twitter) @GDGLome
                  <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                </a>
              </li>
            )}
            {contact.instagramUrl && (
              <li>
                <a
                  href={contact.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <Instagram className="h-4 w-4" aria-hidden="true" />
                  Instagram GDG Lomé
                  <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="cadre overflow-hidden pb-6 select-none" aria-hidden="true">
        <p className="font-apf text-4xl sm:text-6xl md:text-7xl font-black tracking-tight text-white/[0.06] text-center">
          GDG Lomé <span className="text-[#4285F4]/25">2027</span>
        </p>
      </div>
      {/* Crisp 4-color Google bar */}
      <div className="grid grid-cols-4 h-1 w-full" aria-hidden="true">
        <div className="bg-[#4285F4]" />
        <div className="bg-[#EA4335]" />
        <div className="bg-[#F9AB00]" />
        <div className="bg-[#34A853]" />
      </div>

      <div className="cadre py-5 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-400">
        <p>© {new Date().getFullYear()} GDG Lomé · Google Developer Group Lomé, Togo.</p>
        <nav aria-label="Informations légales" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link href="/contact" className="hover:text-white transition-colors">
            Contact
          </Link>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <Link href="/mentions-legales" className="hover:text-white transition-colors">
            Mentions légales
          </Link>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <Link href="/confidentialite" className="hover:text-white transition-colors">
            Confidentialité &amp; RGPD
          </Link>
        </nav>
        <p>
          Communauté indépendante · Soutenue par{" "}
          <span className="text-slate-200 font-medium">Google for Developers</span>
        </p>
      </div>
    </footer>
  );
}
