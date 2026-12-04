import type { UserRole, ItemState, ItemStatus, OperationalStatus } from '../../types/domain';
import type {
  ApiAppUserDto,
  ApiFieldErrorDto,
  ApiProblemDto,
  DashboardCardId,
  DashboardPreferencesDto,
  InventoryMovementDto,
  InventoryWriteOffRequestDto,
  InventoryTypeDto,
  InventoryTypeHistoryEntryDto,
  InventoryTypeRequestHistoryDto,
  InventoryHistoryEntryDto,
  InventoryItemDto,
  InventoryLocationEntityDto,
  ManagedUserDto,
  PagedResultDto,
  ProfileUnitOptionDto,
  UserPreferencesDto,
} from './dto';

export type DtoParser<TValue> = (value: unknown, path?: string) => TValue;

type JsonObject = Record<string, unknown>;

export class ApiResponseValidationError extends Error {
  endpoint: string;
  reason: string;

  constructor(endpoint: string, reason: string) {
    super('Não foi possível carregar as informações. Tente novamente em instantes.');
    this.name = 'ApiResponseValidationError';
    this.endpoint = endpoint;
    this.reason = reason;
  }
}

function invalid(path: string, expected: string): never {
  throw new Error(`${path} deveria ser ${expected}.`);
}

function objectAt(value: unknown, path: string): JsonObject {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return invalid(path, 'um objeto');
  return value as JsonObject;
}

function stringAt(value: unknown, path: string): string {
  if (typeof value !== 'string') return invalid(path, 'uma string');
  return value;
}

function nullableStringAt(value: unknown, path: string): string | null {
  if (value === null) return null;
  return stringAt(value, path);
}

function optionalNullableStringAt(value: JsonObject, key: string, path: string): string | null | undefined {
  if (!(key in value)) return undefined;
  return nullableStringAt(value[key], `${path}.${key}`);
}

function numberAt(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return invalid(path, 'um número finito');
  return value;
}

function booleanAt(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') return invalid(path, 'um booleano');
  return value;
}

function nullableBooleanAt(value: unknown, path: string): boolean | null {
  if (value === null) return null;
  return booleanAt(value, path);
}

function nullableNumberAt(value: unknown, path: string): number | null {
  if (value === null) return null;
  return numberAt(value, path);
}

function enumAt<TValue extends string>(value: unknown, values: readonly TValue[], path: string): TValue {
  if (typeof value !== 'string' || !values.includes(value as TValue)) {
    return invalid(path, `um dos valores ${values.join(', ')}`);
  }
  return value as TValue;
}

function nullableEnumAt<TValue extends string>(value: unknown, values: readonly TValue[], path: string): TValue | null {
  if (value === null) return null;
  return enumAt(value, values, path);
}

function optionalNullableEnumAt<TValue extends string>(
  value: JsonObject,
  key: string,
  values: readonly TValue[],
  path: string,
): TValue | null | undefined {
  if (!(key in value)) return undefined;
  return nullableEnumAt(value[key], values, `${path}.${key}`);
}

const roles = ['reader', 'almoxarife', 'adm'] as const satisfies readonly UserRole[];
const itemStatuses = ['active', 'pending', 'rejected', 'written_off'] as const satisfies readonly ItemStatus[];
const itemStates = ['novo', 'bom', 'regular'] as const satisfies readonly ItemState[];
const operationalStatuses = ['operacional', 'em-manutencao', 'inservivel', 'em-transito'] as const satisfies readonly OperationalStatus[];
const inventoryTypeApprovalStatuses = ['pending', 'approved', 'inactive', 'rejected'] as const;
const inventoryMovementActions = ['entry', 'transfer', 'write_off', 'exit'] as const;
const dashboardCardIds = [
  'active-items',
  'pending-type-count',
  'pending-types',
  'items-by-type',
  'recent-items',
] as const satisfies readonly DashboardCardId[];

