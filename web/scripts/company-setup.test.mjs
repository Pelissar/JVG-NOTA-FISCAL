import assert from 'node:assert/strict';
import test from 'node:test';
import { regimes, supportsNfe, setupSteps, validDocuments } from '../lib/company-setup.ts';
import { companyCredential } from '../lib/focus/company-credential.ts';
import { emissionBlockers } from '../lib/focus/nfe-payload.ts';

test('cadastro misto orienta cada modelo escolhido e permite aguardar o escritório', () => {
  assert.ok(validDocuments(['nfe', 'nfse', 'mdfe']));
  for (const value of [null, ['nfe', 'nfe'], ['toString'], 'nfse']) assert.equal(validDocuments(value), false);
  assert.ok(validDocuments([]));
  assert.equal(setupSteps({tax_regime:'a_confirmar', fiscal_documents:[]}).length, 2);
  const steps = setupSteps({tax_regime:'lucro_real', fiscal_documents:['nfse','mdfe']}).join(' ');
  assert.match(steps,/município/);
  assert.match(steps,/Transporte/);
  assert.doesNotMatch(steps,/NF-e de mercadorias em teste/);
});

test('teste de NF-e só é oferecido ao regime e documento suportados', () => {
  for (const regime of Object.keys(regimes)) {
    assert.equal(supportsNfe({tax_regime:regime, fiscal_documents:['nfe','nfse']}), regime === 'simples_nacional');
  }
  assert.equal(supportsNfe({tax_regime:'simples_nacional', fiscal_documents:['nfse']}), false);
  assert.equal(supportsNfe(null),false);
});

test('credencial de homologação é específica do estabelecimento e falha fechada em configuração inválida', () => {
  const id = 'aaaaaaaa-0000-4000-8000-000000000001', other = 'bbbbbbbb-0000-4000-8000-000000000002';
  const key = 'JVG_FOCUS_HOMOLOG_' + id.replaceAll('-', '').toUpperCase();
  const env = { [key]: JSON.stringify({cnpj:'12345678000195',token:'teste-a'}), JVG_FOCUS_PILOT_COMPANY_ID:other, JVG_FOCUS_HOMOLOGACAO_TOKEN:'teste-b' };
  const read = name => env[name] || '';
  assert.deepEqual(companyCredential(id,read),{cnpj:'12345678000195',token:'teste-a'});
  assert.deepEqual(companyCredential(other,read),{cnpj:null,token:'teste-b'});
  assert.equal(companyCredential('cccccccc-0000-4000-8000-000000000003',read),null);
  env[key] = '{}';
  env.JVG_FOCUS_PILOT_COMPANY_ID = id;
  assert.equal(companyCredential(id,read),null);
});

test('rascunho antigo não permite novo envio após alteração do regime ou CNPJ', () => {
  const company = {tax_regime:'mei', fiscal_documents:['nfe'], cnpj:'12345678000195'};
  const payload = {issuer:{cnpj:company.cnpj, taxRegime:'simples_nacional'}};
  assert.match(emissionBlockers(company,payload).join(' '),/CRT 1/);
  assert.match(emissionBlockers({...company,tax_regime:'simples_nacional',cnpj:'00000000000000'},payload).join(' '),/novo documento/);
});
