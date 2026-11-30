import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button, InputField as Input } from '../../library';
import { ApiError } from '../../services/api';
import { errorText } from '../shared/display';
import { useDialogAccessibility } from '../shared/useDialogAccessibility';
import type { InventoryTypeDialogProps } from './inventory.types';
import { useInventoryTypes } from './useInventoryTypes';

const normalizeTypeName = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .replace(/\s+/g, ' ')
  .toLocaleLowerCase('pt-BR');

export function InventoryTypeDialog({ close, onRequest, onApiError, onToast }: InventoryTypeDialogProps) {
  const dialogRef = useDialogAccessibility<HTMLElement>({ active: true, onClose: close });
  const [name, setName] = useState('');
  const [standardizedCode, setStandardizedCode] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { types, loading } = useInventoryTypes(name, onApiError);

  const exactMatch = types.find((type) => normalizeTypeName(type.name) === normalizeTypeName(name));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (busy) return;
    const cleanName = name.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      setError('Informe o nome do tipo de bem.');
      return;
    }
    if (exactMatch) {
      setError('Esse tipo já está cadastrado. Use Movimentação de estoque para adicionar uma unidade.');
      onToast?.({ message: 'Esse tipo já existe. Para incluir uma unidade, registre uma movimentação.', tone: 'warning' });
      return;
    }

    setBusy(true);
    try {
      await onRequest({
        name: cleanName,
        standardizedCode: standardizedCode.trim() || null,
        category: category.trim() || null,
        subcategory: subcategory.trim() || null,
      });
    } catch (failure) {
      const message = errorText(failure);
      setError(message);
      if (failure instanceof ApiError && ['inventory_type_exists', 'inventory_type_duplicate'].includes(failure.code ?? '')) {
        onToast?.({ message, tone: 'warning' });
      } else {
        onApiError(failure);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" aria-label="Fechar cadastro de tipo" onClick={close} className="absolute inset-0 bg-slate-950/50" />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inventory-type-dialog-title"
        aria-describedby="inventory-type-dialog-description"
        tabIndex={-1}
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
      >
        <header className="border-b border-slate-100 px-6 py-5">
          <p className="text-xs font-bold uppercase text-primary">Cadastro mestre</p>
          <h2 id="inventory-type-dialog-title" className="mt-2 text-xl font-semibold">Solicitar novo tipo de bem</h2>
          <p id="inventory-type-dialog-description" className="mt-1 text-sm text-slate-500">
            O tipo precisa ser aprovado antes de ser usado em uma movimentação de estoque.
          </p>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <form id="inventory-type-form" onSubmit={submit} className="space-y-4">
            <div>
              <Input
                id="inventory-type-name"
                label="Tipo de bem"
                required
                maxLength={250}
                list="inventory-type-suggestions"
                value={name}
                onChange={(event) => { setName(event.target.value); setError(''); }}
                placeholder="Ex.: Mangueira de salvamento"
                error={error || undefined}
              />
              <datalist id="inventory-type-suggestions">
                {types.map((type) => <option key={type.id} value={type.name} />)}
              </datalist>
              <p className="mt-1 text-xs text-slate-500">Digite pelo menos 3 caracteres para ver tipos existentes.</p>
              {loading && <p role="status" className="mt-1 text-xs text-slate-500">Buscando tipos cadastrados…</p>}
              {!loading && name.trim().length >= 3 && types.length > 0 && (
                <p role="status" className="mt-1 text-xs text-slate-500">
                  Confira os tipos sugeridos antes de solicitar um novo cadastro.
                </p>
              )}
              {!loading && name.trim().length >= 3 && types.length === 0 && (
                <p role="status" className="mt-1 text-xs text-slate-500">
                  Nenhum tipo correspondente encontrado. O novo cadastro será enviado para aprovação.
                </p>
              )}
              {exactMatch && (
                <p role="alert" className="mt-2 text-sm font-medium text-amber-800">
                  “{exactMatch.name}” já está cadastrado. Use Movimentação de estoque para incluir ou retirar uma unidade.
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="inventory-type-code" label="Código padronizado" maxLength={120} value={standardizedCode} onChange={(event) => setStandardizedCode(event.target.value)} />
              <Input id="inventory-type-category" label="Categoria" maxLength={120} value={category} onChange={(event) => setCategory(event.target.value)} />
              <Input id="inventory-type-subcategory" label="Subcategoria" maxLength={120} value={subcategory} onChange={(event) => setSubcategory(event.target.value)} />
            </div>
          </form>

        </div>

        <footer className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <Button type="button" variant="secondary" onClick={close}>Fechar</Button>
          <Button type="submit" form="inventory-type-form" disabled={busy || loading || Boolean(exactMatch)} loading={busy}>
            Solicitar aprovação
          </Button>
        </footer>
      </section>
    </div>
  );
}