function parseDashboardPreferences(value: unknown, path: string): DashboardPreferencesDto {
  const source = objectAt(value, path);
  if (!Array.isArray(source.views)) return invalid(`${path}.views`, 'uma lista');
  const ids = new Set<string>();
  const views = source.views.map((entry, index) => {
    const viewPath = `${path}.views[${index}]`;
    const view = objectAt(entry, viewPath);
    const id = stringAt(view.id, `${viewPath}.id`);
    if (!id.trim() || ids.has(id)) return invalid(`${viewPath}.id`, 'uma identificação única');
    ids.add(id);
    const snapshot = objectAt(view.snapshot, `${viewPath}.snapshot`);
    const filters = objectAt(snapshot.filters, `${viewPath}.snapshot.filters`);
    let ebs: string[];
    if ('ebs' in filters) {
      if (!Array.isArray(filters.ebs) || 'eb' in filters) {
        return invalid(`${viewPath}.snapshot.filters.ebs`, 'uma lista de EBs');
      }
      ebs = filters.ebs.map((eb, ebIndex) => stringAt(eb, `${viewPath}.snapshot.filters.ebs[${ebIndex}]`));
    } else if ('eb' in filters) {
      const legacyEb = nullableStringAt(filters.eb, `${viewPath}.snapshot.filters.eb`);
      ebs = legacyEb ? [legacyEb] : [];
    } else {
      return invalid(`${viewPath}.snapshot.filters.ebs`, 'uma lista de EBs');
    }
    if (ebs.some((eb) => !eb.trim()) || new Set(ebs).size !== ebs.length) {
      return invalid(`${viewPath}.snapshot.filters.ebs`, 'uma lista de EBs sem valores vazios ou repetidos');
    }
    if (ebs.length > 20) return invalid(`${viewPath}.snapshot.filters.ebs`, 'uma lista de até 20 EBs');
    if (!Array.isArray(snapshot.cards)) return invalid(`${viewPath}.snapshot.cards`, 'uma lista');
    const cardIds = snapshot.cards.map((card, cardIndex) => enumAt(
      card,
      dashboardCardIds,
      `${viewPath}.snapshot.cards[${cardIndex}]`,
    ));
    if (new Set(cardIds).size !== cardIds.length) {
      return invalid(`${viewPath}.snapshot.cards`, 'uma lista sem cards repetidos');
    }
    return {
      id,
      name: stringAt(view.name, `${viewPath}.name`),
      snapshot: { filters: { ebs }, cards: cardIds },
      createdAt: stringAt(view.createdAt, `${viewPath}.createdAt`),
      updatedAt: stringAt(view.updatedAt, `${viewPath}.updatedAt`),
    };
  });
  const defaultViewId = nullableStringAt(source.defaultViewId, `${path}.defaultViewId`);
  if (defaultViewId !== null && !ids.has(defaultViewId)) {
    return invalid(`${path}.defaultViewId`, 'uma identificação de visualização existente ou nula');
  }
  return { views, defaultViewId };
}

export function parseUserPreferences(value: unknown, path = 'preferences'): UserPreferencesDto {
  const source = objectAt(value, path);
  const result: UserPreferencesDto = {};

  if ('theme' in source) {
    result.theme = source.theme === null ? null : enumAt(source.theme, ['light', 'dark'] as const, `${path}.theme`);
  }
  if ('dashboard' in source) {
    result.dashboard = parseDashboardPreferences(source.dashboard, `${path}.dashboard`);
  }
  if ('inventory' in source) {
    const inventory = objectAt(source.inventory, `${path}.inventory`);
    const selectedEb = optionalNullableStringAt(inventory, 'selectedEb', `${path}.inventory`);
    result.inventory = selectedEb === undefined ? {} : { selectedEb };
  }
  if ('tables' in source) {
    const tables = objectAt(source.tables, `${path}.tables`);
    if ('inventory' in tables) {
      const table = objectAt(tables.inventory, `${path}.tables.inventory`);
      if ('visibleColumns' in table) {
        if (!Array.isArray(table.visibleColumns)) invalid(`${path}.tables.inventory.visibleColumns`, 'uma lista de strings');
        result.tables = {
          inventory: {
            visibleColumns: table.visibleColumns.map((column, index) => stringAt(column, `${path}.tables.inventory.visibleColumns[${index}]`)),
          },
        };
      } else {
        result.tables = { inventory: {} };
      }
    } else {
      result.tables = {};
    }
  }

  return result;
}

