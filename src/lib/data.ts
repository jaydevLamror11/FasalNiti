import type { BuyerOption } from "@/types";

/**
 * Example buyers for a 20-quintal wheat lot near Sonipat, Haryana.
 * These are illustrative numbers to show how the net value engine works,
 * not live price quotes.
 */
export const DEFAULT_QUANTITY = 20;
export const DEFAULT_CULTIVATION_COST = 25000;

export const INITIAL_BUYERS: BuyerOption[] = [
  {
    id: "buyer-direct-mill",
    name: "Panipat Roller Flour Mill",
    buyerType: "endBuyer",
    location: "Panipat, 30 km",
    distanceKm: 30,
    quotedPricePerQuintal: 2400,
    freightCost: 1200, // shared truck arranged with nearby farmers
    gradingCost: 300,
    handlingCost: 200,
    storageCost: 0,
    marketFee: 0,
    otherDeductions: 0,
    spoilageRiskAllowance: 0,
    source: "example",
    viaFasalNiti: true,
  },
  {
    id: "buyer-local-mandi",
    name: "Sonipat APMC Mandi",
    buyerType: "mandi",
    location: "Sonipat, 8 km",
    distanceKm: 8,
    quotedPricePerQuintal: 2200,
    freightCost: 600,
    gradingCost: 0,
    handlingCost: 200,
    storageCost: 0,
    marketFee: 200,
    otherDeductions: 0,
    spoilageRiskAllowance: 0,
    source: "example",
  },
  {
    id: "buyer-distant-factory",
    name: "Kundli Flour Mill",
    buyerType: "processor",
    location: "Kundli, 42 km",
    distanceKm: 42,
    quotedPricePerQuintal: 2450,
    freightCost: 4200,
    gradingCost: 800,
    handlingCost: 600,
    storageCost: 500,
    marketFee: 0,
    otherDeductions: 500,
    spoilageRiskAllowance: 0,
    source: "example",
  },
  {
    id: "buyer-village-trader",
    name: "Murthal Village Trader",
    buyerType: "trader",
    location: "At your farm, 0 km",
    distanceKm: 0,
    quotedPricePerQuintal: 2050,
    freightCost: 0,
    gradingCost: 0,
    handlingCost: 0,
    storageCost: 0,
    marketFee: 0,
    otherDeductions: 0,
    spoilageRiskAllowance: 0,
    source: "example",
  },
];

export const CROPS = ["wheat", "paddy", "mustard", "bajra", "maize", "cotton", "chana"] as const;
export type Crop = (typeof CROPS)[number];

export const BUYER_TYPES = ["endBuyer", "processor", "mandi", "fpo", "trader"] as const;

export const CONTACT_EMAIL = "fasalniti@gmail.com";
export const FOUNDER_NAME = "Jaydev Lamror";
