export interface InventoryCategorySeed {
  type: string;
  prefix: string;
  count: number;
  baseValue: number;
  valueStep: number;
  baseQuantity: number;
  descriptions: string[];
}