export function parseApiAppUser(value: unknown, path = 'profile'): ApiAppUserDto {
  const source = objectAt(value, path);
  const result: ApiAppUserDto = {
    id: stringAt(source.id, `${path}.id`),
    name: stringAt(source.name, `${path}.name`),
    email: stringAt(source.email, `${path}.email`),
    role: enumAt(source.role, roles, `${path}.role`),
  };

  const patente = optionalNullableStringAt(source, 'patente', path);
  const unidade = optionalNullableStringAt(source, 'unidade', path);
  const telefoneContato = optionalNullableStringAt(source, 'telefoneContato', path);
  if (patente !== undefined) result.patente = patente;
  if (unidade !== undefined) result.unidade = unidade;
  if (telefoneContato !== undefined) result.telefoneContato = telefoneContato;
  if ('preferences' in source) result.preferences = parseUserPreferences(source.preferences, `${path}.preferences`);

  return result;
}

export function parseManagedUser(value: unknown, path = 'managedUser'): ManagedUserDto {
  const source = objectAt(value, path);
  return {
    id: nullableStringAt(source.id, `${path}.id`),
    name: stringAt(source.name, `${path}.name`),
    email: stringAt(source.email, `${path}.email`),
    role: enumAt(source.role, roles, `${path}.role`),
    active: booleanAt(source.active, `${path}.active`),
    profileEnabled: nullableBooleanAt(source.profileEnabled, `${path}.profileEnabled`),
  };
}

export function parseManagedUsers(value: unknown, path = 'managedUsers'): ManagedUserDto[] {
  if (!Array.isArray(value)) return invalid(path, 'uma lista');
  return value.map((user, index) => parseManagedUser(user, `${path}[${index}]`));
}

export function parseProfileUnitOption(value: unknown, path = 'unit'): ProfileUnitOptionDto {
  const source = objectAt(value, path);
  return { name: stringAt(source.name, `${path}.name`) };
}

export function parseInventoryType(value: unknown, path = 'inventoryType'): InventoryTypeDto {
  const source = objectAt(value, path);
  return {
    id: stringAt(source.id, `${path}.id`),
    name: stringAt(source.name, `${path}.name`),
    standardizedCode: nullableStringAt(source.standardizedCode, `${path}.standardizedCode`),
    category: nullableStringAt(source.category, `${path}.category`),
    subcategory: nullableStringAt(source.subcategory, `${path}.subcategory`),
    approvalStatus: enumAt(source.approvalStatus, inventoryTypeApprovalStatuses, `${path}.approvalStatus`),
  };
}

export function parseInventoryTypeHistoryEntry(
  value: unknown,
  path = 'inventoryTypeHistoryEntry',
): InventoryTypeHistoryEntryDto {
  const source = objectAt(value, path);
  return {
    id: stringAt(source.id, `${path}.id`),
    actorAppUserId: stringAt(source.actorAppUserId, `${path}.actorAppUserId`),
    actorName: nullableStringAt(source.actorName, `${path}.actorName`),
    occurredAt: stringAt(source.occurredAt, `${path}.occurredAt`),
    previousStatus: nullableEnumAt(
      source.previousStatus,
      inventoryTypeApprovalStatuses,
      `${path}.previousStatus`,
    ),
    nextStatus: enumAt(source.nextStatus, inventoryTypeApprovalStatuses, `${path}.nextStatus`),
    note: nullableStringAt(source.note, `${path}.note`),
  };
}

export function parseInventoryTypeRequestHistory(
  value: unknown,
  path = 'inventoryTypeRequest',
): InventoryTypeRequestHistoryDto {
  const source = objectAt(value, path);
  return {
    ...parseInventoryType(value, path),
    requestedByName: nullableStringAt(source.requestedByName, `${path}.requestedByName`),
    requestedAt: stringAt(source.requestedAt, `${path}.requestedAt`),
    reviewedAt: nullableStringAt(source.reviewedAt, `${path}.reviewedAt`),
    reviewedByName: nullableStringAt(source.reviewedByName, `${path}.reviewedByName`),
    reviewNote: nullableStringAt(source.reviewNote, `${path}.reviewNote`),
  };
}

