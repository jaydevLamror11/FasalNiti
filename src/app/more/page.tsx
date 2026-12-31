import type { Metadata } from "next";
import MorePage from "@/components/pages/MorePage";

export const metadata: Metadata = {
  title: "More",
  description: "All FasalNiti tools: sell to buyers, quality check, storage, loans, language and settings.",
};

export default function Page() {
  return <MorePage />;
}
