import { Button, InputField as Input, SelectField as Select } from '../../library';
import { operationalStatusLabels, stateLabels, statusLabels } from '../../types/domain';
import type { ItemStatus } from '../../types/domain';
import type { InventoryFormState, ItemModalProps } from './inventory.types';
import { operationalStatuses, states, statuses } from './inventory.constants';
import { useDialogAccessibility } from '../shared/useDialogAccessibility';
import { useInventoryForm } from './useInventoryForm';

export function ItemModal({ item, role, close, save, onApiError, onToast }: ItemModalProps) {
  const dialogRef = useDialogAccessibility<HTMLElement>({ active: true, onClose: close });
  const {
    admin,
    editing,
    busy,
    catalogQuery,
    catalogLoading,
    catalogPage,
    catalogTotalPages,
    catalogChoices,
    locationEntities,
    locationLoading,
    locationError,
    form,
    setField,
    searchCatalog,
    selectCatalog,
    loadMoreCatalog,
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
            {editing ? 'Atualização patrimonial' : 'Novo patrimônio'}
          </p>
          <h2 id="inventory-dialog-title" className="mt-2 text-xl font-semibold">
            {editing ? 'Editar registro' : 'Cadastrar novo item'}
          </h2>
          <p id="inventory-dialog-description" className="mt-1 text-sm text-slate-500">
            {role === 'almoxarife'
              ? 'A API cria novos itens como pendentes e valida os campos do seu perfil.'
              : 'O servidor define status, autoria e histórico.'}
          </p>
        </header>

        <form
          id="inventory-item-form"
          onSubmit={submit}
          className="flex-1 overflow-y-auto px-6 py-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {editing && !admin ? (
              <div>
                <label className="mb-2 block text-xs font-bold uppercase text-slate-500">
                  Catálogo
                </label>
                <div className="flex h-11 items-center rounded-xl border bg-slate-50 px-3 text-sm">
                  {item?.type}
                </div>
              </div>
            ) : (
              <div className="sm:col-span-2">
                <Input
                  id="catalog-query"
                  label="Buscar catálogo aprovado"
                  value={catalogQuery}
                  onChange={(event) => searchCatalog(event.target.value)}
                  placeholder="Nome ou código padronizado"
                />
                <Select
                  label="Catálogo aprovado"
                  id="item-catalog"
                  required
                  value={form.catalogRecordId}
                  onChange={(event) => selectCatalog(event.target.value)}
                  className="mt-2"
                >
                  <option value="">
                    {catalogLoading ? 'Carregando catálogo…' : 'Selecione um item'}
                  </option>
                  {catalogChoices.map((record) => (
                    <option key={record.id} value={record.id}>
                      {record.name}
                      {record.standardizedCode ? ` · ${record.standardizedCode}` : ''}
                    </option>
                  ))}
                </Select>
                {catalogPage + 1 < catalogTotalPages && (
                  <button
                    type="button"
                    disabled={catalogLoading}
                    onClick={loadMoreCatalog}
                    className="mt-2 text-xs font-semibold text-primary disabled:opacity-50"
                  >
                    {catalogLoading ? 'Carregando…' : 'Carregar mais opções do catálogo'}
                  </button>
                )}
              </div>
            )}

            {admin && (
              <>
                {textField('item-description', 'Descrição física', 'description')}
                {textField('item-patrimony', 'Número de patrimônio', 'nrPatrimonio')}
                {textField('item-brand', 'Marca', 'brand')}
                {textField('item-model', 'Modelo', 'model')}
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
                label="Localização cadastrada (SGB / EB / local)"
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
                  Carregando locais já cadastrados…
                </p>
              )}
              {!locationLoading && !locationError && locationEntities.length === 0 && (
                <p role="status" className="mt-2 text-xs text-slate-500">
                  Nenhum local cadastrado está disponível.
                </p>
              )}
            </div>

            <Select
              label="Status operacional"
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
            {admin && editing && (
              <Select
                label="Status administrativo"
                id="item-status"
                value={form.status}
                onChange={(event) => setField('status', event.target.value as ItemStatus)}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>{statusLabels[status]}</option>
                ))}
              </Select>
            )}
          </div>

          <p className="mt-5 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
            Cada cadastro corresponde a um item físico. Quantidade, tipo, autor, status inicial e
            datas de auditoria são calculados ou definidos pelo servidor.
          </p>
        </form>

        <footer className="flex justify-end gap-2 border-t border-slate-100 p-5">
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="inventory-item-form"
            disabled={busy || catalogLoading || locationLoading || Boolean(locationError)}
          >
            {busy ? 'Salvando…' : 'Salvar no servidor'}
          </Button>
        </footer>
      </section>
    </div>
  );
}
