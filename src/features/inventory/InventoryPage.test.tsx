import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listAllInventory } from '../../services/api';
import type { ApiAppUserDto as AppUser } from '../../services/api/dto';
import { InventoryPage } from './InventoryPage';

jest.mock('../../services/api', () => ({ listAllInventory: jest.fn() }));
const mockListAllInventory = listAllInventory as jest.MockedFunction<typeof listAllInventory>;

const user: AppUser = {
  id: 'reader-1',
  name: 'Mariana Costa',
  email: 'mariana@example.test',
  role: 'reader',
};

beforeEach(() => {
  mockListAllInventory.mockReset();
  mockListAllInventory.mockResolvedValue([]);
});

test('searches only catalog registrations and leaves physical fields for the detail view', async () => {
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
      selectedCatalogRecordId={null}
      selectedCatalogDescription={null}
      openCatalogItem={jest.fn()}
      backToInventory={jest.fn()}
    />,
  );

  await waitFor(() => expect(mockListAllInventory).toHaveBeenCalledWith({}, expect.anything()));
  expect(screen.queryByLabelText('SGB')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('EB')).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Localiza/i)).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Cadastro/registro'), { target: { value: 'Gerador' } });
  expect(screen.getByLabelText('Cadastro/registro')).toHaveValue('Gerador');
  expect(mockListAllInventory).toHaveBeenCalledTimes(1);
});
