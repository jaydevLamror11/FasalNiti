import type { Metadata } from "next";
import OffersPage from "@/components/pages/OffersPage";

export const metadata: Metadata = {
  title: "My buyer offers",
  description: "Add, edit and compare the buyer prices you have been offered.",
};

export default function Page() {
  return <OffersPage />;
}
