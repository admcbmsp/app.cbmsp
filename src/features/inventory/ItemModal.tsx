import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Button, InputField as Input, SelectField as Select } from '../../library';
import { listAllInventoryLocationEntities, listCatalog } from '../../services/api';
import type {
  CatalogRecordDto as CatalogRecord,
  InventoryLocationEntityDto,
  InventoryWritePayloadDto as InventoryWritePayload,
} from '../../services/api/dto';
import { operationalStatusLabels, stateLabels, statusLabels } from '../../types/domain';
import type { ItemStatus } from '../../types/domain';
import { canEditAdministrativeFields } from '../../utils/inventory';
import type { InventoryFormState, ItemModalProps } from './inventory.types';
import { errorText } from '../shared/display';
import { operationalStatuses, states, statuses } from './inventory.constants';
import { useDialogAccessibility } from '../shared/useDialogAccessibility';

export function ItemModal({ item, role, close, save, onApiError }: ItemModalProps) {
  const dialogRef = useDialogAccessibility<HTMLElement>({ active: true, onClose: close });
  const admin = canEditAdministrativeFields(role); const editing = Boolean(item);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [catalogQuery, setCatalogQuery] = useState(item?.type ?? '');
  const [catalog, setCatalog] = useState<CatalogRecord[]>([]); const [catalogLoading, setCatalogLoading] = useState(false); const [catalogPage, setCatalogPage] = useState(0); const [catalogTotalPages, setCatalogTotalPages] = useState(0);
  const [locationEntities, setLocationEntities] = useState<InventoryLocationEntityDto[]>([]); const [locationLoading, setLocationLoading] = useState(true); const [locationError, setLocationError] = useState('');
  const [selectedCatalog, setSelectedCatalog] = useState<CatalogRecord | null>(() => item ? { id: item.catalogRecordId, name: item.type, standardizedCode: null, category: null, subcategory: null, description: null } : null);
  const [form, setForm] = useState<InventoryFormState>({ catalogRecordId: item?.catalogRecordId ?? '', description: item?.description ?? '', brand: item?.brand ?? '', model: item?.model ?? '', specification: item?.specification ?? '', origin: item?.origin ?? '', acquisitionDate: item?.acquisitionDate ?? '', manufactureDate: item?.manufactureDate ?? '', state: item?.state ?? '', operationalStatus: item?.operationalStatus ?? '', valor: item?.valor == null ? '' : String(item.valor), nrPatrimonio: item?.nrPatrimonio ?? '', locationEntityId: item?.locationEntityId ?? item?.locationEntity?.id ?? '', status: item?.status ?? 'active' });
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLocationLoading(true);
    setLocationError('');
    listAllInventoryLocationEntities({}, { signal: controller.signal })
      .then((result) => {
        if (active) setLocationEntities(result);
      })
      .catch((failure: unknown) => {
        if (active && !controller.signal.aborted) {
          setLocationError(errorText(failure));
          onApiError(failure);
        }
      })
      .finally(() => {
        if (active) setLocationLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [onApiError]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setCatalogLoading(true);
      listCatalog(catalogQuery, catalogPage, 100, { signal: controller.signal })
        .then((result) => { if (active) { setCatalog((current) => catalogPage === 0 ? result.items : [...current, ...result.items]); setCatalogTotalPages(result.totalPages); } })
        .catch((failure: unknown) => { if (active && !controller.signal.aborted) { setError(errorText(failure)); onApiError(failure); } })
        .finally(() => { if (active) setCatalogLoading(false); });
    }, 180);
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [catalogQuery, catalogPage, onApiError]);
  const set = <K extends keyof InventoryFormState>(key: K, value: InventoryFormState[K]) => setForm((current) => ({ ...current, [key]: value }));
  const selectedOption = selectedCatalog?.id === form.catalogRecordId ? selectedCatalog : null;
  const choices = selectedOption ? [selectedOption, ...catalog.filter((record) => record.id !== selectedOption.id)] : catalog;
  const selectedLocation = locationEntities.find((entity) => entity.id === form.locationEntityId) ?? null;
  const toPayload = (): InventoryWritePayload => {
    const operation = form.operationalStatus || null;
    const condition = operation === 'operacional' ? form.state || null : null;
    if (role === 'almoxarife') {
      const payload: InventoryWritePayload = { operationalStatus: operation, state: condition, locationEntityId: selectedLocation?.id ?? null };
      if (!editing) payload.catalogRecordId = form.catalogRecordId;
      return payload;
    }
    const payload: InventoryWritePayload = { catalogRecordId: form.catalogRecordId, description: form.description.trim() || null, brand: form.brand.trim() || null, model: form.model.trim() || null, specification: form.specification.trim() || null, origin: form.origin.trim() || null, acquisitionDate: form.acquisitionDate || null, manufactureDate: form.manufactureDate || null, operationalStatus: operation, state: condition, valor: form.valor === '' ? null : Number(form.valor), nrPatrimonio: form.nrPatrimonio.trim() || null, locationEntityId: selectedLocation?.id ?? null };
    if (editing) payload.status = form.status;
    return payload;
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    if (!form.catalogRecordId) { setError('Selecione um registro aprovado do catálogo.'); return; }
    if (!selectedLocation) { setError('Selecione um local já cadastrado para o item.'); return; }
    if (form.valor && (!Number.isFinite(Number(form.valor)) || Number(form.valor) < 0)) { setError('O valor deve ser igual ou maior que zero.'); return; }
    let payload = toPayload();
    if (item) {
      payload = Object.fromEntries(Object.entries(payload).filter(([key, value]) => {
        const currentItem = item as unknown as Record<string, unknown>;
        const currentValue = key === 'locationEntityId'
          ? item.locationEntityId ?? item.locationEntity?.id ?? null
          : currentItem[key];
        return value !== currentValue;
      })) as InventoryWritePayload;
      if (!Object.keys(payload).length) { close(); return; }
    }
    setBusy(true); try { await save(payload, item); } catch (failure) { setError(errorText(failure)); } finally { setBusy(false); }
  };

  const textField = (id: string, label: string, key: keyof InventoryFormState, type = 'text') => <Input id={id} label={label} type={type} value={String(form[key])} onChange={(event) => set(key, event.target.value as never)} />;
  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4"><button type="button" aria-label="Fechar formulário" onClick={close} className="absolute inset-0 bg-slate-950/50" /><section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="inventory-dialog-title" aria-describedby="inventory-dialog-description" tabIndex={-1} className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"><header className="border-b border-slate-100 px-6 py-5"><p className="text-xs font-bold uppercase text-primary">{editing ? 'Atualização patrimonial' : 'Novo patrimônio'}</p><h2 id="inventory-dialog-title" className="mt-2 text-xl font-semibold">{editing ? 'Editar registro' : 'Cadastrar novo item'}</h2><p id="inventory-dialog-description" className="mt-1 text-sm text-slate-500">{role === 'almoxarife' ? 'A API cria novos itens como pendentes e valida os campos do seu perfil.' : 'O servidor define status, autoria e histórico.'}</p></header><form id="inventory-item-form" onSubmit={submit} className="flex-1 overflow-y-auto px-6 py-5"><div className="grid gap-4 sm:grid-cols-2">
    {editing && !admin ? <div><label className="mb-2 block text-xs font-bold uppercase text-slate-500">Catálogo</label><div className="flex h-11 items-center rounded-xl border bg-slate-50 px-3 text-sm">{item?.type}</div></div> : <div className="sm:col-span-2"><Input id="catalog-query" label="Buscar catálogo aprovado" value={catalogQuery} onChange={(event) => { setCatalogQuery(event.target.value); setCatalogPage(0); setCatalog([]); }} placeholder="Nome ou código padronizado" /><Select label="Catálogo aprovado" id="item-catalog" required value={form.catalogRecordId} onChange={(event) => { set('catalogRecordId', event.target.value); setSelectedCatalog(catalog.find((record) => record.id === event.target.value) ?? null); }} className="mt-2"><option value="">{catalogLoading ? 'Carregando catálogo…' : 'Selecione um item'}</option>{choices.map((record) => <option key={record.id} value={record.id}>{record.name}{record.standardizedCode ? ` · ${record.standardizedCode}` : ''}</option>)}</Select>{catalogPage + 1 < catalogTotalPages && <button type="button" disabled={catalogLoading} onClick={() => setCatalogPage((current) => current + 1)} className="mt-2 text-xs font-semibold text-primary disabled:opacity-50">{catalogLoading ? 'Carregando…' : 'Carregar mais opções do catálogo'}</button>}</div>}
    {admin && <>{textField('item-description', 'Descrição física', 'description')}{textField('item-patrimony', 'Número de patrimônio', 'nrPatrimonio')}{textField('item-brand', 'Marca', 'brand')}{textField('item-model', 'Modelo', 'model')}{textField('item-value', 'Valor (R$)', 'valor', 'number')}{textField('item-origin', 'Origem', 'origin')}{textField('item-specification', 'Especificação', 'specification')}{textField('item-acquisition', 'Data de aquisição', 'acquisitionDate', 'date')}{textField('item-manufacture', 'Data de fabricação', 'manufactureDate', 'date')}</>}
    <div className="sm:col-span-2">
      <Select id="item-location-entity" label="Localização cadastrada (SGB / EB / local)" required value={form.locationEntityId} disabled={locationLoading || Boolean(locationError)} onChange={(event) => set('locationEntityId', event.target.value)}>
        <option value="">{locationLoading ? 'Carregando locais…' : 'Selecione um local'}</option>
        {locationEntities.map((entity) => <option key={entity.id} value={entity.id}>{entity.path || `${entity.sgb} / ${entity.eb} / ${entity.type}: ${entity.identifier}`}</option>)}
      </Select>
      {locationLoading && <p role="status" className="mt-2 text-xs text-slate-500">Carregando locais já cadastrados…</p>}
      {locationError && <p role="alert" className="mt-2 text-xs text-red-700">Não foi possível carregar os locais. {locationError}</p>}
      {!locationLoading && !locationError && locationEntities.length === 0 && <p role="status" className="mt-2 text-xs text-slate-500">Nenhum local cadastrado está disponível.</p>}
    </div>
    <Select label="Status operacional" id="item-operational" value={form.operationalStatus} onChange={(event) => set('operationalStatus', event.target.value as InventoryFormState['operationalStatus'])}><option value="">Não informado</option>{operationalStatuses.map((status) => <option key={status} value={status}>{operationalStatusLabels[status]}</option>)}</Select>
    <Select label="Condição" id="item-state" value={form.operationalStatus === 'operacional' ? form.state : ''} disabled={form.operationalStatus !== 'operacional'} onChange={(event) => set('state', event.target.value as InventoryFormState['state'])}><option value="">Não informado</option>{states.map((state) => <option key={state} value={state}>{stateLabels[state]}</option>)}</Select>
    {admin && editing && <Select label="Status administrativo" id="item-status" value={form.status} onChange={(event) => set('status', event.target.value as ItemStatus)}>{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</Select>}
    </div>{error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}<p className="mt-5 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">Cada cadastro corresponde a um item físico. Quantidade, tipo, autor, status inicial e datas de auditoria são calculados ou definidos pelo servidor.</p></form><footer className="flex justify-end gap-2 border-t border-slate-100 p-5"><Button variant="ghost" onClick={close} disabled={busy}>Cancelar</Button><Button type="submit" form="inventory-item-form" disabled={busy || catalogLoading || locationLoading || Boolean(locationError)}>{busy ? 'Salvando…' : 'Salvar no servidor'}</Button></footer></section></div>;
}
