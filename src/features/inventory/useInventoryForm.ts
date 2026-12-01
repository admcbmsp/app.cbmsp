import { useState } from 'react';
import type { FormEvent } from 'react';
import type {
  InventoryItemDto as InventoryItem,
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
  sgbId: item?.sgbId ?? '',
  ebId: item?.ebId ?? '',
  placeId: item?.placeId ?? '',
  description: item?.description ?? '',
  origin: item?.origin ?? '',
  state: item?.state ?? '',
  operationalStatus: item?.operationalStatus ?? '',
  valor: item?.valor == null ? '' : String(item.valor),
  nrPatrimonio: item?.nrPatrimonio ?? '',
});

export function useInventoryForm({ item, role, close, save, onApiError, onToast }: UseInventoryFormOptions) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState<InventoryFormState>(() => createInitialForm(item));

  const admin = canEditAdministrativeFields(role);

  const setField = <K extends keyof InventoryFormState>(key: K, value: InventoryFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toPayload = (): InventoryWritePayload => {
    const operationalStatus = form.operationalStatus || null;
    const state = operationalStatus === 'operacional' ? form.state || null : null;
    if (!admin) {
      return {
        sgbId: form.sgbId,
        ebId: form.ebId,
        placeId: form.placeId,
        operationalStatus,
        state,
      };
    }

    return {
      sgbId: form.sgbId,
      ebId: form.ebId,
      placeId: form.placeId,
      description: form.description.trim() || null,
      origin: form.origin.trim() || null,
      operationalStatus,
      state,
      valor: form.valor === '' ? null : Number(form.valor),
      nrPatrimonio: form.nrPatrimonio.trim(),
    };
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (busy) return;
    if (admin && !form.nrPatrimonio.trim()) {
      setError('Informe o número de patrimônio da unidade.');
      onToast?.({ message: 'Informe o número de patrimônio da unidade.', tone: 'error' });
      return;
    }
    if (form.valor && (!Number.isFinite(Number(form.valor)) || Number(form.valor) < 0)) {
      setError('O valor deve ser igual ou maior que zero.');
      onToast?.({ message: 'O valor deve ser igual ou maior que zero.', tone: 'error' });
      return;
    }

    let payload = toPayload();
    if (item) {
      const locationChanged = form.sgbId !== item.sgbId
        || form.ebId !== item.ebId
        || form.placeId !== item.placeId;
      const changedFields = Object.fromEntries(Object.entries(payload).filter(([key, value]) => {
        if (key === 'sgbId' || key === 'ebId' || key === 'placeId') return false;
        const currentValue = (item as unknown as Record<string, unknown>)[key];
        return value !== currentValue;
      })) as InventoryWritePayload;
      payload = locationChanged
        ? { ...changedFields, sgbId: form.sgbId, ebId: form.ebId, placeId: form.placeId }
        : changedFields;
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
        && failure.code === 'inventory_patrimony_exists'
      ) {
        onToast?.({ message, tone: 'warning' });
      } else {
        onApiError(failure);
      }
    } finally {
      setBusy(false);
    }
  };

  return { admin, busy, error, form, setField, submit };
}
