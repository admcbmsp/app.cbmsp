import { act, fireEvent, render, screen } from '@testing-library/react';
import { searchProfileUnits } from '../../services/api';
import type { ProfileUnitOptionDto } from '../../services/api/dto';
import { ProfileUnitSelect } from './ProfileUnitSelect';

jest.mock('../../services/api', () => ({
  searchProfileUnits: jest.fn(),
}));

const mockSearchProfileUnits = searchProfileUnits as jest.MockedFunction<typeof searchProfileUnits>;

const pageOfUnits = (names: string[]) => ({
  items: names.map((name): ProfileUnitOptionDto => ({ name })),
  page: 0,
  size: 10,
  totalItems: names.length,
  totalPages: names.length ? 1 : 0,
});

beforeEach(() => {
  jest.useFakeTimers();
  mockSearchProfileUnits.mockReset();
  mockSearchProfileUnits.mockResolvedValue(pageOfUnits(['Holambra', 'Itapira']));
});

afterEach(() => {
  jest.useRealTimers();
});

test('waits for three characters, searches units, and returns the selected name', async () => {
  const onChange = jest.fn();
  const onSelectionPendingChange = jest.fn();
  const onApiError = jest.fn();

  render(
    <ProfileUnitSelect
      value=""
      disabled={false}
      onChange={onChange}
      onSelectionPendingChange={onSelectionPendingChange}
      onApiError={onApiError}
    />,
  );

  const input = screen.getByRole('combobox', { name: 'Unidade' });
  fireEvent.change(input, { target: { value: 'Ho' } });

  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(mockSearchProfileUnits).not.toHaveBeenCalled();

  fireEvent.change(input, { target: { value: 'Hol' } });
  await act(async () => {
    jest.advanceTimersByTime(250);
  });

  expect(mockSearchProfileUnits).toHaveBeenCalledWith('Hol', { signal: expect.any(AbortSignal) });
  expect(screen.getByRole('option', { name: 'Holambra' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('option', { name: 'Holambra' }));

  expect(onChange).toHaveBeenLastCalledWith('Holambra');
  expect(onSelectionPendingChange).toHaveBeenLastCalledWith(false);
  expect(onApiError).not.toHaveBeenCalled();
});

test('aborts an outdated search when the query changes', async () => {
  mockSearchProfileUnits.mockResolvedValue(pageOfUnits([]));
  const onApiError = jest.fn();

  render(
    <ProfileUnitSelect
      value=""
      disabled={false}
      onChange={jest.fn()}
      onSelectionPendingChange={jest.fn()}
      onApiError={onApiError}
    />,
  );

  const input = screen.getByRole('combobox', { name: 'Unidade' });
  fireEvent.change(input, { target: { value: 'Hol' } });
  await act(async () => {
    jest.advanceTimersByTime(250);
  });
  const firstSignal = mockSearchProfileUnits.mock.calls[0][1]?.signal;
  expect(firstSignal?.aborted).toBe(false);

  fireEvent.change(input, { target: { value: 'Hola' } });
  expect(firstSignal?.aborted).toBe(true);

  await act(async () => {
    jest.advanceTimersByTime(250);
  });
  expect(mockSearchProfileUnits).toHaveBeenCalledTimes(2);
  expect(onApiError).not.toHaveBeenCalled();
});
