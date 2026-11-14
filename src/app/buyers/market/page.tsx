import type { Metadata } from "next";
import MarketPage from "@/components/pages/MarketPage";

export const metadata: Metadata = {
  title: "Produce for sale",
  description: "Browse crops farmers and farmer groups want to sell, and send an offer.",
};

export default function Page() {
  return <MarketPage />;
}
