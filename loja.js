const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const chaveCarrinho = 'razeon-carrinho-sessao';
const chaveCupom = 'razeon-cupom-sessao';
export const reais = valor => moeda.format(valor);
export const normalizarCupom = valor => String(valor || '').trim().toUpperCase();
export const normalizarCep = valor => String(valor || '').replace(/\D/g, '');

export async function apiLoja(path, body) {
  const base = document.querySelector('meta[name="razeon-api"]')?.content;
  const url = base ? new URL(path, base) : path;
  if (base && url.protocol !== 'https:') throw new Error('Endereço da API inválido.');
  const resposta = await fetch(url, {
    cache: 'no-store', redirect: 'error',
    ...(body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    })
  });
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.erro || 'Serviço indisponível. Tente novamente.');
  return dados;
}

let catalogo;
let consultarNovamenteEm = 0;
export function carregarOfertas() {
  if (Date.now() >= consultarNovamenteEm) catalogo = undefined;
  if (catalogo) return catalogo;
  consultarNovamenteEm = Date.now() + 30000;
  catalogo = apiLoja('/produto').then(dados => new Map(
    dados.ofertas.filter(o => [1, 2].includes(o.quantidade) && Number.isSafeInteger(o.centavos) && o.centavos > 0)
      .map(o => [o.quantidade, o])
  )).catch(erro => { catalogo = undefined; throw erro; });
  return catalogo;
}

export function acompanharOfertas(atualizar) {
  let timer;
  let expiraEm = Infinity;
  let revisao = 0;
  async function conferir() {
    const vez = ++revisao;
    clearTimeout(timer);
    if (Date.now() >= expiraEm) {
      consultarNovamenteEm = 0;
      atualizar(new Map(), false);
    }
    try {
      const ofertas = await carregarOfertas();
      if (vez !== revisao) return;
      const agora = Date.now();
      expiraEm = Math.min(...[...ofertas.values()].map(oferta => oferta.expiraEm ?? Infinity));
      const vigentes = new Map([...ofertas].filter(([, oferta]) => !oferta.expiraEm || oferta.expiraEm > agora));
      atualizar(vigentes, vigentes.size !== ofertas.size);
      if (Number.isFinite(expiraEm)) timer = setTimeout(conferir, Math.min(2147483647, Math.max(1000, expiraEm - agora)));
    } catch {
      if (vez === revisao) atualizar(new Map(), true);
    }
  }
  const retomar = () => { if (!document.hidden) conferir(); };
  document.addEventListener('visibilitychange', retomar);
  window.addEventListener('pageshow', retomar);
  conferir();
}

let carrinho = { quantidade: 0, cupom: '' };
try {
  const quantidade = Number(sessionStorage.getItem(chaveCarrinho));
  carrinho = { quantidade: [1, 2].includes(quantidade) ? quantidade : 0,
    cupom: normalizarCupom(sessionStorage.getItem(chaveCupom)).slice(0, 40) };
} catch {}

export function lerCarrinho() { return { ...carrinho }; }

export function salvarCarrinho(quantidade, cupom = carrinho.cupom) {
  if (![0, 1, 2].includes(quantidade)) return;
  carrinho = { quantidade, cupom: normalizarCupom(cupom).slice(0, 40) };
  try {
    if (quantidade) {
      sessionStorage.setItem(chaveCarrinho, String(quantidade));
    } else {
      sessionStorage.removeItem(chaveCarrinho);
    }
    if (carrinho.cupom) sessionStorage.setItem(chaveCupom, carrinho.cupom);
    else sessionStorage.removeItem(chaveCupom);
  } catch {
    // A navegação na página continua funcionando em memória.
  }
  window.dispatchEvent(new CustomEvent('razeon-carrinho', { detail: lerCarrinho() }));
}

export async function validarCupom(quantidade, codigo) {
  if (!codigo) return { percentual: 0 };
  const dados = await apiLoja('/validar-cupom', { quantidade, cupom: codigo });
  const percentual = Number(dados.desconto_percentual);
  if (!dados.valido || !Number.isFinite(percentual) || percentual <= 0 || percentual > 100) {
    throw new Error('Cupom inválido ou inativo.');
  }
  return { percentual, oferta: dados.oferta, totalProdutosCentavos: dados.totalProdutosCentavos };
}

export function mostrarPreco(elemento, oferta, percentual = 0, compacto = false) {
  if (!oferta) return;
  const total = oferta.centavos - Math.round(oferta.centavos * percentual / 100);
  const referencia = oferta.referenciaCentavos;
  if (compacto || !(referencia > total)) {
    elemento.textContent = reais(total / 100);
  } else {
    const anterior = document.createElement('s');
    anterior.className = 'razeon-preco-anterior';
    anterior.textContent = (oferta.quantidade > 1 ? 'Avulsos ' : 'De ') + reais(referencia / 100);
    const atual = document.createElement('strong');
    atual.className = 'razeon-preco-atual';
    atual.textContent = reais(total / 100);
    const detalhe = document.createElement('small');
    detalhe.className = 'razeon-preco-detalhe';
    detalhe.textContent = Math.round((referencia - total) * 100 / referencia) + '% de economia · '
      + reais((referencia - total) / 100) + (oferta.quantidade > 1 ? ' · ' + reais(total / oferta.quantidade / 100) + ' por pote' : '');
    elemento.replaceChildren(anterior,atual,detalhe);
  }
}

export async function consultarFrete(cep, quantidade = 1, bairro = '') {
  const postal = normalizarCep(cep);
  if (postal.length !== 8) throw new Error('Informe um CEP válido.');
  const dados = await apiLoja('/calcular-frete', { cep: postal, quantidade, bairro, cupom:lerCarrinho().cupom });
  const opcoes = Array.isArray(dados.opcoes) ? dados.opcoes.filter(o =>
    (Number.isFinite(o.preco) && o.preco >= 0) || (o.id === 'entrega_local' && o.preco === null)) : [];
  const cotadas = opcoes.filter(o => !o.exigeAprovacao && Number.isFinite(o.preco));
  return {
    opcoes, nacionalIndisponivel: Boolean(dados.nacionalIndisponivel),
    menorCentavos: cotadas.length ? Math.min(...cotadas.map(o => Math.round(o.preco * 100))) : null
  };
}

export function preencherResumo(elemento, oferta, percentual = 0, frete = null) {
  const subtotal = oferta?.centavos ?? null;
  const desconto = subtotal === null ? 0 : Math.round(subtotal * percentual / 100);
  const cotado = Number.isSafeInteger(frete) && frete >= 0;
  const valores = {
    subtotal: subtotal === null ? 'Indisponível' : reais(subtotal / 100),
    desconto: desconto ? '− ' + reais(desconto / 100) : '—',
    frete: cotado ? 'A partir de ' + reais(frete / 100) : 'A confirmar',
    total: subtotal !== null && cotado ? 'A partir de ' + reais((subtotal - desconto + frete) / 100) : 'A confirmar'
  };
  for (const [nome, valor] of Object.entries(valores)) elemento.querySelector('[data-valor="' + nome + '"]').textContent = valor;
  mostrarPreco(elemento.querySelector('[data-valor="subtotal"]'), oferta);
  const produtos = elemento.querySelector('[data-valor="produtos-com-desconto"]');
  if (produtos) {
    produtos.parentElement.hidden = !desconto;
    produtos.textContent = desconto ? reais((subtotal - desconto) / 100) : '—';
  }
}
