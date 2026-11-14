import type { Metadata } from "next";
import StockPage from "@/components/pages/StockPage";

export const metadata: Metadata = {
  title: "My stock",
  description: "Track crop in storage: value today, rent and interest so far.",
};

export default function Page() {
  return <StockPage />;
}
