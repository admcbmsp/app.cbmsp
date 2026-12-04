import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { AsyncSearchSelect, Button, InputField as Input, SelectField as Select, TextAreaField as TextArea } from '../../library';
import { listInventory } from '../../services/api';
import { inventoryTypeNameOf } from '../../services/api/dto';
import type { InventoryItemDto, InventoryTypeDto } from '../../services/api/dto';
import type { ItemState, OperationalStatus } from '../../types/domain';
import { InventoryOrigin, operationalStatuses, states } from './inventory.constants';
import { operationalStatusLabels, stateLabels } from '../../types/domain';
import { errorText } from '../shared/display';
import type { InventoryMovementPageProps } from './inventory.types';
import { searchApprovedInventoryTypes } from './inventoryTypeSearch';
import { LocationSelectFields } from './LocationSelectFields';

type InventoryMovementPageAction = 'entry' | 'write_off';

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
  item.place || item.eb,
].filter(Boolean).join(' · ');

export function InventoryMovementPage({ role, onCancel, save, requestWriteOff, onApiError, onToast }: InventoryMovementPageProps) {
  const [action, setAction] = useState<InventoryMovementPageAction>('entry');
  const [typeQuery, setTypeQuery] = useState('');
  const [itemQuery, setItemQuery] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [items, setItems] = useState<InventoryItemDto[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [types, setTypes] = useState<InventoryTypeDto[]>([]);
  const [typesLoading, setTypesLoading] = useState(false);
  const [location, setLocation] = useState({ sgbId: '', ebId: '', placeId: '' });
  const [patrimonyNumber, setPatrimonyNumber] = useState('');
  const [valueAmount, setValueAmount] = useState('');
  const [origin, setOrigin] = useState<InventoryOrigin | ''>('');
  const [operationalStatus, setOperationalStatus] = useState<OperationalStatus | ''>('');
  const [state, setState] = useState<ItemState | ''>('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const query = itemQuery.trim();
    setSelectedItemId('');

    if (action !== 'write_off' || query.length < 3) {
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
    if (action === 'write_off' && !selectedItem) {
      setError('Busque e selecione a unidade concreta.');
      return;
    }
    if (action === 'write_off' && !notes.trim()) {
      setError('Informe o motivo para solicitar a baixa.');
      return;
    }
    if (action === 'entry' && (!location.sgbId || !location.ebId || !location.placeId)) {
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
    if (valueAmount && (!Number.isFinite(Number(valueAmount)) || Number(valueAmount) < 0)) {
      setError('O valor deve ser igual ou maior que zero.');
      return;
    }
    setBusy(true);
    try {
      if (action === 'entry') {
        await save({
          action,
          inventoryTypeId: selectedType?.id,
          item: {
            nrPatrimonio: patrimonyNumber.trim(),
            sgbId: location.sgbId,
            ebId: location.ebId,
            placeId: location.placeId,
            operationalStatus: operationalStatus as OperationalStatus,
            state: state as ItemState,
            valor: valueAmount === '' ? null : Number(valueAmount),
            origin: origin.trim() || null,
          },
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        });
      } else {
        await requestWriteOff(selectedItem!.uuid, notes.trim());
      }
    } catch (failure) {
      const message = errorText(failure);
      setError(message);
      onApiError(failure);
      onToast?.({ message, tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="inventory-movement-title" aria-describedby="inventory-movement-description" className="mx-auto max-w-4xl space-y-6">
        <header>
          <p className="text-xs font-bold uppercase text-primary">Unidade concreta</p>
          <h1 id="inventory-movement-title" className="mt-2 text-2xl font-semibold text-slate-950">Movimentação de estoque</h1>
          <p id="inventory-movement-description" className="mt-1 text-sm text-slate-500">
            Inclusões do almoxarife aguardam aprovação. A baixa só é efetivada após aprovação do administrador.
          </p>
        </header>

        <form id="inventory-movement-form" onSubmit={submit} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <Select id="inventory-movement-action" label="Operação" value={action} onChange={(event) => {
            setAction(event.target.value as InventoryMovementPageAction);
            setItemQuery('');
            setSelectedItemId('');
            setError('');
          }}>
            <option value="entry">Adicionar unidade ao estoque</option>
            <option value="write_off">Solicitar baixa de unidade</option>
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

          {action === 'entry' && (
            <LocationSelectFields
              idPrefix="movement-location"
              value={location}
              onChange={(selection) => { setLocation(selection); setError(''); }}
              onApiError={onApiError}
            />
          )}

          {action === 'entry' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="movement-patrimony" label="Número de patrimônio" required maxLength={120} value={patrimonyNumber} onChange={(event) => setPatrimonyNumber(event.target.value)} />
              <Input id="movement-value" label="Valor (R$)" type="number" min="0" step="0.01" value={valueAmount} onChange={(event) => setValueAmount(event.target.value)} />
              <Select id="movement-origin" label="Origem" value={origin} onChange={(event) => setOrigin(event.target.value as InventoryOrigin | '')}>
                <option value="">Selecione uma origem</option>
                {Object.values(InventoryOrigin).map((value) => <option key={value} value={value}>{value}</option>)}
              </Select>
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

          <TextArea id="movement-notes" label={action === 'write_off' ? 'Motivo da baixa' : 'Observação da movimentação'} required={action === 'write_off'} maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} />
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          {role === 'almoxarife' && action === 'entry' && <p className="text-xs text-amber-700">O bem ficará pendente e só entrará no estoque após aprovação do administrador.</p>}
          {role === 'almoxarife' && action === 'write_off' && <p className="text-xs text-amber-700">Enquanto aguarda a decisão, o bem permanece no estado atual e continua registrado no estoque.</p>}
          {role === 'adm' && action === 'entry' && <p className="text-xs text-slate-500">O bem será cadastrado diretamente como ativo.</p>}
          {role === 'adm' && action === 'write_off' && <p className="text-xs text-slate-500">A baixa será efetivada imediatamente e não poderá ser revertida.</p>}
          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" onClick={onCancel}>Voltar</Button>
          <Button type="submit" loading={busy} disabled={busy || typesLoading}>
            {action === 'entry' ? 'Registrar bem' : role === 'adm' ? 'Efetivar baixa' : 'Solicitar baixa'}
          </Button>
        </footer>
        </form>
    </section>
  );
}
