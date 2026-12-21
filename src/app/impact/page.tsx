import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Handshake } from "lucide-react";
import { ImpactChart, ImpactEditions, ImpactKpis } from "@/components/ImpactDashboard";
import { fetchImpact } from "@/lib/impact";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notre impact · GDG Lomé",
  description:
    "Le tableau d'impact de GDG Lomé (Google Developer Group Lomé, Togo) : membres, événements, participants, speakers et bénévoles par édition, et l'évolution d'une année sur l'autre.",
  alternates: { canonical: "/impact" },
};

export default async function ImpactPage() {
  const { editions, summary } = await fetchImpact();
  const hasData = editions.length > 0;

  return (
    <div className="bg-white">
      <header className="border-b border-[#E5E7EB] bg-[#F8F9FA]">
        <div className="cadre pt-10 pb-8 sm:pt-14 sm:pb-10">
          <nav aria-label="Fil d'Ariane" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-[#5F6368]">
            <Link href="/" className="hover:text-[#202124]">
              Accueil
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#202124]">Notre impact</span>
          </nav>
          <div className="mb-4 flex items-center gap-1" aria-hidden="true">
            <span className="h-1 w-6 rounded-full bg-[#4285F4]" />
            <span className="h-1 w-6 rounded-full bg-[#EA4335]" />
            <span className="h-1 w-6 rounded-full bg-[#FBBC04]" />
            <span className="h-1 w-6 rounded-full bg-[#34A853]" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4285F4]">GDG Lomé · Impact communautaire</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#202124] sm:text-4xl md:text-5xl">Notre impact à Lomé</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5F6368] sm:text-base">
            Depuis 2011, GDG Lomé (Google Developer Group Lomé) fait grandir la communauté tech togolaise.
            {summary.firstYear && summary.latestYear
              ? " Voici, édition après édition, les membres, événements, participants, speakers et bénévoles qui ont fait vivre la communauté de " +
                summary.firstYear +
                " à " +
                summary.latestYear +
                "."
              : " Voici, édition après édition, les chiffres clés de la communauté."}
          </p>
        </div>
      </header>

      <div className="cadre space-y-10 py-10 lg:space-y-14 lg:py-14">
        {hasData ? (
          <>
            <section aria-label="Chiffres clés de la communauté GDG Lomé">
              <ImpactKpis summary={summary} />
            </section>

            <section aria-labelledby="impact-chart-title">
              <ImpactChart editions={editions} />
            </section>

            <ImpactEditions editions={editions} />
          </>
        ) : (
          <section className="rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center">
            <h2 className="text-lg font-bold text-[#202124]">Les chiffres d&apos;impact arrivent bientôt</h2>
            <p className="mt-2 text-sm text-[#5F6368]">L&apos;équipe GDG Lomé prépare le bilan de ses éditions.</p>
          </section>
        )}

        <section
          aria-labelledby="impact-partner-title"
          data-testid="impact-partner-cta"
          className="rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 md:flex md:items-center md:justify-between md:gap-8"
        >
          <div className="flex items-start gap-4">
            <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] text-[#4285F4] sm:flex">
              <Handshake className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4285F4]">Partenaires &amp; soutiens</p>
              <h2 id="impact-partner-title" className="mt-1 text-xl font-bold text-[#202124] sm:text-2xl">
                Soutenez l&apos;impact de GDG Lomé
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#5F6368]">
                Entreprises, institutions et communautés : associez votre marque à des événements gratuits et ouverts qui
                forment les talents tech du Togo.
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row md:mt-0 md:shrink-0">
            <Link
              href="/partenariat"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#4285F4] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#2b6ee0]"
            >
              Devenir partenaire
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-[#E5E7EB] bg-white px-6 py-3 text-sm font-bold text-[#202124] transition-colors hover:bg-[#F8F9FA]"
            >
              Nous contacter
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
