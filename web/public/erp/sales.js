import { saleLineCents, decimalAmount } from './sale-total.mjs';
import { submitSale, validSaleItem } from './sale-confirmation.mjs';

const $ = id => document.getElementById(id);
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const unitPriceFormat = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 4 });
const quantityFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 });
const dates = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const labels = { confirmed: 'Confirmada', draft: 'Rascunho', cancelled: 'Cancelada', invoiced: 'Faturada' };
let phase = 'loading';
let catalog = new Map();
let sales = [];
let visibleLimit = 12;
let confirmedId = '';
let detailRequest = 0;
let historyRequest = 0;

function node(tag, value, className) {
  const el = document.createElement(tag);
  if (value != null) el.textContent = value;
  if (className) el.className = className;
  return el;
}
function notice(message, kind = '') {
  $('notice').textContent = message;
  $('notice').className = ('notice ' + kind).trim();
}
async function request(url) {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(20000) });
  if (response.status === 401) window.location.replace('/login');
  const data = await response.json().catch(() => { throw new Error('O servidor retornou uma resposta inválida. Tente atualizar novamente.'); });
  if (!response.ok) throw new Error(data?.error || 'Não foi possível concluir a consulta.');
  return data;
}
function readLine(row) {
  const selected = catalog.get(row.querySelector('.item').value);
  const price = row.querySelector('.price').value;
  return {
    productId: selected?.kind === 'product' ? selected.id : null,
    serviceId: selected?.kind === 'service' ? selected.id : null,
    quantity: Number(row.querySelector('.quantity').value),
    unitPrice: price === '' ? NaN : Number(price),
  };
}
function recalculate() {
  const lines = Array.from($('items').children, readLine);
  const total = lines.reduce((sum, line) => sum + saleLineCents(line.quantity, line.unitPrice), 0n);
  $('total').textContent = currency.format(decimalAmount(total));
  $('saleFields').disabled = phase !== 'editing';
  $('addItem').disabled = phase !== 'editing' || lines.length >= 100;
  $('submit').disabled = phase !== 'editing' || !lines.length ||
    lines.some(line => !(line.productId || line.serviceId) || !validSaleItem(line));
  $('submit').textContent = phase === 'submitting' ? 'Confirmando…' : 'Confirmar venda';
  $('saleFormTitle').textContent = phase === 'confirmed' ? 'Venda confirmada' : phase === 'uncertain' ? 'Venda a conferir' : 'Nova venda';
  $('newSale').hidden = phase !== 'confirmed';
  $('viewConfirmed').hidden = phase !== 'confirmed';
}
function addItem() {
  if (phase !== 'editing' || $('items').children.length >= 100) return;
  const row = $('saleLineTemplate').content.firstElementChild.cloneNode(true);
  const select = row.querySelector('.item');
  for (const [key, item] of catalog) {
    const kind = item.kind === 'product' ? 'Produto' : 'Serviço';
    select.add(new Option(kind+' · '+item.name+' — '+currency.format(item.price), key));
  }
  select.addEventListener('change', () => {
    const item = catalog.get(select.value);
    row.querySelector('.price').value = item ? Number(item.price).toFixed(2) : '';
    recalculate();
  });
  row.querySelector('.remove').addEventListener('click', () => { row.remove(); recalculate(); });
  row.addEventListener('input', recalculate);
  $('items').append(row);
  recalculate();
}

async function startSale() {
  phase = 'loading';
  confirmedId = '';
  $('customer').replaceChildren(new Option('Consumidor não identificado', ''));
  $('items').replaceChildren();
  $('notes').value = '';
  recalculate();
  notice('Carregando clientes, produtos e serviços…');
  $('retryCatalog').hidden = true;
  try {
    const data = await request('/api/records');
    if (![data.products, data.services, data.clients].every(Array.isArray)) throw new Error();
    catalog = new Map();
    for (const [kind, rows] of [['product',data.products], ['service',data.services]]) {
      for (const record of rows.filter(item => item.active)) catalog.set(kind+':'+record.id, { ...record, kind });
    }
    for (const client of data.clients.filter(item => item.active)) $('customer').add(new Option(client.name, client.id));
    phase = data.canWrite === true && catalog.size ? 'editing' : 'unavailable';
    if (phase === 'editing') addItem();
    notice(!data.canWrite ? 'Seu perfil permite consultar as vendas.' : !catalog.size ?
      'Cadastre um produto ou serviço ativo para registrar uma venda.' : 'Selecione os itens e confira o total antes de confirmar.');
  } catch {
    phase = 'unavailable';
    notice('O catálogo está indisponível. Você pode consultar o histórico enquanto isso.', 'error');
    $('retryCatalog').hidden = false;
  } finally {
    recalculate();
  }
}

