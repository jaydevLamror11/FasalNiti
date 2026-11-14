import type { Metadata } from "next";
import PrivacyPage from "@/components/pages/PrivacyPage";

export const metadata: Metadata = {
  title: "Privacy",
  description: "Simple promises about the information you share with FasalNiti.",
};

export default function Page() {
  return <PrivacyPage />;
}
