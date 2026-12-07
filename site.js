import { cabecalho, rodape, dialogos } from './site-layout.js';
import {
  apiLoja, acompanharOfertas, consultarFrete, lerCarrinho, normalizarCep, normalizarCupom,
  preencherResumo, salvarCarrinho, validarCupom
} from './loja.js';

document.body.classList.add('site');
const pages = document.querySelector('meta[name="razeon-pages"]')?.content === 'true';
export const institucional = document.querySelector('meta[name="razeon-modo"]')?.content === 'institucional';
const topo = document.querySelector('[data-site-header]');
topo.innerHTML = cabecalho;
document.querySelector('[data-site-footer]').innerHTML = rodape;
if (!pages) apiLoja('/atendimento-contato').then(({ whatsapp, email }) => {
  const telefone = typeof whatsapp === 'string' && whatsapp.match(/^55([1-9]{2})([2-9]\d{3,4})(\d{4})$/);
  if (telefone) for (const link of document.querySelectorAll('[data-atendimento-whatsapp]')) {
    link.href = 'https://wa.me/' + whatsapp;
    link.textContent = 'WhatsApp (' + telefone[1] + ') ' + telefone[2] + '-' + telefone[3];
  }
  if (typeof email === 'string' && /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(email)) {
    for (const link of document.querySelectorAll('[data-atendimento-email]')) {
      link.href = 'mailto:' + email;
      link.textContent = email;
    }
  }
}).catch(() => {});
document.body.insertAdjacentHTML('beforeend', dialogos);
if (institucional) {
  topo.querySelector('.home-top').innerHTML = '<a href="https://razeon-checkout.mtdressonante2008.workers.dev/produtos.html#checkout">Comprar na loja RAZEON</a>';
  topo.querySelector('#abrir-carrinho').remove();
  document.querySelector('#carrinho-dialog').remove();
  document.querySelector('[data-site-footer] a[href="revenda.html"]').remove();
  document.querySelector('[data-site-footer] a[href="atendimento.html"]').textContent = 'Atendimento e privacidade';
  const acessorios = document.createElement('a');
  acessorios.href = 'produtos.html#accessories';
  acessorios.textContent = 'Accessories';
  document.querySelector('[data-site-footer] a[href="produtos.html"]').after(acessorios);
}
if (document.querySelector('meta[name="razeon-estatico"]')?.content === 'true') {
  for (const link of document.querySelectorAll('[data-site-header] a[href="conta.html"], [data-site-footer] a[href="conta.html"]')) {
    link.href = 'https://razeon-checkout.mtdressonante2008.workers.dev/conta.html';
  }
  document.querySelector('[data-site-footer] a[href="pedidos.html"]')?.remove();
  const clube = document.createElement('a');
  clube.href = 'clube.html';
  clube.textContent = 'Clube RAZEON';
  document.querySelector('[data-site-footer] a[href="produtos.html"]').after(clube);
}
const home = document.body.dataset.pagina === 'index';
if (!home) {
  topo.querySelector('.home-logo').removeAttribute('aria-current');
  for (const link of topo.querySelectorAll('a[href^="#"]')) link.href = 'index.html' + link.hash;
}

const id = nome => document.getElementById(nome);
const menu = topo.querySelector('.home-menu');
menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { menu.open = false; }));
const busca = id('busca-dialog');
const consulta = id('busca-termo');
const normalizar = valor => valor.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '').trim();
const produto = normalizar(id('busca-produto').textContent);
id('abrir-busca').addEventListener('click', () => busca.showModal());
busca.addEventListener('keydown', evento => {
  if (evento.key === 'Escape') { evento.preventDefault(); busca.close(); }
});
consulta.addEventListener('input', () => {
  const achou = normalizar(consulta.value).split(/\s+/).every(termo => produto.includes(termo));
  id('busca-produto').hidden = !achou;
  id('busca-vazia').hidden = achou;
});