export function parseInventoryLocationEntity(value: unknown, path = 'locationEntity'): InventoryLocationEntityDto {
  const source = objectAt(value, path);
  return {
    id: stringAt(source.id, `${path}.id`),
    sgbId: nullableStringAt(source.sgbId, `${path}.sgbId`),
    ebId: nullableStringAt(source.ebId, `${path}.ebId`),
    sgb: nullableStringAt(source.sgb, `${path}.sgb`),
    eb: nullableStringAt(source.eb, `${path}.eb`),
    type: stringAt(source.type, `${path}.type`),
    identifier: stringAt(source.identifier, `${path}.identifier`),
    parentId: nullableStringAt(source.parentId, `${path}.parentId`),
    path: stringAt(source.path, `${path}.path`),
  };
}

export function parseInventoryItem(value: unknown, path = 'inventoryItem'): InventoryItemDto {
  const source = objectAt(value, path);
  const inventoryTypeId = stringAt(source.inventoryTypeId ?? source.catalogRecordId, `${path}.inventoryTypeId`);
  const inventoryTypeName = stringAt(source.inventoryTypeName ?? source.type, `${path}.inventoryTypeName`);
  const result: InventoryItemDto = {
    uuid: stringAt(source.uuid, `${path}.uuid`),
    inventoryTypeId,
    catalogRecordId: inventoryTypeId,
    inventoryTypeName,
    type: inventoryTypeName,
    description: nullableStringAt(source.description, `${path}.description`),
    origin: nullableStringAt(source.origin, `${path}.origin`),
    state: nullableEnumAt(source.state, itemStates, `${path}.state`),
    operationalStatus: nullableEnumAt(source.operationalStatus, operationalStatuses, `${path}.operationalStatus`),
    valor: nullableNumberAt(source.valor, `${path}.valor`),
    nrPatrimonio: stringAt(source.nrPatrimonio, `${path}.nrPatrimonio`),
    status: enumAt(source.status, itemStatuses, `${path}.status`),
    sgbId: stringAt(source.sgbId, `${path}.sgbId`),
    sgb: nullableStringAt(source.sgb, `${path}.sgb`),
    ebId: stringAt(source.ebId, `${path}.ebId`),
    eb: nullableStringAt(source.eb, `${path}.eb`),
    placeId: stringAt(source.placeId, `${path}.placeId`),
    place: stringAt(source.place, `${path}.place`),
    quantidade: numberAt(source.quantidade, `${path}.quantidade`),
    createdAt: stringAt(source.createdAt, `${path}.createdAt`),
    updatedAt: stringAt(source.updatedAt, `${path}.updatedAt`),
    lastTimeTouched: stringAt(source.lastTimeTouched, `${path}.lastTimeTouched`),
  };

  const category = optionalNullableStringAt(source, 'category', path);
  if (category !== undefined) result.catalogCategory = category;

  const brand = optionalNullableStringAt(source, 'brand', path);
  const model = optionalNullableStringAt(source, 'model', path);
  if (brand !== undefined) result.brand = brand;
  if (model !== undefined) result.model = model;

  return result;
}

export function parseInventoryMovement(value: unknown, path = 'inventoryMovement'): InventoryMovementDto {
  const source = objectAt(value, path);
  return {
    id: stringAt(source.id, `${path}.id`),
    action: enumAt(source.action, inventoryMovementActions, `${path}.action`),
    inventoryItemId: stringAt(source.inventoryItemId, `${path}.inventoryItemId`),
    occurredAt: stringAt(source.occurredAt, `${path}.occurredAt`),
  };
}

