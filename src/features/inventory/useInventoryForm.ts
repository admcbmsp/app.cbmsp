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
  description: item?.description ?? '',
  specification: item?.specification ?? '',
  origin: item?.origin ?? '',
  acquisitionDate: item?.acquisitionDate ?? '',
  manufactureDate: item?.manufactureDate ?? '',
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
      return { operationalStatus, state };
    }

    return {
      description: form.description.trim() || null,
      specification: form.specification.trim() || null,
      origin: form.origin.trim() || null,
      acquisitionDate: form.acquisitionDate || null,
      manufactureDate: form.manufactureDate || null,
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
      payload = Object.fromEntries(Object.entries(payload).filter(([key, value]) => {
        const currentValue = (item as unknown as Record<string, unknown>)[key];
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