let mostrarCarrinho;
export function abrirCarrinho() { mostrarCarrinho?.(); }
if (!institucional) {
const carrinho = id('carrinho-dialog');
const campoCupom = id('carrinho-cupom');
const campoCep = id('carrinho-cep');
const statusCupom = id('carrinho-status-cupom');
const statusFrete = id('carrinho-status-frete');
let ofertas = new Map();
let aplicado;
let cotacao;
let versaoCupom = 0;
let versaoFrete = 0;

function atualizarCarrinho() {
  const { quantidade, cupom } = lerCarrinho();
  id('carrinho-contagem').textContent = quantidade;
  id('abrir-carrinho').setAttribute('aria-label',
    quantidade ? 'Abrir carrinho, ' + quantidade + (quantidade === 1 ? ' pote' : ' potes') : 'Abrir carrinho vazio');
  id('carrinho-vazio').hidden = Boolean(quantidade);
  id('carrinho-item').hidden = !quantidade;
  if (!quantidade) return;
  id('carrinho-quantidade').value = String(quantidade);
  id('carrinho-checkout').href = 'produtos.html?quantidade=' + quantidade + '#checkout';
  preencherResumo(id('carrinho-resumo'), ofertas.get(quantidade),
    aplicado?.quantidade === quantidade && aplicado?.cupom === cupom ? aplicado.percentual : 0,
    cotacao?.quantidade === quantidade && cotacao?.cep === normalizarCep(campoCep.value) ? cotacao.centavos : null);
}

async function aplicarCupom() {
  const { quantidade } = lerCarrinho();
  if (!quantidade) return;
  const cupom = normalizarCupom(campoCupom.value);
  const versao = ++versaoCupom;
  aplicado = null;
  statusCupom.textContent = cupom ? 'Validando cupom…' : '';
  atualizarCarrinho();
  try {
    const { percentual, oferta } = await validarCupom(quantidade, cupom);
    if (versao !== versaoCupom) return;
    if (oferta) ofertas.set(quantidade, oferta);
    aplicado = { quantidade, cupom, percentual };
    salvarCarrinho(quantidade, cupom);
    statusCupom.textContent = cupom ? 'Cupom aplicado.' : 'Cupom removido.';
  } catch (erro) {
    if (versao !== versaoCupom) return;
    salvarCarrinho(quantidade, '');
    statusCupom.textContent = erro.message;
  }
}

mostrarCarrinho = function () {
  if (pages) {
    location.href = 'produtos.html?carrinho=1';
    return;
  }
  if (carrinho.open) return;
  campoCupom.value = lerCarrinho().cupom;
  atualizarCarrinho();
  carrinho.showModal();
  if (lerCarrinho().cupom && ofertas.size) aplicarCupom();
};

if (!pages) acompanharOfertas(dados => {
  versaoCupom++;
  aplicado = null;
  ofertas = new Map(dados);
  atualizarCarrinho();
  if (carrinho.open && ofertas.size && lerCarrinho().cupom) aplicarCupom();
});

id('abrir-carrinho').addEventListener('click', abrirCarrinho);
if (document.body.dataset.pagina === 'produtos') {
  id('carrinho-checkout').addEventListener('click', evento => {
    if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
    evento.preventDefault();
    const destino = evento.currentTarget.href;
    if (destino !== location.href) history.pushState(null, '', destino);
    carrinho.close();
    window.dispatchEvent(new CustomEvent('razeon-finalizar', { detail: lerCarrinho() }));
    id('checkout').scrollIntoView({ block: 'start' });
    id('checkout-titulo').focus({ preventScroll: true });
  });
}
id('carrinho-quantidade').addEventListener('change', evento => {
  versaoFrete++;
  cotacao = null;
  statusFrete.textContent = '';
  salvarCarrinho(Number(evento.target.value));
  aplicarCupom();
});
id('carrinho-remover').addEventListener('click', () => {
  versaoCupom++;
  versaoFrete++;
  aplicado = cotacao = null;
  campoCupom.value = campoCep.value = statusCupom.textContent = statusFrete.textContent = '';
  salvarCarrinho(0);
  carrinho.querySelector('.home-dialog-close button').focus();
});
campoCupom.addEventListener('input', () => {
  versaoCupom++;
  aplicado = null;
  const { quantidade } = lerCarrinho();
  salvarCarrinho(quantidade, '');
  statusCupom.textContent = '';
});
id('carrinho-form-cupom').addEventListener('submit', evento => {
  evento.preventDefault();
  aplicarCupom();
});
campoCep.addEventListener('input', () => {
  versaoFrete++;
  cotacao = null;
  statusFrete.textContent = '';
  atualizarCarrinho();
});
id('carrinho-form-frete').addEventListener('submit', async evento => {
  evento.preventDefault();
  const { quantidade } = lerCarrinho();
  if (!quantidade) return;
  const cep = normalizarCep(campoCep.value);
  const versao = ++versaoFrete;
  statusFrete.textContent = 'Consultando frete…';
  try {
    const dados = await consultarFrete(cep, quantidade);
    if (versao !== versaoFrete) return;
    cotacao = { cep, quantidade, centavos: dados.menorCentavos };
    statusFrete.textContent = dados.menorCentavos !== null ? 'Estimativa de frete. Confirme a opção no checkout.'
      : dados.opcoes.length ? 'A entrega depende de aprovação da equipe.' : 'Nenhuma cotação disponível para esse CEP.';
    atualizarCarrinho();
  } catch {
    if (versao === versaoFrete) statusFrete.textContent = 'Consulta de frete indisponível. Tente novamente.';
  }
});
window.addEventListener('razeon-carrinho', atualizarCarrinho);
atualizarCarrinho();
const url = new URL(location.href);
if (url.searchParams.get('carrinho') === '1') {
  url.searchParams.delete('carrinho');
  history.replaceState(history.state, '', url);
  abrirCarrinho();
}
}
