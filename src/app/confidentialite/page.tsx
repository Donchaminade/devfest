import type { Metadata } from "next";
import { LegalPageView } from "@/components/LegalPageView";
import { fetchLegalPages } from "@/lib/legal-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await fetchLegalPages();
  const title = data.privacyPolicyTitle;
  return {
    title: title + " · GDG Lomé",
    description:
      "Politique de confidentialité et RGPD de GDG Lomé : données collectées, statistiques anonymisées, durée de conservation et droits des utilisateurs.",
    alternates: { canonical: "/confidentialite" },
  };
}

export default async function Page() {
  const data = await fetchLegalPages();
  return (
    <LegalPageView
      kind="privacy"
      title={data.privacyPolicyTitle}
      content={data.privacyPolicyContent}
      updatedAt={data.legalUpdatedAt}
    />
  );
}
