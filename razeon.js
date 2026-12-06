import { abrirCarrinho, institucional } from './site.js';
import { apiLoja as api, acompanharOfertas, consultarFrete, lerCarrinho, normalizarCep, normalizarCupom, preencherResumo, mostrarPreco, reais, salvarCarrinho, validarCupom } from './loja.js';

const $ = id => document.getElementById(id);
const local = document.body.dataset.local === 'true';
const pagina = document.body.dataset.pagina;
const tokenValido = valor => typeof valor === 'string' && /^[a-f0-9]{64}$/.test(valor);
const chaveSessao = 'razeon-pedido-sessao';
const statusPedido = {
  rascunho: 'Aguardando aprovação da entrega', criando_pix: 'Conferindo criação do Pix',
  pix_pendente: 'Aguardando pagamento do Pix', pago: 'Pagamento confirmado',
  expirado: 'Cobrança expirada', cancelado: 'Cobrança cancelada', estornado: 'Pagamento estornado'
};

const dadosForm = form => Object.fromEntries(new FormData(form));
function mensagem(texto) { $('retorno').textContent = texto; }
function elemento(tag, texto, classe) {
  const el = document.createElement(tag);
  if (texto) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
}

function executar(botao, acao, erro = mensagem) {
  if (botao?.disabled) return;
  if (botao) botao.disabled = true;
  Promise.resolve().then(acao).catch(e => erro(e.message)).finally(() => {
    if (botao) botao.disabled = false;
  });
}

function form(id, acao) {
  const el = $(id);
  el.addEventListener('submit', evento => {
    evento.preventDefault();
    executar(evento.submitter, () => acao(dadosForm(el), el));
  });
}

function foto(revisao) {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(revisao.foto_png || '') || revisao.foto_png.length > 60000) return null;
  const img = elemento('img', '', 'foto-avaliacao');
  img.src = 'data:image/png;base64,' + revisao.foto_png;
  img.alt = 'Foto enviada com a avaliação';
  img.loading = 'lazy';
  return img;
}

function cartao(revisao) {
  const item = elemento('article', '', 'card');
  const n = Number(revisao.estrelas);
  const estrelas = elemento('p', '★'.repeat(n) + '☆'.repeat(5 - n), 'estrelas');
  estrelas.setAttribute('aria-label', n + ' de 5 estrelas');
  item.append(elemento('h2', revisao.nome_publico), estrelas);
  if (revisao.compraVerificada) item.append(elemento('p', 'Compra verificada'));
  item.append(elemento('p', revisao.comentario));
  const imagem = foto(revisao);
  if (imagem) item.append(imagem);
  return item;
}

async function carregarAvaliacoes() {
  const statusProduto = $('produto-avaliacoes-status');
  try {
    const dados = await api('/avaliacoes');
    const resumo = dados.total
      ? new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(dados.media)
        + ' de 5 · ' + dados.total + (dados.total === 1 ? ' avaliação' : ' avaliações')
      : 'Ainda não há avaliações publicadas.';
    $('media').textContent = statusProduto && !dados.total ? 'Ver avaliações' : resumo;
    if (statusProduto) statusProduto.textContent = resumo;
    $('lista-avaliacoes')?.replaceChildren(...dados.avaliacoes.map(cartao));
  } catch {
    $('media').textContent = 'Avaliações temporariamente indisponíveis.';
    if (statusProduto) statusProduto.textContent = $('media').textContent;
  }
}

function segredoFragmento(chave) {
  const token = new URLSearchParams(location.hash.slice(1)).get(chave);
  if (token) history.replaceState(null, '', location.pathname + location.search);
  return tokenValido(token) ? token : '';
}

