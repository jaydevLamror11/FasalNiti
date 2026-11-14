import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sell my crop",
  description: "Compare every buyer by the money that reaches your hand after transport, grading, labour and fees.",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
