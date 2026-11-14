import type { Metadata } from "next";
import BuyersPage from "@/components/pages/BuyersPage";

export const metadata: Metadata = {
  title: "For buyers",
  description: "Mills, processors, exporters and bulk buyers: source directly from farmers with FasalNiti.",
};

export default function Page() {
  return <BuyersPage />;
}
