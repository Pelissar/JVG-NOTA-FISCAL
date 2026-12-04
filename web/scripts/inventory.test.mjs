import assert from 'node:assert/strict';
import test from 'node:test';
import { readInventory } from '../lib/inventory.ts';

test('o saldo inclui páginas antigas e movimentos que têm a mesma data', async () => {
  const at = '2026-10-01T10:00:00+00:00';
  const rows = [
    { id: 'b', product_id: 'produto', quantity_delta: -0.1, created_at: at },
    { id: 'a', product_id: 'produto', quantity_delta: 0.3, created_at: at },
  ];
  const queries = [];
  const inventory = await readInventory(async query => {
    queries.push(query);
    return rows.slice(queries.length - 1, queries.length);
  });
  assert.equal(inventory.quantities.get('produto') / 10000, 0.2);
  assert.equal(inventory.movements.length, 2);
  assert.equal(queries.length, 3);
  assert.ok(queries[1].endsWith('id.lt.b))'));
  assert.ok(queries[2].includes('created_at.eq.' + encodeURIComponent(at) + ',id.lt.a'));
});