function customerName(sale) {
  return sale.customer?.display_name || (sale.customer_id ? 'Cliente cadastrado' : 'Consumidor não identificado');
}
function saleDate(value) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? dates.format(timestamp) : 'Data indisponível';
}
function normalize(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
}
function renderHistory() {
  const term = normalize($('saleSearch').value.trim());
  const filtered = sales.filter(sale => normalize(customerName(sale)+' '+sale.id).includes(term));
  const list = $('sales');
  list.replaceChildren();
  for (const sale of filtered.slice(0,visibleLimit)) {
    const button = node('button', null, 'sale-entry');
    button.type = 'button';
    const left = node('span', null, 'sale-entry-main');
    left.append(node('strong',customerName(sale)),node('small',saleDate(sale.created_at)+' · #'+sale.id.slice(0,8)));
    const right = node('span',null,'sale-entry-amount');
    right.append(node('b',currency.format(sale.total)),node('small',labels[sale.status] || sale.status,'sale-state'));
    button.append(left,right);
    button.addEventListener('click',()=>openSale(sale.id));
    list.append(button);
  }
  if (!filtered.length) list.textContent = term ? 'Nenhuma venda corresponde à busca.' : 'Nenhuma venda registrada.';
  $('moreSales').hidden = filtered.length <= visibleLimit;
}
async function loadHistory() {
  const version = ++historyRequest;
  $('refreshSales').disabled = true;
  $('historyStatus').textContent = 'Atualizando histórico…';
  try {
    const data = await request('/api/sales');
    if (version !== historyRequest) return;
    if (!Array.isArray(data.sales) || data.sales.some(sale => typeof sale?.id !== 'string')) throw new Error();
    sales = data.sales;
    $('historyStatus').textContent = '';
    $('saleSearch').disabled = false;
    renderHistory();
  } catch {
    if (version !== historyRequest) return;
    $('historyStatus').textContent = sales.length ? 'Falha ao atualizar. A lista mostra a última consulta.' : 'Histórico indisponível. Tente atualizar novamente.';
    if (!sales.length) { $('sales').replaceChildren(); $('saleSearch').disabled = true; $('moreSales').hidden = true; }
  } finally {
    if (version === historyRequest) $('refreshSales').disabled = false;
  }
}
async function openSale(id) {
  const version = ++detailRequest;
  const dialog = $('saleDetails');
  if (!dialog.open) dialog.showModal();
  const body = $('saleDetailBody');
  body.textContent = 'Carregando venda…';
  try {
    const { sale } = await request('/api/sales?id='+encodeURIComponent(id));
    if (version !== detailRequest || !dialog.open) return;
    if (sale?.id !== id || !Array.isArray(sale.items)) throw new Error('Detalhes da venda indisponíveis.');
    const summary = node('dl',null,'sale-facts');
    for (const [label,value] of [['Cliente',customerName(sale)], ['Data',saleDate(sale.created_at)],
      ['Situação',labels[sale.status] || sale.status], ['Referência',sale.id]]) {
      summary.append(node('dt', label),node('dd',value));
    }
    const lines = node('ul',null,'sale-lines');
    for (const item of sale.items) {
      const line = node('li');
      const description = node('span');
      description.append(node('strong',item.description_snapshot),node('small',
        quantityFormat.format(item.quantity)+' '+item.unit_snapshot+' × '+unitPriceFormat.format(item.unit_price)));
      line.append(description,node('b',currency.format(item.line_total)));
      lines.append(line);
    }
    const amounts = node('dl',null,'sale-facts sale-totals');
    if (Number(sale.discount_total) > 0) amounts.append(node('dt','Subtotal'),node('dd',currency.format(sale.subtotal)),
      node('dt','Desconto'),node('dd',currency.format(sale.discount_total)));
    amounts.append(node('dt','Total da venda'),node('dd',currency.format(sale.total)));
    body.replaceChildren(summary,node('h3','Itens da venda'),lines,amounts);
    if (!sale.items.length) lines.after(node('p','Nenhum item registrado.'));
    if (sale.notes) body.append(node('h3','Observações'),node('p',sale.notes,'sale-notes'));
  } catch (error) {
    if (version !== detailRequest || !dialog.open) return;
    const retry = node('button','Tentar novamente','secondary');
    retry.type = 'button';
    retry.addEventListener('click',()=>openSale(id));
    const message = error.name === 'TimeoutError' || error instanceof TypeError ? 'Não foi possível consultar a venda. Verifique sua conexão.' : error.message;
    body.replaceChildren(node('p',message || 'Detalhes indisponíveis.'),retry);
  }
}

$('saleForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (phase !== 'editing' || $('submit').disabled || !$('saleForm').reportValidity()) return;
  const items = Array.from($('items').children, readLine);
  if (!items.length || items.length > 100 || items.some(item => !validSaleItem(item) || !(item.productId || item.serviceId))) return;
  phase = 'submitting';
  recalculate();
  notice('Aguardando confirmação da venda…');
  const result = await submitSale({ customerId: $('customer').value || null, items, notes: $('notes').value });
  phase = result.state;
  if (phase === 'signed-out') { window.location.replace('/login'); return; }
  if (phase === 'confirmed') {
    confirmedId = result.saleId;
    notice('Venda confirmada: '+confirmedId+'.');
  } else notice(result.message, 'error');
  recalculate();
  if (phase === 'uncertain' || phase === 'confirmed') await loadHistory();
});

$('addItem').addEventListener('click',addItem);
$('newSale').addEventListener('click',startSale);
$('retryCatalog').addEventListener('click',startSale);
$('viewConfirmed').addEventListener('click',()=>openSale(confirmedId));
$('refreshSales').addEventListener('click',loadHistory);
$('saleSearch').addEventListener('input',()=>{ visibleLimit=12; renderHistory(); });
$('moreSales').addEventListener('click',()=>{ visibleLimit+=12; renderHistory(); });
$('closeSale').addEventListener('click',()=>$('saleDetails').close());
startSale();
loadHistory();
const initialId = new URLSearchParams(window.location.search).get('id');
if (initialId) openSale(initialId);
