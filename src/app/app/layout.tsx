import type { Metadata } from "next";

export const metadata: Metadata = {
  // A plain string here would stop the root "— FasalNiti" suffix reaching the pages below.
  title: { default: "Sell my crop", template: "%s — FasalNiti" },
  description: "Compare every buyer by the money that reaches your hand after transport, grading, labour and fees.",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
