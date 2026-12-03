import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import * as api from './services/api';
import { getSupabaseClient } from './services/supabase';
import type {
  ApiAppUserDto as AppUser,
  InventoryItemDto as InventoryItem,
  InventoryMovementDto,
  InventoryTypeDto,
  PagedResultDto as PagedResult,
} from './services/api/dto';

const mockAuth = {
  getSession: jest.fn(),
  onAuthStateChange: jest.fn(),
  signInWithPassword: jest.fn(),
  signUp: jest.fn(),
  signOut: jest.fn(),
};
const mockGetSupabaseClient = getSupabaseClient as jest.MockedFunction<typeof getSupabaseClient>;

jest.mock('./services/supabase', () => ({
  isSupabaseConfigured: true,
  getSupabaseClient: jest.fn(),
}));

jest.mock('./services/api', () => ({
  ACCESS_RESTRICTION_MESSAGE: 'O cadastro exige autorização de um administrador.',
  ApiError: class ApiError extends Error {
    status: number;

    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  createInventoryMovement: jest.fn(),
  getAppProfile: jest.fn(),
  listAllHistory: jest.fn(),
  listAllInventory: jest.fn(),
  listAllInventoryLocationEntities: jest.fn(),
  patchUserPreferences: jest.fn(),
  listInventory: jest.fn(),
  listInventoryTypes: jest.fn(),
  listMyPendingInventoryTypes: jest.fn(),
  requestInventoryType: jest.fn(),
  reviewInventoryType: jest.fn(),
  searchProfileUnits: jest.fn(),
  updateInventoryItem: jest.fn(),
  updateMyProfile: jest.fn(),
}));

const apiMocks = api as jest.Mocked<typeof api>;
const reader: AppUser = {
  id: 'user-reader',
  name: 'Mariana Costa',
  email: 'reader@cbmsp.test',
  role: 'reader',
  patente: 'Sd.',
  unidade: 'EB Central',
  telefoneContato: '(11) 99999-9999',
};
const administrator: AppUser = {
  id: 'user-admin',
  name: 'Eduardo Santos',
  email: 'admin@cbmsp.test',
  role: 'adm',
  patente: 'Cap.',
  unidade: 'EB Central',
  telefoneContato: '(11) 98888-8888',
};
const locationSgb = {
  id: 'sgb-001', sgbId: 'sgb-001', ebId: null, sgb: '2º SGB', eb: null,
  type: 'sgb', identifier: '2º SGB', parentId: null, path: '2º SGB',
};
const locationEb = {
  id: 'eb-001', sgbId: locationSgb.id, ebId: 'eb-001', sgb: '2º SGB', eb: 'PAULÍNIA',
  type: 'eb', identifier: 'PAULÍNIA', parentId: locationSgb.id, path: '2º SGB → EB PAULÍNIA',
};
const locationEntity = {
  id: 'location-001', sgbId: locationSgb.id, ebId: locationEb.id, sgb: '2º SGB', eb: 'PAULÍNIA',
  type: 'sala', identifier: 'SALA MATERIAIS DE SALVAMENTO', parentId: locationEb.id,
  path: '2º SGB → EB PAULÍNIA → SALA MATERIAIS DE SALVAMENTO',
};
const activeItem: InventoryItem = {
  uuid: 'item-001',
  inventoryTypeId: 'type-001',
  inventoryTypeName: 'Ferramenta',
  type: 'Ferramenta',
  description: 'Chave de impacto',
  brand: 'CBM',
  model: null,
  origin: null,
  state: 'bom',
  operationalStatus: 'operacional',
  valor: 250,
  nrPatrimonio: 'CBM-001',
  status: 'active',
  sgbId: locationSgb.id,
  sgb: '2º SGB',
  ebId: locationEb.id,
  eb: 'PAULÍNIA',
  placeId: locationEntity.id,
  place: locationEntity.identifier,
  quantidade: 1,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-02T10:00:00Z',
  lastTimeTouched: '2026-01-02T10:00:00Z',
};

const pendingType: InventoryTypeDto = {
  id: 'type-pending-001',
  name: 'Bomba hidráulica',
  standardizedCode: null,
  category: null,
  subcategory: null,
  approvalStatus: 'pending',
};

const paged = <T,>(items: T[]): PagedResult<T> => ({
  items,
  page: 0,
  size: 25,
  totalItems: items.length,
  totalPages: items.length ? 1 : 0,
});

const renderLogin = async () => {
  render(<App />);
  await screen.findByRole('heading', { name: /entrar no almoxarifado/i });
};

const loginAs = async (profile: AppUser) => {
  apiMocks.getAppProfile.mockResolvedValue(profile);
  await renderLogin();
  fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: profile.email } });
  fireEvent.change(screen.getByLabelText(/senha/i), { target: { value: 'senha-segura' } });
  fireEvent.click(screen.getByRole('button', { name: /^entrar$/i }));
  if (profile.role === 'reader') {
    await screen.findByText('Bens cadastrados');
  } else {
    await screen.findByRole('heading', { name: /visão geral do patrimônio/i });
    await screen.findByText(/pendências recentes/i);
  }
};

