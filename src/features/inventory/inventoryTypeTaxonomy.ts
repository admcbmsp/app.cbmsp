export enum InventoryTypeCategory {
  Intendencia = 'INTENDÊNCIA',
  Operacional = 'OPERACIONAL',
}

export enum InventoryTypeSubcategory {
  EquipamentoDeApoio = 'EQUIPAMENTO DE APOIO',
  ServicosGerais = 'SERVIÇOS GERAIS',
  Comunicacao = 'COMUNICAÇÃO',
  SalvamentoTerrestre = 'SALVAMENTO TERRESTRE',
  SalvamentoAquatico = 'SALVAMENTO AQUÁTICO',
  SalvamentoEmAltura = 'SALVAMENTO EM ALTURA',
  Resgate = 'RESGATE',
  Incendio = 'INCÊNDIO',
}

export const inventoryTypeSubcategoriesByCategory: Record<
  InventoryTypeCategory,
  readonly InventoryTypeSubcategory[]
> = {
  [InventoryTypeCategory.Intendencia]: [
    InventoryTypeSubcategory.EquipamentoDeApoio,
    InventoryTypeSubcategory.ServicosGerais,
    InventoryTypeSubcategory.Comunicacao,
  ],
  [InventoryTypeCategory.Operacional]: [
    InventoryTypeSubcategory.SalvamentoTerrestre,
    InventoryTypeSubcategory.SalvamentoAquatico,
    InventoryTypeSubcategory.SalvamentoEmAltura,
    InventoryTypeSubcategory.Resgate,
    InventoryTypeSubcategory.Incendio,
  ],
};

export const inventoryTypeCategoryOptions = [
  { value: InventoryTypeCategory.Intendencia, label: 'Intendência' },
  { value: InventoryTypeCategory.Operacional, label: 'Operacional' },
];

export const inventoryTypeSubcategoryOptions = (
  category: InventoryTypeCategory | '',
) => (category ? inventoryTypeSubcategoriesByCategory[category] : []).map((value) => ({
  value,
  label: value.charAt(0) + value.slice(1).toLocaleLowerCase('pt-BR'),
}));
