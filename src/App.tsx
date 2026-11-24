import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import type { ButtonHTMLAttributes, FormEvent, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { Icon } from './components/Icon';
import { InventoryShell } from './layouts/InventoryShell';
import { operationalStatusLabels, stateLabels, statusLabels } from './types/inventory';
import type { AppPage } from './types/inventory';
import type {
  AppUser, CatalogRecord, InventoryHistoryEntry, InventoryItem, InventoryQuery,
  InventoryWritePayload, ItemState, ItemStatus, OperationalStatus, PagedResult,
} from './types/api';
import {
  ACCESS_RESTRICTION_MESSAGE, ApiError, createInventoryItem, getAppProfile, listAllHistory, listAllInventory,
  listCatalog, listInventory, reviewInventoryItem, updateInventoryItem,
} from './services/api';
import { getSupabaseClient, isSupabaseConfigured } from './services/supabase';
import {
  canCreateItems, canEditAdministrativeFields, canEditItem, formatCurrency,
  formatQuantity, getOperationalStatusClasses, getOperationalStatusLabel,
  getRoleLabel, getStateClasses, getStateLabel, getStatusClasses, getStatusLabel,
  getTypeIcon,
} from './utils/inventory';
import { createCsvContent, createPdfContent, downloadTextFile } from './utils/exports';
import type { ExportColumn } from './utils/exports';
import { applyTheme, getInitialTheme } from './theme/theme';
import type { ThemeMode } from './theme/theme';

type Toast = { message: string; tone: 'success' | 'info' } | null;
type AuthMessage = { text: string; tone: 'error' | 'info' } | null;
type ColumnKey = 'item' | 'uuid' | 'type' | 'sgb' | 'eb' | 'internalLocation' | 'state' | 'operationalStatus' | 'quantidade' | 'valor' | 'status' | 'lastTimeTouched';
const statuses: ItemStatus[] = ['active', 'pending', 'rejected', 'deactivated'];
const states: ItemState[] = ['novo', 'bom', 'regular'];
const operationalStatuses: OperationalStatus[] = ['operacional', 'em-manutencao', 'inservivel', 'em-transito'];
const columns: Array<{ key: ColumnKey; label: string }> = [
  { key: 'item', label: 'Item e patrimônio' }, { key: 'uuid', label: 'UUID' }, { key: 'type', label: 'Catálogo' },
  { key: 'sgb', label: 'SGB' }, { key: 'eb', label: 'EB' }, { key: 'internalLocation', label: 'Localização interna' },
  { key: 'state', label: 'Condição' }, { key: 'operationalStatus', label: 'Status operacional' },
  { key: 'quantidade', label: 'Quantidade visível' }, { key: 'valor', label: 'Valor' },
  { key: 'status', label: 'Status administrativo' }, { key: 'lastTimeTouched', label: 'Última movimentação' },
];
const defaultColumns: ColumnKey[] = ['item', 'type', 'sgb', 'eb', 'operationalStatus', 'status', 'lastTimeTouched'];
const actionLabels: Record<string, string> = { created: 'Criado', updated: 'Atualizado', edited: 'Editado', approved: 'Aprovado', rejected: 'Rejeitado', moved: 'Movimentado', deactivated: 'Desativado' };
const formatDate = (value?: string | null) => {
  if (!value) return 'Não informado';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Não informado' : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
};
const dash = (value?: string | number | null) => value === null || value === undefined || value === '' ? '—' : String(value);
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Não foi possível concluir a solicitação.';

function Button({ children, variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode; variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  const styles = {
    primary: 'bg-primary text-white shadow-sm hover:bg-primary-strong',
    secondary: 'bg-slate-900 text-white hover:bg-slate-800',
    ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    danger: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100',
  };
  return <button {...props} className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}>{children}</button>;
}

function IconButton({ label, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button {...props} aria-label={label} title={label} className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${props.className ?? ''}`}>{children}</button>;
}

function Input({ label, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; id: string }) {
  return <div><label htmlFor={id} className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</label><input {...props} id={id} className={`h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-[var(--color-focus)] disabled:bg-slate-50 ${props.className ?? ''}`} /></div>;
}

function Select({ label, id, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; id: string; children: ReactNode }) {
  return <div><label htmlFor={id} className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</label><select {...props} id={id} className={`h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-primary focus:ring-4 focus:ring-[var(--color-focus)] disabled:bg-slate-50 ${props.className ?? ''}`}>{children}</select></div>;
}

function StatusBadge({ status }: { status: ItemStatus }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${getStatusClasses(status)}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{getStatusLabel(status)}</span>;
}
function NullableState({ state }: { state: ItemState | null }) { return state ? <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${getStateClasses(state)}`}>{getStateLabel(state)}</span> : <span className="text-xs text-slate-400">Não informado</span>; }
function NullableOperational({ status }: { status: OperationalStatus | null }) { return status ? <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${getOperationalStatusClasses(status)}`}>{getOperationalStatusLabel(status)}</span> : <span className="text-xs text-slate-400">Não informado</span>; }

function LoginScreen({ onLogin, onSignUp, message, busy }: {
  onLogin: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string) => Promise<void>;
  message: AuthMessage; busy: boolean;
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode === 'login') await onLogin(email.trim(), password);
    else await onSignUp(name.trim(), email.trim(), password);
  };
  return <main className="min-h-screen overflow-hidden bg-[#0b1224] text-white"><div className="mx-auto grid min-h-screen max-w-[1500px] lg:grid-cols-[1.08fr_0.92fr]">
    <section className="relative hidden flex-col justify-between overflow-hidden px-12 py-12 lg:flex xl:px-20"><div className="absolute -left-28 top-20 h-80 w-80 rounded-full bg-[var(--color-focus)] blur-3xl" /><div className="relative flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary"><Icon name="flame" className="h-6 w-6" /></div><div><p className="text-sm font-bold tracking-[0.18em]">CBM SP</p><p className="text-xs text-slate-400">Gestão patrimonial</p></div></div><div className="relative max-w-xl pb-10"><p className="mb-5 text-xs font-bold uppercase tracking-[0.25em] text-primary">Acesso integrado</p><h1 className="text-5xl font-semibold leading-[1.08] tracking-tight xl:text-6xl">Patrimônio confiável, operação preparada.</h1><p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">Consulte bens, acompanhe movimentações e registre atualizações com acesso controlado pelo servidor.</p><div className="mt-10 grid max-w-lg grid-cols-3 gap-3">{[['API', 'dados persistidos'], ['3', 'perfis autorizados'], ['JWT', 'sessão protegida']].map(([value, label]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><p className="text-2xl font-semibold">{value}</p><p className="mt-1 text-xs leading-5 text-slate-400">{label}</p></div>)}</div></div><p className="relative text-xs text-slate-500">Perfil e permissões são verificados pelo backend.</p></section>
    <section className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-8 text-slate-900 sm:px-8 lg:rounded-l-[2.5rem] lg:px-16"><div className="w-full max-w-md"><div className="mb-10 flex items-center gap-3 lg:hidden"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-white"><Icon name="flame" className="h-6 w-6" /></div><div><p className="text-sm font-bold tracking-[0.18em]">CBM SP</p><p className="text-xs text-slate-500">Gestão patrimonial</p></div></div><div className="mb-8"><p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-primary">{mode === 'login' ? 'Bem-vindo de volta' : 'Acesso institucional'}</p><h2 className="text-3xl font-semibold tracking-tight">{mode === 'login' ? 'Entrar no almoxarifado' : 'Criar acesso'}</h2><p className="mt-3 text-sm leading-6 text-slate-500">{mode === 'login' ? 'Entre com a conta autorizada no sistema.' : ACCESS_RESTRICTION_MESSAGE}</p></div>
      {!isSupabaseConfigured && <div role="alert" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800">Configure REACT_APP_SUPABASE_URL e REACT_APP_SUPABASE_ANON_KEY em <code>.env.local</code>.</div>}{message && <div role={message.tone === 'error' ? 'alert' : 'status'} className={`mb-5 rounded-xl border px-3.5 py-3 text-sm leading-5 ${message.tone === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-blue-200 bg-blue-50 text-blue-800'}`}>{message.text}</div>}
      <form onSubmit={submit} className="space-y-5">{mode === 'signup' && <Input id="signup-name" label="Nome completo" required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Seu nome" />}<Input id="login-email" label="E-mail" type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="seu@email.com" /><Input id="login-password" label="Senha" type="password" minLength={6} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Digite sua senha" /><Button type="submit" disabled={!isSupabaseConfigured || busy} className="w-full">{busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}<Icon name="arrow-up-right" className="h-4 w-4" /></Button></form>
      <p className="mt-6 text-center text-sm text-slate-500">{mode === 'login' ? 'Ainda não tem acesso?' : 'Já possui uma conta?'}{' '}<button type="button" onClick={() => setMode((value) => value === 'login' ? 'signup' : 'login')} className="font-semibold text-primary">{mode === 'login' ? 'Solicitar cadastro' : 'Entrar'}</button></p><p className="mt-7 border-t border-slate-200 pt-5 text-xs leading-5 text-slate-400">O papel do usuário é carregado de <code>/api/v1/me</code> após autenticação.</p></div></section>
  </div></main>;
}

function Dashboard({ user, items, loading, navigate, openHistory, approve, reject, create }: {
  user: AppUser; items: InventoryItem[]; loading: boolean; navigate: (page: AppPage) => void;
  openHistory: (item: InventoryItem) => void; approve: (item: InventoryItem) => void;
  reject: (item: InventoryItem) => void; create: () => void;
}) {
  const pending = items.filter((item) => item.status === 'pending');
  const active = items.filter((item) => item.status === 'active');
  const attention = items.filter((item) => item.operationalStatus && item.operationalStatus !== 'operacional');
  const knownValue = items.filter((item) => item.valor !== null);
  const totalValue = knownValue.reduce((sum, item) => sum + (item.valor ?? 0), 0);
  const categories = Object.entries(items.reduce<Record<string, number>>((result, item) => { result[item.type] = (result[item.type] ?? 0) + 1; return result; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxCategory = categories[0]?.[1] ?? 1;
  const recent = [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);
  const stat = (label: string, value: string, helper: string, icon: 'archive' | 'clock' | 'currency' | 'shield') => <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p><p className="mt-3 text-2xl font-semibold text-slate-950">{value}</p></div><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-hover)] text-primary"><Icon name={icon} className="h-5 w-5" /></div></div><p className="mt-4 text-xs text-slate-500">{helper}</p></div>;
  return <><section className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">Bom trabalho, {user.name.split(' ')[0]}</p><h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Visão geral do patrimônio</h1><p className="mt-3 text-sm text-slate-500">Resumo calculado com todas as páginas acessíveis pela API para seu perfil.</p></div><div className="flex gap-2"><Button variant="secondary" onClick={() => navigate('inventory')}><Icon name="archive" className="h-4 w-4" />Consultar estoque</Button>{canCreateItems(user.role) && <Button onClick={create}><Icon name="plus" className="h-4 w-4" />Novo item</Button>}</div></section>
    {loading ? <div className="rounded-2xl border bg-white p-8 text-sm text-slate-500">Carregando resumo do servidor…</div> : <><section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stat('Itens visíveis', formatQuantity(items.length), 'Todas as páginas retornadas pela API', 'archive')}{stat('Pendências', formatQuantity(pending.length), 'Aguardando decisão administrativa', 'clock')}{stat('Valor informado', formatCurrency(totalValue), `${formatQuantity(knownValue.length)} item(ns) com valor conhecido`, 'currency')}{stat('Atenção operacional', formatQuantity(attention.length), `${formatQuantity(items.filter((item) => item.status === 'deactivated').length)} item(ns) desativado(s)`, 'shield')}</section>
    <section className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start justify-between"><div><h2 className="text-lg font-semibold text-slate-950">Pendências recentes</h2><p className="mt-1 text-sm text-slate-500">Registros pendentes consultados no servidor.</p></div><button type="button" onClick={() => navigate('inventory')} className="text-xs font-bold text-primary">Ver estoque →</button></div><div className="mt-5 divide-y divide-slate-100">{pending.slice(0, 5).map((item) => <div key={item.uuid} className="flex items-center gap-3 py-3"><button type="button" onClick={() => openHistory(item)} className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-semibold text-slate-800">{item.description || item.type}</p><p className="mt-1 text-xs text-slate-500">{dash(item.nrPatrimonio)} · {item.type}</p></button><StatusBadge status={item.status} />{user.role === 'adm' && <><IconButton label="Aprovar item" onClick={() => approve(item)} className="text-emerald-600"><Icon name="check" className="h-4 w-4" /></IconButton><IconButton label="Rejeitar item" onClick={() => reject(item)} className="text-rose-600"><Icon name="close" className="h-4 w-4" /></IconButton></>}</div>)}{pending.length === 0 && <p className="py-5 text-sm text-slate-500">Nenhuma pendência visível.</p>}</div><div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Ativos</p><p className="mt-2 text-2xl font-semibold">{formatQuantity(active.length)}</p></div><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Atenção operacional</p><p className="mt-2 text-2xl font-semibold">{formatQuantity(attention.length)}</p></div></div></div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="text-lg font-semibold text-slate-950">Distribuição por catálogo</h2><p className="mt-1 text-sm text-slate-500">Contagem dos itens físicos por tipo.</p><div className="mt-6 space-y-5">{categories.map(([name, count]) => <div key={name}><div className="mb-2 flex justify-between gap-3 text-sm"><span className="truncate text-slate-700">{name}</span><b>{count}</b></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(8, count / maxCategory * 100)}%` }} /></div></div>)}</div></div></section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="text-lg font-semibold text-slate-950">Atualizados recentemente</h2><p className="mt-1 text-sm text-slate-500">Amostra ordenada pela atualização do servidor.</p><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{recent.map((item) => <button key={item.uuid} type="button" onClick={() => openHistory(item)} className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-left hover:border-primary"><div className="flex justify-between"><span className="font-bold text-slate-500">{getTypeIcon(item.type)}</span><StatusBadge status={item.status} /></div><p className="mt-3 line-clamp-2 text-sm font-semibold">{item.description || item.type}</p><p className="mt-2 truncate text-xs text-slate-500">{dash(item.nrPatrimonio)}</p></button>)}</div>{!items.length && <p className="mt-4 text-sm text-slate-500">Nenhum item disponível para este perfil.</p>}</section></>}
  </>;
}

function InventoryPage({ user, refreshKey, onError, openHistory, edit, approve, reject, create, exportPage }: {
  user: AppUser; refreshKey: number; onError: (error: unknown) => void; openHistory: (item: InventoryItem) => void;
  edit: (item: InventoryItem) => void; approve: (item: InventoryItem) => void; reject: (item: InventoryItem) => void;
  create: () => void; exportPage: (items: InventoryItem[], keys: ColumnKey[]) => void;
}) {
  const [filters, setFilters] = useState({ q: '', status: '' as ItemStatus | '', operationalStatus: '' as OperationalStatus | '', sgb: '', eb: '', internalLocation: '' });
  const [page, setPage] = useState(0); const [result, setResult] = useState<PagedResult<InventoryItem> | null>(null); const [loadedRole, setLoadedRole] = useState<AppUser['role'] | null>(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [columnsVisible, setColumnsVisible] = useState(defaultColumns); const [columnsOpen, setColumnsOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const currentResult = loadedRole === user.role ? result : null;
  const items = useMemo(() => currentResult?.items ?? [], [currentResult]);
  const hasFilters = Object.values(filters).some(Boolean);
  const pageSummaries = useMemo(() => {
    const groups = new Map<string, { count: number; states: Partial<Record<ItemState, number>> }>();
    items.forEach((item) => { const name = item.description || item.type; const current = groups.get(name) ?? { count: 0, states: {} }; current.count += 1; if (item.state) current.states[item.state] = (current.states[item.state] ?? 0) + 1; groups.set(name, current); });
    return Array.from(groups.entries()).sort((a, b) => b[1].count - a[1].count);
  }, [items]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true); setError(''); setResult(null); setLoadedRole(null);
      listInventory({ ...filters, page, size: 25 } as InventoryQuery)
        .then((response) => { if (active) { setResult(response); setLoadedRole(user.role); } })
        .catch((failure: unknown) => { if (active) { setResult(null); setLoadedRole(null); setError(errorText(failure)); onError(failure); } })
        .finally(() => { if (active) setLoading(false); });
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [filters, page, refreshKey, user.id, user.role, onError]);

  const change = (key: keyof typeof filters, value: string) => {
    setFilters((current) => {
      switch (key) {
        case 'q': return { ...current, q: value };
        case 'status': return { ...current, status: value as ItemStatus | '' };
        case 'operationalStatus': return { ...current, operationalStatus: value as OperationalStatus | '' };
        case 'sgb': return { ...current, sgb: value };
        case 'eb': return { ...current, eb: value };
        case 'internalLocation': return { ...current, internalLocation: value };
        default: return current;
      }
    });
    setPage(0); setSummaryOpen(false);
  };
  const clear = () => { setFilters({ q: '', status: '', operationalStatus: '', sgb: '', eb: '', internalLocation: '' }); setPage(0); };
  const toggleColumn = (key: ColumnKey) => setColumnsVisible((current) => current.includes(key) ? current.filter((value) => value !== key) : [...current, key]);

  return <><section className="mb-7 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">Consulta de inventário</p><h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Estoque patrimonial</h1><p className="mt-3 max-w-2xl text-sm text-slate-500">Busca, filtros e paginação processados pelo backend.</p></div>{canCreateItems(user.role) && <Button onClick={create}><Icon name="plus" className="h-4 w-4" />Novo item</Button>}</section>
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <Input id="inventory-q" label="Busca" maxLength={200} value={filters.q} onChange={(event) => change('q', event.target.value)} placeholder="Descrição, patrimônio ou catálogo" />
      <Select id="inventory-status" label="Status administrativo" value={filters.status} onChange={(event) => change('status', event.target.value)}><option value="">Todos os status visíveis</option>{statuses.filter((value) => user.role !== 'reader' || value === 'active').map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}</Select>
      <Select id="inventory-operational" label="Status operacional" value={filters.operationalStatus} onChange={(event) => change('operationalStatus', event.target.value)}><option value="">Todos</option>{operationalStatuses.map((value) => <option key={value} value={value}>{operationalStatusLabels[value]}</option>)}</Select>
      <Input id="inventory-sgb" label="SGB" maxLength={120} value={filters.sgb} onChange={(event) => change('sgb', event.target.value)} placeholder="Filtrar SGB" />
      <Input id="inventory-eb" label="EB" maxLength={120} value={filters.eb} onChange={(event) => change('eb', event.target.value)} placeholder="Filtrar EB" />
      <Input id="inventory-location" label="Localização interna" maxLength={250} value={filters.internalLocation} onChange={(event) => change('internalLocation', event.target.value)} placeholder="Sala, depósito, viatura…" />
    </div><div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500"><Icon name="filter" className="h-4 w-4" /><span><b className="text-slate-800">{formatQuantity(currentResult?.totalItems ?? 0)}</b> resultado(s)</span><span>· {getRoleLabel(user.role)}</span>{hasFilters && <Button variant="ghost" onClick={clear} className="min-h-8 px-2 text-xs">Limpar filtros</Button>}<Button variant="secondary" onClick={() => exportPage(items, columnsVisible)} disabled={!items.length || loading} className="ml-auto min-h-9 px-3 text-xs"><Icon name="download" className="h-3.5 w-3.5" />Exportar página</Button><div className="relative"><Button variant="ghost" aria-expanded={columnsOpen} onClick={() => setColumnsOpen((value) => !value)} className="min-h-9 px-3 text-xs">Colunas</Button>{columnsOpen && <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"><div className="flex justify-between"><b className="text-xs uppercase text-slate-500">Colunas</b><button type="button" onClick={() => setColumnsVisible(defaultColumns)} className="text-xs font-bold text-primary">Restaurar</button></div><div className="mt-3 grid gap-2">{columns.map((column) => <label key={column.key} className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={columnsVisible.includes(column.key)} onChange={() => toggleColumn(column.key)} />{column.label}</label>)}</div></div>}</div>{filters.q.trim().length >= 3 && <Button variant="secondary" onClick={() => setSummaryOpen((value) => !value)} disabled={!items.length} className="min-h-9 px-3 text-xs">{summaryOpen ? 'Ocultar resumo' : 'Resumir página'}</Button>}</div></section>
    {summaryOpen && <section aria-label="Resumo da página" className="mt-4 rounded-2xl border border-primary bg-white p-5"><p className="text-xs font-bold uppercase text-primary">Resumo desta página</p><p className="mt-1 text-sm text-slate-500">{formatQuantity(items.length)} de {formatQuantity(currentResult?.totalItems ?? 0)} resultados.</p><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{pageSummaries.map(([name, summary]) => <div key={name} className="rounded-xl bg-slate-50 p-4"><p className="truncate text-sm font-semibold">{name}</p><p className="mt-1 text-xs text-slate-500">{summary.count} item(ns) · {states.filter((state) => summary.states[state]).map((state) => `${summary.states[state]} ${stateLabels[state]}`).join(', ') || 'condição não informada'}</p></div>)}</div></section>}
    <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><p className="text-sm font-semibold">Bens cadastrados</p><p className="mt-1 text-xs text-slate-500">{loading ? 'Consultando API…' : `Página ${currentResult?.totalPages ? (currentResult.page + 1) : 0} de ${currentResult?.totalPages ?? 0} · ${currentResult?.totalItems ?? 0} resultado(s)`}</p></div><span className="text-xs text-slate-400">API</span></div>{error && <div role="alert" className="bg-red-50 px-5 py-3 text-sm text-red-700">{error}</div>}
      <div className="overflow-x-auto"><table className="min-w-[1100px] w-full text-left"><thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400"><tr>{columns.filter((column) => columnsVisible.includes(column.key)).map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}<th className="px-4 py-3 text-right">Ações</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item.uuid} className="hover:bg-slate-50">{columns.filter((column) => columnsVisible.includes(column.key)).map(({ key }) => <td key={key} className="px-4 py-4">{key === 'item' && <div className="flex min-w-[220px] items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[10px] font-bold text-slate-500">{getTypeIcon(item.type)}</span><div><p className="max-w-[250px] truncate text-sm font-semibold">{item.description || item.type}</p><p className="mt-1 text-xs text-slate-400">{dash(item.nrPatrimonio)}</p></div></div>}{key === 'uuid' && <span className="font-mono text-[11px] text-slate-500">{item.uuid}</span>}{key === 'type' && item.type}{key === 'sgb' && dash(item.sgb)}{key === 'eb' && dash(item.eb)}{key === 'internalLocation' && dash(item.internalLocation)}{key === 'state' && <NullableState state={item.state} />}{key === 'operationalStatus' && <NullableOperational status={item.operationalStatus} />}{key === 'quantidade' && formatQuantity(item.quantidade)}{key === 'valor' && (item.valor === null ? '—' : formatCurrency(item.valor))}{key === 'status' && <StatusBadge status={item.status} />}{key === 'lastTimeTouched' && formatDate(item.lastTimeTouched)}</td>)}<td className="px-4 py-4"><div className="flex justify-end gap-1"><IconButton label="Ver histórico" onClick={() => openHistory(item)}><Icon name="history" className="h-4 w-4" /></IconButton>{canEditItem(user.role) && <IconButton label="Editar item" onClick={() => edit(item)}><Icon name="edit" className="h-4 w-4" /></IconButton>}{user.role === 'adm' && item.status === 'pending' && <><IconButton label="Aprovar item" onClick={() => approve(item)} className="text-emerald-600"><Icon name="check" className="h-4 w-4" /></IconButton><IconButton label="Rejeitar item" onClick={() => reject(item)} className="text-rose-600"><Icon name="close" className="h-4 w-4" /></IconButton></>}</div></td></tr>)}</tbody></table></div>
      {!loading && !items.length && <div className="px-6 py-14 text-center"><p className="text-sm font-semibold">{error ? 'Não foi possível carregar os bens' : 'Nenhum bem encontrado'}</p><p className="mt-1 text-sm text-slate-500">{error ? 'Confira a API e tente novamente.' : 'Ajuste a pesquisa ou os filtros.'}</p></div>}<div className="flex items-center justify-between border-t border-slate-100 px-5 py-4"><p className="text-xs text-slate-500">Exibindo {items.length} de {currentResult?.totalItems ?? 0} registros.</p><div className="flex gap-2"><Button variant="ghost" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={page === 0 || loading} className="min-h-9 px-3 text-xs">Anterior</Button><Button variant="secondary" onClick={() => setPage((value) => value + 1)} disabled={loading || page + 1 >= (currentResult?.totalPages ?? 0)} className="min-h-9 px-3 text-xs">Próxima</Button></div></div>
    </section></>;
}

function HistoryDrawer({ item, entries, loading, error, close }: { item: InventoryItem | null; entries: InventoryHistoryEntry[]; loading: boolean; error: string; close: () => void }) {
  if (!item) return null;
  return <div className="fixed inset-0 z-40 flex justify-end"><button type="button" aria-label="Fechar detalhes" onClick={close} className="absolute inset-0 bg-slate-950/40" /><aside className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"><header className="flex justify-between border-b border-slate-100 px-6 py-5"><div><p className="text-xs font-bold uppercase text-primary">Histórico do servidor</p><h2 className="mt-2 text-xl font-semibold">Histórico de alterações</h2><p className="mt-1 text-sm text-slate-600">{item.description || item.type}</p><p className="mt-1 text-xs text-slate-500">Patrimônio {dash(item.nrPatrimonio)} · {dash(item.eb)}</p></div><IconButton label="Fechar histórico" onClick={close}><Icon name="close" className="h-5 w-5" /></IconButton></header><div className="flex-1 overflow-y-auto px-6 py-6"><div className="flex flex-wrap gap-2"><StatusBadge status={item.status} /><NullableState state={item.state} /><NullableOperational status={item.operationalStatus} /></div><div className="mt-6 rounded-2xl bg-slate-50 p-4"><p className="text-[10px] font-bold uppercase text-slate-400">Última movimentação</p><p className="mt-2 text-sm font-semibold">{formatDate(item.lastTimeTouched)}</p><p className="mt-1 text-xs text-slate-500">Eventos registrados pela API.</p></div>{loading && <p className="mt-5 text-sm text-slate-500">Carregando histórico…</p>}{error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<div className="mt-5 space-y-3">{entries.map((entry) => <article key={entry.id} className="rounded-2xl border border-slate-200 p-4"><div className="flex justify-between gap-3"><p className="text-sm font-semibold">{actionLabels[entry.action] ?? entry.action}</p><time className="text-[11px] text-slate-400">{formatDate(entry.timestamp)}</time></div><p className="mt-2 text-xs leading-5 text-slate-600">{entry.summary}</p><p className="mt-2 text-[11px] text-slate-400">Por {entry.userName || 'Usuário não identificado'}</p>{entry.documentReference && <p className="mt-1 text-[11px] text-slate-400">Documento: {entry.documentReference}</p>}</article>)}</div>{!loading && !error && entries.length === 0 && <p className="mt-5 text-sm text-slate-500">Nenhum evento de histórico disponível.</p>}</div><footer className="border-t border-slate-100 p-5"><Button variant="ghost" onClick={close} className="w-full">Fechar histórico</Button></footer></aside></div>;
}

type FormState = {
  catalogRecordId: string; description: string; brand: string; model: string; specification: string; origin: string;
  acquisitionDate: string; manufactureDate: string; state: ItemState | ''; operationalStatus: OperationalStatus | '';
  valor: string; nrPatrimonio: string; sgb: string; eb: string; internalLocation: string; status: ItemStatus;
};

function ItemModal({ item, role, close, save, onApiError }: { item: InventoryItem | null; role: AppUser['role']; close: () => void; save: (payload: InventoryWritePayload, item: InventoryItem | null) => Promise<void>; onApiError: (error: unknown) => void }) {
  const admin = canEditAdministrativeFields(role); const editing = Boolean(item);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [catalogQuery, setCatalogQuery] = useState(item?.type ?? '');
  const [catalog, setCatalog] = useState<CatalogRecord[]>([]); const [catalogLoading, setCatalogLoading] = useState(false); const [catalogPage, setCatalogPage] = useState(0); const [catalogTotalPages, setCatalogTotalPages] = useState(0);
  const [selectedCatalog, setSelectedCatalog] = useState<CatalogRecord | null>(() => item ? { id: item.catalogRecordId, name: item.type, standardizedCode: null, category: null, subcategory: null, description: null } : null);
  const [form, setForm] = useState<FormState>({ catalogRecordId: item?.catalogRecordId ?? '', description: item?.description ?? '', brand: item?.brand ?? '', model: item?.model ?? '', specification: item?.specification ?? '', origin: item?.origin ?? '', acquisitionDate: item?.acquisitionDate ?? '', manufactureDate: item?.manufactureDate ?? '', state: item?.state ?? '', operationalStatus: item?.operationalStatus ?? '', valor: item?.valor == null ? '' : String(item.valor), nrPatrimonio: item?.nrPatrimonio ?? '', sgb: item?.sgb ?? '', eb: item?.eb ?? '', internalLocation: item?.internalLocation ?? '', status: item?.status ?? 'active' });
  useEffect(() => { let active = true; const timer = window.setTimeout(() => { setCatalogLoading(true); listCatalog(catalogQuery, catalogPage, 100).then((result) => { if (active) { setCatalog((current) => catalogPage === 0 ? result.items : [...current, ...result.items]); setCatalogTotalPages(result.totalPages); } }).catch((failure: unknown) => { if (active) { setError(errorText(failure)); onApiError(failure); } }).finally(() => { if (active) setCatalogLoading(false); }); }, 180); return () => { active = false; window.clearTimeout(timer); }; }, [catalogQuery, catalogPage, onApiError]);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));
  const selectedOption = selectedCatalog?.id === form.catalogRecordId ? selectedCatalog : null;
  const choices = selectedOption ? [selectedOption, ...catalog.filter((record) => record.id !== selectedOption.id)] : catalog;
  const toPayload = (): InventoryWritePayload => {
    const operation = form.operationalStatus || null;
    const condition = operation === 'operacional' ? form.state || null : null;
    if (role === 'almoxarife') {
      const payload: InventoryWritePayload = { operationalStatus: operation, state: condition, eb: form.eb.trim() || null, internalLocation: form.internalLocation.trim() || null };
      if (!editing) payload.catalogRecordId = form.catalogRecordId;
      return payload;
    }
    const payload: InventoryWritePayload = { catalogRecordId: form.catalogRecordId, description: form.description.trim() || null, brand: form.brand.trim() || null, model: form.model.trim() || null, specification: form.specification.trim() || null, origin: form.origin.trim() || null, acquisitionDate: form.acquisitionDate || null, manufactureDate: form.manufactureDate || null, operationalStatus: operation, state: condition, valor: form.valor === '' ? null : Number(form.valor), nrPatrimonio: form.nrPatrimonio.trim() || null, sgb: form.sgb.trim() || null, eb: form.eb.trim() || null, internalLocation: form.internalLocation.trim() || null };
    if (editing) payload.status = form.status;
    return payload;
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    if (!form.catalogRecordId) { setError('Selecione um registro aprovado do catálogo.'); return; }
    if (form.valor && (!Number.isFinite(Number(form.valor)) || Number(form.valor) < 0)) { setError('O valor deve ser igual ou maior que zero.'); return; }
    let payload = toPayload();
    if (item) {
      payload = Object.fromEntries(Object.entries(payload).filter(([key, value]) => value !== (item as unknown as Record<string, unknown>)[key])) as InventoryWritePayload;
      if (!Object.keys(payload).length) { close(); return; }
    }
    setBusy(true); try { await save(payload, item); } catch (failure) { setError(errorText(failure)); } finally { setBusy(false); }
  };

  const textField = (id: string, label: string, key: keyof FormState, type = 'text') => <Input id={id} label={label} type={type} value={String(form[key])} onChange={(event) => set(key, event.target.value as never)} />;
  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4"><button type="button" aria-label="Fechar formulário" onClick={close} className="absolute inset-0 bg-slate-950/50" /><section className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"><header className="border-b border-slate-100 px-6 py-5"><p className="text-xs font-bold uppercase text-primary">{editing ? 'Atualização patrimonial' : 'Novo patrimônio'}</p><h2 className="mt-2 text-xl font-semibold">{editing ? 'Editar registro' : 'Cadastrar novo item'}</h2><p className="mt-1 text-sm text-slate-500">{role === 'almoxarife' ? 'A API cria novos itens como pendentes e valida os campos do seu perfil.' : 'O servidor define status, autoria e histórico.'}</p></header><form id="inventory-item-form" onSubmit={submit} className="flex-1 overflow-y-auto px-6 py-5"><div className="grid gap-4 sm:grid-cols-2">
    {editing && !admin ? <div><label className="mb-2 block text-xs font-bold uppercase text-slate-500">Catálogo</label><div className="flex h-11 items-center rounded-xl border bg-slate-50 px-3 text-sm">{item?.type}</div></div> : <div className="sm:col-span-2"><Input id="catalog-query" label="Buscar catálogo aprovado" value={catalogQuery} onChange={(event) => { setCatalogQuery(event.target.value); setCatalogPage(0); setCatalog([]); }} placeholder="Nome ou código padronizado" /><Select label="Catálogo aprovado" id="item-catalog" required value={form.catalogRecordId} onChange={(event) => { set('catalogRecordId', event.target.value); setSelectedCatalog(catalog.find((record) => record.id === event.target.value) ?? null); }} className="mt-2"><option value="">{catalogLoading ? 'Carregando catálogo…' : 'Selecione um item'}</option>{choices.map((record) => <option key={record.id} value={record.id}>{record.name}{record.standardizedCode ? ` · ${record.standardizedCode}` : ''}</option>)}</Select>{catalogPage + 1 < catalogTotalPages && <button type="button" disabled={catalogLoading} onClick={() => setCatalogPage((current) => current + 1)} className="mt-2 text-xs font-semibold text-primary disabled:opacity-50">{catalogLoading ? 'Carregando…' : 'Carregar mais opções do catálogo'}</button>}</div>}
    {admin && <>{textField('item-description', 'Descrição física', 'description')}{textField('item-patrimony', 'Número de patrimônio', 'nrPatrimonio')}{textField('item-brand', 'Marca', 'brand')}{textField('item-model', 'Modelo', 'model')}{textField('item-value', 'Valor (R$)', 'valor', 'number')}{textField('item-origin', 'Origem', 'origin')}{textField('item-specification', 'Especificação', 'specification')}{textField('item-acquisition', 'Data de aquisição', 'acquisitionDate', 'date')}{textField('item-manufacture', 'Data de fabricação', 'manufactureDate', 'date')}{textField('item-sgb', 'SGB', 'sgb')}</>}
    {textField('item-eb', 'EB', 'eb')}{textField('item-location', 'Localização interna', 'internalLocation')}
    <Select label="Status operacional" id="item-operational" value={form.operationalStatus} onChange={(event) => set('operationalStatus', event.target.value as FormState['operationalStatus'])}><option value="">Não informado</option>{operationalStatuses.map((status) => <option key={status} value={status}>{operationalStatusLabels[status]}</option>)}</Select>
    <Select label="Condição" id="item-state" value={form.operationalStatus === 'operacional' ? form.state : ''} disabled={form.operationalStatus !== 'operacional'} onChange={(event) => set('state', event.target.value as FormState['state'])}><option value="">Não informado</option>{states.map((state) => <option key={state} value={state}>{stateLabels[state]}</option>)}</Select>
    {admin && editing && <Select label="Status administrativo" id="item-status" value={form.status} onChange={(event) => set('status', event.target.value as ItemStatus)}>{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</Select>}
    </div>{error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}<p className="mt-5 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">Cada cadastro corresponde a um item físico. Quantidade, tipo, autor, status inicial e datas de auditoria são calculados ou definidos pelo servidor.</p></form><footer className="flex justify-end gap-2 border-t border-slate-100 p-5"><Button variant="ghost" onClick={close} disabled={busy}>Cancelar</Button><Button type="submit" form="inventory-item-form" disabled={busy || catalogLoading}>{busy ? 'Salvando…' : 'Salvar no servidor'}</Button></footer></section></div>;
}

function ExportModal({ count, close, exportAs }: { count: number; close: () => void; exportAs: (format: 'csv' | 'pdf') => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4"><button type="button" aria-label="Fechar exportação" onClick={close} className="absolute inset-0 bg-slate-950/50" /><section className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"><p className="text-xs font-bold uppercase text-primary">Exportar almoxarifado</p><h2 className="mt-2 text-xl font-semibold">Escolha o formato</h2><p className="mt-2 text-sm text-slate-500">Todas as páginas acessíveis ao seu perfil foram carregadas: {formatQuantity(count)} registro(s).</p><div className="mt-6 grid gap-3 sm:grid-cols-2"><Button variant="secondary" onClick={() => exportAs('csv')}><Icon name="download" className="h-4 w-4" />Exportar CSV</Button><Button onClick={() => exportAs('pdf')}><Icon name="download" className="h-4 w-4" />Exportar PDF</Button></div><Button variant="ghost" onClick={close} className="mt-3 w-full">Cancelar</Button></section></div>;
}

function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [session, setSession] = useState<AppUser | null>(null); const [page, setPage] = useState<AppPage>('dashboard');
  const [authReady, setAuthReady] = useState(false); const [authBusy, setAuthBusy] = useState(false); const [authMessage, setAuthMessage] = useState<AuthMessage>(null);
  const [dashboardItems, setDashboardItems] = useState<InventoryItem[]>([]); const [dashboardRole, setDashboardRole] = useState<AppUser['role'] | null>(null); const [dashboardLoading, setDashboardLoading] = useState(false); const [dashboardError, setDashboardError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0); const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null); const [history, setHistory] = useState<InventoryHistoryEntry[]>([]); const [historyLoading, setHistoryLoading] = useState(false); const [historyError, setHistoryError] = useState('');
  const [modal, setModal] = useState<{ mode: 'create' } | { mode: 'edit'; item: InventoryItem } | null>(null); const [exportItems, setExportItems] = useState<InventoryItem[] | null>(null); const [exportLoading, setExportLoading] = useState(false); const [toast, setToast] = useState<Toast>(null);
  useEffect(() => { applyTheme(theme); }, [theme]);
  useLayoutEffect(() => { setHistoryItem(null); setHistory([]); setHistoryError(''); setModal(null); setExportItems(null); }, [session?.role]);

  useEffect(() => {
    if (!isSupabaseConfigured) { setAuthReady(true); return; }
    const client = getSupabaseClient(); let active = true; let requestId = 0;
    const resolve = async (token?: string) => {
      const current = ++requestId;
      if (!token) { if (active) { setSession(null); setAuthReady(true); } return; }
      if (active) setAuthReady(false);
      try { const profile = await getAppProfile(token); if (active && current === requestId) { setSession(profile); setAuthMessage(null); setAuthReady(true); } }
      catch (error) { if (!active || current !== requestId) return; setSession(null); setAuthMessage({ text: errorText(error), tone: 'error' }); setAuthReady(true); if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await client.auth.signOut(); }
    };
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, authSession) => { window.setTimeout(() => { if (active) void resolve(authSession?.access_token); }, 0); });
    void client.auth.getSession().then(({ data, error }) => { if (error) { if (active) { setAuthMessage({ text: 'Não foi possível recuperar sua sessão. Entre novamente.', tone: 'error' }); setAuthReady(true); } } else if (active) void resolve(data.session?.access_token); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const handleApiError = useCallback((error: unknown) => {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403) && isSupabaseConfigured) { setSession(null); setAuthMessage({ text: error.message, tone: 'error' }); void getSupabaseClient().auth.signOut(); }
    else setDashboardError(errorText(error));
  }, []);

  const sessionId = session?.id;
  const sessionRole = session?.role;
  useEffect(() => {
    if (!sessionId || !sessionRole) { setDashboardItems([]); setDashboardRole(null); setDashboardLoading(false); return; }
    let active = true; setDashboardLoading(true); setDashboardError(''); setDashboardItems([]); setDashboardRole(null);
    listAllInventory().then((items) => { if (active) { setDashboardItems(items); setDashboardRole(sessionRole); } }).catch((error: unknown) => { if (active) { setDashboardItems([]); setDashboardError(errorText(error)); handleApiError(error); } }).finally(() => { if (active) setDashboardLoading(false); });
    return () => { active = false; };
  }, [sessionId, sessionRole, refreshKey, handleApiError]);

  const historyItemId = historyItem?.uuid;
  useEffect(() => {
    if (!historyItemId) { setHistory([]); setHistoryError(''); return; }
    let active = true; setHistoryLoading(true); setHistoryError('');
    listAllHistory(historyItemId).then((entries) => { if (active) setHistory(entries); }).catch((error: unknown) => { if (active) { setHistory([]); setHistoryError(errorText(error)); handleApiError(error); } }).finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [historyItemId, handleApiError]);

  const login = async (email: string, password: string) => {
    setAuthBusy(true); setAuthMessage(null);
    try { const { data, error } = await getSupabaseClient().auth.signInWithPassword({ email, password }); if (error) throw error; if (!data.session) throw new Error('Não foi possível iniciar a sessão. Confira suas credenciais.'); const profile = await getAppProfile(data.session.access_token); setSession(profile); setPage('dashboard'); }
    catch (error) { setAuthMessage({ text: error instanceof ApiError ? error.message : 'Não foi possível entrar. Confira suas credenciais e tente novamente.', tone: 'error' }); if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await getSupabaseClient().auth.signOut(); }
    finally { setAuthBusy(false); setAuthReady(true); }
  };
  const signup = async (name: string, email: string, password: string) => {
    setAuthBusy(true); setAuthMessage(null);
    try { const { data, error } = await getSupabaseClient().auth.signUp({ email, password, options: { data: { full_name: name } } }); if (error) throw error; if (!data.session) { setAuthMessage({ text: 'Cadastro iniciado. Confirme seu e-mail para concluir. O acesso é liberado apenas para endereços autorizados pelo administrador.', tone: 'info' }); return; } const profile = await getAppProfile(data.session.access_token); setSession(profile); setPage('dashboard'); }
    catch (error) {
      const authStatus = error && typeof error === 'object' ? (error as { status?: number }).status : undefined;
      const authMessageText = error instanceof Error ? error.message.toLowerCase() : '';
      const restricted = (error instanceof ApiError && error.status === 403) || authStatus === 403 || /not authorized|not allowlisted|not allowed|restricted|authorized email/.test(authMessageText);
      setAuthMessage({ text: restricted ? ACCESS_RESTRICTION_MESSAGE : error instanceof ApiError ? error.message : error instanceof Error ? error.message : 'Não foi possível criar a conta.', tone: 'error' });
      if (restricted) await getSupabaseClient().auth.signOut();
    }
    finally { setAuthBusy(false); setAuthReady(true); }
  };
  const logout = async () => { if (isSupabaseConfigured) await getSupabaseClient().auth.signOut(); setSession(null); setHistoryItem(null); setModal(null); setExportItems(null); setToast(null); setAuthMessage(null); };
  const changed = () => setRefreshKey((value) => value + 1);
  const save = async (payload: InventoryWritePayload, item: InventoryItem | null) => { try { if (item) await updateInventoryItem(item.uuid, payload); else await createInventoryItem(payload); } catch (error) { handleApiError(error); throw error; } setModal(null); setHistoryItem(null); changed(); setToast({ message: item ? 'Registro atualizado com sucesso.' : `Item cadastrado como ${session?.role === 'adm' ? 'ativo' : 'pendente'}.`, tone: 'success' }); };
  const review = async (item: InventoryItem, action: 'approve' | 'reject') => { if (session?.role !== 'adm' || item.status !== 'pending') return; try { await reviewInventoryItem(item.uuid, action); setHistoryItem(null); changed(); setToast({ message: action === 'approve' ? 'Patrimônio aprovado.' : 'Patrimônio rejeitado.', tone: action === 'approve' ? 'success' : 'info' }); } catch (error) { handleApiError(error); setToast({ message: errorText(error), tone: 'info' }); } };
  const allColumns = (keys: ColumnKey[]): ExportColumn<InventoryItem>[] => keys.map((key) => ({ key, label: columns.find((column) => column.key === key)?.label ?? key, getValue: (item) => { switch (key) { case 'item': return `${item.description || item.type} · ${dash(item.nrPatrimonio)}`; case 'uuid': return item.uuid; case 'type': return item.type; case 'sgb': return dash(item.sgb); case 'eb': return dash(item.eb); case 'internalLocation': return dash(item.internalLocation); case 'state': return item.state ? stateLabels[item.state] : 'Não informado'; case 'operationalStatus': return item.operationalStatus ? operationalStatusLabels[item.operationalStatus] : 'Não informado'; case 'quantidade': return formatQuantity(item.quantidade); case 'valor': return item.valor === null ? 'Não informado' : formatCurrency(item.valor); case 'status': return statusLabels[item.status]; case 'lastTimeTouched': return formatDate(item.lastTimeTouched); default: return ''; } } }));
  const download = (items: InventoryItem[], keys: ColumnKey[], format: 'csv' | 'pdf', name: string) => { const exportColumns = allColumns(keys); if (format === 'csv') downloadTextFile(createCsvContent(items, exportColumns), `${name}.csv`, 'text/csv;charset=utf-8'); else downloadTextFile(createPdfContent('Relatório patrimonial CBM SP', items, exportColumns), `${name}.pdf`, 'application/pdf'); setToast({ message: `${format.toUpperCase()} gerado com ${formatQuantity(items.length)} registro(s).`, tone: 'success' }); };
  const prepareExport = async () => { setExportLoading(true); try { setExportItems(await listAllInventory()); } catch (error) { handleApiError(error); setToast({ message: errorText(error), tone: 'info' }); } finally { setExportLoading(false); } };

  if (!authReady) return <main className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">Verificando sessão…</main>;
  if (!session) return <LoginScreen onLogin={login} onSignUp={signup} message={authMessage} busy={authBusy} />;
  return <><InventoryShell user={session} page={page} onNavigate={setPage} onLogout={() => { void logout(); }} onExportAll={() => { void prepareExport(); }} theme={theme} onToggleTheme={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')}>
    {dashboardError && page === 'dashboard' && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{dashboardError}</div>}
    {page === 'dashboard' ? <Dashboard user={session} items={dashboardRole === session.role ? dashboardItems : []} loading={dashboardLoading || dashboardRole !== session.role} navigate={setPage} openHistory={setHistoryItem} approve={(item) => { void review(item, 'approve'); }} reject={(item) => { void review(item, 'reject'); }} create={() => setModal({ mode: 'create' })} /> : <InventoryPage user={session} refreshKey={refreshKey} onError={handleApiError} openHistory={setHistoryItem} edit={(item) => setModal({ mode: 'edit', item })} approve={(item) => { void review(item, 'approve'); }} reject={(item) => { void review(item, 'reject'); }} create={() => setModal({ mode: 'create' })} exportPage={(items, keys) => download(items, keys, 'pdf', 'pagina-patrimonial-cbm-sp')} />}
  </InventoryShell><HistoryDrawer item={historyItem} entries={history} loading={historyLoading} error={historyError} close={() => setHistoryItem(null)} />{modal && <ItemModal key={modal.mode === 'edit' ? modal.item.uuid : 'create'} item={modal.mode === 'edit' ? modal.item : null} role={session.role} close={() => setModal(null)} save={save} onApiError={handleApiError} />}{exportLoading && <div role="status" className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-950 px-4 py-3 text-sm text-white shadow-xl">Carregando todas as páginas…</div>}{exportItems && <ExportModal count={exportItems.length} close={() => setExportItems(null)} exportAs={(format) => { download(exportItems, defaultColumns, format, 'almoxarifado-cbm-sp'); setExportItems(null); }} />}{toast && <div role="status" className="fixed bottom-5 right-5 z-[60] flex max-w-sm items-start gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-xl"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><Icon name={toast.tone === 'success' ? 'check' : 'info'} className="h-4 w-4" /></div><div className="flex-1 text-sm font-semibold text-slate-800">{toast.message}<p className="mt-1 text-xs font-normal text-slate-500">Confirmação recebida do servidor.</p></div><IconButton label="Fechar mensagem" onClick={() => setToast(null)}><Icon name="close" className="h-4 w-4" /></IconButton></div>}</>;
}

export default App;
