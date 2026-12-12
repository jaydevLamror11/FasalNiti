import type { Metadata } from "next";
import DashboardPage from "@/components/pages/DashboardPage";

export const metadata: Metadata = {
  title: "Profit dashboard",
  description: "Compare today's government mandi prices after transport, hamali, storage and commission — the money that really reaches the farmer.",
};

export default function Page() {
  return <DashboardPage />;
}
