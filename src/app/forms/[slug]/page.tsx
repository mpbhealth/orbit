import { notFound } from "next/navigation";
import { getPublicFormBySlug } from "@/lib/db/forms";
import { PublicFormClient } from "./public-form-client";

interface PublicFormPageProps {
  params: { slug: string };
}

export default async function PublicFormPage({ params }: PublicFormPageProps) {
  const { slug } = params;

  const form = await getPublicFormBySlug(slug);

  if (!form) {
    notFound();
  }

  return <PublicFormClient form={form} />;
}

