import { LearnCatalog } from "@/components/learn/LearnCatalog";
import { PageBackBar } from "@/components/layout/page-back-button";

export const metadata = {
  title: "Learning Center | ARYX Orbit",
  description: "Tutorials, page tours, and getting started for Orbit",
};

export default function LearnPage() {
  return (
    <>
      <PageBackBar />
      <LearnCatalog />
    </>
  );
}
