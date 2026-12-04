import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const api = read('../app/api/sales/route.ts');
const sql = read('../../supabase/migrations/20261109_jvg_confirm_sale.sql');
const page = read('../public/erp/sales.html');
const client = read('../public/erp/sales.js');
const submitModule = read('../public/erp/sale-confirmation.mjs');
const navigation = read('../public/erp/index.html');

test('vendas exigem usuário autenticado e escopo da empresa', () => {
  assert.match(api, /getJvgUser\(\)/);
  assert.match(api, /getSiteAccount\(user\)/);
  assert.match(api, /account\.role === "viewer"/);
  assert.match(api, /isSameOrigin\(request\)/);
  assert.match(api, /p_tenant_id: account\.tenant_id/);
  assert.match(api, /p_company_id: account\.company_id/);
});

test('vendas são confirmadas somente pela transação do banco', () => {
  assert.match(api, /\/rest\/v1\/rpc\/jvg_confirm_sale/);
  assert.doesNotMatch(api, /\/rest\/v1\/jvg_inventory_movements.*method:\s*"POST"/);
  assert.match(sql, /for update/i);
  assert.match(sql, /Estoque insuficiente/i);
  assert.match(sql, /current_user <> 'service_role'/);
  assert.match(sql, /revoke all on function public\.jvg_confirm_sale/);
});

test('interface usa somente APIs reais e apresenta histórico', () => {
  assert.match(page, /id="saleForm"/);
  assert.match(navigation, /href="\/erp\/sales\.html"/);
  assert.match(client, /request\('\/api\/records'\)/);
  assert.match(client, /request\('\/api\/sales'/);
  assert.doesNotMatch(client + submitModule, /localStorage|dados fictícios|vendas demonstrativas/i);
});

test('o formulário e a API limitam cada venda a cem itens', () => {
  assert.match(client, /items\.length > 100/);
  assert.match(client, /children\.length >= 100/);
  assert.match(api, /value\.length > 100/);
});