export function parseInventoryWriteOffRequest(
  value: unknown,
  path = 'writeOffRequest',
): InventoryWriteOffRequestDto {
  const source = objectAt(value, path);
  return {
    id: stringAt(source.id, `${path}.id`),
    inventoryItemId: stringAt(source.inventoryItemId, `${path}.inventoryItemId`),
    inventoryTypeName: stringAt(source.inventoryTypeName, `${path}.inventoryTypeName`),
    patrimonyNumber: stringAt(source.patrimonyNumber, `${path}.patrimonyNumber`),
    status: enumAt(source.status, ['pending', 'approved', 'rejected'] as const, `${path}.status`),
    requestedByName: nullableStringAt(source.requestedByName, `${path}.requestedByName`),
    requestNote: stringAt(source.requestNote, `${path}.requestNote`),
    requestedAt: stringAt(source.requestedAt, `${path}.requestedAt`),
    reviewedByName: nullableStringAt(source.reviewedByName, `${path}.reviewedByName`),
    reviewedAt: nullableStringAt(source.reviewedAt, `${path}.reviewedAt`),
    reviewNote: nullableStringAt(source.reviewNote, `${path}.reviewNote`),
  };
}

export function parseInventoryHistoryEntry(value: unknown, path = 'historyEntry'): InventoryHistoryEntryDto {
  const source = objectAt(value, path);
  const result: InventoryHistoryEntryDto = {
    id: stringAt(source.id, `${path}.id`),
    action: stringAt(source.action, `${path}.action`),
    userId: nullableStringAt(source.userId, `${path}.userId`),
    userName: nullableStringAt(source.userName, `${path}.userName`),
    timestamp: stringAt(source.timestamp, `${path}.timestamp`),
    summary: stringAt(source.summary, `${path}.summary`),
  };
  const documentReference = optionalNullableStringAt(source, 'documentReference', path);
  if (documentReference !== undefined) result.documentReference = documentReference;

  const previousStatus = optionalNullableEnumAt(source, 'previousStatus', itemStatuses, path);
  const nextStatus = optionalNullableEnumAt(source, 'nextStatus', itemStatuses, path);
  if (previousStatus !== undefined) result.previousStatus = previousStatus;
  if (nextStatus !== undefined) result.nextStatus = nextStatus;

  (['previousSgb', 'nextSgb', 'previousEb', 'nextEb', 'previousInternalLocation', 'nextInternalLocation'] as const)
    .forEach((key) => {
      const fieldValue = optionalNullableStringAt(source, key, path);
      if (fieldValue !== undefined) result[key] = fieldValue;
    });

  return result;
}

export function parsePagedResult<TItem>(parseItem: DtoParser<TItem>): DtoParser<PagedResultDto<TItem>> {
  return (value, path = 'page') => {
    const source = objectAt(value, path);
    if (!Array.isArray(source.items)) invalid(`${path}.items`, 'uma lista');
    const page = numberAt(source.page, `${path}.page`);
    const size = numberAt(source.size, `${path}.size`);
    const totalItems = numberAt(source.totalItems, `${path}.totalItems`);
    const totalPages = numberAt(source.totalPages, `${path}.totalPages`);
    if (![page, size, totalItems, totalPages].every(Number.isInteger) || page < 0 || size < 1 || totalItems < 0 || totalPages < 0) {
      invalid(path, 'um envelope de paginação com contagens inteiras e não negativas');
    }
    return {
      items: source.items.map((item, index) => parseItem(item, `${path}.items[${index}]`)),
      page,
      size,
      totalItems,
      totalPages,
    };
  };
}

export function parseApiProblem(value: unknown): ApiProblemDto {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const source = value as JsonObject;
  const result: ApiProblemDto = {};
  if (typeof source.title === 'string') result.title = source.title;
  if (typeof source.detail === 'string') result.detail = source.detail;
  if (typeof source.code === 'string') result.code = source.code;
  if (typeof source.details === 'object' && source.details !== null && !Array.isArray(source.details)) {
    result.details = source.details as Record<string, unknown>;
  }
  if (Array.isArray(source.errors)) {
    const errors: ApiFieldErrorDto[] = source.errors.flatMap((fieldError) => {
      if (typeof fieldError !== 'object' || fieldError === null || Array.isArray(fieldError)) return [];
      const candidate = fieldError as JsonObject;
      return typeof candidate.field === 'string' && typeof candidate.message === 'string'
        ? [{ field: candidate.field, message: candidate.message }]
        : [];
    });
    result.errors = errors;
  }
  return result;
}
