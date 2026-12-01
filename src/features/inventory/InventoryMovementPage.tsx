import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { AsyncSearchSelect, Button, InputField as Input, SelectField as Select, TextAreaField as TextArea } from '../../library';
import { listInventory, listAllInventoryLocationEntities, searchInventoryOrigins } from '../../services/api';
import { inventoryTypeNameOf } from '../../services/api/dto';
import type { InventoryItemDto, InventoryLocationEntityDto, InventoryMovementAction, InventoryTypeDto } from '../../services/api/dto';
import type { ItemState, OperationalStatus } from '../../types/domain';
import { operationalStatuses, states } from './inventory.constants';
import { operationalStatusLabels, stateLabels } from '../../types/domain';
import { errorText } from '../shared/display';
import type { InventoryMovementPageProps } from './inventory.types';
import { searchApprovedInventoryTypes } from './inventoryTypeSearch';

const normalizeTypeName = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .replace(/\s+/g, ' ')
  .toLocaleLowerCase('pt-BR');

const itemLabel = (item: InventoryItemDto) => [
  inventoryTypeNameOf(item),
  item.description,
  `Patrimônio ${item.nrPatrimonio}`,
  item.locationEntity?.path || item.internalLocation || item.eb,
].filter(Boolean).join(' · ');

