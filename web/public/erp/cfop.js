import { filterCfops } from './catalog-search.mjs';
import { fiscalRequest } from './fiscal-request.mjs';

const byId = id => document.getElementById(id);
const list = byId('list');
const dialog = byId('detail');
const label = byId('customLabel');
const pageSize = 30;
let records = [];
let matches = [];
let page = 0;
let selected = null;
let editable = false;
let available = false;
let saving = false;

function message(target, text, kind = 'info') {
  target.className = 'notice ' + kind;
  target.textContent = text;
}

function span(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function dateText(iso) {
  return iso.split('-').reverse().join('/');
}

function render() {
  const pages = Math.ceil(matches.length / pageSize);
  page = Math.max(0, Math.min(page, pages - 1));
  const offset = page * pageSize;
  const rows = matches.slice(offset, offset + pageSize);
  const fragment = document.createDocumentFragment();
  for (const record of rows) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cfop-row';
    button.dataset.code = record.code;
    button.setAttribute('aria-haspopup', 'dialog');
    const title = document.createElement('span');
    title.append(span('strong', '', record.customLabel || record.title));
    if (record.customLabel) title.append(span('small', '', record.title));
    const arrow = span('span', 'row-arrow', '›');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(span('span', 'code', record.code), title, arrow);
    button.addEventListener('click', () => showDetails(record));
    fragment.append(button);
  }
  list.replaceChildren(fragment);
  byId('matches').textContent = rows.length
    ? 'Exibindo ' + (offset + 1) + ' a ' + (offset + rows.length) + ' de ' + matches.length +
      (matches.length === 1 ? ' operação.' : ' operações.')
    : 'Nenhuma operação encontrada.';
  byId('pagination').hidden = pages <= 1;
  byId('pageInfo').textContent = 'Página ' + (page + 1) + ' de ' + pages;
  byId('previous').disabled = page === 0;
  byId('next').disabled = page + 1 >= pages;
}

function filter(resetPage = true) {
  const query = byId('search').value;
  const group = byId('group').value;
  matches = filterCfops(records, query, group);
  if (resetPage) page = 0;
  byId('clear').disabled = !query && group === 'all';
  render();
}

function syncEditor() {
  label.disabled = !editable || saving;
  byId('aliasActions').hidden = !editable;
  byId('saveAlias').disabled = saving;
  byId('restore').disabled = saving || !selected?.customLabel;
  byId('close').disabled = saving;
  byId('access').textContent = !available ? 'A consulta de apelidos está temporariamente indisponível.' :
    editable ? 'O apelido identifica esta operação nos cadastros da empresa.' : 'Seu acesso permite apenas consultar os apelidos.';
}

function showDetails(record) {
  selected = record;
  byId('detailCode').textContent = 'CFOP ' + record.code;
  byId('officialTitle').textContent = record.title;
  byId('description').textContent = record.description;
  byId('validity').textContent = 'Vigência desde ' + dateText(record.validFrom) +
    (record.validUntil ? ' até ' + dateText(record.validUntil) : '') + '.';
  label.value = record.customLabel || '';
  byId('aliasStatus').textContent = '';
  byId('officialNote').open = false;
  syncEditor();
  dialog.showModal();
  dialog.scrollTop = 0;
}

async function changeAlias(remove) {
  if (!selected || !editable || saving) return;
  const record = selected;
  const customLabel = label.value.trim().replace(/\s+/g, ' ');
  const status = byId('aliasStatus');
  if (!remove && customLabel.length < 2) {
    message(status, 'Informe pelo menos dois caracteres para o apelido.', 'error');
    label.focus();
    return;
  }
  saving = true;
  syncEditor();
  message(status, remove ? 'Removendo apelido…' : 'Salvando apelido…');
  try {
    const result = remove
      ? await fiscalRequest('/api/fiscal/cfop?code=' + encodeURIComponent(record.code), { method: 'DELETE' })
      : await fiscalRequest('/api/fiscal/cfop', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: record.code, customLabel }),
      });
    if (result.ok !== true || result.code !== record.code || (!remove && result.customLabel !== customLabel)) {
      throw new Error('Confirmação do código ou do apelido ausente.');
    }
    record.customLabel = remove ? null : result.customLabel;
    label.value = record.customLabel || '';
    filter(false);
    message(status, remove ? 'Apelido removido.' : 'Apelido salvo.', 'success');
  } catch (error) {
    if (error.status === 403) editable = false;
    message(status, 'Não foi possível confirmar a alteração. ' + error.message, 'error');
  } finally {
    saving = false;
    syncEditor();
    if (!dialog.contains(document.activeElement) || document.activeElement === dialog) byId('close').focus();
  }
}

async function load() {
  byId('retry').hidden = true;
  list.inert = true;
  byId('filters').disabled = true;
  message(byId('notice'), 'Carregando catálogo fiscal…');
  try {
    const result = await fiscalRequest('/api/fiscal/cfop');
    if (!Array.isArray(result.records) || !result.metadata?.publishedOn ||
        typeof result.customizable !== 'boolean' || typeof result.customizationAvailable !== 'boolean') {
      throw new Error('O catálogo recebido está incompleto.');
    }
    records = result.records;
    available = result.customizationAvailable;
    editable = available && result.customizable;
    byId('total').textContent = records.length + ' códigos';
    byId('sourceInfo').textContent = result.metadata.document + ' · ' + dateText(result.metadata.publishedOn) +
      '. Confirme o enquadramento da operação com seu contador.';
    filter();
    const hint = !available ? 'Catálogo oficial disponível. Os apelidos da empresa estão temporariamente indisponíveis.' :
      !editable ? 'Seu acesso permite consultar a tabela e os apelidos da empresa.' : '';
    message(byId('notice'), hint);
    byId('retry').hidden = available;
  } catch (error) {
    message(byId('notice'), 'Falha ao carregar o catálogo. ' + error.message, 'error');
    byId('retry').hidden = false;
  } finally {
    list.inert = false;
    byId('filters').disabled = records.length === 0;
  }
}

byId('search').addEventListener('input', () => filter());
byId('group').addEventListener('change', () => filter());
byId('clear').addEventListener('click', () => {
  byId('search').value = '';
  byId('group').value = 'all';
  filter();
  byId('search').focus();
});
function turnPage(step) {
  page += step;
  render();
  list.querySelector('button')?.focus();
}
byId('previous').addEventListener('click', () => turnPage(-1));
byId('next').addEventListener('click', () => turnPage(1));
byId('aliasForm').addEventListener('submit', event => {
  event.preventDefault();
  changeAlias(false);
});
byId('restore').addEventListener('click', () => changeAlias(true));
byId('close').addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
dialog.addEventListener('close', () => {
  const trigger = list.querySelector('[data-code="' + selected.code + '"]');
  (trigger || byId('search')).focus();
  selected = null;
});
byId('retry').addEventListener('click', load);
load();
