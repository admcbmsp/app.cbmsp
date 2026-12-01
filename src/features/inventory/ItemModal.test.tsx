import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { InventoryItemDto } from '../../services/api/dto';
import { ItemModal } from './ItemModal';

const existingItem: InventoryItemDto = {
  uuid: 'item-001',
  inventoryTypeId: 'type-001',
  inventoryTypeName: 'Extintor',
  type: 'Extintor',
  description: 'Extintor da sala',
  specification: null,
  origin: null,
  acquisitionDate: null,
  manufactureDate: null,
  state: 'bom',
  operationalStatus: 'operacional',
  valor: null,
  nrPatrimonio: 'CBM-001',
  status: 'active',
  sgb: '1º SGB',
  eb: 'Central',
  internalLocation: 'Sala 1',
  quantidade: 1,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
  lastTimeTouched: '2026-01-01T10:00:00Z',
};

const renderModal = (role: 'adm' | 'almoxarife' = 'adm') => {
  const save = jest.fn().mockResolvedValue(undefined);
  const close = jest.fn();
  const onApiError = jest.fn();

  render(<ItemModal item={existingItem} role={role} close={close} save={save} onApiError={onApiError} />);

  return { save, close, onApiError };
};

test('edits fields accepted by the administrative item PATCH route', async () => {
  const { save } = renderModal();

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

  fireEvent.change(screen.getByLabelText('Situação de uso'), { target: { value: 'em-manutencao' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

  await waitFor(() => expect(save).toHaveBeenCalledWith(
    { operationalStatus: 'em-manutencao', state: null },
    existingItem,
  ));
});