const openInventory = async () => {
  fireEvent.click(screen.getByRole('button', { name: /abrir navegação/i }));
  expect(screen.queryByRole('link', { name: /visão geral/i })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: /estoque patrimonial/i }));
  await screen.findByText('Bens cadastrados');
};

beforeEach(() => {
  jest.clearAllMocks();
  window.history.replaceState(window.history.state, '', '/');
  window.localStorage.removeItem('cbmsp-theme');
  document.documentElement.classList.remove('dark');
  document.documentElement.style.colorScheme = 'light';

  mockAuth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  mockAuth.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: jest.fn() } },
  });
  mockAuth.signInWithPassword.mockResolvedValue({
    data: { session: { access_token: 'access-token' } },
    error: null,
  });
  mockAuth.signUp.mockResolvedValue({ data: { session: null }, error: null });
  mockAuth.signOut.mockResolvedValue({ error: null });
  mockGetSupabaseClient.mockReturnValue({ auth: mockAuth } as unknown as ReturnType<typeof getSupabaseClient>);

  apiMocks.getAppProfile.mockResolvedValue(reader);
  apiMocks.searchProfileUnits.mockResolvedValue(paged([]));
  apiMocks.updateMyProfile.mockResolvedValue(reader);
  apiMocks.patchUserPreferences.mockResolvedValue({});
  apiMocks.listAllHistory.mockResolvedValue([]);
  apiMocks.listAllInventory.mockResolvedValue([activeItem]);
  apiMocks.listAllInventoryLocationEntities.mockImplementation((query) => Promise.resolve(
    query.level === 'sgb' ? [locationSgb]
      : query.level === 'eb' ? [locationEb]
        : [locationEntity],
  ));
  apiMocks.listInventory.mockResolvedValue(paged([activeItem]));
  apiMocks.listInventoryTypes.mockResolvedValue(paged([]));
  apiMocks.listMyPendingInventoryTypes.mockResolvedValue(paged([]));
  apiMocks.createInventoryMovement.mockResolvedValue({
    id: 'movement-001',
    inventoryItemId: activeItem.uuid,
    action: 'entry',
    occurredAt: '2026-01-02T10:00:00Z',
  } satisfies InventoryMovementDto);
  apiMocks.requestInventoryType.mockResolvedValue(pendingType);
  apiMocks.reviewInventoryType.mockResolvedValue({ ...pendingType, approvalStatus: 'approved' });
  apiMocks.updateInventoryItem.mockResolvedValue(activeItem);
});

