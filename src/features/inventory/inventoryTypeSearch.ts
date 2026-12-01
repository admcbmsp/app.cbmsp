import { listInventoryTypes } from '../../services/api';
import type { InventoryTypeDto } from '../../services/api/dto';

export async function searchApprovedInventoryTypes(
  query: string,
  { signal }: { signal: AbortSignal },
): Promise<InventoryTypeDto[]> {
  const result = await listInventoryTypes(query, 0, 25, 'approved', { signal });
  return result.items;
}
