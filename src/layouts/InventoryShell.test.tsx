import { render, screen } from '@testing-library/react';
import type { ApiAppUserDto as AppUser } from '../services/api/dto';
import { InventoryShell } from './InventoryShell';

const user: AppUser = {
  id: 'test-user',
  name: 'Test User',
  email: 'test@example.com',
  role: 'reader',
};

test('lets page content grow so the document can scroll naturally', () => {
  const { container } = render(
    <InventoryShell
      user={user}
      page="profile"
      onNavigate={jest.fn()}
      onLogout={jest.fn()}
      onExportAll={jest.fn()}
      theme="light"
      onToggleTheme={jest.fn()}
    >
      <>
        <section aria-labelledby="profile-page-title" data-testid="first-view-section" />
        <section data-testid="second-view-section" />
      </>
    </InventoryShell>,
  );
  const shell = container.firstElementChild as HTMLElement;
  const main = container.querySelector('#main-content') as HTMLElement;

  expect(shell).toHaveClass('min-h-screen');
  expect(main).not.toHaveClass('overflow-y-auto', 'overscroll-y-contain');
  expect(main.style.height).toBe('');
  expect(main).toHaveClass('min-h-[calc(100vh-4rem)]');
  expect(main.children[0]).toBe(screen.getByTestId('first-view-section'));
  expect(main.children[1]).toBe(screen.getByTestId('second-view-section'));
});
