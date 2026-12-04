import { useState } from 'react';
import type { FormEvent } from 'react';
import { AsyncSearchSelect, Button, InputField as Input, SelectField as Select } from '../../library';
import { ApiError } from '../../services/api';
import type { InventoryTypeDto } from '../../services/api/dto';
import { errorText, formatDate } from '../shared/display';
import type { InventoryTypeRequestPageProps } from './inventory.types';
import { searchApprovedInventoryTypes } from './inventoryTypeSearch';
import {
  InventoryTypeCategory,
  InventoryTypeSubcategory,
  inventoryTypeCategoryOptions,
  inventoryTypeSubcategoryOptions,
} from './inventoryTypeTaxonomy';

const normalizeTypeName = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .replace(/\s+/g, ' ')
  .toLocaleLowerCase('pt-BR');

const requestStatusLabels = {
  pending: 'Pendente',
  approved: 'Ativo',
  inactive: 'Inativo',
  rejected: 'Rejeitado',
} as const;

const requestStatusStyles = {
  pending: 'bg-amber-50 text-amber-800 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  inactive: 'bg-slate-100 text-slate-700 ring-slate-200',
  rejected: 'bg-rose-50 text-rose-800 ring-rose-200',
} as const;

export function InventoryTypeRequestPage({
  role,
  onCancel,
  onRequest,
  requestHistory,
  requestHistoryLoading,
  requestHistoryError,
  onRefreshRequestHistory,
  onApiError,
  onToast,
}: InventoryTypeRequestPageProps) {
  const [name, setName] = useState('');
  const [standardizedCode, setStandardizedCode] = useState('');
  const [category, setCategory] = useState<InventoryTypeCategory | ''>('');
  const [subcategory, setSubcategory] = useState<InventoryTypeSubcategory | ''>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [types, setTypes] = useState<InventoryTypeDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [resubmissionId, setResubmissionId] = useState<string | null>(null);

  const exactMatch = types.find((type) => normalizeTypeName(type.name) === normalizeTypeName(name));
  const subcategoryOptions = inventoryTypeSubcategoryOptions(category);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (busy) return;
    const cleanName = name.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      setError('Informe o nome do tipo de bem.');
      return;
    }
    if (exactMatch) {
      setError('Esse tipo já está cadastrado. Use Movimentação de estoque para adicionar uma unidade.');
      onToast?.({ message: 'Esse tipo já existe. Para incluir uma unidade, registre uma movimentação.', tone: 'warning' });
      return;
    }

    setBusy(true);
    try {
      await onRequest({
        name: cleanName,
        standardizedCode: standardizedCode.trim() || null,
        category: category || null,
        subcategory: subcategory || null,
      }, resubmissionId ?? undefined);
    } catch (failure) {
      const message = errorText(failure);
      setError(message);
      if (failure instanceof ApiError && ['inventory_type_exists', 'inventory_type_duplicate'].includes(failure.code ?? '')) {
        onToast?.({ message, tone: 'warning' });
      } else {
        onApiError(failure);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="inventory-type-page-title" aria-describedby="inventory-type-page-description" className="mx-auto max-w-4xl space-y-6">
        <header>
          <p className="text-xs font-bold uppercase text-primary">Cadastro mestre</p>
          <h1 id="inventory-type-page-title" className="mt-2 text-2xl font-semibold text-slate-950">{role === 'adm' ? 'Cadastrar novo tipo de bem' : 'Solicitar novo tipo de bem'}</h1>
          <p id="inventory-type-page-description" className="mt-1 text-sm text-slate-500">
            {role === 'adm'
              ? 'O tipo cadastrado pelo administrador fica ativo imediatamente.'
              : 'O tipo solicitado fica pendente até a aprovação de um administrador.'}
          </p>
        </header>

          <form id="inventory-type-form" onSubmit={submit} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <AsyncSearchSelect
                id="inventory-type-name"
                label="Tipo de bem"
                required
                maxLength={250}
                value={name}
                onChange={(value) => { setName(value); setError(''); }}
                search={searchApprovedInventoryTypes}
                getOptionLabel={(type: InventoryTypeDto) => type.name}
                onOptionsChange={setTypes}
                onLoadingChange={setLoading}
                onApiError={onApiError}
                formatSearchError={errorText}
                placeholder="Ex.: Mangueira de salvamento"
                error={error || undefined}
                searchingMessage="Buscando tipos cadastrados…"
                noResultsMessage="Nenhum tipo correspondente encontrado."
                resultsLabel="Tipos de bem encontrados"
              />
              {!loading && name.trim().length >= 3 && types.length > 0 && (
                <p role="status" className="mt-1 text-xs text-slate-500">
                  Confira os tipos sugeridos antes de solicitar um novo cadastro.
                </p>
              )}
              {exactMatch && (
                <p role="alert" className="mt-2 text-sm font-medium text-amber-800">
                  “{exactMatch.name}” já está cadastrado. Use Movimentação de estoque para incluir ou retirar uma unidade.
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="inventory-type-code" label="Código padronizado" maxLength={120} value={standardizedCode} onChange={(event) => setStandardizedCode(event.target.value)} />
              <Select
                id="inventory-type-category"
                label="Categoria"
                value={category}
                options={inventoryTypeCategoryOptions}
                placeholder="Selecione uma categoria"
                onChange={(event) => {
                  setCategory(event.target.value as InventoryTypeCategory | '');
                  setSubcategory('');
                }}
              />
              <Select
                id="inventory-type-subcategory"
                label="Subcategoria"
                value={subcategory}
                options={subcategoryOptions}
                placeholder={category ? 'Selecione uma subcategoria' : 'Selecione uma categoria primeiro'}
                disabled={!category}
                onChange={(event) => setSubcategory(event.target.value as InventoryTypeSubcategory | '')}
              />
            </div>
          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" onClick={onCancel}>Voltar</Button>
          <Button type="submit" disabled={busy || loading || Boolean(exactMatch)} loading={busy}>
            {resubmissionId ? 'Reenviar para aprovação' : role === 'adm' ? 'Cadastrar tipo ativo' : 'Solicitar aprovação'}
          </Button>
        </footer>
          </form>

          {role === 'almoxarife' && (
            <section aria-labelledby="inventory-type-requests-title" className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 id="inventory-type-requests-title" className="text-lg font-semibold text-slate-950">Minhas solicitações</h2>
                  <p className="mt-1 text-sm text-slate-500">Acompanhe os tipos que você enviou e as decisões do administrador.</p>
                </div>
                <Button type="button" variant="secondary" onClick={onRefreshRequestHistory} disabled={requestHistoryLoading}>
                  {requestHistoryLoading ? 'Atualizando…' : 'Atualizar status'}
                </Button>
              </div>

              {requestHistoryError ? (
                <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                  <p>{requestHistoryError}</p>
                  <Button type="button" variant="secondary" onClick={onRefreshRequestHistory} className="mt-3">
                    Tentar novamente
                  </Button>
                </div>
              ) : requestHistoryLoading ? (
                <p role="status" className="py-4 text-sm text-slate-500">Carregando suas solicitações…</p>
              ) : requestHistory.length === 0 ? (
                <p className="py-4 text-sm text-slate-500">Você ainda não solicitou nenhum tipo de bem.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {requestHistory.map((request) => (
                    <li key={request.id} className="py-4 first:pt-1 last:pb-1">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="break-words text-sm font-semibold text-slate-900">{request.name}</h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {[request.category, request.subcategory, request.standardizedCode].filter(Boolean).join(' · ') || 'Sem classificação adicional'}
                          </p>
                        </div>
                        <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${requestStatusStyles[request.approvalStatus]}`}>
                          {requestStatusLabels[request.approvalStatus]}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span>Solicitado em {formatDate(request.requestedAt)}</span>
                        {request.reviewedAt && <span>Decidido em {formatDate(request.reviewedAt)}</span>}
                        {request.reviewedByName && <span>Analisado por {request.reviewedByName}</span>}
                      </div>

                      {request.approvalStatus === 'approved' && (
                        <p className="mt-2 text-sm text-emerald-800">Tipo disponível para movimentações de estoque.</p>
                      )}
                      {request.approvalStatus === 'rejected' && (
                        <div className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">
                          <span className="font-semibold">Motivo: </span>
                          {request.reviewNote || 'O administrador não informou um motivo.'}
                        </div>
                      )}
                      {request.approvalStatus === 'rejected' && (
                        <Button
                          type="button"
                          variant="secondary"
                          className="mt-3"
                          onClick={() => {
                            setName(request.name);
                            setStandardizedCode(request.standardizedCode ?? '');
                            setCategory((request.category ?? '') as InventoryTypeCategory | '');
                            setSubcategory((request.subcategory ?? '') as InventoryTypeSubcategory | '');
                            setResubmissionId(request.id);
                            setError('');
                          }}
                        >
                          Corrigir e reenviar
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
    </section>
  );
}
