import { fiscalRequest } from './fiscal-request.mjs';
import { previewRatesText, profileFacts, profilePayload, reviewLabel } from './profile-fields.mjs';

const byId = id => document.getElementById(id);
const form = byId('profileForm');
const list = byId('records');
const endpoint = '/api/fiscal/tax-profiles';
let editable = false;
let loading = false;
let saving = false;
let outcome = 'ready';
let checkedAfterSubmit = false;

function show(text, kind = 'info') {
  byId('status').textContent = text;
  byId('status').className = 'notice ' + kind;
}

function controls() {
  byId('profileFields').disabled = !editable || saving || loading || outcome === 'unconfirmed';
  byId('refresh').disabled = saving || loading;
  byId('resume').hidden = outcome !== 'unconfirmed' || !checkedAfterSubmit || !editable || loading;
  byId('save').textContent = saving ? 'Salvando…' : 'Salvar perfil';
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function render(records) {
  const fragment = document.createDocumentFragment();
  for (const record of records) {
    const row = document.createElement('article');
    row.className = 'profile-row';
    const heading = document.createElement('div');
    heading.className = 'heading-row';
    const tag = element('span', reviewLabel(record.review_status));
    tag.className = 'review-tag';
    tag.dataset.status = record.review_status || '';
    heading.append(element('h3', record.name), tag);
    row.append(heading);
    const rules = record.rules || {};
    const facts = profileFacts(rules);
    if (facts.length) {
      const details = document.createElement('dl');
      for (const [title, value] of facts) {
        const pair = document.createElement('div');
        pair.append(element('dt', title), element('dd', value));
        details.append(pair);
      }
      row.append(details);
    }
    const rates = previewRatesText(rules.previewRates || {});
    if (rates) {
      const summary = element('p', 'Alíquotas estimadas · ' + rates);
      summary.className = 'hint';
      row.append(summary);
    }
    fragment.append(row);
  }
  list.replaceChildren(fragment);
}

async function refresh() {
  if (loading || saving) return;
  loading = true;
  controls();
  byId('listStatus').textContent = 'Atualizando perfis…';
  try {
    const result = await fiscalRequest(endpoint);
    if (!Array.isArray(result.records) || typeof result.editable !== 'boolean') throw new Error('Lista incompleta.');
    render(result.records);
    editable = result.editable;
    checkedAfterSubmit = outcome === 'unconfirmed';
    const count = result.records.length;
    byId('listStatus').textContent = (count === 0 ? 'Nenhum perfil cadastrado.' :
      count === 1 ? '1 perfil na lista.' : count + ' perfis na lista.') + (editable ? '' : ' Acesso somente para consulta.');
    if (outcome === 'unconfirmed') show('Confira se o perfil aparece na lista antes de liberar um novo envio.');
    else if (outcome === 'saved') show('Perfil salvo como rascunho.', 'success');
    else show(result.supported === false ? 'Perfis de NF-e disponíveis para consulta. O cadastro de perfis requer NF-e e Simples Nacional (CRT 1) em Configurações.' : editable ? '' : 'Seu acesso permite apenas consultar os perfis da empresa.');
  } catch (error) {
    editable = false;
    checkedAfterSubmit = false;
    if ([401, 403, 409].includes(error.status)) list.replaceChildren();
    byId('listStatus').textContent = 'Falha ao atualizar. ' +
      (list.childElementCount ? 'Os perfis exibidos são da última consulta. ' : '') + error.message;
    if (outcome === 'saved') show('Perfil salvo como rascunho. Atualize a lista para consultá-lo.', 'success');
    else if (outcome === 'unconfirmed') show('Envio sem confirmação. Atualize a lista antes de tentar novamente.', 'error');
    else show('Atualize a lista para consultar suas permissões.', 'error');
  } finally {
    loading = false;
    controls();
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!editable || loading || saving || outcome === 'unconfirmed' || !form.reportValidity()) return;
  const payload = profilePayload(new FormData(form));
  if (payload.name.length < 3) {
    show('Informe um nome com pelo menos três caracteres.', 'error');
    form.elements.name.focus();
    return;
  }
  for (const input of form.querySelectorAll('[inputmode="decimal"]')) {
    if (Number(payload[input.name]) > 100) {
      show('A alíquota deve estar entre 0% e 100%.', 'error');
      input.focus();
      return;
    }
  }
  outcome = 'ready';
  saving = true;
  controls();
  show('Salvando perfil…');
  try {
    const result = await fiscalRequest(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    if (result.ok !== true || typeof result.id !== 'string' || !result.id.trim()) throw new Error('Confirmação ausente.');
    outcome = 'saved';
    form.reset();
  } catch (error) {
    if (error.status >= 400 && error.status < 500) {
      if ([401, 403, 409].includes(error.status)) editable = false;
      show(error.message, 'error');
    } else {
      outcome = 'unconfirmed';
      checkedAfterSubmit = false;
      show('O servidor não confirmou o envio. Atualize a lista para verificar se o perfil foi cadastrado.', 'error');
    }
  } finally {
    saving = false;
    controls();
  }
  if (outcome === 'saved') await refresh();
});

byId('resume').addEventListener('click', () => {
  if (!checkedAfterSubmit || !editable || loading) return;
  outcome = 'ready';
  checkedAfterSubmit = false;
  controls();
  show('Formulário liberado para edição.');
  form.elements.name.focus();
});
byId('refresh').addEventListener('click', refresh);
refresh();

async function loadCfopOptions() {
  try {
    const result = await fiscalRequest('/api/fiscal/cfop');
    const options = document.createDocumentFragment();
    for (const record of result.records) {
      const option = document.createElement('option');
      option.value = record.code;
      option.label = record.customLabel || record.title;
      options.append(option);
    }
    byId('cfopOptions').replaceChildren(options);
  } catch {
    // O CFOP também pode ser digitado diretamente quando a sugestão está indisponível.
  }
}
loadCfopOptions();
