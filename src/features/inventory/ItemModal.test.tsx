import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listAllInventoryLocationEntities } from '../../services/api';
import type { InventoryItemDto } from '../../services/api/dto';
import { ItemModal } from './ItemModal';

jest.mock('../../services/api', () => ({ listAllInventoryLocationEntities: jest.fn() }));
const mockListAllInventoryLocationEntities = listAllInventoryLocationEntities as jest.MockedFunction<typeof listAllInventoryLocationEntities>;

const locationSgb = {
  id: 'sgb-001', sgbId: 'sgb-001', ebId: null, sgb: '2º SGB', eb: null,
  type: 'sgb', identifier: '2º SGB', parentId: null, path: '2º SGB',
};
const locationEb = {
  id: 'eb-001', sgbId: locationSgb.id, ebId: 'eb-001', sgb: '2º SGB', eb: 'PAULÍNIA',
  type: 'eb', identifier: 'PAULÍNIA', parentId: locationSgb.id, path: '2º SGB → EB PAULÍNIA',
};
const locationEntity = {
  id: 'location-001', sgbId: locationSgb.id, ebId: locationEb.id, sgb: '2º SGB', eb: 'PAULÍNIA',
  type: 'sala', identifier: 'SALA MATERIAIS DE SALVAMENTO', parentId: locationEb.id,
  path: '2º SGB → EB PAULÍNIA → SALA MATERIAIS DE SALVAMENTO',
};

const existingItem: InventoryItemDto = {
  uuid: 'item-001',
  inventoryTypeId: 'type-001',
  inventoryTypeName: 'Extintor',
  type: 'Extintor',
  description: 'Extintor da sala',
  origin: null,
  state: 'bom',
  operationalStatus: 'operacional',
  valor: null,
  nrPatrimonio: 'CBM-001',
  status: 'active',
  sgbId: locationSgb.id,
  sgb: '2º SGB',
  ebId: locationEb.id,
  eb: 'PAULÍNIA',
  placeId: locationEntity.id,
  place: locationEntity.identifier,
  quantidade: 1,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
  lastTimeTouched: '2026-01-01T10:00:00Z',
};

const renderModal = (role: 'adm' | 'almoxarife' = 'adm') => {
  mockListAllInventoryLocationEntities.mockImplementation((query) => Promise.resolve(
    query.level === 'sgb' ? [locationSgb]
      : query.level === 'eb' ? [locationEb]
        : [locationEntity],
  ));
  const save = jest.fn().mockResolvedValue(undefined);
  const close = jest.fn();
  const onApiError = jest.fn();

  render(<ItemModal item={existingItem} role={role} close={close} save={save} onApiError={onApiError} />);

  return { save, close, onApiError };
};

test('edits fields accepted by the administrative item PATCH route', async () => {
  const { save } = renderModal();
  await screen.findByRole('option', { name: locationEntity.identifier });

  expect(screen.getByRole('dialog', { name: /Editar bem/i })).toHaveAttribute('aria-modal', 'true');
  fireEvent.change(screen.getByLabelText('Descrição da unidade'), {
    target: { value: 'Extintor da sala de equipamentos' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

  await waitFor(() => expect(save).toHaveBeenCalledWith(
    { description: 'Extintor da sala de equipamentos' },
    existingItem,
  ));
});

test('limits inventory manager updates to operational fields accepted by the API', async () => {
  const { save } = renderModal('almoxarife');
  await screen.findByRole('option', { name: locationEntity.identifier });

  fireEvent.change(screen.getByLabelText('Situação de uso'), { target: { value: 'em-manutencao' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

  await waitFor(() => expect(save).toHaveBeenCalledWith(
    { operationalStatus: 'em-manutencao', state: null },
    existingItem,
  ));
});
