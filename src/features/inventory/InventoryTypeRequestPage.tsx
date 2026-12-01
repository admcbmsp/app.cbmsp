import { useState } from 'react';
import type { FormEvent } from 'react';
import { AsyncSearchSelect, Button, InputField as Input, SelectField as Select } from '../../library';
import { ApiError } from '../../services/api';
import type { InventoryTypeDto } from '../../services/api/dto';
import { errorText } from '../shared/display';
import type { InventoryTypeRequestPageProps } from './inventory.types';
import { searchApprovedInventoryTypes } from './inventoryTypeSearch';
import {
  InventoryTypeCategory,
  InventoryTypeSubcategory,
  inventoryTypeCategoryOptions,
  inventoryTypeSubcategoryOptions,
} from './inventoryTypeTaxonomy';

const normalizeTypeName = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .replace(/\s+/g, ' ')
  .toLocaleLowerCase('pt-BR');

export function InventoryTypeRequestPage({ onCancel, onRequest, onApiError, onToast }: InventoryTypeRequestPageProps) {
  const [name, setName] = useState('');
  const [standardizedCode, setStandardizedCode] = useState('');
  const [category, setCategory] = useState<InventoryTypeCategory | ''>('');
  const [subcategory, setSubcategory] = useState<InventoryTypeSubcategory | ''>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [types, setTypes] = useState<InventoryTypeDto[]>([]);
  const [loading, setLoading] = useState(false);

  const exactMatch = types.find((type) => normalizeTypeName(type.name) === normalizeTypeName(name));
  const subcategoryOptions = inventoryTypeSubcategoryOptions(category);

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
        category: category || null,
        subcategory: subcategory || null,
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
    <section aria-labelledby="inventory-type-page-title" aria-describedby="inventory-type-page-description" className="mx-auto max-w-4xl space-y-6">
        <header>
          <p className="text-xs font-bold uppercase text-primary">Cadastro mestre</p>
          <h1 id="inventory-type-page-title" className="mt-2 text-2xl font-semibold text-slate-950">Solicitar novo tipo de bem</h1>
          <p id="inventory-type-page-description" className="mt-1 text-sm text-slate-500">
            O tipo precisa ser aprovado antes de ser usado em uma movimentação de estoque.
          </p>
        </header>

          <form id="inventory-type-form" onSubmit={submit} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <AsyncSearchSelect
                id="inventory-type-name"
                label="Tipo de bem"
                required
                maxLength={250}
                value={name}
                onChange={(value) => { setName(value); setError(''); }}
                search={searchApprovedInventoryTypes}
                getOptionLabel={(type: InventoryTypeDto) => type.name}
                onOptionsChange={setTypes}
                onLoadingChange={setLoading}
                onApiError={onApiError}
                formatSearchError={errorText}
                placeholder="Ex.: Mangueira de salvamento"
                error={error || undefined}
                searchingMessage="Buscando tipos cadastrados…"
                noResultsMessage="Nenhum tipo correspondente encontrado."
                resultsLabel="Tipos de bem encontrados"
              />
              {!loading && name.trim().length >= 3 && types.length > 0 && (
                <p role="status" className="mt-1 text-xs text-slate-500">
                  Confira os tipos sugeridos antes de solicitar um novo cadastro.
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
              <Select
                id="inventory-type-category"
                label="Categoria"
                value={category}
                options={inventoryTypeCategoryOptions}
                placeholder="Selecione uma categoria"
                onChange={(event) => {
                  setCategory(event.target.value as InventoryTypeCategory | '');
                  setSubcategory('');
                }}
              />
              <Select
                id="inventory-type-subcategory"
                label="Subcategoria"
                value={subcategory}
                options={subcategoryOptions}
                placeholder={category ? 'Selecione uma subcategoria' : 'Selecione uma categoria primeiro'}
                disabled={!category}
                onChange={(event) => setSubcategory(event.target.value as InventoryTypeSubcategory | '')}
              />
            </div>
          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" onClick={onCancel}>Voltar</Button>
          <Button type="submit" disabled={busy || loading || Boolean(exactMatch)} loading={busy}>
            Solicitar aprovação
          </Button>
        </footer>
          </form>
    </section>
  );
}
