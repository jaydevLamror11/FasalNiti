import {
  Boxes,
  Calculator,
  ClipboardCheck,
  Handshake,
  House,
  Info,
  Landmark,
  LayoutGrid,
  LineChart,
  ListChecks,
  Mail,
  Mic,
  PackagePlus,
  Scale,
  Send,
  ShieldCheck,
  ShoppingBasket,
  Trophy,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import type { TranslationKey } from "@/lib/i18n";

export interface NavItem {
  href: string;
  label: TranslationKey;
  icon: LucideIcon;
}

/** The five main destinations: bottom bar on phones, top links on wide screens. */
export const TABS: NavItem[] = [
  { href: "/", label: "tab.home", icon: House },
  { href: "/dashboard", label: "tab.calc", icon: Calculator },
  { href: "/prices", label: "tab.prices", icon: LineChart },
  { href: "/app/voice", label: "tab.voice", icon: Mic },
  { href: "/more", label: "tab.more", icon: LayoutGrid },
];

/** Every other page, grouped on the "More" screen. Every href is a real page. */
export const MORE_GROUPS: { title: TranslationKey; items: NavItem[] }[] = [
  {
    title: "tab.sell",
    items: [
      { href: "/app", label: "side.bestPrice", icon: Trophy },
      { href: "/app/list", label: "side.listProduce", icon: PackagePlus },
      { href: "/app/quality", label: "side.quality", icon: ClipboardCheck },
      { href: "/app/offers", label: "side.offers", icon: ListChecks },
    ],
  },
  {
    title: "tab.storage",
    items: [
      { href: "/storage", label: "side.warehouses", icon: Warehouse },
      { href: "/storage/hold", label: "side.holdOrSell", icon: Scale },
      { href: "/storage/loan", label: "side.loan", icon: Landmark },
      { href: "/storage/stock", label: "side.stock", icon: Boxes },
    ],
  },
  {
    title: "tab.buyers",
    items: [
      { href: "/buyers/market", label: "side.produceForSale", icon: ShoppingBasket },
      { href: "/buyers", label: "side.why", icon: Handshake },
      { href: "/buyers/partner", label: "side.partner", icon: Send },
    ],
  },
  {
    title: "more.app",
    items: [
      { href: "/about", label: "nav.about", icon: Info },
      { href: "/contact", label: "nav.contact", icon: Mail },
      { href: "/privacy", label: "footer.privacy", icon: ShieldCheck },
    ],
  },
];

/** Normalise "/app/" → "/app" (static hosting may add a trailing slash). */
export function normalisePath(pathname: string) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

/** Which main tab a page belongs to: its own tab, else "More". */
export function activeTab(pathname: string): string {
  const path = normalisePath(pathname);
  return TABS.find((t) => t.href === path)?.href ?? "/more";
}
