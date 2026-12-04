import { catalogRows } from './catalog-search.mjs';
import { suggestRegistration } from './registration-lookup.mjs';

(function () {
  'use strict';
  var labels = {dashboard:'Visão geral',products:'Produtos',clients:'Clientes',services:'Serviços',fiscal:'Notas fiscais',inventory:'Estoque',finance:'Financeiro',transport:'Transporte',reports:'Relatórios',settings:'Configurações'};
  // Nunca mostrar dados locais como se fossem cadastros reais da empresa.
  var state = emptyState();
  var view = 'dashboard', query = '', filter = 'all';
  var cloud = {status:'checking',displayName:'',company:null};
  var content = document.getElementById('content');
  var modalRoot = document.getElementById('modalRoot');
  var toastRoot = document.getElementById('toastRoot');
  function emptyState(){return {products:[],clients:[],services:[],movements:[],notes:[],sales:[],companyName:'Minha empresa'};}
  function h(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
  function ico(name){return '<svg aria-hidden="true"><use href="#i-'+name+'"></use></svg>';}
  function money(n){return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(n)||0);}
  function num(n){return new Intl.NumberFormat('pt-BR',{maximumFractionDigits:4}).format(Number(n)||0);}
  function dateStr(d){return new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(d));}
  function badge(active){return '<span class="badge '+(active?'green':'gray')+'">'+(active?'Ativo':'Inativo')+'</span>';}
  function btn(text,action,primary){return '<button class="btn '+(primary?'primary':'')+'" data-action="'+h(action)+'">'+(primary?ico('plus'):'')+h(text)+'</button>';}
  function heading(title,subtitle,action,actionText){return '<div class="page-heading"><div><div class="eyebrow">JVG NOTA FISCAL / PAINEL DE GESTÃO</div><h1>'+h(title)+'</h1><p>'+h(subtitle)+'</p></div>'+(action?'<div class="heading-actions">'+btn(actionText,action,true)+'</div>':'')+'</div>';}
  function banner(){
    if (cloud.refreshWarning) return '<div class="banner refresh-warning" role="status"><div class="banner-text"><strong>'+h(cloud.refreshWarning)+'</strong><button class="btn" data-action="reload-records">Atualizar dados</button></div></div>';
    var ready=cloud.status==='ready',needs=cloud.status==='needs_company',pending=cloud.status==='waiting_secret',login=cloud.status==='login_required';
    var title=ready?'Supabase conectado · '+h(state.companyName):needs?'Cadastro da empresa pendente':pending?'Integração segura preparada · chave privada pendente':login?'Login necessário no site publicado':cloud.status==='error'?'Servidor temporariamente indisponível':'Verificando integração do Supabase';
    var detail=ready?'Cadastros vinculados ao estabelecimento. Consulte a preparação fiscal em Configurações.':needs?'Sua conta já está identificada. Cadastre o nome da empresa para criar o ambiente isolado no banco.':pending?'Falta configurar a chave privada do banco no servidor. Não serão exibidos nem salvos cadastros enquanto a conexão estiver indisponível.':login?'Faça login no site publicado para acessar os cadastros da sua empresa.':cloud.status==='error'?'A conexão não pôde ser validada. Nenhum cadastro de exemplo será exibido; tente novamente.':'Aguarde a verificação. Os cadastros serão carregados diretamente do banco.';
    var action=needs?'<div class="heading-actions" style="margin-top:10px"><button class="btn primary" data-action="configure-company">'+ico('plus')+' Cadastrar empresa</button></div>':pending?'<div class="heading-actions" style="margin-top:10px"><button class="btn" data-view="settings">Ver configuração</button></div>':cloud.status==='error'?'<div class="heading-actions" style="margin-top:10px"><button class="btn" data-action="check-connection">Tentar novamente</button></div>':'';
    return '<div class="banner" style="border-color:'+(ready?'#76bb9c':'#d5deea')+'"><span class="banner-icon">'+ico('shield')+'</span><div class="banner-text"><strong>'+title+'</strong><p>'+detail+'</p>'+action+'</div></div>';
  }
  function stat(label,value,icon,color,foot){return '<article class="stat-card"><div class="stat-top"><span>'+h(label)+'</span><div class="stat-icon '+(color||'')+'">'+ico(icon)+'</div></div><div class="stat-value">'+h(value)+'</div><div class="stat-foot">'+h(foot)+'</div></article>';}
  function tableShell(searchPlaceholder,body,count,type){
    if (!count && (query.trim() || filter !== 'all') && state[type].length) {
      body = '<div class="empty-state"><h3>Nenhum resultado para estes filtros</h3><p>Tente outro termo ou volte à lista completa.</p><button class="btn" data-action="clear-filters">Limpar filtros</button></div>';
    }
    return '<section class="table-panel"><div class="table-toolbar"><label class="toolbar-search">'+ico('search')+'<input data-search-input placeholder="'+h(searchPlaceholder)+'" value="'+h(query)+'" aria-label="Filtrar registros"></label><div class="toolbar-controls"><select class="filter-select" data-filter aria-label="Filtrar situação"><option value="all" '+(filter==='all'?'selected':'')+'>Todos os status</option><option value="active" '+(filter==='active'?'selected':'')+'>Ativos</option><option value="inactive" '+(filter==='inactive'?'selected':'')+'>Inativos</option></select><button class="btn ghost" data-filtered-export data-action="export-'+type+'">'+ico('download')+' Exportar resultados</button></div></div>'+body+'<div class="table-summary"><span>'+count+' registro(s) exibido(s)</span><span>'+(cloud.status==='ready'?'Dados reais · Empresa isolada':'Aguardando conexão · Sem dados de exemplo')+'</span></div></section>';}
  function empty(icon,title,detail,action,actionText){return '<div class="empty-state"><div class="empty-icon">'+ico(icon)+'</div><h3>'+h(title)+'</h3><p>'+h(detail)+'</p>'+(action?btn(actionText,action,true):'')+'</div>';}
  function rowActions(kind,recordId){return '<div class="table-actions"><button class="icon-btn" title="Editar" data-action="edit-'+kind+'" data-id="'+h(recordId)+'">'+ico('edit')+'</button><button class="icon-btn" title="Inativar" data-action="remove-'+kind+'" data-id="'+h(recordId)+'">'+ico('trash')+'</button></div>';}
  function dashboard(){
    var totalStock=state.products.reduce(function(s,p){return s+Number(p.stock||0);},0);
    var valuation=state.products.reduce(function(s,p){return s+Number(p.stock||0)*Number(p.cost||0);},0);
    var recent=[].concat(state.movements.map(function(m){return {title:'Estoque '+(m.delta>0?'adicionado: ':'reduzido: ')+(state.products.find(function(p){return p.id===m.productId;})||{}).name,at:m.at,icon:'warehouse'};})).sort(function(a,b){return new Date(b.at)-new Date(a.at);}).slice(0,4);
    var quick=[['Cadastrar produto','SKU, preço e dados fiscais','box','new-product'],['Novo cliente','Dados de contato','users','new-client'],['Nova venda','Pedido com baixa de estoque','cash','goto-sales'],['Ver estoque','Saldo por produto','warehouse','goto-inventory'],['Notas fiscais','NF-e em homologação','receipt','goto-fiscal'],['Relatórios','Resumo da operação','chart','goto-reports']];
    var modules=[['Produtos','Cadastro fiscal','box','products'],['Clientes','Destinatários','users','clients'],['Estoque','Saldos e ajustes','warehouse','inventory'],['Notas fiscais','NF-e modelo 55','receipt','fiscal'],['Vendas','Pedidos confirmados','cash','sales']];
    var notes=(state.notes||[]);
    var authorized=notes.filter(function(n){return n.status==='authorized';}).length;
    return heading('Painel da empresa','Cadastros, estoque, vendas e NF-e de homologação no mesmo lugar.')+banner()+
      '<div class="stats-grid">'+stat('Produtos',state.products.length,'box','','Itens no catálogo')+stat('Clientes',state.clients.length,'users','blue','Destinatários')+stat('NF-e recentes',state.notes === null ? '—' : notes.length,'receipt','',state.notes === null ? 'Consulta indisponível' : authorized+' autorizada(s) na lista')+stat('Vendas recentes',state.sales === null ? '—' : state.sales.length,'cash','amber',state.sales === null ? 'Consulta indisponível' : 'Pedidos na lista')+'</div>'+
      '<div class="panel-grid"><section class="panel"><div class="panel-head"><div><h2>Acesso rápido</h2><p>Comece pelos cadastros essenciais do sistema</p></div></div><div class="panel-body"><div class="quick-grid">'+quick.map(function(x){
        var inner='<span class="quick-icon">'+ico(x[2])+'</span><strong>'+x[0]+'</strong><small>'+x[1]+'</small>';
        return x[3]==='goto-sales'?'<a class="quick-card" href="/erp/sales.html">'+inner+'</a>':'<button class="quick-card" data-action="'+x[3]+'">'+inner+'</button>';
      }).join('')+'</div></div></section>'+
      '<section class="panel"><div class="panel-head"><div><h2>Atividades recentes</h2><p>Movimentações registradas no banco</p></div><button data-view="inventory">Ver estoque</button></div><div class="panel-body"><div class="timeline">'+(recent.length?recent.map(function(x){return '<div class="timeline-row"><span class="timeline-dot">'+ico(x.icon)+'</span><div class="timeline-info"><strong>'+h(x.title)+'</strong><small>'+dateStr(x.at)+'</small></div></div>';}).join(''):'<div class="empty-mini">Nenhuma movimentação registrada ainda. Cadastre ou ajuste itens para começar.</div>')+'</div></div></section></div>'+
      '<div class="section-row"><h2 class="section-title">Módulos</h2><span class="small-note">'+num(totalStock)+' un. em estoque · custo '+money(valuation)+'</span></div><div class="module-grid">'+modules.map(function(x){
        var inner=ico(x[2])+'<strong>'+x[0]+'</strong><small>'+x[1]+'</small>';
        return x[3]==='sales'?'<a class="module-card" href="/erp/sales.html">'+inner+'</a>':'<button class="module-card" data-view="'+x[3]+'">'+inner+'</button>';
      }).join('')+'</div>';
  }
  function products(){
    var rows=catalogRows(state.products,'products',query,filter);
    var body=rows.length?'<div class="table-wrap"><table><thead><tr><th>Produto / Descrição</th><th>SKU</th><th>Categoria</th><th>NCM</th><th>CFOP sugerido</th><th>Estoque</th><th>Preço venda</th><th>Status</th><th class="text-right">Ações</th></tr></thead><tbody>'+rows.map(function(p){return '<tr><td><strong>'+h(p.name)+'</strong><div class="subcell">'+h(p.unit)+' · '+h(p.gtin||'SEM GTIN')+'</div></td><td class="mono">'+h(p.sku)+'</td><td>'+h(p.category||'—')+'</td><td class="mono">'+h(p.ncm||'—')+'</td><td class="mono">'+h(p.defaultCfop||'—')+'</td><td><strong>'+num(p.stock)+'</strong> '+(Number(p.stock)<=10?'<span class="badge amber">Baixo</span>':'')+'</td><td class="inline-price">'+money(p.price)+'</td><td>'+badge(p.active)+'</td><td>'+rowActions('product',p.id)+'</td></tr>';}).join('')+'</tbody></table></div>':empty('box','Nenhum produto encontrado','Cadastre o primeiro produto da sua empresa.','new-product','Novo produto');
    return heading('Cadastro de produtos','Organize SKU, descrição, preços, estoque e informações fiscais.','new-product','Novo produto')+banner()+tableShell('Buscar por nome, SKU ou NCM...',body,rows.length,'products');
  }
  function clients(){
    var rows=catalogRows(state.clients,'clients',query,filter);
    var body=rows.length?'<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Tipo</th><th>CPF/CNPJ</th><th>Cidade / UF</th><th>E-mail</th><th>Status</th><th class="text-right">Ações</th></tr></thead><tbody>'+rows.map(function(p){return '<tr><td><strong>'+h(p.name)+'</strong></td><td><span class="badge blue">'+h(p.type)+'</span></td><td class="mono">'+h(p.document||'Não informado')+'</td><td>'+h(p.city||'—')+' / '+h(p.state||'—')+'</td><td>'+h(p.email||'—')+'</td><td>'+badge(p.active)+'</td><td>'+rowActions('client',p.id)+'</td></tr>';}).join('')+'</tbody></table></div>':empty('users','Nenhum cliente encontrado','Registre pessoas e empresas para usar nos próximos módulos.','new-client','Novo cliente');
    return heading('Clientes','Cadastro central de destinatários e tomadores de serviços.','new-client','Novo cliente')+banner()+tableShell('Buscar por nome, documento ou cidade...',body,rows.length,'clients');
  }
  function services(){
    var rows=catalogRows(state.services,'services',query,filter);
    var body=rows.length?'<div class="table-wrap"><table><thead><tr><th>Serviço</th><th>Código</th><th>LC 116</th><th>NBS</th><th>Valor</th><th>Status</th><th class="text-right">Ações</th></tr></thead><tbody>'+rows.map(function(p){return '<tr><td><strong>'+h(p.name)+'</strong><div class="subcell">'+h((p.description||'').slice(0,65))+'</div></td><td class="mono">'+h(p.code)+'</td><td class="mono">'+h(p.lc116||'A configurar')+'</td><td class="mono">'+h(p.nbs||'—')+'</td><td class="inline-price">'+money(p.price)+'</td><td>'+badge(p.active)+'</td><td>'+rowActions('service',p.id)+'</td></tr>';}).join('')+'</tbody></table></div>':empty('layers','Nenhum serviço encontrado','Crie seus serviços para preparar a futura NFS-e.','new-service','Novo serviço');
    return heading('Cadastro de serviços','Organize sua prestação e prepare os códigos fiscais da NFS-e.','new-service','Novo serviço')+banner()+tableShell('Buscar serviço, código ou NBS...',body,rows.length,'services');
  }
  function inventory(){
    var rows=catalogRows(state.products,'inventory',query,filter);
    var body=rows.length?'<div class="table-wrap"><table><thead><tr><th>Produto</th><th>SKU</th><th>Saldo</th><th>Custo un.</th><th>Valor de custo</th><th>Situação</th><th class="text-right">Ação</th></tr></thead><tbody>'+rows.map(function(p){var low=Number(p.stock)<=10;return '<tr><td><strong>'+h(p.name)+'</strong></td><td class="mono">'+h(p.sku)+'</td><td><strong>'+num(p.stock)+'</strong> '+h(p.unit)+'</td><td>'+money(p.cost)+'</td><td class="inline-price">'+money(Number(p.stock)*Number(p.cost))+'</td><td><span class="badge '+(low?'amber':'green')+'">'+(low?'Estoque baixo':'Disponível')+'</span></td><td><div class="table-actions"><button class="btn sm" data-action="adjust-stock" data-id="'+h(p.id)+'">Ajustar saldo</button></div></td></tr>';}).join('')+'</tbody></table></div>':empty('warehouse','Sem produtos em estoque','Cadastre produtos para fazer ajustes locais.','new-product','Cadastrar produto');
    return heading('Controle de estoque','Visualize saldos e registre ajustes reais da sua empresa.','new-product','Cadastrar produto')+banner()+tableShell('Buscar SKU ou descrição...',body,rows.length,'products');
  }
  function noteLabel(status){
    return {draft:'Em digitação',processing:'Na SEFAZ',authorized:'Autorizada',rejected:'Rejeitada',cancelled:'Cancelada',denied:'Denegada'}[status]||'Em digitação';
  }
  function noteBadge(status){
    var color=status==='authorized'?'green':status==='rejected'||status==='denied'?'amber':status==='processing'?'blue':'gray';
    return '<span class="badge '+color+'">'+h(noteLabel(status))+'</span>';
  }
  function unavailableList(title) {
    return '<div class="empty-state"><h3>'+h(title)+'</h3><button class="btn" data-action="check-connection">Tentar novamente</button></div>';
  }
  function fiscal(){
    var rows=(state.notes||[]).filter(function(n){return String(n.recipientName||'').toLowerCase().indexOf(query.toLowerCase())!==-1;});
    var body=rows.length?'<div class="table-wrap"><table><thead><tr><th>Destinatário</th><th>Emissão</th><th>Itens</th><th>Valor</th><th>Situação</th><th class="text-right">Ação</th></tr></thead><tbody>'+rows.map(function(n){return '<tr><td><strong>'+h(n.recipientName)+'</strong></td><td>'+dateStr(n.createdAt)+'</td><td>'+h(n.itemsCount)+'</td><td class="inline-price">'+money(Number(n.totalCents||0)/100)+'</td><td>'+noteBadge(n.status)+'</td><td class="text-right"><a class="btn sm" href="/erp/nfe-drafts.html?id='+encodeURIComponent(n.id)+'">Abrir</a></td></tr>';}).join('')+'</tbody></table></div>':'';
    if (state.notes === null) body=unavailableList('Não foi possível carregar as notas fiscais.');
    else if (!rows.length) body=query.trim() ? '<div class="empty-state"><h3>Nenhuma nota encontrada para esta busca</h3></div>' :
      '<div class="empty-state"><h3>Nenhuma NF-e ainda</h3><p>Cadastre cliente e produto para criar a primeira nota.</p></div>';
    return heading('Notas fiscais','NF-e modelo 55. A transmissão é de homologação, pela Focus, e não tem valor fiscal.')+banner()+
      '<div class="heading-actions" style="margin:-8px 0 18px"><a class="btn primary" href="/erp/nfe-drafts.html">'+ico('plus')+' Nova NF-e</a><a class="btn" href="/erp/tax-profiles.html">Perfis tributários</a><a class="btn" href="/erp/cfop.html">Tabela CFOP</a></div>'+
      '<section class="table-panel">'+body+'<div class="table-summary"><span>'+(state.notes === null ? 'Consulta indisponível' : rows.length+' nota(s)')+'</span><span>Homologação · sem valor fiscal</span></div></section>';
  }
  function reports(){
    var stockValue=state.products.reduce(function(sum,p){return sum+Number(p.stock)*Number(p.cost);},0);
    var saleValue=state.products.reduce(function(sum,p){return sum+Number(p.stock)*Number(p.price);},0);
    return heading('Relatórios','Indicadores básicos dos seus cadastros locais.')+banner()+
      '<div class="stats-grid">'+stat('Itens de produto',state.products.length,'box','','Total cadastrado')+stat('Serviços cadastrados',state.services.length,'layers','blue','No catálogo')+stat('Custo do estoque',money(stockValue),'cash','amber','Valor estimado')+stat('Preço de estoque',money(saleValue),'chart','purple','Potencial de venda teórico')+'</div>'+
      '<section class="panel"><div class="panel-head"><div><h2>Exportar cadastros</h2><p>Planilhas CSV dos registros da empresa</p></div></div><div class="panel-body"><div class="heading-actions"><button class="btn" data-action="export-products">'+ico('download')+' Produtos</button><button class="btn" data-action="export-clients">'+ico('download')+' Clientes</button><button class="btn" data-action="export-services">'+ico('download')+' Serviços</button></div><p class="small-note" style="margin-top:18px">As vendas confirmadas também aparecem em Financeiro.</p></div></section>';
  }
  function settings(){
    var ready=cloud.status==='ready';
    var missing=ready&&cloud.company&&Array.isArray(cloud.company.fiscal_missing)?cloud.company.fiscal_missing:[];
    var items=[['Usuário identificado',cloud.displayName||'Aguardando verificação'],['Empresa',state.companyName||'Aguardando empresa'],['Banco de dados',ready?'Supabase conectado':cloud.status==='needs_company'?'Aguardando cadastro da empresa':'Aguardando conexão'],['Dados dos cadastros',ready?'Persistidos no Supabase':'Nenhum dado local exibido'],['Regime',cloud.regimes?.[cloud.company?.tax_regime]||'A confirmar'],['Documentos solicitados',(cloud.company?.fiscal_documents||[]).map(function(code){return cloud.models?.[code]||code;}).join(', ')||'A confirmar'],['Cadastro fiscal',ready?(missing.length?missing.length+' pendência(s) no emitente':'Emitente preenchido'):'Aguardando empresa'],['Emissão','Produção indisponível nesta versão'],['Certificado A1','Fica na Focus, não neste sistema'],['Valor fiscal','Nenhum em homologação']];
    var action=ready?'<button class="btn primary" data-action="configure-company">'+ico('edit')+' Editar empresa</button>':cloud.status==='needs_company'?'<button class="btn primary" data-action="configure-company">'+ico('plus')+' Cadastrar empresa</button>':'<button class="btn" data-action="check-connection">'+ico('check')+' Verificar conexão</button>';
    return heading('Configurações','Prepare o estabelecimento e confira com o escritório contábil o que falta para cada documento.')+banner()+
      '<div class="settings-grid"><section class="panel wide-info"><div class="panel-head"><div><h2>Cadastro fiscal do emitente</h2><p>Configuração por estabelecimento</p></div></div><div class="panel-body"><div class="info-list">'+items.map(function(x){return '<div class="info-row"><span>'+h(x[0])+'</span><strong>'+h(x[1])+'</strong></div>';}).join('')+'</div>'+
      (ready?'<h3 class="setup-title">Próximos passos</h3><ul class="setup-steps">'+(cloud.company?.setup_steps||[]).map(function(step){return '<li>'+h(step)+'</li>';}).join('')+'</ul>':'')+
      (ready&&missing.length?'<p class="small-note" style="margin-top:16px">Preencha: '+missing.map(h).join(', ')+'.</p>':ready?'<p class="small-note" style="margin-top:16px">Dados preenchidos. Ainda é obrigatória a conferência com o contador e a validação do credenciamento fiscal antes de emitir.</p>':'')+
      '<div class="heading-actions" style="margin-top:24px">'+action+'<a class="btn" href="/guia-implantacao-fiscal.pdf" download>Baixar guia para a empresa e o contador (PDF)</a><a class="btn" href="/logout">Sair da conta</a></div>'+
      '<p class="small-note" style="margin-top:16px">Credenciais de autorização fiscal e certificado A1 não são solicitados nesta página. Os segredos técnicos devem ser configurados apenas no servidor privado.</p></div></section></div>';
  }
  function render(){
    document.getElementById('breadcrumb').textContent=labels[view]||labels.dashboard;
    var companyTitle=document.querySelector('.workspace-switch strong');if(companyTitle)companyTitle.textContent=state.companyName;
    document.querySelectorAll('.nav-link').forEach(function(b){b.classList.toggle('active',b.dataset.view===view);});
    var views={dashboard:dashboard,products:products,clients:clients,services:services,fiscal:fiscal,inventory:inventory,reports:reports,settings:settings};
    if(view==='finance')content.innerHTML=finance();
    else if(view==='transport')content.innerHTML=transport();
    else content.innerHTML=(views[view]||dashboard)();
    if (cloud.status==='ready' && !cloud.canConfigure) content.querySelectorAll('[data-action="configure-company"]').forEach(function(button){button.disabled=true;button.title='Apenas o proprietário ou administrador pode editar.';});
    if (state.canWrite === false) {
      content.querySelectorAll('[data-action^="new-"], [data-action^="edit-"], [data-action^="remove-"], [data-action="adjust-stock"], [data-action="configure-company"]').forEach(function (button) {
        button.disabled = true;
        button.title = 'Perfil de consulta';
      });
    }
    var search=document.getElementById('globalSearch');search.value=query;
  }
  function finance(){
    var sales=(state.sales||[]).filter(function(sale){return sale.status==='confirmed'||sale.status==='invoiced';});
    function statusText(sale){return sale.status==='invoiced'?'Faturada':'Confirmada';}
    var total=sales.reduce(function(sum,sale){return sum+Number(sale.total||0);},0);
    var rows=sales.filter(function(sale){return (statusText(sale)+' '+sale.status).toLowerCase().includes(query.trim().toLowerCase());});
    var body=rows.length?'<div class="table-wrap"><table><thead><tr><th>Data</th><th>Situação</th><th>Total</th><th>Ação</th></tr></thead><tbody>'+rows.map(function(sale){return '<tr><td>'+dateStr(sale.created_at)+'</td><td>'+h(statusText(sale))+'</td><td class="inline-price">'+money(sale.total)+'</td><td><a class="btn sm" href="/erp/sales.html?id='+encodeURIComponent(sale.id)+'">Ver venda</a></td></tr>';}).join('')+'</tbody></table></div>':'<div class="empty-state"><div class="empty-icon">'+ico('cash')+'</div><h3>Nenhuma venda confirmada</h3><p>O contas a receber desta versão nasce das vendas. Confirme um pedido para ele aparecer aqui.</p><a class="btn primary" href="/erp/sales.html">Nova venda</a></div>';
    if(state.sales === null) body=unavailableList('Não foi possível carregar as vendas.');
    else if (!rows.length && query.trim() && sales.length) body='<div class="empty-state"><h3>Nenhuma venda encontrada para esta busca</h3></div>';
    return heading('Financeiro','Contas a receber das vendas confirmadas. Ainda não há boleto nem conciliação.')+banner()+
      '<div class="stats-grid">'+stat('Vendas recentes',state.sales === null ? '—' : sales.length,'cash','','Confirmadas ou faturadas')+stat('Total dessas vendas',state.sales === null ? '—' : money(total),'chart','amber','Até 200 pedidos recentes')+'</div>'+
      '<div class="heading-actions" style="margin-bottom:16px"><a class="btn primary" href="/erp/sales.html">'+ico('plus')+' Nova venda</a></div>'+
      '<section class="table-panel">'+body+'</section>';
  }
  function transport(){
    return heading('Transporte','Frete da NF-e. CT-e e MDF-e não são emitidos nesta versão.')+banner()+
      '<section class="panel wide-info"><div class="panel-body"><div class="info-list">'+
      '<div class="info-row"><span>Modalidade enviada à Focus</span><strong>9 · Sem frete</strong></div>'+
      '<div class="info-row"><span>CT-e</span><strong>Fora desta versão</strong></div>'+
      '<div class="info-row"><span>MDF-e</span><strong>Fora desta versão</strong></div>'+
      '</div><p class="small-note" style="margin-top:16px">A nota de produto sai sem frete. Quando houver entrega por conta do emitente, o frete entra numa próxima versão da NF-e.</p><div class="heading-actions" style="margin-top:16px"><a class="btn primary" href="/erp/nfe-drafts.html">Abrir NF-e</a></div></div></section>';
  }
  function setView(next, searchText){if(!labels[next])return;view=next;query=searchText||'';filter='all';closeSidebar();render();document.querySelector('.main-column').scrollTop=0;}
  function field(name,label,value,extra,full,help){return '<div class="field '+(full?'full':'')+'"><label for="f-'+h(name)+'">'+h(label)+'</label><input id="f-'+h(name)+'" name="'+h(name)+'" value="'+h(value==null?'':value)+'" '+(extra||'')+'>'+(help?'<small>'+h(help)+'</small>':'')+'</div>';}
  function lookupField(name,label,value,extra,kind,full){return '<div class="field '+(full?'full':'')+'"><label for="f-'+h(name)+'">'+h(label)+'</label><div class="input-action"><input id="f-'+h(name)+'" name="'+h(name)+'" value="'+h(value==null?'':value)+'" '+extra+'><button class="btn ghost lookup-btn" type="button" data-action="lookup-'+kind+'">Consultar</button></div></div>';}
  function select(name,label,options,value){return '<div class="field"><label for="f-'+h(name)+'">'+h(label)+'</label><select id="f-'+h(name)+'" name="'+h(name)+'">'+options.map(function(o){return '<option value="'+h(o[0])+'" '+(String(value)===String(o[0])?'selected':'')+'>'+h(o[1])+'</option>';}).join('')+'</select></div>';}
  function formSection(title){return '<h3 class="form-section">'+h(title)+'</h3>';}
  function productForm(p){
    return formSection('Identificação do produto')+
      field('sku','Código interno (SKU) *',p.sku,'required maxlength="40"',false)+
      field('name','Descrição do produto *',p.name,'required maxlength="160"',false)+
      field('category','Categoria',p.category,'maxlength="80"',false)+
      select('unit','Unidade',[['UN','Unidade (UN)'],['KG','Quilograma (KG)'],['M','Metro (M)'],['L','Litro (L)'],['CX','Caixa (CX)'],['PAR','Par (PAR)'],['PCT','Pacote (PCT)']],p.unit||'UN')+
      formSection('Classificação fiscal')+
      field('ncm','NCM',p.ncm,'inputmode="numeric" maxlength="8" pattern="[0-9]{8}"',false,'8 dígitos; confira com seu contador.')+
      field('cest','CEST (quando aplicável)',p.cest,'maxlength="12"',false)+
      field('defaultCfop','CFOP sugerido (opcional)',p.defaultCfop,'maxlength="4" inputmode="numeric" pattern="[0-9]{4}" list="productCfopOptions"',false,'Sugestão para rascunhos: depende da operação, UF e regime. Consulte seu contador.')+
      select('taxProfileId','Perfil tributário (NF-e)',[['','Nenhum perfil selecionado']],p.taxProfileId||'')+
      field('gtin','EAN / GTIN',p.gtin||'SEM GTIN','maxlength="14"',false,'Informe SEM GTIN quando não houver código.')+
      select('origin','Origem da mercadoria',[['0','0 · Nacional'],['1','1 · Estrangeira direta'],['2','2 · Estrangeira mercado interno'],['3','3 · Nacional > 40% importação'],['4','4 · Nacional processos básicos'],['5','5 · Nacional ≤ 40% importação'],['6','6 · Estrangeira sem similar'],['7','7 · Estrangeira mercado interno sem similar'],['8','8 · Nacional > 70% importação']],p.origin||'0')+
      formSection('Preços e estoque')+
      field('cost','Preço de custo (R$)',p.cost,'type="number" min="0" step="0.01"',false)+
      field('price','Preço de venda (R$) *',p.price,'required type="number" min="0" step="0.01"',false)+
      (p.id?'':field('stock','Saldo inicial',p.stock,'type="number" min="0" step="0.001"',false))+
      select('active','Situação',[['true','Ativo'],['false','Inativo']],p.active!==false?'true':'false');
  }
  function clientForm(p){return field('name','Nome / razão social *',p.name,'required maxlength="160"',true)+
    select('type','Tipo',[['PJ','Pessoa jurídica'],['PF','Pessoa física'],['EXT','Estrangeiro']],p.type||'PJ')+
    lookupField('document','CPF / CNPJ (consulta para PJ)',p.document,'maxlength="18"','cnpj',false)+
    field('email','E-mail',p.email,'type="email" maxlength="160"',false)+
    field('phone','Telefone / WhatsApp',p.phone,'maxlength="25"',false)+
    formSection('Endereço do destinatário')+
    lookupField('postalCode','CEP',p.postalCode,'inputmode="numeric" maxlength="9"','cep',false)+
    field('street','Logradouro',p.street,'maxlength="160"',true)+
    field('number','Número',p.number,'maxlength="20"',false)+
    field('complement','Complemento',p.complement,'maxlength="100"',false)+
    field('district','Bairro',p.district,'maxlength="100"',false)+
    field('city','Cidade',p.city,'maxlength="100"',false)+
    field('state','UF',p.state,'maxlength="2"',false)+
    field('cityCode','Código IBGE do município',p.cityCode,'inputmode="numeric" maxlength="7"',false)+
    select('active','Situação',[['true','Ativo'],['false','Inativo']],p.active!==false?'true':'false')+
    '<p class="lookup-note field full">Dados públicos sugeridos por ViaCEP/BrasilAPI. Confira antes de salvar ou emitir documentos fiscais.</p>';}
  function serviceForm(p){return field('code','Código do serviço *',p.code,'required maxlength="40"',false)+field('name','Descrição do serviço *',p.name,'required maxlength="160"',false)+field('description','Detalhamento',p.description,'maxlength="255"',true)+field('lc116','Subitem da LC 116',p.lc116,'maxlength="12"',false)+field('nbs','Código NBS',p.nbs,'maxlength="12"',false)+field('price','Valor (R$) *',p.price,'required type="number" min="0" step="0.01"',false)+select('active','Situação',[['true','Ativo'],['false','Inativo']],p.active!==false?'true':'false');}
  async function callApi(endpoint,options){
    var controller=new AbortController(),timeout=setTimeout(function(){controller.abort();},20000);
    try{
      var response=await fetch(endpoint,Object.assign({credentials:'same-origin',cache:'no-store'},options||{},{signal:controller.signal}));
      var result=await response.json().catch(function(){throw new Error('O servidor devolveu uma resposta inesperada. Atualize os dados para conferir a operação.');});
      if(!response.ok)throw new Error(result.error||'A operação não pôde ser concluída.');
      return result;
    }catch(error){
      if(options && options.method && (error.name==='AbortError' || error instanceof TypeError)) {
        throw new Error('Não foi possível confirmar a gravação. Confira o cadastro ou o saldo antes de repetir a operação.');
      }
      if(error.name==='AbortError')throw new Error('O servidor demorou a responder. Confira sua conexão e tente novamente.');
      throw error;
    }finally{clearTimeout(timeout);}
  }
  async function lookupRegistration(button,kind){
    var form=button.closest('form');if(!form)return;
    var field=form.querySelector('[name="'+(kind==='cep'?'postalCode':form.id==='companyForm'?'cnpj':'document')+'"]');
    if(!field)return;
    if(kind==='cnpj'&&form.id==='recordForm'){
      var person=form.querySelector('[name="type"]');
      if(!person||person.value!=='PJ'){toast('A consulta de CNPJ é exclusiva de pessoa jurídica.','error');return;}
    }
    var value=field.value.trim();
    if(kind==='cep'&&value.replace(/\D/g,'').length!==8){toast('Digite um CEP com 8 dígitos.','error');field.focus();return;}
    if(kind==='cnpj'&&value.toUpperCase().replace(/[^A-Z0-9]/g,'').length!==14){toast('Digite um CNPJ com 14 caracteres.','error');field.focus();return;}
    var label=button.textContent;button.disabled=true;button.textContent='Consultando...';
    try{
      var source = await suggestRegistration(form, kind, function (type, identifier) {
        return callApi('/api/lookup?type='+type+'&value='+encodeURIComponent(identifier));
      });
      if (source) toast('Dados sugeridos por '+source+'. Confira antes de salvar.');
    }catch(error){if(form.isConnected)toast(error.message,'error');}
    finally{if(button.isConnected){button.disabled=false;button.textContent=label;}}
  }
  async function refreshCloud(){
    var data=await callApi('/api/records');
    const [notes, sales] = await Promise.all([
      callApi('/api/fiscal/nfe-drafts').then(result => result.drafts).catch(() => null),
      callApi('/api/sales').then(result => result.sales).catch(() => null)
    ]);
    cloud.refreshWarning = '';
    state = {
      canWrite: data.canWrite, products: data.products || [], clients: data.clients || [],
      services: data.services || [], movements: data.movements || [], companyName: data.companyName || 'Minha empresa',
      notes: Array.isArray(notes) ? notes : null, sales: Array.isArray(sales) ? sales : null
    };
    render();
  }
  var checkingConnection=false;
  async function checkConnection(){
    if(checkingConnection)return;
    checkingConnection=true;
    var controller=new AbortController(),timeout=setTimeout(function(){controller.abort();},12000);
    try{
      var response=await fetch('/api/session',{credentials:'same-origin',cache:'no-store',signal:controller.signal}),status=await response.json();
      if(response.status===401&&status.status==='sign_in_required'){window.location.replace('/login');return;}
      if(!response.ok)throw new Error(status.error||'Erro de conexão.');
      if(status.status==='admin_ready'){window.location.replace('/admin');return;}
      cloud={status:status.status,displayName:status.displayName||'',company:status.company||null,regimes:status.regimes||{},models:status.documentModels||{},canConfigure:status.canConfigure===true};
      if(cloud.status==='ready')await refreshCloud();
      else {state=emptyState();render();}
    }catch(error){cloud.status='error';state=emptyState();render();toast(error.name==='AbortError'?'O Supabase não respondeu em 12 segundos. Use Tentar novamente.':'Não foi possível verificar a conexão: '+error.message,'error');}
    finally{clearTimeout(timeout);checkingConnection=false;}
  }
  function companySetupFields(company){
    var docs=company.fiscal_documents||[];
    return select('taxRegime','Enquadramento informado pelo contador',Object.entries(cloud.regimes||{}),company.tax_regime||'a_confirmar')+
      '<fieldset class="setup-models"><legend>Documentos que a empresa pretende emitir</legend>'+
      Object.entries(cloud.models||{}).map(function(entry){
        return '<label><input type="checkbox" name="fiscalDocuments" value="'+h(entry[0])+'" '+(docs.includes(entry[0])?'checked':'')+'>'+h(entry[1])+'</label>';
      }).join('')+'<p class="small-note">Marque todos os modelos aplicáveis. A seleção orienta a implantação. A emissão real exige integração e validação próprias.</p></fieldset>';
  }
  function companyFiscalFields(company){
    var a=company.address||{};
    return formSection('Identificação e contato fiscal')+
      field('tradeName','Nome fantasia',company.trade_name||'','maxlength="160"',false)+
      lookupField('cnpj','CNPJ (numérico ou alfanumérico)',company.cnpj||'','maxlength="18" placeholder="00.000.000/0000-00"','cnpj',false)+
      field('stateRegistration','Inscrição Estadual (IE)',company.state_registration||'','maxlength="40"',false)+
      field('municipalRegistration','Inscrição Municipal',company.municipal_registration||'','maxlength="40"',false)+
      field('cnae','CNAE principal (7 dígitos)',company.cnae||'','inputmode="numeric" maxlength="10"',false)+
      field('fiscalEmail','E-mail fiscal',company.fiscal_email||'','type="email" maxlength="254"',false)+
      field('fiscalPhone','Telefone com DDD',company.fiscal_phone||'','inputmode="tel" maxlength="24"',false)+
      formSection('Endereço fiscal da empresa')+
      field('street','Logradouro',a.street||'','maxlength="160"',true)+
      field('number','Número',a.number||'','maxlength="20"',false)+
      field('complement','Complemento',a.complement||'','maxlength="100"',false)+
      field('district','Bairro',a.district||'','maxlength="100"',false)+
      field('city','Município',a.city||'','maxlength="100"',false)+
      field('state','UF',a.state||'','maxlength="2" placeholder="SP"',false)+
      lookupField('postalCode','CEP (8 dígitos)',a.postalCode||'','inputmode="numeric" maxlength="9"','cep',false)+
      field('cityCode','Código IBGE do município (7 dígitos)',a.cityCode||'','inputmode="numeric" maxlength="7"',false)+
      formSection('Numeração planejada para NF-e de homologação')+
      field('nfeSeries','Série',company.nfe_series_homologacao==null?1:company.nfe_series_homologacao,'type="number" min="1" max="999"',false)+
      field('nfeNextNumber','Próximo número',company.nfe_next_number_homologacao==null?1:company.nfe_next_number_homologacao,'type="number" min="1" max="999999999"',false);
  }
  function openCompanyEditor(){
    if(cloud.status==='ready'&&!cloud.canConfigure){toast('Apenas o proprietário ou administrador pode editar.','error');return;}
    if(!['needs_company','ready'].includes(cloud.status)){toast('Aguarde a configuração segura do servidor.','error');return;}
    var company=cloud.company||{},existing=cloud.status==='ready';
    modalRoot.innerHTML='<div class="modal"><div class="modal-head"><div><h2 id="modalTitle">'+(existing?'Editar estabelecimento':'Cadastrar estabelecimento')+'</h2><p>Seus dados serão vinculados somente à sua conta.</p></div><button class="icon-btn" type="button" data-action="close-modal" aria-label="Fechar">'+ico('x')+'</button></div><form id="companyForm"><div class="modal-body"><div class="form-grid">'+
      field('legalName','Razão social ou nome da empresa *',company.legal_name||'','required maxlength="160"',true)+
      companySetupFields(company)+(existing?companyFiscalFields(company):'')+
      '</div><p class="small-note" style="margin-top:16px">Revise os dados deste CNPJ com o escritório contábil. A NF-e de teste atende operações de mercadorias do Simples Nacional com CRT 1.</p></div><div class="modal-footer"><small>* Obrigatório</small><div class="modal-footer-actions"><button class="btn" type="button" data-action="close-modal">Cancelar</button><button class="btn primary" type="submit">Salvar empresa</button></div></div></form></div>';
    openFormDialog();
  }
  async function saveCompany(form){
    var fields=new FormData(form),values=Object.fromEntries(fields),existing=cloud.status==='ready';
    values.fiscalDocuments=fields.getAll('fiscalDocuments');
    if (!startSaving(form)) return;
    try{
      var result=await callApi('/api/company',{method:existing?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
      cloud.status='ready';cloud.company=result.company;closeModal();await checkConnection();toast('Cadastro do estabelecimento salvo.');
    }catch(error){finishSaving(form);toast(error.message,'error');}
  }
  function openEditor(kind,recordId){
    if(cloud.status!=='ready'&&cloud.status!=='needs_company'){toast('Conecte a empresa ao servidor para cadastrar.','error');return;}
    if(cloud.status==='needs_company'){openCompanyEditor();return;}
    var list=state[kind+'s'];if(!list)return;
    var current=recordId?list.find(function(x){return x.id===recordId;}):null;
    var p=current||{},titles={product:'produto',client:'cliente',service:'serviço'},body=kind==='product'?productForm(p):kind==='client'?clientForm(p):serviceForm(p);
    modalRoot.innerHTML='<div class="modal"><div class="modal-head"><div><h2 id="modalTitle">'+(current?'Editar ':'Cadastrar novo ')+titles[kind]+'</h2><p>'+h(state.companyName)+'</p></div><button class="icon-btn" type="button" data-action="close-modal" aria-label="Fechar">'+ico('x')+'</button></div><form id="recordForm" data-kind="'+kind+'" data-id="'+h(recordId||'')+'"><div class="modal-body"><div class="form-grid">'+body+'</div></div><div class="modal-footer"><small>* Campos obrigatórios</small><div class="modal-footer-actions"><button class="btn" type="button" data-action="close-modal">Cancelar</button><button class="btn primary" type="submit">'+ico('check')+' Salvar cadastro</button></div></div></form></div>';
    openFormDialog();
    if (kind === 'product') {
      loadProductCfopOptions();
      loadProductProfileOptions(modalRoot.querySelector('[name="taxProfileId"]'), p.taxProfileId || '');
    }
  }
  async function loadProductProfileOptions(field, selected) {
    field.disabled = true;
    if (selected) field.add(new Option('Perfil vinculado ao produto', selected, true, true));
    const hint = document.createElement('small');
    hint.id = 'profile-load-status';
    hint.textContent = 'Carregando perfis tributários…';
    field.after(hint);
    field.setAttribute('aria-describedby', hint.id);
    try {
      const response = await callApi('/api/fiscal/tax-profiles');
      if (!field.isConnected) return;
      if (!Array.isArray(response.records)) throw new Error();
      const options = response.records.map(profile => new Option(profile.name, profile.id));
      if (selected && !options.some(option => option.value === selected)) {
        options.push(new Option('Perfil vinculado ao produto', selected));
      }
      field.replaceChildren(new Option('Nenhum perfil selecionado', ''), ...options);
      field.value = selected;
      field.disabled = false;
      field.removeAttribute('aria-describedby');
      hint.remove();
    } catch {
      if (field.isConnected) hint.textContent = 'Catálogo de perfis indisponível. Você pode salvar os demais campos.';
    }
  }
  var productCfopOptionsLoaded=false;
  async function loadProductCfopOptions(){
    if(productCfopOptionsLoaded)return;
    try{
      var response=await callApi('/api/fiscal/cfop');
      var datalist=document.getElementById('productCfopOptions');
      if(!datalist)return;
      datalist.replaceChildren();
      (response.records||[]).forEach(function(cfop){var item=document.createElement('option');item.value=cfop.code;item.label=cfop.customLabel||cfop.title;datalist.append(item);});
      productCfopOptionsLoaded=true;
    }catch{/* O código pode ser digitado; o servidor valida contra o catálogo. */}
  }
  function openFormDialog() {
    const status = document.createElement('p');
    status.className = 'form-status';
    status.hidden = true;
    status.setAttribute('role', 'status');
    modalRoot.querySelector('.modal-head').after(status);
    modalRoot.showModal();
    modalRoot.querySelector('[name]').focus();
  }
  function closeModal() {
    modalRoot.close();
    modalRoot.replaceChildren();
  }
  function startSaving(form) {
    if (form.dataset.saving) return false;
    form.dataset.saving = 'true';
    form.inert = true;
    modalRoot.querySelector('.modal-head button').disabled = true;
    form.setAttribute('aria-busy', 'true');
    toast('Salvando alterações…');
    return true;
  }
  function finishSaving(form) {
    if (!form.isConnected) return;
    delete form.dataset.saving;
    form.inert = false;
    form.removeAttribute('aria-busy');
    modalRoot.querySelector('.modal-head button').disabled = false;
    form.querySelector('[type="submit"]').focus();
  }
  modalRoot.addEventListener('cancel', function (event) {
    event.preventDefault();
    if (!modalRoot.querySelector('[data-saving]')) closeModal();
  });
  async function refreshAfterWrite(message, kind) {
    toast(message, kind);
    try {
      await refreshCloud();
    } catch {
      cloud.refreshWarning = message + ' A lista exibida pode estar desatualizada.';
      render();
    }
  }
  function toast(msg,kind){
    if (modalRoot.open) {
      var status = modalRoot.querySelector('.form-status');
      status.textContent = msg;
      status.classList.toggle('error', kind === 'error');
      status.hidden = false;
      return;
    }
    var el=document.createElement('div');el.className='toast '+(kind||'');el.innerHTML=ico(kind==='error'?'x':'check')+'<span>'+h(msg)+'</span>';toastRoot.appendChild(el);setTimeout(function(){el.remove();},3800);}
  async function saveRecord(form){
    if(cloud.status!=='ready'){toast('Cadastro indisponível sem conexão com o banco.','error');return;}
    var kind=form.dataset.kind,recordId=form.dataset.id,values=Object.fromEntries(new FormData(form).entries()),list=state[kind+'s'];
    if(!list)return;
    var code=kind==='product'?values.sku:kind==='service'?values.code:null;
    if(code&&list.some(function(x){return x.id!==recordId&&(kind==='product'?x.sku:x.code).trim().toUpperCase()===code.trim().toUpperCase();})){toast('Já existe um cadastro com este código.','error');return;}
    var record={id:recordId||null};
    if(kind==='product'){
      if(values.ncm&&!/^\d{8}$/.test(values.ncm)){toast('NCM deve conter 8 dígitos.','error');return;}
      if(values.gtin && values.gtin!=='SEM GTIN' && !/^\d{8}$|^\d{12,14}$/.test(values.gtin)){toast('GTIN deve conter 8, 12, 13 ou 14 dígitos ou SEM GTIN.','error');return;}
      record=Object.assign(record,{sku:values.sku.trim(),name:values.name.trim(),category:values.category.trim(),unit:values.unit,ncm:values.ncm,cest:values.cest,defaultCfop:values.defaultCfop.trim(),taxProfileId:form.elements.namedItem('taxProfileId').value||null,gtin:values.gtin||'SEM GTIN',origin:values.origin,cost:Number(values.cost||0),price:Number(values.price||0),stock:Number(values.stock||0),active:values.active==='true'});
      if(record.price<0||record.cost<0||record.stock<0){toast('Valores não podem ser negativos.','error');return;}
    }else if(kind==='client'){
      var doc=values.document.toUpperCase().replace(/[^A-Z0-9]/g,'');
      if(doc&&((values.type==='PF'&&!/^\d{11}$/.test(doc))||(values.type==='PJ'&&!/^[A-Z0-9]{12}\d{2}$/.test(doc)))){toast('CPF/CNPJ tem formato incompatível com o tipo de pessoa.','error');return;}
      record=Object.assign(record,{name:values.name.trim(),type:values.type,document:doc,email:values.email.trim(),phone:values.phone.trim(),street:values.street.trim(),number:values.number.trim(),complement:values.complement.trim(),district:values.district.trim(),postalCode:values.postalCode.replace(/\D/g,''),cityCode:values.cityCode.replace(/\D/g,''),city:values.city.trim(),state:values.state.trim().toUpperCase(),active:values.active==='true'});
    }else{
      record=Object.assign(record,{code:values.code.trim(),name:values.name.trim(),description:values.description.trim(),lc116:values.lc116.trim(),nbs:values.nbs.trim(),price:Number(values.price||0),active:values.active==='true'});
      if(record.price<0){toast('Valor inválido.','error');return;}
    }
    if (!startSaving(form)) return;
    try{
      var saved=await callApi('/api/records',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:kind,id:recordId||null,record:record})});
      var message = 'Cadastro salvo.', warning = false;
      if(kind==='product'&&!recordId&&record.stock>0){
        try{await callApi('/api/stock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId:saved.id,delta:record.stock,reason:'Saldo inicial do cadastro'})});}
        catch{message='Produto salvo. Confira o saldo inicial em Estoque antes de fazer outro ajuste.';warning=true;}
      }
      closeModal();await refreshAfterWrite(message, warning ? 'error' : '');
    }catch(error){finishSaving(form);toast(error.message,'error');}
  }
  async function removeRecord(kind,recordId){
    if(cloud.status!=='ready'){toast('Operação indisponível sem conexão com o banco.','error');return;}
    var list=state[kind+'s'],p=list&&list.find(function(x){return x.id===recordId;});if(!p)return;
    var name=p.name||p.sku||p.code;
    if(!confirm('Inativar "'+name+'" no Supabase? O registro será preservado para auditoria.'))return;
    try{await callApi('/api/records',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:kind,id:recordId})});await refreshAfterWrite('Cadastro inativado.');}
    catch(error){toast(error.message,'error');}
  }
  function adjustStock(recordId){
    var p=state.products.find(function(x){return x.id===recordId;});if(!p)return;
    modalRoot.innerHTML='<div class="modal"><div class="modal-head"><div><h2 id="modalTitle">Ajustar estoque</h2><p>'+h(p.name)+' · Saldo atual: '+num(p.stock)+' '+h(p.unit)+'</p></div><button class="icon-btn" type="button" data-action="close-modal" aria-label="Fechar">'+ico('x')+'</button></div><form id="stockForm" data-id="'+h(recordId)+'"><div class="modal-body"><div class="form-grid"><div class="field"><label for="stockDelta">Quantidade de ajuste *</label><input id="stockDelta" name="delta" type="number" step="0.001" required placeholder="Ex.: 10 ou -2"><small>Positivo = entrada. Negativo = saída.</small></div><div class="field"><label for="stockReason">Motivo *</label><input id="stockReason" name="reason" maxlength="120" required placeholder="Ex.: Inventário de teste"></div></div><p class="small-note">Ajuste de estoque registrado na sua empresa. Confira antes de confirmar.</p></div><div class="modal-footer"><small>O saldo não poderá ficar negativo.</small><div class="modal-footer-actions"><button class="btn" type="button" data-action="close-modal">Cancelar</button><button class="btn primary" type="submit">Confirmar ajuste</button></div></div></form></div>';
    openFormDialog();
  }
  async function saveStock(form){
    if(cloud.status!=='ready'){toast('Ajuste indisponível sem conexão com o banco.','error');return;}
    var p=state.products.find(function(x){return x.id===form.dataset.id;});if(!p)return;
    var data=Object.fromEntries(new FormData(form).entries()),delta=Number(data.delta);
    if(!Number.isFinite(delta)||delta===0){toast('Informe uma quantidade diferente de zero.','error');return;}
    if(Number(p.stock)+delta<0){toast('O saldo não pode ficar negativo.','error');return;}
    if (!startSaving(form)) return;
    try{await callApi('/api/stock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId:p.id,delta:delta,reason:data.reason})});closeModal();await refreshAfterWrite('Estoque atualizado.');}
    catch(error){toast(error.message,'error');}
    finally{finishSaving(form);}
  }
  function exportCsv(kind, filtered){
    if(cloud.status!=='ready'){toast('Conecte ao banco antes de exportar.','error');return;}
    var data=state[kind],fields=kind==='products'?['sku','name','category','unit','ncm','cest','defaultCfop','gtin','origin','cost','price','stock','active']:kind==='clients'?['name','type','document','email','phone','postalCode','street','number','complement','district','city','state','cityCode','active']:['code','name','description','lc116','nbs','price','active'];
    if (filtered) data = catalogRows(data, view, query, filter);
    if(!Array.isArray(data)||!data.length){toast('Não há dados para exportar.','error');return;}
    var lines=[fields.join(';')].concat(data.map(function(r){return fields.map(function(f){return '"'+String(r[f]??'').replace(/"/g,'""')+'"';}).join(';');}));
    var blob=new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='JVG_'+kind+'_cadastros.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},300);toast('CSV exportado.');
  }
  document.addEventListener('click',function(e){
    var v=e.target.closest('[data-view]');if(v){setView(v.dataset.view);return;}
    var b=e.target.closest('[data-action]');if(!b)return;var a=b.dataset.action,recordId=b.dataset.id;
    if(a==='close-modal'){if(!modalRoot.querySelector('[data-saving]'))closeModal();return;}
    if(a==='lookup-cep'||a==='lookup-cnpj'){lookupRegistration(b,a.substring(7));return;}
    if(a==='configure-company'){openCompanyEditor();return;}
    if(a==='reload-records'){
      b.disabled=true;
      refreshCloud().catch(function(){toast('A lista continua indisponível. Tente atualizar novamente.', 'error');})
        .finally(function(){if(b.isConnected)b.disabled=false;});
      return;
    }
    if(a==='check-connection'){checkConnection();return;}
    if(a.indexOf('new-')===0){openEditor(a.substring(4));return;}
    if(a.indexOf('edit-')===0){openEditor(a.substring(5),recordId);return;}
    if(a.indexOf('remove-')===0){removeRecord(a.substring(7),recordId);return;}
    if(a.indexOf('export-')===0){exportCsv(a.substring(7),b.hasAttribute('data-filtered-export'));return;}
    if(a==='clear-filters'){
      query='';filter='all';render();
      content.querySelector('[data-search-input]').focus();
      return;
    }
    if(a==='adjust-stock'){adjustStock(recordId);return;}
    if(a.indexOf('goto-')===0){setView(a.substring(5));return;}
  });
  document.addEventListener('submit',function(e){if(e.target.id==='recordForm'){e.preventDefault();saveRecord(e.target);}if(e.target.id==='stockForm'){e.preventDefault();saveStock(e.target);}if(e.target.id==='companyForm'){e.preventDefault();saveCompany(e.target);}});
  document.addEventListener('input',function(e){
    if(e.target.id==='globalSearch'){query=e.target.value;if(view==='dashboard')setView('products',query);else render();return;}
    if(e.target.hasAttribute('data-search-input')){query=e.target.value;var pos=e.target.selectionStart;render();var next=document.querySelector('[data-search-input]');if(next){next.focus();next.setSelectionRange(pos,pos);}}
  });
  document.addEventListener('change',function(e){if(e.target.hasAttribute('data-filter')){filter=e.target.value;render();}});
  function closeSidebar(){document.getElementById('sidebar').classList.remove('open');document.getElementById('mobileBackdrop').classList.remove('active');document.getElementById('menuBtn').setAttribute('aria-expanded','false');}
  document.getElementById('menuBtn').addEventListener('click',function(){document.getElementById('sidebar').classList.add('open');document.getElementById('mobileBackdrop').classList.add('active');this.setAttribute('aria-expanded','true');});
  document.getElementById('closeMenuBtn').addEventListener('click',closeSidebar);
  document.getElementById('mobileBackdrop').addEventListener('click',closeSidebar);
  document.addEventListener('keydown',function(e){if(modalRoot.open)return;if(e.key==='Escape')closeSidebar();if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)){e.preventDefault();document.getElementById('globalSearch').focus();}});
  if('scrollRestoration' in history)history.scrollRestoration='manual';
  window.scrollTo(0,0);
  document.querySelector('.main-column').scrollTop=0;
  render();
  checkConnection();
})();
