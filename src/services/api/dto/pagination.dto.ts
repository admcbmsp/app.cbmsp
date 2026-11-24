/** Page envelope shared by paginated API responses. */
export interface PagedResultDto<TItem> {
  items: TItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}
