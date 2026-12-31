"use client";

import type { CommodityKey } from "./commodity";
import { loadMandiPrices, useMandiPrices } from "./mandiApi";
import { effectiveState, usePlace } from "./placeStore";

const NO_ROWS: never[] = [];

/**
 * Today's official prices for a crop in the farmer's area: all-India first (to learn which states
 * report it), then the farmer's state. Shared by the home rate board and the profit calculator.
 */
export function useAreaPrices(commodity: CommodityKey) {
  const place = usePlace();
  const all = useMandiPrices({ commodity });
  const allSummary = all.status === "ok" ? all.data.summary : null;
  const states = allSummary?.options.states ?? NO_ROWS;
  const state = effectiveState(place.state, states, allSummary?.rows ?? NO_ROWS);
  const entry = useMandiPrices({ commodity, state: state || undefined });
  const data = entry.status === "ok" ? entry.data : null;
  const summary = data?.summary ?? null;
  const rows = summary?.rows ?? NO_ROWS;
  const districts = summary?.options.districts ?? NO_ROWS;
  const loading = entry.status === "loading" || all.status === "loading";
  const offline = entry.status === "error" || (data?.status === "unavailable" && data.reason !== "no_data");
  // No price source set up at all: retrying can never help, so the UI says so instead.
  const notConfigured = (entry.status === "error" && entry.reason === "not_configured") || data?.reason === "not_configured";
  return {
    place,
    states,
    state,
    district: districts.includes(place.district) ? place.district : "",
    districts,
    data,
    summary,
    rows,
    trend: summary?.trend ?? NO_ROWS,
    loading,
    offline,
    notConfigured,
    empty: !loading && !offline && rows.length === 0,
    demo: data?.demo === true,
    retry: () => {
      void loadMandiPrices({ commodity }, true);
      if (state) void loadMandiPrices({ commodity, state }, true);
    },
  };
}
