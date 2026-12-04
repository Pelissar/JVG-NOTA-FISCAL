import Link from "next/link";
import styles from "./landing.module.css";

const features = [
  { icon: "▦", step: "01", title: "Tudo organizado", text: "Produtos, clientes, serviços e informações fiscais em cadastros conectados." },
  { icon: "◫", step: "02", title: "Estoque sob controle", text: "Movimentações, saldos e custos para acompanhar a operação do negócio." },
  { icon: "◇", step: "03", title: "NF-e em homologação", text: "A nota de produto sai pela Focus em homologação. Produção e valor fiscal continuam desligados." },
  { icon: "⌘", step: "04", title: "Feito para crescer", text: "Plataforma web multiempresa, planejada para evoluir também para desktop." },
];

const models = [
  { name: "NF-e", number: "55", description: "Produtos e mercadorias" },
  { name: "NFC-e", number: "65", description: "Venda ao consumidor" },
  { name: "NFS-e", number: "Nacional", description: "Prestação de serviços" },
  { name: "CT-e", number: "57", description: "Transporte de cargas" },
  { name: "MDF-e", number: "58", description: "Manifesto eletrônico" },
];

export default function Home() {
  return <main className={styles.site}>
    <header className={styles.header}>
      <nav className={styles.nav} aria-label="Navegação principal">
        <Link href="/" className={styles.brand}><span className={styles.brandIcon}>J<span>.</span></span><span><strong>JVG</strong><small>NOTA FISCAL</small></span></Link>
        <div className={styles.navLinks}><a href="#solucao">A solução</a><a href="#modulos">Módulos</a><a href="#jornada">Como funciona</a></div>
        <Link href="/login" className={styles.loginLink}>Acessar plataforma <span>↗</span></Link>
      </nav>
    </header>

    <section className={styles.hero}>
      <div className={styles.heroCopy}>
        <span className={styles.eyebrow}><i /> UM NOVO JEITO DE GERIR SEU NEGÓCIO</span>
        <h1>Seu negócio no controle. <em>Do cadastro à nota fiscal.</em></h1>
        <p>O JVG Nota Fiscal nasce para reunir gestão empresarial, estoque e documentos fiscais em uma experiência simples, moderna e preparada para acompanhar o crescimento da sua empresa.</p>
        <div className={styles.actions}><Link href="/login" className={styles.primaryButton}>Entrar no sistema <span>→</span></Link><a href="#solucao" className={styles.secondaryButton}>Conhecer a solução ↘</a></div>
        <div className={styles.assurance}><span>✓ Plataforma web responsiva</span><span>✓ Ambiente piloto em evolução</span></div>
      </div>
      <div className={styles.previewArea}>
        <div className={styles.preview} aria-label="Ilustração do painel de gestão">
          <div className={styles.previewHead}><strong className={styles.miniBrand}>J.</strong><span>Painel de gestão</span><span className={styles.windowDots}>● ● ●</span></div>
          <div className={styles.previewBody}>
            <aside className={styles.previewSide}><b>▦ &nbsp; Visão geral</b><span>⬡ &nbsp; Produtos</span><span>◉ &nbsp; Clientes</span><span>▤ &nbsp; Notas fiscais</span><span>⌁ &nbsp; Estoque</span><span>◫ &nbsp; Relatórios</span></aside>
            <div className={styles.previewContent}><small className={styles.previewCaption}>VISÃO GERAL <em>AMBIENTE PILOTO</em></small><h3>Seu negócio em um só lugar ✦</h3>
              <div className={styles.stats}><div><small>Produtos</small><strong>SKU</strong><span>Cadastro fiscal</span></div><div><small>Clientes</small><strong>CPF/CNPJ</strong><span>Dados reais</span></div><div><small>Serviços</small><strong>NBS</strong><span>Catálogo</span></div></div>
              <div className={styles.chart}><div><b>Fluxo de trabalho</b><small>Estrutura do produto</small></div><div className={styles.workflow}><span>Cadastros</span><span>Estoque</span><span>Rascunho fiscal</span></div><div className={styles.axis}><span>Sem dados demonstrativos</span><span>NF-e de teste pela Focus</span></div></div>
            </div>
          </div>
        </div>
        <div className={styles.floatBadge}><span>✓</span><div><strong>Gestão integrada</strong><small>Acesso e dados organizados</small></div></div>
      </div>
    </section>

    <div className={styles.band}><span>UMA PLATAFORMA PARA EVOLUIR</span><strong>GESTÃO &nbsp; • &nbsp; ESTOQUE &nbsp; • &nbsp; FISCAL &nbsp; • &nbsp; MULTIEMPRESA</strong></div>

    <section className={styles.lightSection} id="solucao"><div className={styles.container}>
      <div className={styles.sectionIntro}><small className={styles.kicker}>A SOLUÇÃO</small><h2>Mais organização hoje.<br/><em>Mais possibilidades amanhã.</em></h2><p>Um ERP pensado para conectar dados operacionais e processos fiscais, sem complicar a rotina de quem utiliza.</p></div>
      <div className={styles.featureGrid}>{features.map(f=><article className={styles.feature} key={f.step}><div className={styles.featureHead}><span>{f.icon}</span><small>{f.step}</small></div><h3>{f.title}</h3><p>{f.text}</p></article>)}</div>
    </div></section>

    <section className={styles.darkSection} id="modulos"><div className={styles.container}>
      <div className={styles.modelsIntro}><div><small className={styles.kicker}>CENTRAL FISCAL</small><h2>NF-e modelo 55.<br/><em>No fluxo da operação.</em></h2></div><p>Cadastro, estoque, venda e nota no mesmo painel. A transmissão atual é de homologação, pela Focus, e não gera documento com valor fiscal.</p></div>
      <div className={styles.models}>{models.map(m=><article key={m.name} className={styles.model}><div className={styles.modelTop}><span>↗</span><small>{m.number}</small></div><h3>{m.name}</h3><p>{m.description}</p><div>{m.name === "NF-e" ? "Disponível em homologação" : "Integração planejada"} <span aria-hidden="true">{m.name === "NF-e" ? "●" : "○"}</span></div></article>)}</div>
    </div></section>

    <section className={styles.journey} id="jornada"><div className={styles.container}><div className={styles.journeyGrid}>
      <div><small className={styles.kicker}>COMO FUNCIONA</small><h2>Do pedido<br/><em>à NF-e de teste.</em></h2><p>Escolha o regime e os documentos do estabelecimento. Para operações de mercadorias do Simples Nacional com CRT 1, o sistema oferece testes de NF-e com a credencial própria da empresa.</p><Link href="/login" className={styles.primaryButton}>Acessar minha conta →</Link></div>
      <div className={styles.steps}><div><b>01</b><span><strong>Acesse sua conta</strong><small>Área de gestão protegida por autenticação.</small></span></div><div><b>02</b><span><strong>Configure sua empresa</strong><small>Cadastre produtos, clientes, serviços e dados fiscais.</small></span></div><div><b>03</b><span><strong>Prepare a operação fiscal</strong><small>Validação em homologação antes da emissão real.</small></span></div></div>
    </div></div></section>

    <footer className={styles.footer}><div className={styles.container}><div className={styles.footerMain}><div><strong>JVG<span>.</span> NOTA FISCAL</strong><p>ERP fiscal para a operação da empresa.</p></div><div><Link href="/login">Entrar</Link><a href="/guia-implantacao-fiscal.pdf" download>Guia de implantação (PDF)</a><a href="#modulos">Módulos</a></div></div><small>© 2026 JVG Nota Fiscal · Homologação Focus sem valor fiscal. Produção desligada.</small></div></footer>
  </main>;
}