test('shows the integrated email and password login after checking the Supabase session', async () => {
  await renderLogin();

  expect(screen.getByLabelText(/e-mail/i)).toHaveAttribute('type', 'email');
  expect(screen.getByLabelText(/senha/i)).toHaveAttribute('type', 'password');
  expect(screen.queryByRole('button', { name: /mariana costa/i })).not.toBeInTheDocument();
  expect(mockAuth.getSession).toHaveBeenCalledTimes(1);
  expect(mockAuth.onAuthStateChange).toHaveBeenCalledTimes(1);
});

test('loads the server profile and dashboard after successful authentication', async () => {
  await loginAs(administrator);

  expect(mockAuth.signInWithPassword).toHaveBeenCalledWith({
    email: administrator.email,
    password: 'senha-segura',
  });
  expect(apiMocks.getAppProfile).toHaveBeenCalledWith('access-token');
  expect(apiMocks.listAllInventory).toHaveBeenCalledTimes(1);
  expect(screen.getAllByText('Eduardo Santos')).not.toHaveLength(0);
  expect(screen.getAllByRole('button', { name: /novo item/i }).length).toBeGreaterThan(0);
});

test('restores an existing Supabase session through the API profile endpoint', async () => {
  mockAuth.getSession.mockResolvedValue({
    data: { session: { access_token: 'restored-token' } },
    error: null,
  });
  apiMocks.getAppProfile.mockResolvedValue(reader);
  window.history.replaceState(window.history.state, '', '/#/dashboard');

  render(<App />);

  await screen.findByText('Bens cadastrados');
  expect(screen.queryByRole('heading', { name: /visão geral do patrimônio/i })).not.toBeInTheDocument();
  expect(window.location.hash).toBe('#/inventory');
  expect(apiMocks.getAppProfile).toHaveBeenCalledWith('restored-token');
  expect(screen.getAllByText('Mariana Costa')).not.toHaveLength(0);
});

