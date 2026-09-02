import { notFound } from "next/navigation";
import { getPublicFormBySlug } from "@/lib/db/forms";
import { PublicFormClient } from "./public-form-client";

interface PublicFormPageProps {
  params: Promise<{ slug: string }>;
}

export default async function PublicFormPage(props: PublicFormPageProps) {
  const params = await props.params;
  const { slug } = params;

  const form = await getPublicFormBySlug(slug);

  if (!form) {
    notFound();
  }

  return <PublicFormClient form={form} />;
}

