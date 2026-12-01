import { act, renderHook } from '@testing-library/react';
import type { InventoryItemDto } from '../../services/api/dto';
import type { InventoryWritePayloadDto } from '../../services/api/dto';
import { useInventoryForm } from './useInventoryForm';

const existingItem: InventoryItemDto = {
  uuid: 'item-1',
  inventoryTypeId: 'type-1',
  inventoryTypeName: 'Extintor',
  type: 'Extintor',
  description: 'Extintor principal',
  specification: null,
  origin: null,
  acquisitionDate: null,
  manufactureDate: null,
  state: 'bom',
  operationalStatus: 'operacional',
  valor: 100,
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

const formEvent = () => ({ preventDefault: jest.fn() } as unknown as React.FormEvent<HTMLFormElement>);

type InventoryFormOptions = Parameters<typeof useInventoryForm>[0];
type SaveMock = jest.MockedFunction<InventoryFormOptions['save']>;
type TestOptions = Omit<InventoryFormOptions, 'save'> & { save: SaveMock };

const createOptions = (overrides: Partial<TestOptions> = {}): TestOptions => ({
  item: existingItem,
  role: 'adm' as const,
  close: jest.fn(),
  save: jest.fn<ReturnType<InventoryFormOptions['save']>, Parameters<InventoryFormOptions['save']>>()
    .mockResolvedValue(undefined),
  onApiError: jest.fn(),
  ...overrides,
});

test('sends only changed administrative fields supported by the item PATCH endpoint', async () => {
  const options = createOptions();
  const { result } = renderHook(() => useInventoryForm(options));

  act(() => {
    result.current.setField('description', '  Extintor da sala  ');
    result.current.setField('valor', '125.50');
  });
  await act(async () => result.current.submit(formEvent()));

  const payload = options.save.mock.calls[0][0] as InventoryWritePayloadDto;
  expect(payload).toEqual({ description: 'Extintor da sala', valor: 125.5 });
  expect(options.save).toHaveBeenCalledWith(payload, existingItem);
});

test('limits inventory manager updates to supported operational fields', async () => {
  const options = createOptions({ role: 'almoxarife' });
  const { result } = renderHook(() => useInventoryForm(options));

  act(() => result.current.setField('operationalStatus', 'em-manutencao'));
  await act(async () => result.current.submit(formEvent()));

  const payload = options.save.mock.calls[0][0] as InventoryWritePayloadDto;
  expect(payload).toEqual({ operationalStatus: 'em-manutencao', state: null });
  expect(payload).not.toHaveProperty('locationEntityId');
});

test('closes an unchanged edit without sending an empty update', async () => {
  const options = createOptions();
  const { result } = renderHook(() => useInventoryForm(options));

  await act(async () => result.current.submit(formEvent()));

  expect(options.close).toHaveBeenCalledTimes(1);
  expect(options.save).not.toHaveBeenCalled();
});

test('validates required patrimony and nonnegative value before saving', async () => {
  const options = createOptions();
  const { result } = renderHook(() => useInventoryForm(options));

  act(() => result.current.setField('nrPatrimonio', ''));
  await act(async () => result.current.submit(formEvent()));
  expect(result.current.error).toMatch(/número de patrimônio/i);

  act(() => {
    result.current.setField('nrPatrimonio', existingItem.nrPatrimonio);
    result.current.setField('valor', '-1');
  });
  await act(async () => result.current.submit(formEvent()));
  expect(result.current.error).toMatch(/igual ou maior que zero/i);
  expect(options.save).not.toHaveBeenCalled();
});

test('keeps the modal open and exposes a save error when the API rejects the update', async () => {
  const failure = new Error('Falha ao salvar o item.');
  const options = createOptions({ save: jest.fn().mockRejectedValue(failure) });
  const { result } = renderHook(() => useInventoryForm(options));
  act(() => result.current.setField('description', 'Descrição atualizada'));

  await act(async () => result.current.submit(formEvent()));

  expect(result.current.error).toBe(failure.message);
  expect(result.current.busy).toBe(false);
  expect(options.close).not.toHaveBeenCalled();
});
