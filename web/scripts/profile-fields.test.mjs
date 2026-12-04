import assert from 'node:assert/strict';
import test from 'node:test';
import { previewRatesText, profileFacts, profilePayload, reviewLabel } from '../public/erp/profile-fields.mjs';
import { parsePreviewRate } from '../lib/fiscal/tax-preview.ts';

test('formulário envia percentuais no formato da API sem perder zeros ou casas decimais', () => {
  const fields = profilePayload(new Map(Object.entries({
    name: '  Operação  ', classTrib: '001234', pisRate: '1,6500', cofinsRate: '0', ibsRate: '0.0001', cbsRate: '',
  })));
  assert.equal(fields.name, 'Operação');
  assert.equal(fields.classTrib, '001234');
  assert.deepEqual([fields.pisRate, fields.cofinsRate, fields.ibsRate, fields.cbsRate].map(parsePreviewRate),
    ['1.6500', '0', '0.0001', null]);
});

test('consulta preserva a classificação IBS/CBS, alíquota zero e perfis antigos sem regras', () => {
  assert.deepEqual(profileFacts(), []);
  assert.deepEqual(profileFacts({ cstIbsCbs: '000', classTrib: '001234' }),
    [['CST IBS/CBS', '000'], ['Classificação IBS/CBS', '001234']]);
  assert.equal(previewRatesText({ pis: '0', cofins: '1.6500' }), 'PIS 0% · Cofins 1,6500%');
  assert.equal(previewRatesText(), '');
});

test('situação do perfil distingue rascunho, revisado, descontinuado e situação desconhecida', () => {
  assert.deepEqual(['draft', 'reviewed', 'retired', null].map(reviewLabel),
    ['Rascunho', 'Revisado', 'Descontinuado', 'Situação indisponível']);
});
