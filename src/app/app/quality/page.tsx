import type { Metadata } from "next";
import QualityPage from "@/components/pages/QualityPage";

export const metadata: Metadata = {
  title: "Quality check",
  description: "Check moisture and other readings against common buyer limits and see the expected cut.",
};

export default function Page() {
  return <QualityPage />;
}
