import { fireEvent, render, screen } from '@testing-library/react';
import { ExportModal } from './ExportModal';

test('describes the export and shows the number of loaded records', () => {
  render(<ExportModal count={1250} close={jest.fn()} exportAs={jest.fn()} />);

  expect(screen.getByRole('dialog', { name: 'Escolha o formato' })).toHaveAttribute('aria-modal', 'true');
  expect(screen.getByRole('heading', { name: 'Escolha o formato' })).toBeInTheDocument();
  expect(screen.getByText(/1\.250 registro/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /exportar csv/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /exportar pdf/i })).toBeInTheDocument();
});

test.each([
  ['CSV', 'csv'],
  ['PDF', 'pdf'],
] as const)('chooses the %s export format', (label, format) => {
  const exportAs = jest.fn();
  render(<ExportModal count={1} close={jest.fn()} exportAs={exportAs} />);

  fireEvent.click(screen.getByRole('button', { name: new RegExp(`exportar ${label}`, 'i') }));

  expect(exportAs).toHaveBeenCalledWith(format);
});

test.each([
  ['cancel button', 'Cancelar'],
  ['backdrop', 'Fechar exportação'],
] as const)('closes the modal from the %s', (_source, getCloseControl) => {
  const close = jest.fn();
  render(<ExportModal count={1} close={close} exportAs={jest.fn()} />);

  fireEvent.click(screen.getByRole('button', { name: getCloseControl }));

  expect(close).toHaveBeenCalledTimes(1);
});
