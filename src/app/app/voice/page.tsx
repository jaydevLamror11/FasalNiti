import type { Metadata } from "next";
import VoicePage from "@/components/pages/VoicePage";

export const metadata: Metadata = {
  title: "Ask by voice",
  description: "Hear answers about selling your crop, read aloud in your language.",
};

export default function Page() {
  return <VoicePage />;
}
