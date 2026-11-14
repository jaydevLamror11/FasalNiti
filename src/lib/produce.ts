"use client";

import { isCommodityKey, type CommodityKey } from "./commodity";
import { createLocalList } from "./localList";
import type { Grade } from "./quality";

/** A lot of produce a farmer (or farmer group) wants to sell. */
export interface ProduceListing {
  id: string;
  /** Commodity key (core crop or any AGMARKNET commodity). */
  crop: CommodityKey;
  quantity: number;
  grade: Grade | "unknown";
  village: string;
  district: string;
  state: string;
  expectedPrice: number;
  availableFrom: string; // YYYY-MM-DD or ""
  sellerType: "farmer" | "fpo";
  /** "example" = demo data shown to buyers; "mine" = created on this phone. */
  source: "example" | "mine";
}

function isListing(v: unknown): v is ProduceListing {
  const x = v as ProduceListing;
  return (
    !!x &&
    typeof x.id === "string" &&
    isCommodityKey(x.crop) &&
    typeof x.quantity === "number" &&
    typeof x.expectedPrice === "number"
  );
}

/** The farmer's own listings, saved on this phone until the backend is connected. */
export const myListings = createLocalList<ProduceListing>("fasalniti_my_listings_v1", isListing);

/** EXAMPLE listings shown on "Produce for sale" so buyers can see how it works. */
export const EXAMPLE_LISTINGS: ProduceListing[] = [
  { id: "ex-1", crop: "wheat", quantity: 120, grade: "A", village: "Murthal", district: "Sonipat", state: "Haryana", expectedPrice: 2520, availableFrom: "", sellerType: "farmer", source: "example" },
  { id: "ex-2", crop: "wheat", quantity: 900, grade: "A", village: "Assandh", district: "Karnal", state: "Haryana", expectedPrice: 2490, availableFrom: "", sellerType: "fpo", source: "example" },
  { id: "ex-3", crop: "paddy", quantity: 400, grade: "B", village: "Samrala", district: "Ludhiana", state: "Punjab", expectedPrice: 2280, availableFrom: "", sellerType: "fpo", source: "example" },
  { id: "ex-4", crop: "mustard", quantity: 60, grade: "A", village: "Ramganj Mandi", district: "Kota", state: "Rajasthan", expectedPrice: 6150, availableFrom: "", sellerType: "farmer", source: "example" },
  { id: "ex-5", crop: "chana", quantity: 250, grade: "A", village: "Ausa", district: "Latur", state: "Maharashtra", expectedPrice: 5750, availableFrom: "", sellerType: "fpo", source: "example" },
  { id: "ex-6", crop: "maize", quantity: 700, grade: "B", village: "Harihar", district: "Davangere", state: "Karnataka", expectedPrice: 2150, availableFrom: "", sellerType: "fpo", source: "example" },
  { id: "ex-7", crop: "maize", quantity: 85, grade: "A", village: "Armoor", district: "Nizamabad", state: "Telangana", expectedPrice: 2210, availableFrom: "", sellerType: "farmer", source: "example" },
  { id: "ex-8", crop: "cotton", quantity: 150, grade: "B", village: "Tenali", district: "Guntur", state: "Andhra Pradesh", expectedPrice: 7300, availableFrom: "", sellerType: "farmer", source: "example" },
  { id: "ex-9", crop: "paddy", quantity: 1200, grade: "A", village: "Kalna", district: "Purba Bardhaman", state: "West Bengal", expectedPrice: 2310, availableFrom: "", sellerType: "fpo", source: "example" },
  { id: "ex-10", crop: "bajra", quantity: 90, grade: "A", village: "Kiraoli", district: "Agra", state: "Uttar Pradesh", expectedPrice: 2470, availableFrom: "", sellerType: "farmer", source: "example" },
];

/** A lot the farmer has put in storage, to track its value and costs. */
export interface StockLot {
  id: string;
  /** Commodity key (core crop or any AGMARKNET commodity). */
  crop: CommodityKey;
  quantity: number;
  warehouse: string;
  dateIn: string; // YYYY-MM-DD
  receiptNo: string;
  rentPerQtlMonth: number;
  loanTaken: number;
  interestPctYear: number;
}

function isLot(v: unknown): v is StockLot {
  const x = v as StockLot;
  return !!x && typeof x.id === "string" && isCommodityKey(x.crop) && typeof x.quantity === "number" && typeof x.dateIn === "string";
}

export const myStock = createLocalList<StockLot>("fasalniti_my_stock_v1", isLot);
