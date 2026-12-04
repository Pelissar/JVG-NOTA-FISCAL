import assert from 'node:assert/strict';
import test from 'node:test';
import { confirmedCancellation, focusStatus } from '../lib/focus/nfe-result.ts';
import { decimalAmount, saleLineCents } from '../public/erp/sale-total.mjs';

test('o total de venda soma linhas já arredondadas pelo critério da transação', () => {
  assert.equal(decimalAmount(saleLineCents(0.5, 0.01) * 2n), '0.02');
  assert.equal(decimalAmount(saleLineCents(1.005, 1)), '1.01');
  assert.equal(decimalAmount(saleLineCents(999999, 999999999)), '999998999000001.00');
});

test('registra cancelamento somente quando a Focus confirma a operação', () => {
  assert.equal(confirmedCancellation(200, 'cancelado'), true);
  for (const body of ['erro_cancelamento', 'autorizado', undefined]) {
    assert.equal(confirmedCancellation(200, body), false);
  }
  assert.equal(confirmedCancellation(503, 'cancelado'), false);
});

test('falhas de consulta ou indisponibilidade não rejeitam uma NF-e', () => {
  assert.equal(focusStatus(202, 'processando_autorizacao', true), 'processing');
  assert.equal(focusStatus(200, 'autorizado', false), 'authorized');
  assert.equal(focusStatus(200, 'denegado', false), 'denied');
  assert.equal(focusStatus(422, undefined, true), 'rejected');
  for (const code of [401, 403, 429, 500, 503]) assert.equal(focusStatus(code, undefined, true), null);
  assert.equal(focusStatus(200, undefined, false), null);
  assert.equal(focusStatus(422, undefined, false), null);
});
