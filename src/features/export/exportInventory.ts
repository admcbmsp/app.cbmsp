import { operationalStatusLabels, stateLabels, statusLabels } from '../../types/domain';
import type { InventoryItemDto as InventoryItem } from '../../services/api/dto';
import { inventoryTypeNameOf } from '../../services/api/dto';
import { formatCurrency, formatQuantity } from '../../utils/inventory';
import { createCsvContent, createPdfContent, downloadTextFile } from '../../utils/exports';
import type { ExportColumn } from '../../utils/exports.types';
import { columns } from '../inventory/inventory.constants';
import type { ColumnKey } from '../inventory/inventory.types';
import { dash, formatDate } from '../shared/display';

export function downloadInventory(items: InventoryItem[], keys: ColumnKey[], format: 'csv' | 'pdf', name: string) {
  const exportColumns: ExportColumn<InventoryItem>[] = keys.map((key) => ({
    key,
    label: columns.find((column) => column.key === key)?.label ?? key,
    getValue: (item) => {
      switch (key) {
        case 'nrPatrimonio': return dash(item.nrPatrimonio);
        case 'item': return dash(item.description);
        case 'uuid': return item.uuid;
        case 'type': return inventoryTypeNameOf(item);
        case 'catalogCategory': return dash(item.catalogCategory);
        case 'sgb': return dash(item.sgb);
        case 'eb': return dash(item.eb);
        case 'internalLocation': return dash(item.locationEntity?.path ?? item.internalLocation);
        case 'state': return item.state ? stateLabels[item.state] : 'Não informado';
        case 'operationalStatus': return item.operationalStatus ? operationalStatusLabels[item.operationalStatus] : 'Não informado';
        case 'quantidade': return formatQuantity(item.quantidade);
        case 'valor': return item.valor === null ? 'Não informado' : formatCurrency(item.valor);
        case 'status': return statusLabels[item.status];
        case 'lastTimeTouched': return formatDate(item.lastTimeTouched);
        default: return '';
      }
    },
  }));

  if (format === 'csv') {
    downloadTextFile(createCsvContent(items, exportColumns), `${name}.csv`, 'text/csv;charset=utf-8');
  } else {
    downloadTextFile(createPdfContent('Inventário de bens CBM SP', items, exportColumns), `${name}.pdf`, 'application/pdf');
  }

  return `Arquivo ${format.toUpperCase()} pronto com ${formatQuantity(items.length)} ${items.length === 1 ? 'bem' : 'bens'}.`;
}
