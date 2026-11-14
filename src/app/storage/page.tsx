import type { Metadata } from "next";
import WarehousesPage from "@/components/pages/WarehousesPage";

export const metadata: Metadata = {
  title: "Find storage",
  description: "Find a warehouse near you and book space for your crop.",
};

export default function Page() {
  return <WarehousesPage />;
}
