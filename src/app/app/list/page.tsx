import type { Metadata } from "next";
import ListPage from "@/components/pages/ListPage";

export const metadata: Metadata = {
  title: "List my produce",
  description: "Tell buyers what crop you have to sell.",
};

export default function Page() {
  return <ListPage />;
}
