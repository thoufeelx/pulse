export const PRODUCTION_COLLECTORS: Record<string, string> = {
  AMAZON: 'c_mt3sufbm1nxnr9irda',
  FLIPKART: 'c_mszqvy3l1vwg2oa9oz',
  WEB: 'c_mszqs0mwrjzk6l99a',
}

export function isProductionCollector(collectorId: string): boolean {
  return Object.values(PRODUCTION_COLLECTORS).includes(collectorId)
}
