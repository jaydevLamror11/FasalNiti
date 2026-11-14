import type { Metadata } from "next";
import ContactPage from "@/components/pages/ContactPage";

export const metadata: Metadata = {
  title: "Contact",
  description: "Farmer, buyer or partner — get in touch with FasalNiti.",
};

export default function Page() {
  return <ContactPage />;
}