async function pngFoto(arquivo) {
  if (!arquivo?.size) return null;
  if (arquivo.size > 5_000_000 || !['image/png', 'image/jpeg', 'image/webp'].includes(arquivo.type)) {
    throw new Error('Use uma foto PNG, JPEG ou WebP de até 5 MB.');
  }
  const bitmap = await createImageBitmap(arquivo);
  try {
    for (const lado of [384, 240, 128]) {
      const proporcao = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * proporcao));
      canvas.height = Math.max(1, Math.round(bitmap.height * proporcao));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const original = atob(canvas.toDataURL('image/png').split(',')[1]);
      let normalizado = original.slice(0, 8);
      for (let i = 8; i + 12 <= original.length;) {
        const tamanho = (original.charCodeAt(i) * 16777216) + (original.charCodeAt(i + 1) << 16)
          + (original.charCodeAt(i + 2) << 8) + original.charCodeAt(i + 3);
        const fim = i + 12 + tamanho;
        if (['IHDR', 'IDAT', 'IEND'].includes(original.slice(i + 4, i + 8))) normalizado += original.slice(i, fim);
        i = fim;
      }
      const base64 = btoa(normalizado);
      if (base64.length <= 60000) return base64;
    }
    throw new Error('Escolha uma foto menor.');
  } finally { bitmap.close(); }
}

if (local) document.body.prepend(elemento('p', 'Ambiente local · use somente dados fictícios', 'aviso-local'));

