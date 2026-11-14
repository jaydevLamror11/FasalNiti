import type { Metadata } from "next";
import LoanPage from "@/components/pages/LoanPage";

export const metadata: Metadata = {
  title: "Loan on stored crop",
  description: "Estimate a loan against crop kept in a registered warehouse.",
};

export default function Page() {
  return <LoanPage />;
}
