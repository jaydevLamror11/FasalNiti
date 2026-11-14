/**
 * Server copy of the FasalNiti net value engine (src/lib/calculator.ts).
 * Edge Functions are deployed on their own, so the engine is duplicated here.
 * test/calculator.test.mjs checks that both copies produce identical results.
 */
export interface OfferCosts {
  quotedPricePerQuintal: number;
  freightCost: number;
  gradingCost: number;
  handlingCost: number;
  storageCost: number;
  marketFee: number;
  otherDeductions: number;
  spoilageRiskAllowance: number;
}

export function calculateNetReturn(offer: OfferCosts, quantityQuintals: number, cultivationCost: number) {
  const grossRevenue = quantityQuintals * offer.quotedPricePerQuintal;
  const totalSaleExpenses =
    offer.freightCost +
    offer.gradingCost +
    offer.handlingCost +
    offer.storageCost +
    offer.marketFee +
    offer.otherDeductions +
    offer.spoilageRiskAllowance;
  const netSaleRealisation = grossRevenue - totalSaleExpenses;
  const netProfit = netSaleRealisation - cultivationCost;
  const perQuintal = (value: number) =>
    quantityQuintals > 0 ? Math.round((value / quantityQuintals) * 100) / 100 : 0;

  return {
    quantityQuintals,
    quotedPrice: offer.quotedPricePerQuintal,
    grossRevenue,
    totalSaleExpenses,
    netSaleRealisation,
    cultivationCost,
    netProfit,
    netRealisationPerQuintal: perQuintal(netSaleRealisation),
    netProfitPerQuintal: perQuintal(netProfit),
    itemizedCosts: {
      freight: offer.freightCost,
      grading: offer.gradingCost,
      handling: offer.handlingCost,
      storage: offer.storageCost,
      fees: offer.marketFee,
      other: offer.otherDeductions,
      spoilage: offer.spoilageRiskAllowance,
    },
  };
}