if (pagina === 'produtos' && document.querySelector('meta[name="razeon-estatico"]')?.content !== 'true') carregarAvaliacoes();
if (pagina === 'produtos' && !institucional) {
  const checkout = $('checkout-form');
  const quantidade = $('produto-quantidade');
  const campoCupom = $('checkout-cupom');
  const quantidadeUrl = new URLSearchParams(location.search).get('quantidade');
  const carrinho = lerCarrinho();
  if (['1', '2'].includes(quantidadeUrl)) checkout.elements.quantidade.value = quantidadeUrl;
  else if (carrinho.quantidade) checkout.elements.quantidade.value = carrinho.quantidade;
  const cupomDivulgado = normalizarCupom(new URLSearchParams(location.search).get('cupom'));
  campoCupom.value = /^[A-Z0-9_-]{3,40}$/.test(cupomDivulgado) ? cupomDivulgado : carrinho.cupom;
  let ofertas = new Map();
  let catalogoIndisponivel = false;
  let percentual = 0;
  let frete = null;
  let versaoCupom = 0;
  let versaoFrete = 0;
  const atualizar = () => {
    quantidade.value = checkout.elements.quantidade.value;
    const oferta = ofertas.get(Number(quantidade.value));
    preencherResumo($('checkout-resumo'), oferta, percentual, frete);
    document.querySelectorAll('[data-preco-produto]').forEach(el => {
      if (oferta) mostrarPreco(el, oferta, percentual, Boolean(el.closest('.produto-barra')));
      else el.textContent = catalogoIndisponivel ? 'Preço indisponível' : 'Consultando preço…';
    });
    $('checkout-cupom-ajuda').hidden = !oferta?.aceitaCupom || Boolean(percentual);
    $('produto-adicionar').disabled = !oferta;
  };
  atualizar();
  acompanharOfertas((dados, indisponivel) => {
    versaoCupom++;
    percentual = 0;
    ofertas = new Map(dados);
    catalogoIndisponivel = indisponivel;
    atualizar();
    if (campoCupom.value && ofertas.size) aplicarCupomCheckout();
  });
  function limparFrete() {
    versaoFrete++;
    frete = null;
    $('checkout-frete-opcoes').hidden = true;
    checkout.elements.servicoFrete.replaceChildren();
    checkout.elements.freteEstimadoCentavos.value = '';
    $('checkout-frete-status').textContent = '';
    atualizar();
  }
  async function aplicarCupomCheckout() {
    const versao = ++versaoCupom;
    const codigo = normalizarCupom(campoCupom.value);
    const unidades = Number(checkout.elements.quantidade.value);
    const status = $('checkout-cupom-status');
    status.textContent = codigo ? 'Validando cupom…' : '';
    percentual = 0;
    atualizar();
    try {
      const desconto = await validarCupom(unidades, codigo);
      if (versao !== versaoCupom) return;
      if (desconto.oferta) ofertas.set(unidades,desconto.oferta);
      percentual = desconto.percentual;
      if (lerCarrinho().cupom !== codigo) salvarCarrinho(lerCarrinho().quantidade, codigo);
      status.textContent = codigo ? 'Cupom aplicado.' : '';
    } catch (erro) {
      if (versao !== versaoCupom) return;
      status.textContent = erro.message;
    }
    atualizar();
  }
  function alterarQuantidade() {
    limparFrete();
    if (lerCarrinho().quantidade) salvarCarrinho(Number(checkout.elements.quantidade.value));
    aplicarCupomCheckout();
  }
  checkout.elements.quantidade.addEventListener('change', alterarQuantidade);
  quantidade.addEventListener('change', () => {
    checkout.elements.quantidade.value = quantidade.value;
    alterarQuantidade();
  });
  campoCupom.addEventListener('input', () => {
    versaoCupom++;
    percentual = 0;
    $('checkout-cupom-status').textContent = '';
    if (lerCarrinho().cupom) salvarCarrinho(lerCarrinho().quantidade, '');
    atualizar();
  });
  checkout.elements.cep.addEventListener('input', limparFrete);
  checkout.elements.bairro.addEventListener('input', limparFrete);
  checkout.elements.modalidadeEntrega.addEventListener('change', limparFrete);
  window.addEventListener('razeon-finalizar', evento => {
    checkout.elements.quantidade.value = String(evento.detail.quantidade);
    campoCupom.value = evento.detail.cupom;
    limparFrete();
    aplicarCupomCheckout();
  });
  $('produto-adicionar').addEventListener('click', () => {
    salvarCarrinho(Number(quantidade.value), percentual ? normalizarCupom(campoCupom.value) : '');
    $('produto-status-carrinho').hidden = false;
    $('produto-status-carrinho').textContent = quantidade.value === '1' ? '1 pote no carrinho.' : '2 potes no carrinho.';
    $('produto-ver-carrinho').hidden = false;
  });
  $('produto-ver-carrinho').addEventListener('click', evento => {
    evento.preventDefault();
    abrirCarrinho();
  });
  const retornoFrete = $('produto-retorno-frete');
  $('produto-frete').addEventListener('submit', evento => {
    evento.preventDefault();
    executar(evento.submitter, async () => {
      const { cep } = dadosForm($('produto-frete'));
      retornoFrete.textContent = 'Consultando frete…';
      const { opcoes, menorCentavos } = await consultarFrete(cep);
      const linhas = opcoes.map(o => o.nome + ' ' + (o.preco === null ? 'com taxa a confirmar' : reais(o.preco))
        + (Number.isInteger(o.prazoDias) ? ' · ' + o.prazoDias + ' dias' : ''));
      retornoFrete.textContent = linhas.length ? 'Estimativa de 1 pote: ' + linhas.join(' / ')
        : 'Nenhuma estimativa disponível para esse CEP.';
      if (!checkout.elements.cep.value) checkout.elements.cep.value = cep;
      if (quantidade.value === '1' && normalizarCep(checkout.elements.cep.value) === normalizarCep(cep)
        && checkout.elements.modalidadeEntrega.value !== 'retirada_ramos') {
        frete = menorCentavos;
        atualizar();
      }
    }, () => { retornoFrete.textContent = 'A consulta de frete está indisponível. Tente novamente ou fale com o atendimento.'; });
  });
  $('cupom').addEventListener('click', aplicarCupomCheckout);
  checkout.elements.servicoFrete.addEventListener('change', evento => {
    const selecionada = evento.currentTarget.selectedOptions[0];
    frete = selecionada?.value && selecionada.dataset.centavos !== undefined ? Number(selecionada.dataset.centavos) : null;
    checkout.elements.freteEstimadoCentavos.value = frete ?? '';
    atualizar();
  });
  $('frete').addEventListener('click', async () => {
    const status = $('checkout-frete-status');
    const cep = normalizarCep(checkout.elements.cep.value);
    const versao = ++versaoFrete;
    status.textContent = 'Consultando frete…';
    try {
      const dados = await consultarFrete(cep, Number(quantidade.value), checkout.elements.bairro.value);
      if (versao !== versaoFrete) return;
      const escolha = checkout.elements.servicoFrete;
      escolha.replaceChildren(new Option('Selecione uma modalidade',''), ...dados.opcoes.map(o => {
          const prazo = o.prazoDias ? ' · ' + o.prazoDias + ' dias úteis de transporte'
            : [o.diasEntrega, o.prazoLocalDias ? 'até ' + o.prazoLocalDias + ' dias úteis' : '', o.instrucoes].filter(Boolean).map(t => ' · ' + t).join('');
        const valor = o.preco === null ? 'Taxa a confirmar' : reais(o.preco);
        const opcao = new Option(o.nome + ' · ' + valor + (o.exigeAprovacao ? ' · aprovação necessária' : '') + prazo, String(o.id));
        if (!o.exigeAprovacao && o.preco !== null) opcao.dataset.centavos = String(Math.round(o.preco * 100));
        return opcao;
      }));
      $('checkout-frete-opcoes').hidden = !dados.opcoes.length;
      escolha.dispatchEvent(new Event('change'));
      status.textContent = dados.opcoes.length ? 'Entrega própria exige aprovação antes do Pix. A postagem nacional ocorre em até 3 dias úteis após o pagamento.'
        : dados.nacionalIndisponivel ? 'Cotação nacional indisponível para esta quantidade ou CEP.' : 'Nenhuma estimativa disponível para esse CEP.';
      atualizar();
    } catch {
      if (versao === versaoFrete) status.textContent = cep.length === 8
        ? 'Consulta de frete indisponível. Tente novamente.' : 'Informe um CEP válido.';
    }
  });
  let widgetTurnstile;
  if (!local) {
    const sitekey = document.querySelector('meta[name="razeon-turnstile"]')?.content;
    const aviso = elemento('p');
    aviso.setAttribute('role', 'status');
    $('antispam').after(aviso);
    if (sitekey) {
      const script = elemento('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      const indisponivel = () => {
        aviso.textContent = 'Verificação de segurança indisponível. Recarregue a página para tentar novamente.';
      };
      script.addEventListener('error', indisponivel);
      script.addEventListener('load', () => {
        if (!window.turnstile?.ready) return indisponivel();
        window.turnstile.ready(() => {
          try {
            widgetTurnstile = window.turnstile.render('#antispam', {
              sitekey,
              theme: 'dark',
              callback: () => { aviso.textContent = ''; },
              'error-callback': indisponivel,
              'expired-callback': () => { aviso.textContent = 'Verificação expirada. Aguarde a renovação.'; },
              'timeout-callback': () => { aviso.textContent = 'Verificação não concluída. Tente novamente no quadro de segurança.'; },
            });
          } catch {
            indisponivel();
          }
        });
      });
      document.head.append(script);
    }
  }
  form('checkout-form', async dados => {
    const oferta = ofertas.get(Number(dados.quantidade));
    if (!oferta) throw new Error('Preço indisponível. Atualize a página antes de continuar.');
    const token = local ? 'turnstile-ficticio' : dados['cf-turnstile-response'];
    if (!token) throw new Error('Conclua a verificação de segurança.');
    try {
      const pedido = await api('/criar-pedido-publico', { ...dados, precoExibidoCentavos:oferta.centavos,
        totalProdutosExibidoCentavos:oferta.centavos - Math.round(oferta.centavos * percentual / 100), turnstileToken: token });
      if (!tokenValido(pedido.acesso)) throw new Error('O servidor não retornou o código do pedido.');
      const credencial = { pedidoId: pedido.pedidoId, acesso: pedido.acesso };
      try { sessionStorage.setItem(chaveSessao, JSON.stringify(credencial)); } catch {}
      const retorno = $('retorno');
      const link = elemento('a', 'Acompanhar pedido');
      link.href = 'pedidos.html';
      const vincular = elemento('a', 'Vincular à minha conta');
      vincular.href = 'conta.html#vincular';
      const codigo = elemento('input');
      codigo.value = pedido.acesso;
      codigo.readOnly = true;
      codigo.setAttribute('aria-label', 'Código de acesso do pedido');
      retorno.replaceChildren(
        elemento('p', 'Pedido ' + pedido.pedidoId + ' registrado. Guarde o código de acesso.'),
        elemento('p', 'Produtos: ' + reais(pedido.valorProdutos) + (pedido.entregaAprovada ? ' · Frete: ' + reais(pedido.frete) : '. Entrega e valor final a confirmar.')),
        codigo, link, document.createTextNode(' · '), vincular
      );
      salvarCarrinho(0, '');
      checkout.reset();
      versaoCupom++;
      percentual = 0;
      $('checkout-cupom-status').textContent = '';
      limparFrete();
      atualizar();
    } finally {
      if (widgetTurnstile !== undefined) window.turnstile.reset(widgetTurnstile);
    }
  });
}

