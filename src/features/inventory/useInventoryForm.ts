import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { listAllInventoryLocationEntities, listCatalog } from '../../services/api';
import { inventoryTypeNameOf } from '../../services/api/dto';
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
  type: item ? inventoryTypeNameOf(item) : '',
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
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalog, setCatalog] = useState<CatalogRecord[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [locationEntities, setLocationEntities] = useState<InventoryLocationEntityDto[]>([]);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState('');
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
    const query = catalogQuery.trim();

    if (query.length < 3) {
      setCatalog([]);
      setCatalogLoading(false);
      return () => controller.abort();
    }

    setCatalogLoading(true);
    const timer = window.setTimeout(() => {
      listCatalog(query, 0, 25, { signal: controller.signal })
        .then((result) => {
          if (active) {
            setCatalog(result.items);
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
  }, [catalogQuery, onApiError]);

  const setField = <K extends keyof InventoryFormState>(key: K, value: InventoryFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const searchCatalog = (query: string) => {
    setCatalogQuery(query);
    setField('type', query);
    setCatalog([]);
  };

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
      return payload;
    }

    const payload: InventoryWritePayload = {
      description: form.description.trim() || null,
      specification: form.specification.trim() || null,
      origin: form.origin.trim() || null,
      acquisitionDate: form.acquisitionDate || null,
      manufactureDate: form.manufactureDate || null,
      operationalStatus,
      state,
      valor: form.valor === '' ? null : Number(form.valor),
      nrPatrimonio: form.nrPatrimonio.trim(),
      locationEntityId: selectedLocation?.id ?? null,
    };
    if (editing) payload.status = form.status;
    return payload;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (busy) return;
    if (!form.type.trim()) {
      setError('Informe o tipo de bem.');
      onToast?.({ message: 'Informe o tipo de bem.', tone: 'error' });
      return;
    }
    if (admin && !form.nrPatrimonio.trim()) {
      setError('Informe o número de patrimônio da unidade.');
      onToast?.({ message: 'Informe o número de patrimônio da unidade.', tone: 'error' });
      return;
    }
    if (!selectedLocation) {
      setError('Selecione uma localização disponível.');
      onToast?.({ message: 'Selecione uma localização disponível.', tone: 'error' });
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
      const message = errorText(failure);
      setError(message);
      if (
        typeof failure === 'object' && failure !== null && 'code' in failure
        && failure.code === 'inventory_type_exists'
      ) {
        onToast?.({ message, tone: 'warning' });
      } else {
        onApiError(failure);
      }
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
    catalogChoices: catalog,
    locationEntities,
    locationLoading,
    locationError,
    selectedLocation,
    form,
    setField,
    searchCatalog,
    submit,
  };
}
