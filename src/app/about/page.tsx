import type { Metadata } from "next";
import AboutPage from "@/components/pages/AboutPage";

export const metadata: Metadata = {
  title: "About",
  description: "Why FasalNiti exists: helping every farmer know their real price before they sell.",
};

export default function Page() {
  return <AboutPage />;
}
