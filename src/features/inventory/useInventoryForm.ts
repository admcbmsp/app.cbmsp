import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { listAllInventoryLocationEntities, listCatalog } from '../../services/api';
import type {
  CatalogRecordDto as CatalogRecord,
  InventoryItemDto as InventoryItem,
  InventoryLocationEntityDto,
  InventoryWritePayloadDto as InventoryWritePayload,
} from '../../services/api/dto';
import type { UserRole } from '../../types/domain';
import { canEditAdministrativeFields } from '../../utils/inventory';
import { errorText } from '../shared/display';
import type { InventoryFormState } from './inventory.types';
import type { ToastMessage } from '../shared/shared.types';

interface UseInventoryFormOptions {
  item: InventoryItem | null;
  role: UserRole;
  close: () => void;
  save: (payload: InventoryWritePayload, item: InventoryItem | null) => Promise<void>;
  onApiError: (error: unknown) => void;
  onToast?: (toast: ToastMessage) => void;
}

const createInitialForm = (item: InventoryItem | null): InventoryFormState => ({
  catalogRecordId: item?.catalogRecordId ?? '',
  description: item?.description ?? '',
  brand: item?.brand ?? '',
  model: item?.model ?? '',
  specification: item?.specification ?? '',
  origin: item?.origin ?? '',
  acquisitionDate: item?.acquisitionDate ?? '',
  manufactureDate: item?.manufactureDate ?? '',
  state: item?.state ?? '',
  operationalStatus: item?.operationalStatus ?? '',
  valor: item?.valor == null ? '' : String(item.valor),
  nrPatrimonio: item?.nrPatrimonio ?? '',
  locationEntityId: item?.locationEntityId ?? item?.locationEntity?.id ?? '',
  status: item?.status ?? 'active',
});

export function useInventoryForm({ item, role, close, save, onApiError, onToast }: UseInventoryFormOptions) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [catalogQuery, setCatalogQuery] = useState(item?.type ?? '');
  const [catalog, setCatalog] = useState<CatalogRecord[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogPage, setCatalogPage] = useState(0);
  const [catalogTotalPages, setCatalogTotalPages] = useState(0);
  const [locationEntities, setLocationEntities] = useState<InventoryLocationEntityDto[]>([]);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState('');
  const [selectedCatalog, setSelectedCatalog] = useState<CatalogRecord | null>(() => item ? {
    id: item.catalogRecordId,
    name: item.type,
    standardizedCode: null,
    category: null,
    subcategory: null,
    description: null,
  } : null);
  const [form, setForm] = useState<InventoryFormState>(() => createInitialForm(item));

  const admin = canEditAdministrativeFields(role);
  const editing = Boolean(item);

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
        .then((result) => {
          if (active) {
            setCatalog((current) => catalogPage === 0 ? result.items : [...current, ...result.items]);
            setCatalogTotalPages(result.totalPages);
          }
        })
        .catch((failure: unknown) => {
          if (active && !controller.signal.aborted) {
            setError(errorText(failure));
            onApiError(failure);
          }
        })
        .finally(() => {
          if (active) setCatalogLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [catalogQuery, catalogPage, onApiError]);

  const setField = <K extends keyof InventoryFormState>(key: K, value: InventoryFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const searchCatalog = (query: string) => {
    setCatalogQuery(query);
    setCatalogPage(0);
    setCatalog([]);
  };

  const selectCatalog = (catalogRecordId: string) => {
    setField('catalogRecordId', catalogRecordId);
    setSelectedCatalog(catalog.find((record) => record.id === catalogRecordId) ?? null);
  };

  const selectedOption = selectedCatalog?.id === form.catalogRecordId ? selectedCatalog : null;
  const catalogChoices = selectedOption
    ? [selectedOption, ...catalog.filter((record) => record.id !== selectedOption.id)]
    : catalog;
  const selectedLocation = locationEntities.find((entity) => entity.id === form.locationEntityId) ?? null;

  const toPayload = (): InventoryWritePayload => {
    const operationalStatus = form.operationalStatus || null;
    const state = operationalStatus === 'operacional' ? form.state || null : null;
    if (role === 'almoxarife') {
      const payload: InventoryWritePayload = {
        operationalStatus,
        state,
        locationEntityId: selectedLocation?.id ?? null,
      };
      if (!editing) payload.catalogRecordId = form.catalogRecordId;
      return payload;
    }

    const payload: InventoryWritePayload = {
      catalogRecordId: form.catalogRecordId,
      description: form.description.trim() || null,
      brand: form.brand.trim() || null,
      model: form.model.trim() || null,
      specification: form.specification.trim() || null,
      origin: form.origin.trim() || null,
      acquisitionDate: form.acquisitionDate || null,
      manufactureDate: form.manufactureDate || null,
      operationalStatus,
      state,
      valor: form.valor === '' ? null : Number(form.valor),
      nrPatrimonio: form.nrPatrimonio.trim() || null,
      locationEntityId: selectedLocation?.id ?? null,
    };
    if (editing) payload.status = form.status;
    return payload;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (busy) return;
    if (!form.catalogRecordId) {
      setError('Selecione um registro aprovado do catálogo.');
      onToast?.({ message: 'Selecione um registro aprovado do catálogo.', tone: 'error' });
      return;
    }
    if (!selectedLocation) {
      setError('Selecione um local já cadastrado para o item.');
      onToast?.({ message: 'Selecione um local já cadastrado para o item.', tone: 'error' });
      return;
    }
    if (form.valor && (!Number.isFinite(Number(form.valor)) || Number(form.valor) < 0)) {
      setError('O valor deve ser igual ou maior que zero.');
      onToast?.({ message: 'O valor deve ser igual ou maior que zero.', tone: 'error' });
      return;
    }

    let payload = toPayload();
    if (item) {
      payload = Object.fromEntries(Object.entries(payload).filter(([key, value]) => {
        const currentItem = item as unknown as Record<string, unknown>;
        const currentValue = key === 'locationEntityId'
          ? item.locationEntityId ?? item.locationEntity?.id ?? null
          : currentItem[key];
        return value !== currentValue;
      })) as InventoryWritePayload;
      if (!Object.keys(payload).length) {
        close();
        return;
      }
    }

    setBusy(true);
    try {
      await save(payload, item);
    } catch (failure) {
      setError(errorText(failure));
      onApiError(failure);
    } finally {
      setBusy(false);
    }
  };

  return {
    admin,
    editing,
    busy,
    error,
    catalogQuery,
    catalogLoading,
    catalogPage,
    catalogTotalPages,
    catalogChoices,
    locationEntities,
    locationLoading,
    locationError,
    selectedLocation,
    form,
    setField,
    searchCatalog,
    selectCatalog,
    loadMoreCatalog: () => setCatalogPage((current) => current + 1),
    submit,
  };
}
