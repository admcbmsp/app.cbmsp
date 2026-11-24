/** Catalog DTO returned by the catalog endpoints. */
export interface CatalogRecordDto {
  id: string;
  name: string;
  standardizedCode: string | null;
  category: string | null;
  subcategory: string | null;
  description: string | null;
}
