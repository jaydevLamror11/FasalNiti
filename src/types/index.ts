/** Kinds of buyer a farmer can sell to. Keys map to `buyerType.*` translations. */
export type BuyerType = "endBuyer" | "processor" | "mandi" | "fpo" | "trader";

/**
 * Where a buyer's price came from:
 *  - "official"      a KYC-verified buyer's offer loaded from the FasalNiti database (can be connected)
 *  - "example"       illustrative demo data, shown when the database is not configured
 *  - "farmerEntered" a buyer the farmer typed in; stays on the device, for comparison only
 *  - "mandiReference" a government-reported mandi price (AGMARKNET) the farmer added to compare,
 *                    with their own costs. A REFERENCE price, not a buyer's offer. Stays on the device.
 */
export type PriceSource = "official" | "example" | "farmerEntered" | "mandiReference";

export interface BuyerOption {
  id: string;
  name: string;
  buyerType: BuyerType;
  location: string;
  distanceKm: number;
  quotedPricePerQuintal: number;
  // Every cost the farmer pays to complete the sale (₹, for the whole lot)
  freightCost: number;
  gradingCost: number;
  handlingCost: number;
  storageCost: number;
  marketFee: number;
  otherDeductions: number;
  spoilageRiskAllowance: number;
  source: PriceSource;
  /** Database id of the offer (official offers only) — the only buyer detail sent to the server. */
  offerId?: string;
  /** Quantity limits for official offers, in quintals. */
  minQuantity?: number;
  maxQuantity?: number | null;
  /**
   * Commodity this entry belongs to (farmer-entered and mandi-reference entries). Entries saved
   * before this field existed have none and are shown for every crop.
   */
  commodity?: string;
  /** Mandi reference prices only: the AGMARKNET report date (YYYY-MM-DD) and price type. */
  referenceDate?: string;
  referencePriceType?: "modal";
  /** Example data only: marks the demo "direct end buyer via FasalNiti". */
  viaFasalNiti?: boolean;
}

export interface FinancialCalculation {
  buyerId: string;
  buyerName: string;
  quantityQuintals: number;
  quotedPrice: number;
  grossRevenue: number;
  totalSaleExpenses: number;
  netSaleRealisation: number;
  cultivationCost: number;
  netProfit: number;
  netRealisationPerQuintal: number;
  netProfitPerQuintal: number;
  itemizedCosts: {
    freight: number;
    grading: number;
    handling: number;
    storage: number;
    fees: number;
    other: number;
    spoilage: number;
  };
}
