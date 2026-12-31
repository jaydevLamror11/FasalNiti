"use client";

import type { BuyerOption } from "@/types";
import { factsFrom, samePlace } from "./assistantFactsCore";
import { commodityLabelEn, type CommodityKey } from "./commodity";
import { INDIA_STATES } from "./indiaStates";
import { loadMandiPrices } from "./mandiApi";
import { effectiveState, type Place } from "./placeStore";
import { comparisonBuyers, rankForSale } from "./sale";
import type { AssistantFacts, Understood } from "./voice";

const SOURCE_KIND: Record<BuyerOption["source"], string> = {
  official: "verified buyer offer (farmer can connect)",
  mandiReference: "government mandi reference price, costs entered by the farmer (not a buyer offer)",
  example: "example buyer (demo data, not real)",
  farmerEntered: "price entered by the farmer",
};

/**
 * Everything the assistant may use to answer, taken only from FasalNiti's own data: the farmer's
 * ranked comparison, official mandi prices for their area and every reporting state, and the
 * rates of any place they just asked about.
 */
export async function buildAssistantFacts(input: {
  commodity: CommodityKey;
  quantity: number;
  cultivationCost: number;
  transportPct: number;
  customBuyers: BuyerOption[];
  place: Place;
  asked: Understood["asked"];
}): Promise<AssistantFacts> {
  const [buyers, all] = await Promise.all([
    comparisonBuyers(input.commodity, input.customBuyers),
    loadMandiPrices({ commodity: input.commodity }),
  ]);
  const india = all.status === "ok" ? all.data.summary : null;
  const state = india ? effectiveState(input.place.state, india.options.states, india.rows) : "";
  const local = state ? await loadMandiPrices({ commodity: input.commodity, state }) : null;
  const summary = local?.status === "ok" ? local.data.summary : null;
  const chosenByFarmer = state !== "" && state === input.place.state;

  const byId = new Map(buyers.map((b) => [b.id, b]));
  const ranked = input.quantity > 0 ? rankForSale(buyers, input.quantity, input.cultivationCost, input.transportPct) : [];

  return factsFrom({
    cropKey: input.commodity,
    cropName: commodityLabelEn(input.commodity),
    quantity: input.quantity,
    today: all.status === "ok" ? all.data.today : undefined,
    india,
    area: state
      ? {
          state,
          district: chosenByFarmer && summary?.options.districts.includes(input.place.district) ? input.place.district : null,
          chosenByFarmer,
          summary,
        }
      : null,
    asked: input.asked,
    ranked: ranked.map((r) => {
      const b = byId.get(r.buyerId);
      const kind = b ? SOURCE_KIND[b.source] + (b.referenceDate ? `, reported ${b.referenceDate}` : "") : "buyer";
      return { name: r.buyerName, kind, pricePerQuintal: r.quotedPrice, moneyInHand: r.netSaleRealisation };
    }),
  });
}

/** The farmer's home as said by voice, spelled the way AGMARKNET (or the state list) spells it. Null if unrecognised. */
export async function placeFromVoice(home: NonNullable<Understood["home"]>, commodity: CommodityKey): Promise<Place | null> {
  const all = await loadMandiPrices({ commodity });
  const reporting = all.status === "ok" ? (all.data.summary?.options.states ?? []) : [];
  const state = [...reporting, ...INDIA_STATES].find((s) => samePlace(s, home.state));
  if (!state) return null;
  if (!home.district || !reporting.includes(state)) return { state, district: "" };
  const local = await loadMandiPrices({ commodity, state });
  const districts = local.status === "ok" ? (local.data.summary?.options.districts ?? []) : [];
  return { state, district: districts.find((d) => samePlace(d, home.district!)) ?? "" };
}
