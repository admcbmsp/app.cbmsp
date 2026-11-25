import { act, fireEvent, render, screen } from '@testing-library/react';
import { ToastViewport } from './ToastViewport';

afterEach(() => {
  jest.useRealTimers();
});

test('announces successful notifications as polite status messages', () => {
  render(<ToastViewport toast={{ message: 'Item salvo.', tone: 'success' }} onDismiss={jest.fn()} />);

  expect(screen.getByRole('status')).toHaveTextContent('Item salvo.');
  expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
});

test('announces errors assertively and lets the user dismiss them', () => {
  const onDismiss = jest.fn();
  render(<ToastViewport toast={{ message: 'Falha ao salvar.', tone: 'error' }} onDismiss={onDismiss} />);

  expect(screen.getByRole('alert')).toHaveTextContent('Falha ao salvar.');
  expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive');
  fireEvent.click(screen.getByRole('button', { name: 'Fechar mensagem' }));

  expect(onDismiss).toHaveBeenCalledTimes(1);
});

test.each([
  ['success', 4500],
  ['warning', 8000],
] as const)('dismisses %s notifications after %i milliseconds', (tone, delay) => {
  jest.useFakeTimers();
  const onDismiss = jest.fn();
  render(<ToastViewport toast={{ message: 'Aviso.', tone }} onDismiss={onDismiss} />);

  act(() => jest.advanceTimersByTime(delay - 1));
  expect(onDismiss).not.toHaveBeenCalled();
  act(() => jest.advanceTimersByTime(1));
  expect(onDismiss).toHaveBeenCalledTimes(1);
});

test('does not render a notification when none is active', () => {
  const { container } = render(<ToastViewport toast={null} onDismiss={jest.fn()} />);

  expect(container).toBeEmptyDOMElement();
});
