import { Button, InputField as Input, SelectField as Select } from '../../library';
import { operationalStatusLabels, stateLabels } from '../../types/domain';
import { inventoryTypeNameOf } from '../../services/api/dto';
import type { InventoryFormState, ItemModalProps } from './inventory.types';
import { operationalStatuses, states } from './inventory.constants';
import { useDialogAccessibility } from '../shared/useDialogAccessibility';
import { useInventoryForm } from './useInventoryForm';

export function ItemModal({ item, role, close, save, onApiError, onToast }: ItemModalProps) {
  const dialogRef = useDialogAccessibility<HTMLElement>({ active: true, onClose: close });
  const {
    admin,
    busy,
    locationEntities,
    locationLoading,
    locationError,
    form,
    setField,
    submit,
  } = useInventoryForm({ item, role, close, save, onApiError, onToast });

  const textField = (
    id: string,
    label: string,
    key: keyof InventoryFormState,
    type = 'text',
  ) => (
    <Input
      id={id}
      label={label}
      type={type}
      value={String(form[key])}
      onChange={(event) => setField(key, event.target.value as never)}
    />
  );

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Fechar formulário"
        onClick={close}
        className="absolute inset-0 bg-slate-950/50"
      />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inventory-dialog-title"
        aria-describedby="inventory-dialog-description"
        tabIndex={-1}
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
      >
        <header className="border-b border-slate-100 px-6 py-5">
          <p className="text-xs font-bold uppercase text-primary">
            Atualizar unidade
          </p>
          <h2 id="inventory-dialog-title" className="mt-2 text-xl font-semibold">
            Editar bem
          </h2>
          <p id="inventory-dialog-description" className="mt-1 text-sm text-slate-500">
            Atualize os dados desta unidade concreta. Para incluir, baixar ou transferir unidades, registre uma movimentação.
          </p>
        </header>

        <form
          id="inventory-item-form"
          onSubmit={submit}
          className="flex-1 overflow-y-auto px-6 py-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="item-type" className="mb-2 block text-xs font-bold uppercase text-slate-500">Tipo de bem</label>
              <div id="item-type" className="flex min-h-11 items-center rounded-xl border bg-slate-50 px-3 text-sm">{inventoryTypeNameOf(item)}</div>
            </div>

            {admin && (
              <>
                {textField('item-description', 'Descrição da unidade', 'description')}
                <Input id="item-patrimony" label="Número de patrimônio" required maxLength={120} value={form.nrPatrimonio} onChange={(event) => setField('nrPatrimonio', event.target.value)} />
                {textField('item-value', 'Valor (R$)', 'valor', 'number')}
                {textField('item-origin', 'Origem', 'origin')}
                {textField('item-specification', 'Especificação', 'specification')}
                {textField('item-acquisition', 'Data de aquisição', 'acquisitionDate', 'date')}
                {textField('item-manufacture', 'Data de fabricação', 'manufactureDate', 'date')}
              </>
            )}

            <div className="sm:col-span-2">
              <Select
                id="item-location-entity"
                label="Localização do bem (SGB / EB / local)"
                required
                value={form.locationEntityId}
                disabled={locationLoading || Boolean(locationError)}
                onChange={(event) => setField('locationEntityId', event.target.value)}
              >
                <option value="">
                  {locationLoading ? 'Carregando locais…' : 'Selecione um local'}
                </option>
                {locationEntities.map((entity) => (
                  <option key={entity.id} value={entity.id}>
                    {entity.path || `${entity.sgb} / ${entity.eb} / ${entity.type}: ${entity.identifier}`}
                  </option>
                ))}
              </Select>
              {locationLoading && (
                <p role="status" className="mt-2 text-xs text-slate-500">
                  Carregando opções de localização…
                </p>
              )}
              {!locationLoading && !locationError && locationEntities.length === 0 && (
                <p role="status" className="mt-2 text-xs text-slate-500">
                  Não há locais disponíveis. Avise o administrador.
                </p>
              )}
            </div>

            <Select
              label="Situação de uso"
              id="item-operational"
              value={form.operationalStatus}
              onChange={(event) => setField('operationalStatus', event.target.value as InventoryFormState['operationalStatus'])}
            >
              <option value="">Não informado</option>
              {operationalStatuses.map((status) => (
                <option key={status} value={status}>{operationalStatusLabels[status]}</option>
              ))}
            </Select>
            <Select
              label="Condição"
              id="item-state"
              value={form.operationalStatus === 'operacional' ? form.state : ''}
              disabled={form.operationalStatus !== 'operacional'}
              onChange={(event) => setField('state', event.target.value as InventoryFormState['state'])}
            >
              <option value="">Não informado</option>
              {states.map((state) => (
                <option key={state} value={state}>{stateLabels[state]}</option>
              ))}
            </Select>
          </div>

          <p className="mt-5 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
            A descrição pertence a esta unidade; o tipo de bem é compartilhado pelas unidades do mesmo cadastro mestre.
          </p>
        </form>

        <footer className="flex justify-end gap-2 border-t border-slate-100 p-5">
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="inventory-item-form"
            disabled={busy || locationLoading || Boolean(locationError)}
          >
            {busy ? 'Salvando…' : 'Salvar alterações'}
          </Button>
        </footer>
      </section>
    </div>
  );
}
