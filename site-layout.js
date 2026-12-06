export const cabecalho = `<svg class="home-icons" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <symbol id="ico-menu" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></symbol>
    <symbol id="ico-busca" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/></symbol>
    <symbol id="ico-conta" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.2"/><path d="M5 20v-1.5a7 7 0 0 1 14 0V20"/></symbol>
    <symbol id="ico-sacola" viewBox="0 0 24 24"><path d="M5 8h14l1 12H4L5 8Z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/></symbol>
    <symbol id="ico-seta" viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6"/></symbol>
    <symbol id="ico-entrega" viewBox="0 0 24 24"><path d="M3 6h12v11H3zM15 10h4l3 4v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></symbol>
    <symbol id="ico-laudo" viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7m-7 4h7"/></symbol>
    <symbol id="ico-pedido" viewBox="0 0 24 24"><path d="M5 7h14v14H5zM9 7V4h6v3m-6 7 2 2 4-4"/></symbol>
    <symbol id="ico-fechar" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></symbol>
  </svg>
  <header class="home-header">
    <div class="home-top"><a href="produtos.html#checkout">Entrega e valor final confirmados antes do Pix <span aria-hidden="true">→</span></a></div>
    <div class="home-header-main home-container">
      <details class="home-menu">
        <summary aria-label="Abrir menu"><svg><use href="#ico-menu"/></svg></summary>
        <div>
          <a href="#destaques">Produtos</a><a href="#qualidade">Qualidade</a>
          <a href="#calculadora">Calculadora</a><a href="team.html">Time Razeon</a>
          <a href="#parceiros">Parcerias</a><a href="atendimento.html">Atendimento</a>
        </div>
      </details>
      <a class="home-logo" href="index.html" aria-current="page">RAZEON<span></span></a>
      <button id="abrir-busca" class="home-search" type="button" aria-haspopup="dialog" aria-label="Buscar produtos">
        <svg><use href="#ico-busca"/></svg><span>Buscar produtos</span>
      </button>
      <div class="home-header-actions">
        <a class="home-tool" href="conta.html" aria-label="Minha conta">
          <svg><use href="#ico-conta"/></svg><span>Minha conta</span>
        </a>
        <button id="abrir-carrinho" class="home-tool home-cart-trigger" type="button" aria-haspopup="dialog" aria-label="Abrir carrinho">
          <svg><use href="#ico-sacola"/></svg><span>Carrinho</span><b id="carrinho-contagem" aria-hidden="true">0</b>
        </button>
      </div>
    </div>
    <nav class="home-nav" aria-label="Menu principal">
      <a href="#destaques">Produtos</a><a href="#qualidade">Qualidade</a><a href="#calculadora">Calculadora</a>
      <a href="team.html">Time Razeon</a><a href="#parceiros">Parcerias</a><a href="atendimento.html">Atendimento</a>
    </nav>
  </header>`;
export const rodape = `<footer class="home-footer">
    <div class="home-container home-footer-grid">
      <div><a class="home-logo" href="index.html">RAZEON<span></span></a><p>Suplementos para a rotina de treino.</p></div>
      <div><h2>Loja</h2><a href="produtos.html">Produtos</a><a href="conta.html">Minha conta</a><a href="pedidos.html">Consultar pedido</a><a href="avaliacoes.html">Avaliações</a></div>
      <div><h2>RAZEON</h2><a href="sobre.html">Sobre a marca</a><a href="qualidade.html">Qualidade e laudos</a><a href="team.html">Time Razeon</a><a href="revenda.html">Revenda</a><a href="disciplina.html">Razeon Disciplina</a></div>
      <div><h2>Atendimento</h2><a href="atendimento.html">Termos de compra e políticas</a><a data-atendimento-whatsapp href="https://wa.me/5521992393272" rel="noopener noreferrer">WhatsApp (21) 99239-3272</a><a data-atendimento-email href="mailto:contato.razeon@gmail.com">contato.razeon@gmail.com</a><a href="https://www.instagram.com/razeon.oficial/" rel="noopener noreferrer">Instagram @razeon.oficial</a></div>
    </div>
    <div class="home-container home-footer-base">
      <div><strong>RAZEON</strong><br>62.056.527 JOAO VICTOR FERNANDES DA SILVA<br>CNPJ 62.056.527/0001-95<br>Ramos — Rio de Janeiro, RJ</div>
      <a href="#principal">Voltar ao topo ↑</a>
    </div>
  </footer>`;
export const dialogos = `<dialog class="home-dialog" id="busca-dialog" aria-labelledby="busca-titulo">
    <form method="dialog" class="home-dialog-close"><button aria-label="Fechar busca"><svg><use href="#ico-fechar"/></svg></button></form>
    <h2 id="busca-titulo">Buscar produtos</h2>
    <label for="busca-termo">Nome do produto</label>
    <input id="busca-termo" type="search" placeholder="Ex.: creatina" autocomplete="off" autofocus>
    <p id="busca-vazia" role="status" hidden>Nenhum produto encontrado.</p>
    <a id="busca-produto" class="home-text-link" href="produtos.html">Creatina Monohidratada Micronizada RAZEON · 300 g <svg><use href="#ico-seta"/></svg></a>
  </dialog>
  <dialog class="home-dialog" id="carrinho-dialog" aria-labelledby="carrinho-titulo">
    <form method="dialog" class="home-dialog-close"><button aria-label="Fechar carrinho"><svg><use href="#ico-fechar"/></svg></button></form>
    <h2 id="carrinho-titulo">Carrinho</h2>
    <p id="carrinho-vazio">Seu carrinho está vazio.</p>
    <div id="carrinho-item" hidden>
      <p>Creatina Monohidratada Micronizada RAZEON · 300 g</p>
      <label for="carrinho-quantidade">Quantidade</label>
      <select id="carrinho-quantidade"><option value="1">1 pote</option><option value="2">2 potes</option></select>
      <form id="carrinho-form-cupom" class="loja-campo-inline">
        <label for="carrinho-cupom">Cupom</label>
        <div><input id="carrinho-cupom" name="cupom" maxlength="40" autocomplete="off"><button class="secundario">Aplicar</button></div>
        <p id="carrinho-status-cupom" role="status"></p>
      </form>
      <form id="carrinho-form-frete" class="loja-campo-inline">
        <label for="carrinho-cep">Consultar frete por CEP</label>
        <div><input id="carrinho-cep" name="cep" maxlength="9" inputmode="numeric" pattern="[0-9]{5}-?[0-9]{3}" placeholder="00000-000" required><button class="secundario">Consultar</button></div>
        <p id="carrinho-status-frete" role="status"></p>
      </form>
      <dl id="carrinho-resumo" class="loja-totais">
        <div><dt>Subtotal</dt><dd data-valor="subtotal" id="carrinho-preco">Consultando…</dd></div>
        <div><dt>Desconto</dt><dd data-valor="desconto">—</dd></div>
        <div hidden><dt>Produtos com desconto</dt><dd data-valor="produtos-com-desconto">—</dd></div>
        <div><dt>Frete estimado</dt><dd data-valor="frete">A confirmar</dd></div>
        <div><dt>Total estimado</dt><dd data-valor="total">A confirmar</dd></div>
      </dl>
      <p class="loja-nota">O valor final é confirmado após a aprovação da entrega, antes do Pix.</p>
      <a class="home-btn" id="carrinho-checkout" href="produtos.html#checkout">Continuar para o pedido <svg><use href="#ico-seta"/></svg></a>
      <button type="button" class="home-remover" id="carrinho-remover">Remover item</button>
    </div>
  </dialog>`;
