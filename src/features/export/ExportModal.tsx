import { Icon } from '../../components/Icon';
import { Button } from '../../library';
import { formatQuantity } from '../../utils/inventory';
import { useDialogAccessibility } from '../shared/useDialogAccessibility';
import type { ExportModalProps } from './export.types';

export function ExportModal({ count, close, exportAs }: ExportModalProps) {
  const dialogRef = useDialogAccessibility<HTMLElement>({ active: true, onClose: close });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Fechar exportação"
        onClick={close}
        className="absolute inset-0 bg-slate-950/50"
      />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-dialog-title"
        tabIndex={-1}
        className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
      >
        <p className="text-xs font-bold uppercase text-primary">Exportar inventário</p>
        <h2 id="export-dialog-title" className="mt-2 text-xl font-semibold">
          Escolha o formato
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          O arquivo incluirá {formatQuantity(count)} {count === 1 ? 'bem disponível' : 'bens disponíveis'} para consulta.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Button variant="secondary" onClick={() => exportAs('csv')}>
            <Icon name="download" className="h-4 w-4" />
            Baixar arquivo CSV
          </Button>
          <Button onClick={() => exportAs('pdf')}>
            <Icon name="download" className="h-4 w-4" />
            Baixar arquivo PDF
          </Button>
        </div>
        <Button variant="ghost" onClick={close} className="mt-3 w-full">
          Cancelar
        </Button>
      </section>
    </div>
  );
}