test('updates the profile through the API and refreshes the navbar name', async () => {
  const profile: AppUser = {
    ...reader,
    name: 'Mariana Costa',
    patente: 'Ten.',
    unidade: 'Holambra',
    telefoneContato: '(11) 90000-0000',
  };
  const updatedProfile: AppUser = {
    ...profile,
    name: 'Maria Silva',
    patente: 'Cap.',
    unidade: 'Itapira',
    telefoneContato: '(19) 99999-0000',
  };
  apiMocks.getAppProfile.mockResolvedValue(profile);
  apiMocks.searchProfileUnits.mockResolvedValue(paged([{ name: 'Itapira' }]));
  apiMocks.updateMyProfile.mockResolvedValue(updatedProfile);
  await loginAs(profile);

  fireEvent.click(screen.getByRole('button', { name: /abrir navega/i }));
  fireEvent.click(screen.getByRole('link', { name: 'Meu perfil' }));
  fireEvent.change(screen.getByLabelText('Patente'), { target: { value: 'Cap.' } });
  fireEvent.change(await screen.findByRole('combobox', { name: 'Unidade' }), { target: { value: 'Itapira' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Itapira' }));
  fireEvent.change(screen.getByLabelText('Telefone de contato'), { target: { value: '(19) 99999-0000' } });
  fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: 'Maria' } });
  fireEvent.change(screen.getByLabelText(/^Sobrenome/), { target: { value: 'Silva' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar perfil' }));

  await waitFor(() => {
    expect(apiMocks.updateMyProfile).toHaveBeenCalledWith({
      name: 'Maria Silva',
      patente: 'Cap.',
      unidade: 'Itapira',
      telefoneContato: '(19) 99999-0000',
    });
  });
  expect(await screen.findAllByText('Maria Silva')).not.toHaveLength(0);
});

test('shows authentication errors returned by Supabase', async () => {
  mockAuth.signInWithPassword.mockResolvedValue({
    data: { session: null },
    error: new Error('Invalid login credentials'),
  });
  await renderLogin();

  fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: reader.email } });
  fireEvent.change(screen.getByLabelText(/senha/i), { target: { value: 'senha-incorreta' } });
  fireEvent.click(screen.getByRole('button', { name: /^entrar$/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/não foi possível entrar/i);
  expect(apiMocks.getAppProfile).not.toHaveBeenCalled();
});

test('reader sees API inventory results and cannot create inventory records', async () => {
  await loginAs(reader);
  await openInventory();

  expect(await screen.findByRole('button', { name: 'Abrir bens físicos de Ferramenta' })).toBeInTheDocument();
  expect(apiMocks.listAllInventory).toHaveBeenCalledWith(
    expect.objectContaining({ q: '', eb: '' }),
    expect.objectContaining({ signal: expect.anything() }),
  );
  expect(screen.queryByRole('button', { name: /novo item/i })).not.toBeInTheDocument();
});

test('passes inventory search changes to the all-pages API query', async () => {
  await loginAs(reader);
  await openInventory();

  fireEvent.change(screen.getByLabelText('Busca'), { target: { value: 'viatura' } });

  await waitFor(() => {
    expect(apiMocks.listAllInventory).toHaveBeenLastCalledWith(expect.objectContaining({
      q: 'viatura',
    }), expect.objectContaining({ signal: expect.anything() }));
  });
});

test('rejects a profile not authorized by the backend and signs out', async () => {
  apiMocks.getAppProfile.mockRejectedValue(new api.ApiError(403, 'Perfil sem autorização.'));
  await renderLogin();

  fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: reader.email } });
  fireEvent.change(screen.getByLabelText(/senha/i), { target: { value: 'senha-segura' } });
  fireEvent.click(screen.getByRole('button', { name: /^entrar$/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Perfil sem autorização.');
  await waitFor(() => expect(mockAuth.signOut).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole('heading', { name: /visão geral do patrimônio/i })).not.toBeInTheDocument();
});

test('submits access requests without entering the application before a session is issued', async () => {
  await renderLogin();
  fireEvent.click(screen.getByRole('button', { name: /solicitar cadastro/i }));

  fireEvent.change(screen.getByLabelText(/nome completo/i), { target: { value: 'Pessoa Autorizada' } });
  fireEvent.change(screen.getByLabelText(/e-mail/i), { target: { value: 'pessoa@cbmsp.test' } });
  fireEvent.change(screen.getByLabelText(/senha/i), { target: { value: 'senha-segura' } });
  fireEvent.click(screen.getByRole('button', { name: /criar conta/i }));

  expect(mockAuth.signUp).toHaveBeenCalledWith({
    email: 'pessoa@cbmsp.test',
    password: 'senha-segura',
    options: { data: { full_name: 'Pessoa Autorizada' } },
  });
  expect(await screen.findByRole('status')).toHaveTextContent(/confirme seu e-mail/i);
  expect(screen.queryByRole('heading', { name: /visão geral do patrimônio/i })).not.toBeInTheDocument();
});

test('logs out from the side navigation and returns to the integrated login screen', async () => {
  await loginAs(reader);
  fireEvent.click(screen.getByRole('button', { name: /abrir navegação/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Sair' }));

  expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  expect(await screen.findByRole('heading', { name: /entrar no almoxarifado/i })).toBeInTheDocument();
});

test('registers a physical unit through an inventory movement', async () => {
  const approvedType: InventoryTypeDto = {
    id: 'type-chainsaw',
    name: 'Motosserra',
    standardizedCode: 'FERR-001',
    category: 'Ferramenta',
    subcategory: null,
    approvalStatus: 'approved',
  };
  apiMocks.listInventoryTypes.mockImplementation((_query, _page, _size, approvalStatus = 'approved') =>
    Promise.resolve(paged(approvalStatus === 'approved' ? [approvedType] : [])));
  await loginAs(administrator);

  fireEvent.click(screen.getByRole('button', { name: /novo item/i }));
  fireEvent.change(screen.getByLabelText('Tipo de bem'), { target: { value: approvedType.name } });
  await waitFor(() => expect(apiMocks.listInventoryTypes).toHaveBeenCalledWith(
    approvedType.name, 0, 25, 'approved', expect.objectContaining({ signal: expect.any(AbortSignal) }),
  ));
  await screen.findByText('Tipo selecionado: Motosserra');
  fireEvent.change(screen.getByLabelText(/número de patrimônio/i), { target: { value: 'CBM-002' } });
  await screen.findByRole('option', { name: locationSgb.identifier });
  fireEvent.change(screen.getByLabelText('SGB'), { target: { value: locationSgb.id } });
  await screen.findByRole('option', { name: 'EB PAULÍNIA' });
  fireEvent.change(screen.getByLabelText('EB'), { target: { value: locationEb.id } });
  await screen.findByRole('option', { name: locationEntity.identifier });
  fireEvent.change(screen.getByLabelText('Local'), { target: { value: locationEntity.id } });
  fireEvent.change(screen.getByLabelText('Situação de uso'), { target: { value: 'operacional' } });
  fireEvent.change(screen.getByLabelText(/condição/i), { target: { value: 'bom' } });
  fireEvent.change(screen.getByLabelText('Observação da movimentação'), { target: { value: 'Entrada inicial' } });
  fireEvent.click(screen.getByRole('button', { name: 'Registrar movimentação' }));

  await waitFor(() => {
    expect(apiMocks.createInventoryMovement).toHaveBeenCalledWith(expect.objectContaining({
      action: 'entry',
      inventoryTypeId: approvedType.id,
      item: expect.objectContaining({
        nrPatrimonio: 'CBM-002',
        sgbId: locationSgb.id,
        ebId: locationEb.id,
        placeId: locationEntity.id,
        operationalStatus: 'operacional',
        state: 'bom',
      }),
      notes: 'Entrada inicial',
    }));
  });
  expect(await screen.findByText('Unidade adicionada ao estoque.')).toBeInTheDocument();
});

test('allows an administrator to approve a pending inventory type through the API', async () => {
  apiMocks.listInventoryTypes.mockResolvedValue(paged([pendingType]));
  await loginAs(administrator);

  fireEvent.click(screen.getByRole('button', { name: 'Aprovar tipo' }));

  await waitFor(() => {
    expect(apiMocks.reviewInventoryType).toHaveBeenCalledWith('type-pending-001', 'approve');
  });
  expect(await screen.findByText(/tipo aprovado e disponível para movimentações/i)).toBeInTheDocument();
});

test('opens inventory history, toggles the UUID column, and switches the theme', async () => {
  await loginAs(reader);
  await openInventory();
  fireEvent.click(screen.getByRole('button', { name: 'Ver itens físicos de Ferramenta' }));
  expect(await screen.findByText('Chave de impacto')).toBeInTheDocument();

  fireEvent.click((await screen.findAllByRole('button', { name: /ver histórico/i }))[0]);
  expect(await screen.findByRole('heading', { name: /histórico de alterações/i })).toBeInTheDocument();
  expect(apiMocks.listAllHistory).toHaveBeenCalledWith(
    activeItem.uuid,
    expect.objectContaining({ signal: expect.anything() }),
  );
  fireEvent.click(screen.getAllByRole('button', { name: /fechar histórico/i })[1]);

  fireEvent.click(screen.getByRole('button', { name: /colunas/i }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'UUID' }));
  expect(screen.getByRole('columnheader', { name: 'UUID' })).toBeInTheDocument();

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /ativar modo escuro/i }));
    await Promise.resolve();
  });
  expect(document.documentElement).toHaveClass('dark');
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /ativar modo claro/i }));
    await Promise.resolve();
  });
  expect(document.documentElement).not.toHaveClass('dark');
});
