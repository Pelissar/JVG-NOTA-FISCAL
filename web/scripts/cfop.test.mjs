import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { filterCfops } from '../public/erp/catalog-search.mjs';

const catalogue = JSON.parse(readFileSync(new URL('../data/cfop-official-2026.json', import.meta.url), 'utf8'));
const records = catalogue.records;
const byCode = new Map(records.map((record) => [record.code, record]));

test('catálogo fiscal é oficial, versionado e não contém códigos duplicados', () => {
  assert.equal(records.length, 619);
  assert.equal(byCode.size, records.length);
  assert.equal(catalogue.publishedOn, '2026-09-04');
  assert.match(catalogue.sourceUrl, /nfe\.fazenda\.gov\.br/);
  assert.match(catalogue.sourceSha256, /^[a-f0-9]{64}$/);
});

test('todos os códigos possuem título, nota explicativa, vigência e indicadores', () => {
  for (const record of records) {
    assert.match(record.code, /^[123567][0-9]{3}$/);
    assert.ok(record.title.length > 4, record.code);
    assert.ok(record.description.length > 15, record.code);
    assert.match(record.validFrom, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(typeof record.flags.indNFe, 'number');
  }
});

test('CFOPs comuns existem com título e descrição não adulterados', () => {
  assert.match(byCode.get('1102').title, /^Compra para comercialização/);
  assert.match(byCode.get('5102').title, /^Venda de mercadoria adquirida/);
  assert.match(byCode.get('6102').title, /^Venda de mercadoria adquirida/);
  assert.ok(byCode.get('5102').description.startsWith('Classificam-se neste código'));
});

test('arquivo padrão não contém apelidos de empresas ou tokens privados', () => {
  for (const record of records) assert.equal(record.customLabel, undefined);
  assert.equal('token' in catalogue, false);
});

test('busca numérica de CFOP aceita ponto e ignora referências a outros códigos na descrição', () => {
  const rows = [...records, { code: '9000', description: 'Ver 5.102 ou 5102' }];
  for (const term of ['5102', ' 5.102 ']) {
    assert.deepEqual(filterCfops(rows, term, 'all').map(row => row.code), ['5102']);
  }
  assert.deepEqual(filterCfops(rows, '5.102', '6'), []);
  assert.ok(filterCfops(rows, '5.10', '5').length > 1);
});

test('busca por nome e apelido ignora acentos, respeita o grupo e acompanha a troca de apelido', () => {
  const row = { ...byCode.get('5102'), customLabel: 'Expedição Ágil' };
  assert.deepEqual(filterCfops([row], 'expedicao agil', '5'), [row]);
  assert.deepEqual(filterCfops([row], 'expedicao', '6'), []);
  row.customLabel = 'Loja';
  assert.deepEqual(filterCfops([row], 'expedicao agil', 'all'), []);
  assert.ok(filterCfops(records, 'devolucao', 'all').length > 0);
});
