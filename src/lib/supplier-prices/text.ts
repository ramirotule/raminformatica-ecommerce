export function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function foldKey(value: string): string {
  return stripAccents(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function foldText(value: string): string {
  return stripAccents(value).toLowerCase();
}

export function supplierKeyFromName(name: string): string {
  return foldKey(name);
}
