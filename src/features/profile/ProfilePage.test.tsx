import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { searchProfileUnits } from '../../services/api';
import type { ApiAppUserDto } from '../../services/api/dto';
import { ProfilePage } from './ProfilePage';

jest.mock('../../services/api', () => ({
  searchProfileUnits: jest.fn(),
}));

const mockSearchProfileUnits = searchProfileUnits as jest.MockedFunction<typeof searchProfileUnits>;

const user: ApiAppUserDto = {
  id: 'user-1',
  name: 'Mariana Costa',
  email: 'mariana@example.test',
  role: 'reader',
  patente: 'Ten.',
  unidade: null,
  telefoneContato: '(11) 90000-0000',
};

const unitSearchResult = {
  items: [{ name: 'Holambra' }],
  page: 0,
  size: 10,
  totalItems: 1,
  totalPages: 1,
};

beforeEach(() => {
  mockSearchProfileUnits.mockReset();
  mockSearchProfileUnits.mockResolvedValue(unitSearchResult);
});

test('preloads the profile, selects a unit, and submits the edited profile values', async () => {
  const onSave = jest.fn().mockResolvedValue(undefined);
  const onApiError = jest.fn();
  render(<ProfilePage user={user} saving={false} onSave={onSave} onApiError={onApiError} />);

  expect(screen.getByLabelText(/^Nome/)).toHaveValue('Mariana');
  expect(screen.getByLabelText(/^Sobrenome/)).toHaveValue('Costa');
  expect(screen.getByText(user.email)).toBeInTheDocument();

  fireEvent.change(screen.getByRole('combobox', { name: 'Unidade' }), { target: { value: 'Hol' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Holambra' }));
  fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: 'Maria' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Telefone de contato' }), { target: { value: '(19) 99999-0000' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar perfil' }));

  await waitFor(() => {
    expect(onSave).toHaveBeenCalledWith({
      firstName: 'Maria',
      lastName: 'Costa',
      patente: 'Ten.',
      unidade: 'Holambra',
      telefoneContato: '(19) 99999-0000',
    });
  });
  expect(mockSearchProfileUnits).toHaveBeenCalledWith('Hol', expect.objectContaining({ signal: expect.any(AbortSignal) }));
  expect(onApiError).not.toHaveBeenCalled();
});

test('requires selecting a suggested unit when a search has been typed', async () => {
  const onSave = jest.fn().mockResolvedValue(undefined);
  render(<ProfilePage user={user} saving={false} onSave={onSave} onApiError={jest.fn()} />);

  fireEvent.change(screen.getByRole('combobox', { name: 'Unidade' }), { target: { value: 'H' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar perfil' }));

  expect(await screen.findByText('Selecione uma unidade sugerida antes de salvar.')).toBeInTheDocument();
  expect(onSave).not.toHaveBeenCalled();
});

test('reports a server save error to the app error handler', async () => {
  const failure = new Error('Unidade inválida.');
  const onSave = jest.fn().mockRejectedValue(failure);
  const onApiError = jest.fn();
  render(<ProfilePage user={{ ...user, unidade: 'Holambra' }} saving={false} onSave={onSave} onApiError={onApiError} />);

  fireEvent.click(screen.getByRole('button', { name: 'Salvar perfil' }));

  await waitFor(() => expect(onApiError).toHaveBeenCalledWith(failure));
});
