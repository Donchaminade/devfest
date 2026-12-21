import type { Metadata } from "next";
import { LegalPageView } from "@/components/LegalPageView";
import { fetchLegalPages } from "@/lib/legal-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await fetchLegalPages();
  const title = data.legalNoticeTitle;
  return {
    title: title + " · GDG Lomé",
    description:
      "Mentions légales du site officiel de GDG Lomé (Google Developer Group Lomé), Lomé, Togo : éditeur, hébergement, propriété intellectuelle et responsabilité.",
    alternates: { canonical: "/mentions-legales" },
  };
}

export default async function Page() {
  const data = await fetchLegalPages();
  return (
    <LegalPageView
      kind="legal"
      title={data.legalNoticeTitle}
      content={data.legalNoticeContent}
      updatedAt={data.legalUpdatedAt}
    />
  );
}
