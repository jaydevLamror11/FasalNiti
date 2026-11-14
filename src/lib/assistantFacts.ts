"use client";

import type { BuyerOption } from "@/types";
import { commodityLabelEn, type CommodityKey } from "./commodity";
import { loadMandiPrices } from "./mandiApi";
import { comparisonBuyers, rankForSale } from "./sale";
import type { AssistantFacts } from "./voice";

const SOURCE_KIND: Record<BuyerOption["source"], string> = {
  official: "verified buyer offer (farmer can connect)",
  mandiReference: "government mandi reference price, costs entered by the farmer (not a buyer offer)",
  example: "example buyer (demo data, not real)",
  farmerEntered: "price entered by the farmer",
};

/**
 * Everything the assistant may use to answer, taken only from FasalNiti's own data:
 * the farmer's ranked comparison for this crop and quantity, and the official mandi prices.
 */
export async function buildAssistantFacts(input: {
  commodity: CommodityKey;
  quantity: number;
  cultivationCost: number;
  transportPct: number;
  customBuyers: BuyerOption[];
}): Promise<AssistantFacts> {
  const [buyers, mandi] = await Promise.all([
    comparisonBuyers(input.commodity, input.customBuyers),
    loadMandiPrices({ commodity: input.commodity }),
  ]);
  const byId = new Map(buyers.map((b) => [b.id, b]));
  const ranked = input.quantity > 0 ? rankForSale(buyers, input.quantity, input.cultivationCost, input.transportPct) : [];

  const summary = mandi.status === "ok" ? mandi.data.summary : null;
  return {
    crop: commodityLabelEn(input.commodity),
    quantityQuintals: input.quantity,
    today: mandi.status === "ok" ? mandi.data.today : undefined,
    best: ranked[0]
      ? {
          name: ranked[0].buyerName,
          moneyInHand: ranked[0].netSaleRealisation,
          moreThanNext: ranked[1] ? ranked[0].netSaleRealisation - ranked[1].netSaleRealisation : null,
        }
      : null,
    buyers: ranked.slice(0, 4).map((r, i) => {
      const b = byId.get(r.buyerId);
      const kind = b ? SOURCE_KIND[b.source] + (b.referenceDate ? `, reported ${b.referenceDate}` : "") : "buyer";
      return { rank: i + 1, name: r.buyerName, kind, pricePerQuintal: r.quotedPrice, moneyInHand: r.netSaleRealisation };
    }),
    mandi: summary
      ? {
          referencePrice: summary.referencePrice,
          latestDate: summary.latestDate,
          top: summary.rows.slice(0, 5).map((r) => ({
            market: r.market,
            district: r.district,
            state: r.state,
            modalPrice: r.modalPrice,
            date: r.arrivalDate,
          })),
        }
      : null,
  };
}
