const taxes = { pis: 'PIS', cofins: 'Cofins', ibs: 'IBS', cbs: 'CBS' };
const codes = {
  cfop: 'CFOP', csosn: 'CSOSN', pisCst: 'CST do PIS', cofinsCst: 'CST da Cofins',
  cstIbsCbs: 'CST IBS/CBS', classTrib: 'Classificação IBS/CBS',
};

export function profilePayload(formData) {
  const fields = Object.fromEntries(formData);
  fields.name = fields.name.trim();
  for (const tax of Object.keys(taxes)) {
    const key = tax + 'Rate';
    if (fields[key]) fields[key] = fields[key].trim().replace(',', '.');
  }
  return fields;
}

export function profileFacts(rules = {}) {
  return Object.entries(codes).filter(([key]) => rules[key]).map(([key, title]) => [title, rules[key]]);
}

export function previewRatesText(rates = {}) {
  return Object.entries(taxes)
    .filter(([key]) => rates[key] != null && rates[key] !== '')
    .map(([key, title]) => title + ' ' + String(rates[key]).replace('.', ',') + '%')
    .join(' · ');
}

export function reviewLabel(status) {
  switch (status) {
    case 'draft': return 'Rascunho';
    case 'reviewed': return 'Revisado';
    case 'retired': return 'Descontinuado';
    default: return 'Situação indisponível';
  }
}
