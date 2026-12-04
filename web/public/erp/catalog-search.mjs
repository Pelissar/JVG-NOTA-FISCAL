const searchFields = {
  products: ['sku', 'name', 'category', 'ncm', 'gtin'],
  inventory: ['sku', 'name', 'category'],
  clients: ['name', 'document', 'email', 'city', 'state'],
  services: ['code', 'name', 'description', 'lc116', 'nbs'],
};

function normalized(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export function catalogRows(records, view, query, status) {
  const term = normalized(query);
  const document = view === 'clients' && /[./-]/.test(term) && /^[a-z0-9./\s-]+$/.test(term)
    ? term.replace(/[^a-z0-9]/g, '') : '';
  return records.filter(row => {
    if (status !== 'all' && Boolean(row.active) !== (status === 'active')) return false;
    return !term || searchFields[view].some(key => normalized(row[key]).includes(term)) ||
      Boolean(document && normalized(row.document).replace(/[^a-z0-9]/g, '').includes(document));
  });
}
