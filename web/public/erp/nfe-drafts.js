(function () {
  'use strict';

  var state = { products: [], clients: [], drafts: [], ready: false };
  var pendingFocus = new Set();
  var inspection = 0;
  var status = document.getElementById('status');
  var form = document.getElementById('draftForm');
  var items = document.getElementById('items');
  var saveButton = document.getElementById('saveButton');
  var money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  function report(message, kind) {
    status.textContent = message;
    status.className = 'notice' + (kind ? ' ' + kind : '');
  }

  async function api(endpoint, options) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, endpoint === '/api/fiscal/nfe-transmit' ? 30000 : 15000);
    try {
      var response = await fetch(endpoint, Object.assign({
        credentials: 'same-origin', cache: 'no-store',
      }, options || {}, { signal: controller.signal }));
      var data = await response.json().catch(function () { return {}; });
      if (response.status === 401) {
        window.location.replace('/login');
        throw new Error('Faça login novamente.');
      }
      if (!response.ok || data.ok === false) {
        var reason = Array.isArray(data.blockers) ? data.blockers.join(' · ') : '';
        throw new Error(data.error || reason || data.message || 'Não foi possível concluir a operação.');
      }
      return data;
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('O servidor demorou a responder. Confira o histórico antes de repetir a operação.');
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  function option(value, text) {
    var el = document.createElement('option');
    el.value = value;
    el.textContent = text;
    return el;
  }

  function fillRecipients() {
    var select = document.getElementById('recipientId');
    select.replaceChildren(option('', 'Selecione um destinatário'));
    state.clients.filter(function (c) { return c.active && c.type !== 'EXT'; }).forEach(function (client) {
      select.append(option(client.id, client.name + (client.document ? ' · ' + client.document : '')));
    });
  }

  function addItem() {
    if (items.children.length >= 20) {
      report('Limite de 20 produtos por rascunho.', 'error');
      return;
    }
    var row = document.createElement('div');
    row.className = 'item-row';
    row.innerHTML =
      '<label class="field product-field"><span>Produto *</span><select class="product" required></select></label>' +
      '<label class="field"><span>Qtd. *</span><input class="quantity" type="number" min="0.001" max="100000" step="0.001" value="1" required></label>' +
      '<label class="field"><span>Preço (R$) *</span><input class="price" type="number" min="0" max="999999.99" step="0.01" required></label>' +
      '<label class="field"><span>CFOP</span><input class="cfop" maxlength="4" inputmode="numeric" list="cfopOptions" placeholder="Ex.: 5102"></label>' +
      '<label class="field"><span>CSOSN</span><input class="csosn" maxlength="3" inputmode="numeric" placeholder="Ex.: 102"></label>' +
      '<button type="button" class="remove-item" aria-label="Remover este produto" title="Remover produto">Remover</button>';
    var select = row.querySelector('.product');
    select.append(option('', 'Selecione'));
    state.products.filter(function (p) { return p.active; }).forEach(function (p) {
      select.append(option(p.id, p.name + ' · ' + p.sku));
    });
    select.addEventListener('change', function () {
      var product = state.products.find(function (p) { return p.id === select.value; });
      row.querySelector('.price').value = product ? Number(product.price || 0).toFixed(2) : '';
      row.querySelector('.cfop').value = product ? product.defaultCfop || '' : '';
      updateTotal();
    });
    row.querySelector('.remove-item').addEventListener('click', function () {
      if (items.children.length > 1) row.remove();
      else report('Mantenha pelo menos um produto no rascunho.', 'error');
      updateTotal();
    });
    row.querySelectorAll('input').forEach(function (input) { input.addEventListener('input', updateTotal); });
    items.append(row);
    updateTotal();
  }

  function readItems() {
    return Array.from(items.querySelectorAll('.item-row')).map(function (row) {
      return {
        productId: row.querySelector('.product').value,
        quantity: row.querySelector('.quantity').value,
        unitPrice: row.querySelector('.price').value,
        cfop: row.querySelector('.cfop').value.trim(),
        csosn: row.querySelector('.csosn').value.trim(),
      };
    });
  }

  function updateTotal() {
    var cents = readItems().reduce(function (sum, item) {
      var quantity = Number(item.quantity), price = Number(item.unitPrice);
      return sum + (Number.isFinite(quantity) && Number.isFinite(price) && quantity > 0 && price >= 0 ?
        Math.round(Math.round(quantity * 1000) * Math.round(price * 100) / 1000) : 0);
    }, 0);
    document.getElementById('total').textContent = money.format(cents / 100);
  }

  function renderHistory() {
    var target = document.getElementById('history');
    target.replaceChildren();
    if (!state.drafts.length) {
      var empty = document.createElement('p');
      empty.textContent = 'Nenhuma nota salva para esta empresa.';
      target.append(empty);
      return;
    }
    state.drafts.forEach(function (draft) {
      var row = document.createElement('div');
      row.className = 'history-row';
      var name = document.createElement('strong');
      name.textContent = draft.recipientName;
      var date = document.createElement('small');
      date.textContent = draft.itemsCount + (draft.itemsCount === 1 ? ' produto · ' : ' produtos · ') + new Date(draft.createdAt).toLocaleString('pt-BR');
      var foot = document.createElement('div');
      var price = document.createElement('b');
      price.textContent = money.format(draft.totalCents / 100);
      var badge = document.createElement('span');
      badge.dataset.status = draft.status;
      badge.textContent = statusLabel(draft.status);
      foot.append(price, badge);
      const preview = document.createElement('small');
      preview.textContent = draft.previewTotalCents ? 'Estimativa aritmética de tributos: ' + money.format(draft.previewTotalCents / 100) + ' · não válida para emissão' : 'Sem estimativa de tributos';
      var inspect = document.createElement('button');
      inspect.type = 'button';
      inspect.className = 'draft-inspect';
      inspect.textContent = 'Ver pendências e detalhes';
      inspect.addEventListener('click', function () { inspectDraft(draft.id); });
      row.append(name, date, foot, preview, inspect);
      target.append(row);
    });
  }

  function statusLabel(status) {
    return {
      draft: 'Em digitação',
      processing: 'Na SEFAZ',
      authorized: 'Autorizada',
      rejected: 'Rejeitada',
      cancelled: 'Cancelada',
      denied: 'Denegada',
    }[status] || 'Em digitação';
  }

  function appendLine(parent, tag, value) {
    var node = document.createElement(tag);
    node.textContent = value;
    parent.append(node);
  }

  function actionButton(label, onClick) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'draft-inspect';
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }

  async function runFocus(id, action, extra) {
    if (pendingFocus.has(id)) return;
    if (action === 'cancel' && (!extra || extra.justificativa.trim().length < 15)) {
      report('Informe uma justificativa de pelo menos 15 caracteres.', 'error');
      return;
    }
    pendingFocus.add(id);
    document.querySelectorAll('#draftDetails .draft-actions button').forEach(function (button) { button.disabled = true; });
    report(action === 'cancel' ? 'Solicitando cancelamento…' : action === 'transmit' ? 'Enviando NF-e de homologação…' : 'Consultando a Focus…');
    try {
      var result = await api('/api/fiscal/nfe-transmit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ id: id, action: action }, extra || {})),
      });
      report(result.message || 'Situação atualizada.');
    } catch (error) {
      report(error.message, 'error');
    } finally {
      pendingFocus.delete(id);
      if (document.getElementById('draftDetails').dataset.id === id) await inspectDraft(id);
      try { await refreshHistory(); } catch { document.getElementById('history').textContent = 'Histórico indisponível. Atualize a página para consultar.'; }
    }
  }

  async function inspectDraft(id) {
    var target = document.getElementById('draftDetails');
    var current = ++inspection;
    target.dataset.id = id;
    target.hidden = false;
    target.replaceChildren();
    appendLine(target, 'p', 'Buscando detalhes do rascunho...');
    try {
      var response = await api('/api/fiscal/nfe-drafts?id=' + encodeURIComponent(id));
      if (current !== inspection) return;
      var draft = response.draft;
      if (!draft || !draft.id) throw new Error('Resposta fiscal inesperada. Consulte o suporte.');
      target.replaceChildren();
      var recipient = draft.recipient || {};
      var labels = { draft: 'Em digitação', processing: 'Na SEFAZ', authorized: 'Autorizada', rejected: 'Rejeitada', cancelled: 'Cancelada', denied: 'Denegada' };
      appendLine(target, 'h3', (labels[draft.status] || 'NF-e') + ' · ' + (recipient.name || 'Destinatário'));
      if (draft.number) appendLine(target, 'p', 'Número ' + draft.number + (draft.series ? ' · série ' + draft.series : ''));
      appendLine(target, 'p', 'Natureza: ' + (draft.nature || 'não informada'));
      appendLine(target, 'p', 'Total comercial: ' + money.format(Number(draft.totalCents || 0) / 100));
      if (draft.accessKey) appendLine(target, 'p', 'Chave: ' + draft.accessKey);
      if (draft.sefazMessage) appendLine(target, 'p', 'SEFAZ: ' + draft.sefazMessage);
      appendLine(target, 'p', draft.transmissionNote || 'Homologação. Sem valor fiscal.');
      appendLine(target, 'p', 'Na homologação a SEFAZ recebe o nome de teste obrigatório. O cadastro real do cliente permanece no sistema.');
      var blockers = Array.isArray(draft.blockers) ? draft.blockers : [];
      appendLine(target, 'h4', 'O que impede a transmissão');
      if (blockers.length) {
        var blockList = document.createElement('ul');
        blockers.forEach(function (issue) { appendLine(blockList, 'li', String(issue)); });
        target.append(blockList);
      } else {
        appendLine(target, 'p', 'Nenhum bloqueio estrutural encontrado.');
      }
      var documentReview = draft.documentReview || {};
      if (Array.isArray(documentReview.checks)) {
        appendLine(target, 'h4', 'Checklist cadastral');
        var checkList = document.createElement('ul');
        documentReview.checks.forEach(function (check) {
          appendLine(checkList, 'li', (check.ok ? 'Ok: ' : 'Pendente: ') + check.label + ' — ' + check.detail);
        });
        target.append(checkList);
      }
      appendLine(target, 'h4', 'Itens');
      var itemList = document.createElement('ul');
      (Array.isArray(draft.items) ? draft.items : []).forEach(function (item, i) {
        appendLine(itemList, 'li', (i + 1) + '. ' + (item.description || 'Produto') +
          ' · CFOP ' + (item.cfop || 'pendente') + ' · CSOSN ' + (item.csosn || 'pendente') +
          ' · ' + money.format(Number(item.subtotalCents || 0) / 100));
      });
      target.append(itemList);
      if (typeof draft.danfeUrl === 'string' && draft.danfeUrl.indexOf('https://homologacao.focusnfe.com.br/') === 0) {
        var danfe = document.createElement('a');
        danfe.href = draft.danfeUrl;
        danfe.target = '_blank';
        danfe.rel = 'noopener noreferrer';
        danfe.className = 'draft-inspect';
        danfe.textContent = 'Abrir DANFE de homologação';
        target.append(danfe);
      }
      var actions = document.createElement('div');
      actions.className = 'draft-actions';
      if (draft.readyToTransmit) actions.append(actionButton('Transmitir em homologação', function () { runFocus(draft.id, 'transmit'); }));
      if (draft.transmissionEnabled && ['processing', 'authorized', 'rejected'].includes(draft.status)) {
        actions.append(actionButton('Atualizar situação', function () { runFocus(draft.id, 'sync'); }));
      }
      if (draft.transmissionEnabled && draft.status === 'authorized') {
        var reason = document.createElement('input');
        reason.className = 'cancel-reason';
        reason.maxLength = 255;
        reason.setAttribute('aria-label', 'Justificativa do cancelamento');
        reason.placeholder = 'Justificativa do cancelamento (15 a 255 caracteres)';
        actions.append(reason);
        actions.append(actionButton('Cancelar NF-e', function () { runFocus(draft.id, 'cancel', { justificativa: reason.value }); }));
      }
      actions.querySelectorAll('button').forEach(function (button) { button.disabled = pendingFocus.has(id); });
      target.append(actions);
      target.hidden = false;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest' });
    } catch (error) {
      if (current !== inspection) return;
      target.replaceChildren();
      appendLine(target, 'p', 'Falha na consulta: ' + error.message);
      target.hidden = false;
    }
  }

  async function refreshHistory() {
    var response = await api('/api/fiscal/nfe-drafts');
    state.drafts = Array.isArray(response.drafts) ? response.drafts : [];
    renderHistory();
  }

  async function load() {
    try {
      var data = await api('/api/records');
      state.products = Array.isArray(data.products) ? data.products : [];
      state.clients = Array.isArray(data.clients) ? data.clients : [];
      fillRecipients();
      addItem();
      // Sugestões oficiais não podem impedir o uso de rascunhos se o catálogo falhar.
      try {
        var cfops = await api('/api/fiscal/cfop');
        var options = document.getElementById('cfopOptions');
        (cfops.records || []).forEach(function (record) {
          options.append(option(record.code, record.customLabel || record.title));
        });
      } catch { /* campo livre continua disponível */ }
      try { await refreshHistory(); } catch { document.getElementById('history').textContent = 'Não foi possível carregar o histórico.'; }
      state.ready = data.canWrite === true && data.nfeSupported === true && state.products.some(function (p) { return p.active; }) &&
        state.clients.some(function (c) { return c.active && c.type !== 'EXT'; });
      saveButton.disabled = !state.ready;
      document.getElementById('draftFields').disabled = !state.ready;
      var selected = new URLSearchParams(window.location.search).get('id');
      if (selected) await inspectDraft(selected);
      report(!data.canWrite ? 'Seu perfil permite consultar as notas e seus detalhes.' : !data.nfeSupported ?
        'Confira o cadastro da empresa em Configurações. O rascunho requer NF-e e Simples Nacional (CRT 1).' : state.ready ?
        'Preencha a operação, escolha o destinatário e adicione os produtos.' :
        'Cadastre pelo menos um produto e um cliente ativos no ERP para preparar a NF-e.', state.ready ? '' : 'info');
    } catch (error) {
      report('Falha ao carregar a central fiscal: ' + error.message + ' Volte ao ERP ou recarregue esta página.', 'error');
      saveButton.disabled = true;
    }
  }

  document.getElementById('addItem').addEventListener('click', addItem);
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!state.ready || saveButton.disabled) return;
    saveButton.disabled = true;
    saveButton.textContent = 'Salvando...';
    document.getElementById('draftFields').disabled = true;
    try {
      await api('/api/fiscal/nfe-drafts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nature: form.elements.namedItem('nature').value.trim(),
          recipientId: form.elements.namedItem('recipientId').value,
          items: readItems(),
        }),
      });
      form.reset();
      items.replaceChildren();
      addItem();
      try {
        await refreshHistory();
        report('Rascunho salvo. Abra os detalhes para conferir a nota.');
      } catch {
        report('Rascunho salvo. Atualize a página para consultar o histórico.', 'info');
      }
    } catch (error) {
      report('Não foi possível salvar: ' + error.message, 'error');
    } finally {
      saveButton.disabled = !state.ready;
      document.getElementById('draftFields').disabled = !state.ready;
      saveButton.textContent = 'Salvar rascunho';
    }
  });

  load();
})();
