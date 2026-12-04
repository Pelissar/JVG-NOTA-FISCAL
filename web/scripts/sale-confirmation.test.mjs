import assert from 'node:assert/strict';
import test from 'node:test';
import { submitSale, validSaleItem } from '../public/erp/sale-confirmation.mjs';
import { saleRejection } from '../lib/sale-rejection.ts';

const saleId = '2f6310ee-4630-437c-8d65-5bc4693827af';
const payload = { customerId: null, items: [{ productId: saleId, quantity: 2, unitPrice: 3 }], notes: '' };

test('somente uma confirmação válida com a referência da venda libera uma nova venda', async () => {
  let sends = 0;
  const result = await submitSale(payload, async (url, options) => {
    sends++;
    assert.equal(url, '/api/sales');
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), payload);
    return Response.json({ ok:true, saleId }, {status:201});
  });
  assert.deepEqual(result, {state:'confirmed', saleId});
  assert.equal(sends, 1);
});

test('confirmação perdida, incompleta ou inválida exige conferência sem repetir o POST', async () => {
  for (const response of [null, new Response('<html>'), Response.json({ok:true},{status:201}),
    Response.json({ok:false,saleId},{status:201}), Response.json({ok:true,saleId:'inválido'},{status:201}),
    Response.json({error:'Falha desconhecida'},{status:422}), Response.json({outcome:'not_recorded'},{status:502})]) {
    let attempts = 0;
    const result = await submitSale(payload, async () => {
      attempts++;
      if (!response) throw new TypeError('Rede indisponível');
      return response;
    });
    assert.equal(attempts, 1);
    assert.equal(result.state, 'uncertain');
  }
});

test('recusa explícita por estoque ou validação preserva a edição da venda', async () => {
  for (const status of [400, 422]) {
    const error = 'Revise a quantidade.';
    const result = await submitSale(payload, () => Response.json({outcome:'not_recorded',error},{status}));
    assert.deepEqual(result, {state:'editing', message:error});
  }
});

test('sessão vencida e falta de permissão desabilitam a confirmação', async () => {
  assert.equal((await submitSale(payload, () => new Response(null,{status:401}))).state,'signed-out');
  assert.equal((await submitSale(payload, () => Response.json({error:'Sem permissão'},{status:403}))).state,'unavailable');
});

test('somente mensagens de negócio reconhecidas da transação são apresentadas', () => {
  const shortage = {code:'P0001',message:'Estoque insuficiente para Café'};
  assert.equal(saleRejection(shortage),'Estoque insuficiente para Café. Revise a quantidade.');
  assert.equal(saleRejection({code:'P0001', message:'Servico indisponivel'}),'Um serviço está indisponível. Revise os itens da venda.');
  assert.equal(saleRejection({...shortage,code:'08006'}),undefined);
  assert.equal(saleRejection({code:'P0001',message:'Mensagem interna inesperada'}),undefined);
});

test('preços válidos em centavos e quantidades fracionadas respeitam a precisão do formulário', () => {
  assert.equal(validSaleItem({unitPrice:750000000.07,quantity:0.001}),true);
  for (const [unitPrice,quantity] of [[0.001,1],[1,0.0001],[1,0],[NaN,2],[1,1000000]]) {
    assert.equal(validSaleItem({unitPrice,quantity}),false);
  }
});
