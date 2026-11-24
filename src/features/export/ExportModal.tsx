import { Icon } from '../../components/Icon';
import { Button } from '../../library';
import { formatQuantity } from '../../utils/inventory';
import type { ExportModalProps } from './export.types';

export function ExportModal({ count, close, exportAs }: ExportModalProps) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4"><button type="button" aria-label="Fechar exportação" onClick={close} className="absolute inset-0 bg-slate-950/50" /><section className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"><p className="text-xs font-bold uppercase text-primary">Exportar almoxarifado</p><h2 className="mt-2 text-xl font-semibold">Escolha o formato</h2><p className="mt-2 text-sm text-slate-500">Todas as páginas acessíveis ao seu perfil foram carregadas: {formatQuantity(count)} registro(s).</p><div className="mt-6 grid gap-3 sm:grid-cols-2"><Button variant="secondary" onClick={() => exportAs('csv')}><Icon name="download" className="h-4 w-4" />Exportar CSV</Button><Button onClick={() => exportAs('pdf')}><Icon name="download" className="h-4 w-4" />Exportar PDF</Button></div><Button variant="ghost" onClick={close} className="mt-3 w-full">Cancelar</Button></section></div>;
}