export function InventoryMovementPage({ role, onCancel, save, onApiError, onToast }: InventoryMovementPageProps) {
  const [action, setAction] = useState<InventoryMovementAction>('entry');
  const [typeQuery, setTypeQuery] = useState('');
  const [itemQuery, setItemQuery] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [locations, setLocations] = useState<InventoryLocationEntityDto[]>([]);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState('');
  const [items, setItems] = useState<InventoryItemDto[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [types, setTypes] = useState<InventoryTypeDto[]>([]);
  const [typesLoading, setTypesLoading] = useState(false);
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [patrimonyNumber, setPatrimonyNumber] = useState('');
  const [valueAmount, setValueAmount] = useState('');
  const [origin, setOrigin] = useState('');
  const [originSelectionPending, setOriginSelectionPending] = useState(false);
  const [operationalStatus, setOperationalStatus] = useState<OperationalStatus | ''>('');
  const [state, setState] = useState<ItemState | ''>('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLocationLoading(true);
    void listAllInventoryLocationEntities({}, { signal: controller.signal })
      .then((result) => { if (active) setLocations(result); })
      .catch((failure: unknown) => {
        if (active && !(failure instanceof DOMException && failure.name === 'AbortError')) {
          setLocationError(errorText(failure));
          onApiError(failure);
        }
      })
      .finally(() => { if (active) setLocationLoading(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, [onApiError]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const query = itemQuery.trim();
    setSelectedItemId('');

    if ((action !== 'exit' && action !== 'transfer') || query.length < 3) {
      setItems([]);
      setItemsLoading(false);
      return () => controller.abort();
    }

    setItemsLoading(true);
    void listInventory({ q: query, status: 'active', page: 0, size: 50 }, { signal: controller.signal })
      .then((result) => { if (active) setItems(result.items); })
      .catch((failure: unknown) => {
        if (active && !(failure instanceof DOMException && failure.name === 'AbortError')) onApiError(failure);
      })
      .finally(() => { if (active) setItemsLoading(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, [action, itemQuery, onApiError]);

  const selectedType = useMemo(
    () => types.find((type) => normalizeTypeName(type.name) === normalizeTypeName(typeQuery)) ?? null,
    [typeQuery, types],
  );
  const selectedItem = items.find((item) => item.uuid === selectedItemId) ?? null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (busy) return;

    if (action === 'entry' && !selectedType) {
      setError('Selecione um tipo aprovado. Se for um tipo novo, solicite o cadastro mestre primeiro.');
      return;
    }
    if (action !== 'entry' && !selectedItem) {
      setError('Busque e selecione a unidade concreta.');
      return;
    }
    if (action === 'entry' && !selectedLocationId) {
      setError('Selecione a localização da unidade.');
      return;
    }
    if (action === 'entry' && !patrimonyNumber.trim()) {
      setError('Informe o número de patrimônio da unidade.');
      return;
    }
    if (action === 'entry' && !operationalStatus) {
      setError('Selecione a situação de uso.');
      return;
    }
    if (action === 'entry' && !state) {
      setError('Selecione a condição da unidade.');
      return;
    }
    if (action === 'entry' && originSelectionPending) {
      setError('Selecione uma origem existente ou limpe o campo.');
      return;
    }
    if (action === 'transfer' && !selectedLocationId) {
      setError('Selecione a nova localização.');
      return;
    }
    if (action === 'transfer'
      && (selectedItem?.locationEntityId ?? selectedItem?.locationEntity?.id) === selectedLocationId) {
      setError('A unidade já está nesta localização.');
      return;
    }
    if (valueAmount && (!Number.isFinite(Number(valueAmount)) || Number(valueAmount) < 0)) {
      setError('O valor deve ser igual ou maior que zero.');
      return;
    }
    const payload = action === 'entry'
      ? {
          action,
          inventoryTypeId: selectedType?.id,
          item: {
            nrPatrimonio: patrimonyNumber.trim(),
            locationEntityId: selectedLocationId,
            operationalStatus: operationalStatus as OperationalStatus,
            state: state as ItemState,
            valor: valueAmount === '' ? null : Number(valueAmount),
            origin: origin.trim() || null,
          },
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        }
      : {
          action,
          inventoryItemId: selectedItem?.uuid,
          destinationLocationEntityId: action === 'transfer' ? selectedLocationId : null,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        };

    setBusy(true);
    try {
      await save(payload);
    } catch (failure) {
      const message = errorText(failure);
      setError(message);
      onApiError(failure);
      onToast?.({ message, tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const locationOptions = locations.map((location) => ({ value: location.id, label: location.path }));

  return (
    <section aria-labelledby="inventory-movement-title" aria-describedby="inventory-movement-description" className="mx-auto max-w-4xl space-y-6">
        <header>
          <p className="text-xs font-bold uppercase text-primary">Unidade concreta</p>
          <h1 id="inventory-movement-title" className="mt-2 text-2xl font-semibold text-slate-950">Movimentação de estoque</h1>
          <p id="inventory-movement-description" className="mt-1 text-sm text-slate-500">
            Entrada, baixa e transferência de unidades não precisam de aprovação.
          </p>
        </header>

        <form id="inventory-movement-form" onSubmit={submit} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <Select id="inventory-movement-action" label="Operação" value={action} onChange={(event) => {
            setAction(event.target.value as InventoryMovementAction);
            setItemQuery('');
            setSelectedItemId('');
            setError('');
          }}>
            <option value="entry">Adicionar unidade ao estoque</option>
            <option value="exit">Dar baixa em unidade</option>
            <option value="transfer">Transferir unidade</option>
          </Select>

          {action === 'entry' ? (
            <div>
              <AsyncSearchSelect
                id="movement-type"
                label="Tipo de bem"
                required
                maxLength={250}
                value={typeQuery}
                onChange={(value) => { setTypeQuery(value); setError(''); }}
                search={searchApprovedInventoryTypes}
                getOptionLabel={(type: InventoryTypeDto) => type.name}
                onOptionsChange={setTypes}
                onLoadingChange={setTypesLoading}
                onApiError={onApiError}
                formatSearchError={errorText}
                placeholder="Digite o tipo de bem"
                searchingMessage="Buscando tipos…"
                noResultsMessage="Tipo não encontrado. Solicite um novo cadastro mestre."
                resultsLabel="Tipos aprovados"
              />
              {selectedType && <p className="mt-1 text-sm text-emerald-700">Tipo selecionado: {selectedType.name}</p>}
            </div>
          ) : (
            <div className="space-y-3">
              <Input
                id="movement-item-search"
                label="Buscar unidade concreta"
                required
                value={itemQuery}
                onChange={(event) => { setItemQuery(event.target.value); setSelectedItemId(''); }}
                placeholder="Patrimônio, descrição ou tipo"
              />
              {itemsLoading && <p role="status" className="text-xs text-slate-500">Buscando unidades…</p>}
              {!itemsLoading && itemQuery.trim().length >= 3 && items.length === 0 && (
                <p role="status" className="text-xs text-slate-500">Nenhuma unidade ativa encontrada.</p>
              )}
              {items.length > 0 && (
                <Select id="movement-item-selection" label="Unidade concreta" value={selectedItemId} onChange={(event) => setSelectedItemId(event.target.value)}>
                  <option value="">Selecione uma unidade</option>
                  {items.map((item) => <option key={item.uuid} value={item.uuid}>{itemLabel(item)}</option>)}
                </Select>
              )}
              {selectedItem && <p className="text-sm text-slate-600">Selecionado: {itemLabel(selectedItem)}</p>}
            </div>
          )}

          {(action === 'entry' || action === 'transfer') && (
            <Select
              id="movement-location"
              label={action === 'entry' ? 'Localização da unidade' : 'Nova localização'}
              required
              value={selectedLocationId}
              disabled={locationLoading || Boolean(locationError)}
              onChange={(event) => setSelectedLocationId(event.target.value)}
              error={locationError || undefined}
              options={locationOptions}
              placeholder={locationLoading ? 'Carregando locais…' : 'Selecione uma localização'}
            />
          )}

          {action === 'entry' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="movement-patrimony" label="Número de patrimônio" required maxLength={120} value={patrimonyNumber} onChange={(event) => setPatrimonyNumber(event.target.value)} />
              <Input id="movement-value" label="Valor (R$)" type="number" min="0" step="0.01" value={valueAmount} onChange={(event) => setValueAmount(event.target.value)} />
              <AsyncSearchSelect
                id="movement-origin"
                label="Origem"
                maxLength={500}
                minLength={1}
                value={origin}
                onChange={(value) => { setOrigin(value); setError(''); }}
                onSelectionPendingChange={setOriginSelectionPending}
                search={searchInventoryOrigins}
                getOptionLabel={(value: string) => value}
                onApiError={onApiError}
                formatSearchError={errorText}
                placeholder="Digite para buscar uma origem existente"
                searchingMessage="Buscando origens…"
                noResultsMessage="Nenhuma origem existente encontrada."
                resultsLabel="Origens existentes"
              />
              <Select id="movement-operational-status" label="Situação de uso" required value={operationalStatus} onChange={(event) => setOperationalStatus(event.target.value as OperationalStatus | '')}>
                <option value="">Selecione uma situação</option>
                {operationalStatuses.map((status) => <option key={status} value={status}>{operationalStatusLabels[status]}</option>)}
              </Select>
              <Select id="movement-state" label="Condição" required value={state} onChange={(event) => setState(event.target.value as ItemState | '')}>
                <option value="">Selecione uma condição</option>
                {states.map((condition) => <option key={condition} value={condition}>{stateLabels[condition]}</option>)}
              </Select>
            </div>
          )}

          <TextArea id="movement-notes" label="Observação da movimentação" maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} />
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          {role === 'almoxarife' && <p className="text-xs text-slate-500">Esta movimentação será registrada sem aprovação administrativa.</p>}
          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" onClick={onCancel}>Voltar</Button>
          <Button type="submit" loading={busy} disabled={busy || locationLoading || Boolean(locationError) || typesLoading}>
            Registrar movimentação
          </Button>
        </footer>
        </form>
    </section>
  );
}
