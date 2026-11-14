import type { Metadata } from "next";
import HoldPage from "@/components/pages/HoldPage";

export const metadata: Metadata = {
  title: "Sell now or store?",
  description: "Compare selling today with storing and selling later, after rent and loan interest.",
};

export default function Page() {
  return <HoldPage />;
}
