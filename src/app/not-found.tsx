import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CalendarDays } from "lucide-react";

export const metadata: Metadata = {
  title: "Page introuvable · GDG Lomé",
  description: "La page demandée n'existe pas ou a été déplacée. Retrouvez l'accueil et l'agenda de GDG Lomé.",
  robots: { index: false, follow: true },
};

/**
 * Page 404 publique GDG Lomé : rendue par Next.js pour toute route inconnue du site.
 * Le header et le footer du site restent affichés autour (layout racine).
 */
export default function NotFound() {
  return (
    <div className="bg-white text-[#202124]">
      <section className="mx-auto flex w-full max-w-xl flex-col items-center px-5 py-10 text-center sm:py-16">
        <img
          src="/images/not-found-gdg-lome.jpg"
          alt="Illustration GDG Lomé : un développeur en rollers cherche avec une loupe un panneau « 404 »"
          width={1091}
          height={729}
          className="h-auto w-full max-w-[320px] select-none bg-white sm:max-w-[440px]"
          draggable={false}
        />

        <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs font-semibold text-[#5F6368]">
          <span className="h-2 w-2 rounded-full bg-[#EA4335]" aria-hidden="true" />
          Erreur 404
        </p>

        <h1 className="mt-4 break-words text-[28px] font-bold leading-tight tracking-tight text-[#202124] sm:text-4xl">
          Oups, cette page s&apos;est perdue en route
        </h1>
        <p className="mt-3 max-w-lg break-words text-[15px] leading-relaxed text-[#5F6368] sm:text-base">
          Le lien suivi n&apos;existe plus ou a été déplacé. Retourne à l&apos;accueil ou explore nos prochains
          événements.
        </p>

        <div className="mt-7 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#4285F4] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2b6ee0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4285F4] sm:w-auto"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Retour à l&apos;accueil
          </Link>
          <Link
            href="/agenda"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-6 py-3 text-sm font-semibold text-[#3C4043] transition-colors hover:border-[#DADCE0] hover:bg-[#F8F9FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4285F4] sm:w-auto"
          >
            <CalendarDays className="h-4 w-4 text-[#5F6368]" aria-hidden="true" />
            Voir l&apos;agenda
          </Link>
        </div>

        <Link
          href="/contact"
          className="mt-5 text-sm font-medium text-[#5F6368] underline-offset-4 transition-colors hover:text-[#202124] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4285F4]"
        >
          Nous contacter
        </Link>
      </section>
    </div>
  );
}
