import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { useDialogAccessibility } from './useDialogAccessibility';

function DialogHarness() {
  const [open, setOpen] = useState(false);
  const dialogRef = useDialogAccessibility<HTMLDivElement>({ active: open, onClose: () => setOpen(false) });

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Abrir diálogo</button>
      {open && (
        <div ref={dialogRef} role="dialog" aria-label="Diálogo de teste" tabIndex={-1}>
          <button type="button">Primeira ação</button>
          <button type="button">Última ação</button>
        </div>
      )}
    </>
  );
}

test('moves focus into the dialog, traps Tab navigation, and restores focus after closing', () => {
  render(<DialogHarness />);
  const opener = screen.getByRole('button', { name: 'Abrir diálogo' });
  opener.focus();
  fireEvent.click(opener);

  const firstAction = screen.getByRole('button', { name: 'Primeira ação' });
  const lastAction = screen.getByRole('button', { name: 'Última ação' });
  expect(firstAction).toHaveFocus();

  lastAction.focus();
  fireEvent.keyDown(lastAction, { key: 'Tab' });
  expect(firstAction).toHaveFocus();

  fireEvent.keyDown(firstAction, { key: 'Tab', shiftKey: true });
  expect(lastAction).toHaveFocus();

  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(opener).toHaveFocus();
});
