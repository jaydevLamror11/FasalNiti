import type { BuyerOption, FinancialCalculation } from "@/types";

/**
 * FasalNiti net value engine.
 *
 * 1. Gross Revenue        = Quantity × Quoted Price
 * 2. Sale Costs           = Freight + Grading + Handling + Storage + Fees + Other + Spoilage
 * 3. Net Sale Realisation = Gross Revenue − Sale Costs   (money that reaches the farmer)
 * 4. Net Profit           = Net Sale Realisation − Cultivation Cost
 */
export function calculateNetReturn(
  buyer: BuyerOption,
  quantityQuintals: number,
  cultivationCost: number
): FinancialCalculation {
  const grossRevenue = quantityQuintals * buyer.quotedPricePerQuintal;

  const totalSaleExpenses =
    buyer.freightCost +
    buyer.gradingCost +
    buyer.handlingCost +
    buyer.storageCost +
    buyer.marketFee +
    buyer.otherDeductions +
    buyer.spoilageRiskAllowance;

  const netSaleRealisation = grossRevenue - totalSaleExpenses;
  const netProfit = netSaleRealisation - cultivationCost;

  const perQuintal = (value: number) =>
    quantityQuintals > 0 ? Math.round((value / quantityQuintals) * 100) / 100 : 0;

  return {
    buyerId: buyer.id,
    buyerName: buyer.name,
    quantityQuintals,
    quotedPrice: buyer.quotedPricePerQuintal,
    grossRevenue,
    totalSaleExpenses,
    netSaleRealisation,
    cultivationCost,
    netProfit,
    netRealisationPerQuintal: perQuintal(netSaleRealisation),
    netProfitPerQuintal: perQuintal(netProfit),
    itemizedCosts: {
      freight: buyer.freightCost,
      grading: buyer.gradingCost,
      handling: buyer.handlingCost,
      storage: buyer.storageCost,
      fees: buyer.marketFee,
      other: buyer.otherDeductions,
      spoilage: buyer.spoilageRiskAllowance,
    },
  };
}

/** Calculate every buyer and rank them by money reaching the farmer, highest first. */
export function rankBuyers(
  buyers: BuyerOption[],
  quantityQuintals: number,
  cultivationCost: number
): FinancialCalculation[] {
  return buyers
    .map((b) => calculateNetReturn(b, quantityQuintals, cultivationCost))
    .sort((a, b) => b.netSaleRealisation - a.netSaleRealisation);
}
