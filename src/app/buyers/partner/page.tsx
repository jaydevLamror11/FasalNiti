import type { Metadata } from "next";
import PartnerPage from "@/components/pages/PartnerPage";

export const metadata: Metadata = {
  title: "Partner with us",
  description: "Tell FasalNiti what you buy and source directly from farmers.",
};

export default function Page() {
  return <PartnerPage />;
}
