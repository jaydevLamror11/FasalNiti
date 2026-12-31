import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { ThemeProvider } from "@/context/ThemeContext";
import AppShell from "@/components/shell/AppShell";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover", // lets the bottom tab bar sit above the phone's home indicator
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf8f1" },
    { media: "(prefers-color-scheme: dark)", color: "#15120e" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "FasalNiti — A net value-engine for every harvest",
    template: "%s — FasalNiti",
  },
  description:
    "FasalNiti connects farmers directly with the end buyers of their crop and shows how much money really reaches the farmer after transport, grading, labour and fees. Available in English, Hindi, Punjabi, Bengali, Marathi, Tamil, Telugu and Kannada.",
  keywords: [
    "FasalNiti",
    "net value engine",
    "sell crop directly",
    "farmer to buyer",
    "mandi price",
    "net price calculator",
    "Indian farmers",
    "agri marketplace",
  ],
  authors: [{ name: "Jaydev Lamror" }],
  creator: "FasalNiti",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Apply saved theme before first paint to avoid a light/dark flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('fasal_theme');var d=s==='dark'||(!s&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen antialiased bg-bg text-ink selection:bg-leaf-soft">
        <ThemeProvider>
          <LanguageProvider>
            <AppShell>{children}</AppShell>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