if (pagina === 'pedidos') {
  let pedidoAtual = null;
  let timer;
  let versao = 0;
  let totalParaConfirmar = null;
  const consulta = $('consultar');
  const idConta = new URLSearchParams(location.search).get('conta') || '';
  const porConta = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(idConta);
  const confirmacao = $('confirmacao-compra');
  const textoConfirmacao = $('confirmacao-texto');
  const limparPix = () => {
    if (!institucional) {
    $('pagar').hidden = true;
    totalParaConfirmar = null;
    $('confirmar-total').hidden = true;
    $('pagar').elements.confirmarTotal.checked = false;
    $('pix').hidden = true;
    $('fatura-pix').hidden = true;
    $('fatura-pix').removeAttribute('href');
    $('pedido-total').hidden = true;
    $('copia').value = '';
    $('qr').removeAttribute('src');
    }
    $('pedido-total').hidden = true;
    confirmacao.hidden = true;
    textoConfirmacao.textContent = '';
    $('retorno-arrependimento').textContent = '';
  };
  const credencial = ({ pedidoId, acesso }) => ({ pedidoId: pedidoId.trim(), acesso: acesso.trim() });
  let revisaoTermos = 0;
  async function exibirConfirmacao(dados) {
    const revisao = ++revisaoTermos;
    const compra = dados.contratacao;
    confirmacao.hidden = !compra;
    if (!compra) {
      textoConfirmacao.textContent = '';
      return;
    }
    const entrega = { entrega_local: 'Entrega local', envio_nacional: 'Envio nacional', retirada_ramos: 'Retirada' };
    textoConfirmacao.textContent = [
      compra.pagoEm ? 'Confirmação da contratação · RAZEON' : 'Condições do pedido antes do pagamento · RAZEON',
      'Fornecedor: 62.056.527 JOAO VICTOR FERNANDES DA SILVA · CNPJ 62.056.527/0001-95',
      'Ramos — Rio de Janeiro, RJ',
      'Atendimento: contato.razeon@gmail.com · WhatsApp (21) 99239-3272',
      '',
      'Pedido: ' + dados.pedidoId,
      ...(compra.pagoEm ? ['Pagamento confirmado em (UTC): ' + compra.pagoEm] : ['Pagamento ainda não confirmado.']),
      'Situação: ' + (statusPedido[dados.status] || 'Consulte o pedido'),
      'Produto: Creatina Monohidratada Micronizada RAZEON · 300 g',
      'Quantidade de potes: ' + compra.quantidade,
      'Produtos após descontos: ' + reais(compra.produtos),
      ...(compra.cupom ? ['Cupom aplicado: ' + compra.cupom] : []),
      'Entrega: ' + (entrega[dados.modalidadeEntrega] || 'Conforme o pedido'),
      ...(dados.modalidadeEntrega === 'envio_nacional' ? ['Serviço: ' + compra.servicoFrete] : []),
      ...(dados.instrucoesEntrega ? ['Condições da entrega: ' + dados.instrucoesEntrega] : []),
      'Frete: ' + reais(dados.frete),
      'Total original: ' + reais(dados.valorTotal),
      ...(compra.devolvido > 0 ? ['Total devolvido: ' + reais(compra.devolvido)] : []),
      ...(dados.estoqueEmRevisao ? ['Estoque em revisão. Aguarde orientação do atendimento.'] : []),
      '',
      'Arrependimento: solicite em Meus pedidos ou pelo atendimento em até sete dias corridos do recebimento. A devolução é sem custo.',
      ...(institucional ? [] : ['Termos de compra: https://razeonbrasil.github.io/termos-compra-1.2.txt'])
    ].join('\n');
    $('pedido-arrependimento').hidden = !compra.pagoEm;
    if (institucional) return;
    try {
      const resposta = await fetch('termos-compra-1.2.txt');
      if (!resposta.ok) return;
      const termos = await resposta.text();
      if (revisao === revisaoTermos && !confirmacao.hidden && termos.startsWith('TERMOS DE COMPRA RAZEON')) {
        textoConfirmacao.textContent += '\n\n' + termos;
      }
    } catch {
      // O arquivo dos termos também está disponível por link na página.
    }
  }
  function exibir(dados) {
    exibirConfirmacao(dados);
    mensagem((statusPedido[dados.status] || 'Status indisponível')
      + (dados.estoqueEmRevisao ? ' · Estoque em revisão. Aguarde o atendimento.' : '')
      + (dados.instrucoesEntrega ? ' · ' + dados.instrucoesEntrega : '')
      + (dados.codigoRastreio ? ' · Rastreamento: ' + dados.codigoRastreio : '')
      + (dados.qrExpirado ? ' · QR Code expirado. Fale com o atendimento.' : '')
      + (dados.atualizacaoIndisponivel ? ' · atualização temporariamente indisponível' : ''));
    $('pedido-total').hidden = false;
    $('pedido-frete-final').textContent = dados.entregaAprovada ? reais(dados.frete) : 'A confirmar';
    $('pedido-valor-final').textContent = dados.entregaAprovada ? reais(dados.valorTotal) : 'A confirmar';
    if (institucional) return ['rascunho', 'criando_pix', 'pix_pendente'].includes(dados.status);
    $('pagar').hidden = !dados.pagamentoHabilitado;
    const total = dados.pagamentoHabilitado && ['entrega_local','retirada_ramos'].includes(dados.modalidadeEntrega)
      ? Math.round(dados.valorTotal * 100) : null;
    if (total !== totalParaConfirmar) $('pagar').elements.confirmarTotal.checked = false;
    totalParaConfirmar = total;
    $('confirmar-total').hidden = total === null;
    $('pagar').elements.confirmarTotal.required = total !== null;
    const pix = dados.status === 'pix_pendente' && typeof dados.copiaECola === 'string';
    $('pix').hidden = !pix;
    const fatura = !pix && typeof dados.faturaHospedada === 'string' &&
      /^https:\/\/sandbox\.asaas\.com\/i\/[\w-]+\/?$/.test(dados.faturaHospedada);
    $('fatura-pix').hidden = !fatura;
    if (fatura) $('fatura-pix').href = dados.faturaHospedada;
    else $('fatura-pix').removeAttribute('href');
    $('simular').hidden = !local || !pix;
    $('copia').value = pix ? dados.copiaECola : '';
    const qr = pix && !local && typeof dados.qrCode === 'string'
      && dados.qrCode.length < 200000 && /^[A-Za-z0-9+/]+=*$/.test(dados.qrCode);
    $('qr').hidden = !qr;
    if (qr) $('qr').src = 'data:image/png;base64,' + dados.qrCode;
    else $('qr').removeAttribute('src');
    $('validade').textContent = dados.expiracao ? 'Validade informada: ' + dados.expiracao : '';
    return ['rascunho', 'criando_pix', 'pix_pendente'].includes(dados.status);
  }
  async function atualizar(atual = versao) {
    const pedido = pedidoAtual;
    if (!pedido) return;
    clearTimeout(timer);
    const dados = await api(porConta ? '/conta/pedido-status' : '/pedido-status', pedido);
    if (atual !== versao) return;
    if (exibir(dados)) timer = setTimeout(() => {
      if (document.hidden) return;
      atualizar(atual).catch(e => { if (atual === versao) mensagem(e.message); });
    }, 20000);
  }
  form('consultar', async dados => {
    clearTimeout(timer);
    limparPix();
    versao++;
    pedidoAtual = credencial(dados);
    await atualizar();
  });
  if (!institucional) form('pagar', async (dados, el) => {
    if (!pedidoAtual) return;
    const atual = ++versao;
    clearTimeout(timer);
    try {
      const resposta = await api(porConta ? '/conta/pedido-pix' : '/criar-pix-asaas', { ...pedidoAtual, cpf: dados.cpf,
        ...(el.elements.confirmarTotal.checked && totalParaConfirmar !== null ? {totalConfirmadoCentavos:totalParaConfirmar} : {}) });
      if (atual === versao) {
        exibir(resposta);
        await atualizar(atual);
      }
    } catch (e) {
      if (atual === versao) {
        await atualizar(atual).catch(() => {});
        mensagem(e.message);
      }
    } finally {
      el.reset();
    }
  });
  $('copiar')?.addEventListener('click', evento => executar(evento.currentTarget, async () => {
    await navigator.clipboard.writeText($('copia').value);
    mensagem('Código de Pix copiado.');
  }));
  $('confirmacao-salvar').addEventListener('click', () => {
    if (confirmacao.hidden || !pedidoAtual) return;
    const url = URL.createObjectURL(new Blob([textoConfirmacao.textContent], { type:'text/plain;charset=utf-8' }));
    const link = elemento('a');
    link.href = url;
    link.download = 'confirmacao-razeon-' + pedidoAtual.pedidoId + '.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('confirmacao-imprimir').addEventListener('click', () => {
    if (confirmacao.hidden) return;
    document.body.classList.add('imprimindo-confirmacao');
    try { window.print(); } finally { document.body.classList.remove('imprimindo-confirmacao'); }
  });
  $('pedido-arrependimento').addEventListener('click', evento => executar(evento.currentTarget, async () => {
    const atual = versao;
    if (confirmacao.hidden || !pedidoAtual) return;
    const resposta = await api(porConta ? '/conta/pedido-arrependimento' : '/pedido-arrependimento', pedidoAtual);
    if (atual === versao) {
      const data = new Date(resposta.recebidoEm * 1000).toLocaleString('pt-BR');
      $('retorno-arrependimento').textContent = 'Recebido em ' + data + '. Protocolo: ' + resposta.protocolo +
        '. O atendimento responderá em até cinco dias.';
    }
  }));
  $('simular')?.addEventListener('click', evento => executar(evento.currentTarget, async () => {
    await api('/simular-pagamento', pedidoAtual);
    await atualizar();
  }));
  $('esquecer').addEventListener('click', () => {
    versao++;
    clearTimeout(timer);
    pedidoAtual = null;
    try { sessionStorage.removeItem(chaveSessao); } catch {}
    consulta.reset();
    $('pagar')?.reset();
    limparPix();
    mensagem('Dados removidos desta sessão.');
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && pedidoAtual) atualizar().catch(e => mensagem(e.message));
  });
  try {
    const salvo = JSON.parse(sessionStorage.getItem(chaveSessao));
    if (salvo && tokenValido(salvo.acesso)) {
      consulta.elements.pedidoId.value = salvo.pedidoId;
      consulta.elements.acesso.value = salvo.acesso;
    }
  } catch {}
  if (porConta) {
    consulta.hidden = true;
    $('pedido-conta').hidden = false;
    pedidoAtual = { pedidoId: idConta };
    atualizar().catch(e => mensagem(e.message));
  }
}

