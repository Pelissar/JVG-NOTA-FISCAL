const activeLookups = new WeakMap();
const addressFields = ['postalCode', 'street', 'number', 'complement', 'district', 'city', 'state', 'cityCode'];

export async function suggestRegistration(form, kind, lookup) {
  const company = form.id === 'companyForm';
  const key = kind === 'cep' ? 'postalCode' : company ? 'cnpj' : 'document';
  const field = name => form.elements.namedItem(name);
  const value = field(key).value.trim();
  const edited = new Set();
  const markEdit = event => edited.add(event.target.name);
  activeLookups.set(form, edited);
  form.addEventListener('input', markEdit);
  form.addEventListener('change', markEdit);

  const current = () => form.isConnected && !form.dataset.saving && activeLookups.get(form) === edited &&
    !edited.has(key) && field(key).value.trim() === value &&
    (kind !== 'cnpj' || company || field('type').value === 'PJ' && !edited.has('type'));

  function suggest(name, result) {
    const input = field(name);
    if (input && !edited.has(name) && result != null && String(result).trim()) input.value = String(result);
  }
  function address(data) {
    if (!edited.has('postalCode')) {
      for (const name of addressFields) suggest(name, data[name]);
    }
  }

  try {
    const data = await lookup(kind, value);
    if (!current()) return;
    if (kind === 'cnpj') {
      suggest(company ? 'legalName' : 'name', data.legalName);
      suggest(company ? 'fiscalEmail' : 'email', data.email);
      suggest(company ? 'fiscalPhone' : 'phone', data.phone);
      if (company) {
        suggest('tradeName', data.tradeName);
        suggest('cnae', data.cnae);
      }
    }
    address(data);
    if (kind === 'cnpj' && !edited.has('postalCode') && /^\d{8}$/.test(data.postalCode)) {
      let extra;
      try { extra = await lookup('cep', data.postalCode); } catch { /* O cadastro do CNPJ já está disponível. */ }
      if (!current()) return;
      if (extra && !edited.has('postalCode') && field('postalCode').value === data.postalCode) {
        // O CEP complementa o endereço do estabelecimento. Número e complemento vêm do CNPJ.
        for (const name of ['street', 'district', 'city', 'state', 'cityCode']) {
          if (!data[name]) suggest(name, extra[name]);
        }
      }
    }
    return data.source;
  } catch (error) {
    if (current()) throw error;
  } finally {
    form.removeEventListener('input', markEdit);
    form.removeEventListener('change', markEdit);
    if (activeLookups.get(form) === edited) activeLookups.delete(form);
  }
}
