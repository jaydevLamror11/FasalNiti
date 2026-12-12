import {
  BadgeIndianRupee,
  Boxes,
  Building2,
  Gauge,
  ClipboardCheck,
  Handshake,
  Home,
  Landmark,
  LayoutDashboard,
  LineChart,
  ListChecks,
  Mail,
  Mic,
  PackagePlus,
  Scale,
  Send,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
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

export interface NavTab {
  id: string;
  label: TranslationKey;
  icon: LucideIcon;
  items: NavItem[];
}

/** Top tabs, each with its own sidebar of sub-pages. Every href is a real page. */
export const NAV: NavTab[] = [
  {
    id: "home",
    label: "tab.home",
    icon: Home,
    items: [
      { href: "/", label: "side.overview", icon: LayoutDashboard },
      { href: "/dashboard", label: "side.dashboard", icon: Gauge },
      { href: "/about", label: "nav.about", icon: Sprout },
      { href: "/contact", label: "nav.contact", icon: Mail },
      { href: "/privacy", label: "footer.privacy", icon: ShieldCheck },
    ],
  },
  {
    id: "sell",
    label: "tab.sell",
    icon: Scale,
    items: [
      { href: "/app", label: "side.bestPrice", icon: Trophy },
      { href: "/app/list", label: "side.listProduce", icon: PackagePlus },
      { href: "/app/quality", label: "side.quality", icon: ClipboardCheck },
      { href: "/app/offers", label: "side.offers", icon: ListChecks },
      { href: "/app/voice", label: "nav.voice", icon: Mic },
    ],
  },
  {
    id: "prices",
    label: "tab.prices",
    icon: LineChart,
    items: [{ href: "/prices", label: "side.mandiPrices", icon: BadgeIndianRupee }],
  },
  {
    id: "storage",
    label: "tab.storage",
    icon: Warehouse,
    items: [
      { href: "/storage", label: "side.warehouses", icon: Warehouse },
      { href: "/storage/hold", label: "side.holdOrSell", icon: Scale },
      { href: "/storage/loan", label: "side.loan", icon: Landmark },
      { href: "/storage/stock", label: "side.stock", icon: Boxes },
    ],
  },
  {
    id: "buyers",
    label: "tab.buyers",
    icon: Building2,
    items: [
      { href: "/buyers/market", label: "side.produceForSale", icon: ShoppingBasket },
      { href: "/buyers", label: "side.why", icon: Handshake },
      { href: "/buyers/partner", label: "side.partner", icon: Send },
    ],
  },
];

/** Normalise "/app/" → "/app" (static hosting may add a trailing slash). */
export function normalisePath(pathname: string) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

export function activeTabFor(pathname: string): NavTab {
  const path = normalisePath(pathname);
  return NAV.find((tab) => tab.items.some((i) => i.href === path)) ?? NAV[0];
}