if (pagina === 'avaliacoes') {
  carregarAvaliacoes();
  const token = institucional ? null : segredoFragmento('convite');
  const textual = document.querySelector('meta[name="razeon-avaliacao-textual"]')?.content === 'true';
  if (!institucional || textual) {
    $('avaliar').hidden = false;
    if ($('avaliar-suspenso')) $('avaliar-suspenso').hidden = true;
    const campoConsentimento = $('avaliar-consentimento');
    campoConsentimento.hidden = Boolean(token);
    campoConsentimento.querySelector('input').required = !token;
    let widget;
    if (!token && !local) {
      const sitekey = document.querySelector('meta[name="razeon-turnstile"]')?.content;
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = () => window.turnstile.ready(() => {
        widget = window.turnstile.render('#avaliar-antispam', { sitekey });
      });
      script.onerror = () => mensagem('A verificação de segurança está indisponível.');
      if (sitekey) document.head.append(script);
      else mensagem('A verificação de segurança está indisponível.');
    }
    form('form-avaliar', async dados => {
      const turnstileToken = local ? 'turnstile-ficticio' : dados['cf-turnstile-response'];
      if (!token && !turnstileToken) throw new Error('Conclua a verificação de segurança.');
      try {
        await api(token ? '/avaliar' : '/avaliar-experiencia', { token, estrelas: Number(dados.estrelas), nome: dados.nome,
          comentario: dados.comentario, foto: await pngFoto(dados.foto), consentimento: dados.consentimento === 'on', turnstileToken });
        $('form-avaliar').reset();
        mensagem('Avaliação recebida e encaminhada para moderação.');
      } finally {
        if (widget !== undefined) window.turnstile.reset(widget);
      }
    });
  }
}


