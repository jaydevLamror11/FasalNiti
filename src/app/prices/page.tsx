import type { Metadata } from "next";
import PricesPage from "@/components/pages/PricesPage";

export const metadata: Metadata = {
  title: "Government mandi prices",
  description: "Latest official AGMARKNET mandi prices (Government of India) for every crop, with report dates, compared by the money a farmer really keeps.",
};

export default function Page() {
  return <PricesPage />;
}
