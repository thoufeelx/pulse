export const PRODUCTION_COLLECTORS: Record<string, string> = {
  AMAZON: 'c_mszqvwfu1i0r0893nw',
  FLIPKART: 'c_mszqvy3l1vwg2oa9oz',
  WEB: 'c_mszqs0mwrjzk6l99a',
}

export function isProductionCollector(collectorId: string): boolean {
  return Object.values(PRODUCTION_COLLECTORS).includes(collectorId)
}
