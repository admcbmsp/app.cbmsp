import { render, screen } from '@testing-library/react';
import { NullableOperational, NullableState, StatusBadge } from './InventoryStatusBadges';

test.each([
  ['active', 'Ativo'],
  ['deactivated', 'Desativado'],
  ['pending', 'Pendente'],
  ['rejected', 'Rejeitado'],
] as const)('labels the %s administrative status', (status, label) => {
  render(<StatusBadge status={status} />);

  expect(screen.getByText(label)).toBeInTheDocument();
});

test.each([
  ['novo', 'Novo'],
  ['bom', 'Bom'],
  ['regular', 'Regular'],
] as const)('labels the %s item condition', (state, label) => {
  render(<NullableState state={state} />);

  expect(screen.getByText(label)).toBeInTheDocument();
});

test('shows a fallback when the item condition is missing', () => {
  render(<NullableState state={null} />);

  expect(screen.getByText('Não informado')).toBeInTheDocument();
});

test.each([
  ['operacional', 'Operacional'],
  ['em-manutencao', 'Em manutenção'],
  ['inservivel', 'Inservível'],
  ['em-transito', 'Em trânsito (FMM)'],
] as const)('labels the %s operational status', (status, label) => {
  render(<NullableOperational status={status} />);

  expect(screen.getByText(label)).toBeInTheDocument();
});

test('shows a fallback when the operational status is missing', () => {
  render(<NullableOperational status={null} />);

  expect(screen.getByText('Não informado')).toBeInTheDocument();
});
