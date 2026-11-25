import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listInventory, searchProfileUnits } from '../../services/api';
import type { ApiAppUserDto as AppUser, PagedResultDto, ProfileUnitOptionDto } from '../../services/api/dto';
import type { InventoryItemDto as InventoryItem } from '../../services/api/dto';
import { InventoryPage } from './InventoryPage';

jest.mock('../../services/api', () => ({
  listInventory: jest.fn(),
  searchProfileUnits: jest.fn(),
}));

const mockListInventory = listInventory as jest.MockedFunction<typeof listInventory>;
const mockSearchProfileUnits = searchProfileUnits as jest.MockedFunction<typeof searchProfileUnits>;

const user: AppUser = {
  id: 'reader-1',
  name: 'Mariana Costa',
  email: 'mariana@example.test',
  role: 'reader',
};

const emptyPage: PagedResultDto<InventoryItem> = {
  items: [],
  page: 0,
  size: 25,
  totalItems: 0,
  totalPages: 0,
};

const unitPage: PagedResultDto<ProfileUnitOptionDto> = {
  items: [{ name: 'Central' }],
  page: 0,
  size: 10,
  totalItems: 1,
  totalPages: 1,
};

beforeEach(() => {
  mockListInventory.mockReset();
  mockSearchProfileUnits.mockReset();
  mockListInventory.mockResolvedValue(emptyPage);
  mockSearchProfileUnits.mockResolvedValue(unitPage);
});

test('passes search and all location filters to the inventory endpoint', async () => {
  render(
    <InventoryPage
      user={user}
      preferences={{}}
      savePreferences={jest.fn().mockResolvedValue({})}
      refreshKey={0}
      onError={jest.fn()}
      openHistory={jest.fn()}
      edit={jest.fn()}
      approve={jest.fn()}
      reject={jest.fn()}
      create={jest.fn()}
      exportPage={jest.fn()}
    />,
  );

  await waitFor(() => expect(mockListInventory).toHaveBeenCalled());
  fireEvent.change(screen.getByLabelText('Busca'), { target: { value: 'capacete' } });
  fireEvent.change(screen.getByLabelText('Status administrativo'), { target: { value: 'active' } });
  fireEvent.change(screen.getByLabelText('Status operacional'), { target: { value: 'operacional' } });
  fireEvent.change(screen.getByLabelText('SGB'), { target: { value: '1º SGB' } });
  fireEvent.change(screen.getByLabelText('EB'), { target: { value: 'Cen' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Central' }));
  fireEvent.change(screen.getByLabelText(/Localização interna/i), { target: { value: 'Sala 2' } });

  await waitFor(() => {
    expect(mockListInventory).toHaveBeenLastCalledWith(expect.objectContaining({
      q: 'capacete',
      status: 'active',
      operationalStatus: 'operacional',
      sgb: '1º SGB',
      eb: 'Central',
      internalLocation: 'Sala 2',
      page: 0,
      size: 25,
    }), expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });
});