if (pagina === 'qualidade' && $('verify')) {
  const lote = new URLSearchParams(location.search).get('lote');
  if (lote) $('verify').elements.lote.value = lote.slice(0, 40);
  const consultar = async ({ lote }) => {
    const dados = await api('/verify/lote?lote=' + encodeURIComponent(lote.trim()));
    const link = elemento('a', dados.titulo);
    if (!/^\/[\w%.-]+\.pdf$/i.test(dados.laudo_url)) throw new Error('Endereço de laudo indisponível.');
    link.href = dados.laudo_url;
    $('retorno').replaceChildren(link);
  };
  form('verify', consultar);
  if (lote) executar(null, () => consultar({ lote }));
}

if (pagina === 'calculadora') {
  form('calculadora', ({ peso, porcao }) => {
    const total = Math.floor(Number(peso) / Number(porcao));
    mensagem('Rendimento estimado: ' + total + (total === 1 ? ' porção completa.' : ' porções completas.'));
  });
}

if (pagina === 'moderacao') {
  async function moderacao() {
    const dados = await api('/admin/avaliacoes');
    mensagem(dados.avaliacoes.length ? '' : 'Nenhuma avaliação aguardando moderação.');
    $('lista-avaliacoes').replaceChildren(...dados.avaliacoes.map(revisao => {
      const item = cartao(revisao);
      if (revisao.espontanea && !revisao.compraVerificada) {
        const comprovar = elemento('button', 'Registrar compra externa conferida', 'secundario');
        comprovar.addEventListener('click', () => executar(comprovar, async () => {
          if (!confirm('Você conferiu o comprovante e confirmou que esta compra pertence à pessoa que enviou a avaliação?')) return;
          const referencia = prompt('Referência interna única da compra (12 a 64 caracteres, sem nomes, CPF ou e-mail)');
          if (referencia === null) return;
          await api('/admin/avaliacoes/comprovar', {id:revisao.id,referencia:referencia.trim(),conferida:true});
          await moderacao();
        }));
        item.append(comprovar);
      }
      for (const [status, texto] of [['publicada', 'Publicar'], ['rejeitada', 'Rejeitar']]) {
        const botao = elemento('button', texto, status === 'rejeitada' ? 'secundario' : '');
        botao.addEventListener('click', () => executar(botao, async () => {
          await api('/admin/avaliacoes/moderar', { id: revisao.id, status });
          await moderacao();
        }));
        item.append(botao);
      }
      return item;
    }));
  }
  executar(null, moderacao);
  form('convite', async dados => {
    const r = await api('/admin/avaliacoes/convite', dados);
    $('link-convite').textContent = new URL('avaliacoes.html#convite=' + r.token, location.href).href;
  });
  form('repasse-team', async (dados, el) => {
    await api('/admin/team/repasse', {
      pedidoId: dados.pedidoId, data: dados.data, referencia: dados.referencia.trim(),
      valorCentavos: Math.round(Number(dados.valor) * 100)
    });
    el.reset();
    mensagem('Repasse conciliado e registrado.');
  });
  form('acesso-team', async dados => {
    const r = await api('/admin/team/acesso', dados);
    $('link-team').textContent = new URL('parceiro.html#acesso=' + r.token, location.href).href;
  });
}
