import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogRows } from '../public/erp/catalog-search.mjs';
import { suggestRegistration } from '../public/erp/registration-lookup.mjs';

const clients = [
  { name: 'São José', city: 'Vitória', active: true, document: '12345678000199' },
  { name: 'José', city: 'Recife', active: false },
];

test('busca de cadastros aceita acentos, documento formatado e situação', () => {
  assert.deepEqual(catalogRows(clients, 'clients', '  sao jose ', 'all'), [clients[0]]);
  assert.deepEqual(catalogRows(clients, 'clients', '12.345.678/0001-99', 'all'), [clients[0]]);
  assert.deepEqual(catalogRows(clients, 'clients', 'jose', 'inactive'), [clients[1]]);
  assert.deepEqual(catalogRows(clients, 'clients', 'vitoria', 'inactive'), []);
});

function editor(values) {
  const fields = new Map(Object.entries(values).map(([name, value]) => [name, { name, value }]));
  const listeners = new Map();
  return {
    id: 'recordForm', isConnected: true, dataset: {},
    elements: { namedItem: name => fields.get(name) },
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) { listeners.get(type).delete(listener); },
    edit(name, value) {
      const target = fields.get(name);
      target.value = value;
      for (const listener of listeners.get('input') || []) listener({ target });
    },
  };
}

test('consulta atrasada do CEP mantém o campo corrigido durante a espera', async () => {
  const form = editor({ postalCode: '12345678', city: '', street: '' });
  const { promise, resolve } = Promise.withResolvers();
  const lookup = suggestRegistration(form, 'cep', () => promise);
  form.edit('street', 'Rua digitada');
  resolve({ city: 'Cidade de teste', street: 'Rua do provedor', source: 'ViaCEP' });
  assert.equal(await lookup, 'ViaCEP');
  assert.equal(form.elements.namedItem('street').value, 'Rua digitada');
  assert.equal(form.elements.namedItem('city').value, 'Cidade de teste');
});

test('resultado antigo do CNPJ não desfaz uma consulta mais recente de CEP', async () => {
  const form = editor({ document: '12345678000199', type: 'PJ', name: '', postalCode: '12345678', city: '' });
  const first = Promise.withResolvers();
  const old = suggestRegistration(form, 'cnpj', () => first.promise);
  await suggestRegistration(form, 'cep', async () => ({ city: 'Cidade escolhida', source: 'ViaCEP' }));
  first.resolve({ city: 'Outra cidade', legalName: 'Outra pessoa', source: 'BrasilAPI' });
  assert.equal(await old, undefined);
  assert.equal(form.elements.namedItem('name').value, '');
  assert.equal(form.elements.namedItem('city').value, 'Cidade escolhida');
});

test('consulta complementar preenche somente o endereço ausente no CNPJ', async () => {
  const form = editor({ type: 'PJ', document: '12345678000199', postalCode: '', cityCode: '', complement: '', street: '' });
  await suggestRegistration(form, 'cnpj', async kind => kind === 'cnpj'
    ? { source: 'BrasilAPI', postalCode: '12345678', complement: 'Sala 4', street: 'Rua da empresa' }
    : { cityCode: '1234567', complement: 'Faixa de numeração', street: 'Rua do CEP' });
  assert.equal(form.elements.namedItem('complement').value, 'Sala 4');
  assert.equal(form.elements.namedItem('street').value, 'Rua da empresa');
  assert.equal(form.elements.namedItem('cityCode').value, '1234567');
});

test('alterar o documento ou fechar o cadastro descarta a consulta em andamento', async () => {
  for (const change of [form => form.edit('document', '00000000000000'), form => { form.isConnected = false; }]) {
    const form = editor({ document: '12345678000199', type: 'PJ', name: '', postalCode: '' });
    const { resolve, promise } = Promise.withResolvers();
    const lookup = suggestRegistration(form, 'cnpj', () => promise);
    change(form);
    resolve({ legalName: 'Nome antigo', source: 'BrasilAPI' });
    assert.equal(await lookup, undefined);
    assert.equal(form.elements.namedItem('name').value, '');
  }
});
