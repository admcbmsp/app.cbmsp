import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Button, InputField as Input, SelectField as Select, TextAreaField as TextArea } from '../../library';
import { listInventory, listAllInventoryLocationEntities } from '../../services/api';
import { inventoryTypeNameOf } from '../../services/api/dto';
import type { InventoryItemDto, InventoryLocationEntityDto, InventoryMovementAction } from '../../services/api/dto';
import type { ItemState, OperationalStatus } from '../../types/domain';
import { operationalStatuses, states } from './inventory.constants';
import { operationalStatusLabels, stateLabels } from '../../types/domain';
import { errorText } from '../shared/display';
import { useDialogAccessibility } from '../shared/useDialogAccessibility';
import type { InventoryMovementDialogProps } from './inventory.types';
import { useInventoryTypes } from './useInventoryTypes';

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

export function InventoryMovementDialog({ role, close, save, onApiError, onToast }: InventoryMovementDialogProps) {
  const dialogRef = useDialogAccessibility<HTMLElement>({ active: true, onClose: close });
  const [action, setAction] = useState<InventoryMovementAction>('entry');
  const [typeQuery, setTypeQuery] = useState('');
  const [itemQuery, setItemQuery] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [locations, setLocations] = useState<InventoryLocationEntityDto[]>([]);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState('');
  const [items, setItems] = useState<InventoryItemDto[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [description, setDescription] = useState('');
  const [patrimonyNumber, setPatrimonyNumber] = useState('');
  const [valueAmount, setValueAmount] = useState('');
  const [origin, setOrigin] = useState('');
  const [specification, setSpecification] = useState('');
  const [acquisitionDate, setAcquisitionDate] = useState('');
  const [manufactureDate, setManufactureDate] = useState('');
  const [operationalStatus, setOperationalStatus] = useState('');
  const [state, setState] = useState('');
  const [reason, setReason] = useState('');
  const [documentReference, setDocumentReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { types, loading: typesLoading } = useInventoryTypes(typeQuery, onApiError);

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
    if (!reason.trim()) {
      setError('Informe o motivo da movimentação.');
      return;
    }

    const normalizedOperationalStatus = operationalStatus || null;
    const normalizedState = normalizedOperationalStatus === 'operacional' ? state || null : null;
    const payload = action === 'entry'
      ? {
          action,
          inventoryTypeId: selectedType?.id,
          item: {
            nrPatrimonio: patrimonyNumber.trim(),
            description: description.trim() || null,
            locationEntityId: selectedLocationId,
            operationalStatus: normalizedOperationalStatus as OperationalStatus | null,
            state: normalizedState as ItemState | null,
            valor: valueAmount === '' ? null : Number(valueAmount),
            origin: origin.trim() || null,
            specification: specification.trim() || null,
            acquisitionDate: acquisitionDate || null,
            manufactureDate: manufactureDate || null,
          },
          reason: reason.trim() || null,
          documentReference: documentReference.trim() || null,
        }
      : {
          action,
          inventoryItemId: selectedItem?.uuid,
          destinationLocationEntityId: action === 'transfer' ? selectedLocationId : null,
          reason: reason.trim(),
          documentReference: documentReference.trim() || null,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" aria-label="Fechar movimentação" onClick={close} className="absolute inset-0 bg-slate-950/50" />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inventory-movement-title"
        aria-describedby="inventory-movement-description"
        tabIndex={-1}
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
      >
        <header className="border-b border-slate-100 px-6 py-5">
          <p className="text-xs font-bold uppercase text-primary">Unidade concreta</p>
          <h2 id="inventory-movement-title" className="mt-2 text-xl font-semibold">Movimentação de estoque</h2>
          <p id="inventory-movement-description" className="mt-1 text-sm text-slate-500">
            Entrada, baixa e transferência de unidades não precisam de aprovação.
          </p>
        </header>

        <form id="inventory-movement-form" onSubmit={submit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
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
              <Input
                id="movement-type"
                label="Tipo de bem"
                required
                maxLength={250}
                list="movement-type-suggestions"
                value={typeQuery}
                onChange={(event) => setTypeQuery(event.target.value)}
                placeholder="Digite o tipo de bem"
              />
              <datalist id="movement-type-suggestions">
                {types.map((type) => <option key={type.id} value={type.name} />)}
              </datalist>
              <p className="mt-1 text-xs text-slate-500">As sugestões mostram tipos aprovados; não exibem quantidade em estoque.</p>
              {typesLoading && <p role="status" className="mt-1 text-xs text-slate-500">Buscando tipos…</p>}
              {typeQuery.trim().length >= 3 && !typesLoading && types.length === 0 && (
                <p role="status" className="mt-1 text-xs text-slate-500">Tipo não encontrado. Solicite um novo cadastro mestre.</p>
              )}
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
              <p className="text-xs text-slate-500">Digite pelo menos 3 caracteres e selecione a unidade exata.</p>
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
              <Input id="movement-description" label="Descrição da unidade" maxLength={4000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Marca ou detalhe específico, se necessário" />
              <Input id="movement-value" label="Valor (R$)" type="number" min="0" step="0.01" value={valueAmount} onChange={(event) => setValueAmount(event.target.value)} />
              <Input id="movement-origin" label="Origem" maxLength={500} value={origin} onChange={(event) => setOrigin(event.target.value)} />
              <Input id="movement-specification" label="Especificação" maxLength={4000} value={specification} onChange={(event) => setSpecification(event.target.value)} />
              <Input id="movement-acquisition-date" label="Data de aquisição" type="date" value={acquisitionDate} onChange={(event) => setAcquisitionDate(event.target.value)} />
              <Input id="movement-manufacture-date" label="Data de fabricação" type="date" value={manufactureDate} onChange={(event) => setManufactureDate(event.target.value)} />
              <Select id="movement-operational-status" label="Situação de uso" value={operationalStatus} onChange={(event) => { setOperationalStatus(event.target.value); if (event.target.value !== 'operacional') setState(''); }}>
                <option value="">Não informado</option>
                {operationalStatuses.map((status) => <option key={status} value={status}>{operationalStatusLabels[status]}</option>)}
              </Select>
              <Select id="movement-state" label="Condição" value={state} disabled={operationalStatus !== 'operacional'} onChange={(event) => setState(event.target.value)}>
                <option value="">Não informada</option>
                {states.map((condition) => <option key={condition} value={condition}>{stateLabels[condition]}</option>)}
              </Select>
            </div>
          )}

          <TextArea id="movement-reason" label="Motivo / observação da movimentação" required maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} />
          <Input id="movement-document" label="Documento de referência" maxLength={250} value={documentReference} onChange={(event) => setDocumentReference(event.target.value)} />
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          {role === 'almoxarife' && <p className="text-xs text-slate-500">Esta movimentação será registrada sem aprovação administrativa.</p>}
        </form>

        <footer className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <Button type="button" variant="secondary" onClick={close}>Cancelar</Button>
          <Button type="submit" form="inventory-movement-form" loading={busy} disabled={busy || locationLoading || Boolean(locationError) || typesLoading}>
            Registrar movimentação
          </Button>
        </footer>
      </section>
    </div>
  );
}
