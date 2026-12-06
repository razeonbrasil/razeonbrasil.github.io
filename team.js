import { apiLoja, reais } from './loja.js';

const id = nome => document.getElementById(nome);
const status = id('team-status');
const valido = valor => /^[a-f0-9]{64}$/.test(valor || '');
const fragmento = new URLSearchParams(location.hash.slice(1));
const convite = fragmento.get('acesso');
if (fragmento.has('acesso')) history.replaceState(history.state, '', location.pathname + location.search);

async function copiar(valor) {
  try {
    await navigator.clipboard.writeText(valor);
    status.textContent = 'Copiado.';
  } catch { status.textContent = 'Selecione e copie manualmente: ' + valor; }
}
document.querySelectorAll('[data-copiar]').forEach(botao => {
  botao.addEventListener('click', () => copiar(botao.dataset.copiar));
});

if (document.body.dataset.pagina === 'team' && valido(convite)) {
  location.replace('parceiro.html#acesso=' + convite);
}

if (document.body.dataset.pagina === 'parceiro') {
  id('parceiro-demo').hidden = document.body.dataset.local !== 'true';
  const login = id('parceiro-login');
  const filtros = id('parceiro-filtros');
  const painel = id('parceiro-painel');
  let token = '';
  let operacao = 0;
  const moeda = centavos => reais(centavos / 100);
  const data = iso => iso ? iso.split('-').reverse().join('/') : 'Data indisponível';
  const pagamento = {
    rascunho: 'Pedido registrado', pago: 'Venda paga', criando_pix: 'Preparando Pix',
    pix_pendente: 'Pix pendente', expirado: 'Vencido', cancelado: 'Cancelado', estornado: 'Estornado'
  };
  function elemento(tag, texto = '') {
    const el = document.createElement(tag);
    el.textContent = texto;
    return el;
  }
  function metricas(dados) {
    id('parceiro-nome').textContent = dados.nome;
    id('parceiro-cupom').textContent = dados.cupom;
    id('parceiro-link').href = 'produtos.html?cupom=' + encodeURIComponent(dados.cupom) + '#checkout';
    id('parceiro-atribuicoes').textContent = dados.pedidosAtribuidos;
    id('parceiro-vendas').textContent = dados.vendas;
    id('parceiro-bruto').textContent = moeda(dados.vendasBrutasCentavos);
    id('parceiro-pendente').textContent = moeda(dados.pendentesCentavos)
      + (dados.pendentesSemBase ? ' · ' + dados.pendentesSemBase + ' sem base líquida' : '');
    id('parceiro-confirmada').textContent = moeda(dados.confirmadasCentavos)
      + (dados.confirmadasSemBase ? ' · ' + dados.confirmadasSemBase + ' sem base líquida' : '');
    id('parceiro-paga').textContent = moeda(dados.pagasCentavos);
    id('parceiro-limite').hidden = !dados.limiteAtingido;
  }
  function vendas(dados) {
    const rows = dados.historico.map(venda => {
      const card = elemento('article');
      card.append(elemento('h3', 'Venda ' + venda.referencia),
        elemento('p', data(venda.data) + ' · ' + (pagamento[venda.status] || 'Em análise') + ' · ' + venda.quantidade + (venda.quantidade === 1 ? ' pote' : ' potes')),
        elemento('p', venda.entregaAprovada ? 'Valor final: ' + moeda(venda.totalCentavos) : 'Valor final a confirmar'));
      if (Number.isFinite(venda.comissaoCalculadaCentavos)) {
        card.append(elemento('p', 'Comissão calculada: ' + moeda(venda.comissaoCalculadaCentavos)));
      }
      if (venda.estornoCentavos) {
        card.append(elemento('p', 'Devolvido ao comprador: ' + moeda(venda.estornoCentavos)));
        if (venda.comissaoEstornadaCentavos) card.append(elemento('p', 'Comissão devolvida: ' + moeda(venda.comissaoEstornadaCentavos)));
        if (venda.estornoSplitPendente) card.append(elemento('p', 'Devolução do split em conciliação.'));
      }
      if (Number.isFinite(venda.repasseCentavos)) {
        card.append(elemento('p', 'Repasse registrado: ' + moeda(venda.repasseCentavos)));
      } else if (venda.status === 'pago') {
        const estado = ['DIVERGENCIA_CARTEIRA', 'DIVERGENCIA_VALOR'].includes(venda.splitStatus) ? 'Split em revisão pela RAZEON'
          : ['CANCELLED', 'REFUSED', 'REFUNDED'].includes(venda.splitStatus) ? 'Split interrompido'
          : venda.repasseModalidade === 'manual' ? 'Repasse manual a conciliar'
          : venda.splitStatus === 'DONE' ? 'Split confirmado · repasse a conciliar' : 'Split pendente';
        card.append(elemento('p', estado));
      }
      return card;
    });
    id('parceiro-historico').replaceChildren(...(rows.length ? rows : [elemento('p', 'Nenhuma venda neste período.')]));
  }
  function pagamentos(dados) {
    const rows = dados.pagamentos.map(repasse => {
      const card = elemento('article');
      card.append(elemento('h3', 'Repasse da venda ' + repasse.venda),
        elemento('p', data(repasse.data) + ' · ' + moeda(repasse.valorCentavos)),
        ...(repasse.comissaoEstornadaCentavos ? [elemento('p', 'Devolução após registro: ' + moeda(repasse.comissaoEstornadaCentavos))] : []),
        ...(repasse.statusVenda === 'estornado' ? [elemento('p', 'A venda foi estornada após o repasse registrado.')] : []));
      return card;
    });
    id('parceiro-pagamentos').replaceChildren(...(rows.length ? rows : [elemento('p', 'Nenhum repasse conciliado neste período.')]));
  }
  function sair() {
    operacao++;
    token = '';
    login.reset();
    filtros.reset();
    painel.hidden = id('parceiro-sair').hidden = true;
    id('parceiro-acesso').hidden = false;
    id('parceiro-historico').replaceChildren();
    id('parceiro-pagamentos').replaceChildren();
    for (const seletor of ['parceiro-nome','parceiro-cupom','parceiro-atribuicoes','parceiro-vendas','parceiro-bruto','parceiro-pendente','parceiro-confirmada','parceiro-paga']) {
      id(seletor).textContent = '';
    }
    id('parceiro-link').removeAttribute('href');
  }
  async function carregar(botao) {
    const atual = ++operacao;
    status.textContent = 'Consultando dados…';
    if (botao) botao.disabled = true;
    try {
      const dados = await apiLoja('/team/vendas', { token, ...Object.fromEntries(new FormData(filtros)) });
      if (atual !== operacao) return;
      metricas(dados);
      vendas(dados);
      pagamentos(dados);
      painel.hidden = id('parceiro-sair').hidden = false;
      id('parceiro-acesso').hidden = true;
      status.textContent = '';
    } catch (erro) {
      if (atual !== operacao) return;
      if (/acesso inválido|expirado/i.test(erro.message)) sair();
      status.textContent = erro.message;
    } finally { if (botao) botao.disabled = false; }
  }
  login.addEventListener('submit', evento => {
    evento.preventDefault();
    token = login.elements.token.value.trim();
    login.reset();
    if (valido(token)) carregar(evento.submitter);
    else status.textContent = 'Código de acesso inválido.';
  });
  filtros.addEventListener('submit', evento => { evento.preventDefault(); carregar(evento.submitter); });
  id('parceiro-limpar').addEventListener('click', () => { filtros.reset(); carregar(); });
  id('parceiro-sair').addEventListener('click', () => { sair(); status.textContent = 'Você saiu do painel.'; });
  id('parceiro-copiar-cupom').addEventListener('click', () => copiar(id('parceiro-cupom').textContent));
  id('parceiro-copiar-link').addEventListener('click', () => copiar(id('parceiro-link').href));
  window.addEventListener('pagehide', sair);
  if (valido(convite)) { token = convite; carregar(); }
}
