const id = nome => document.getElementById(nome);
const trilho = id('produto-trilho');
const slides = [...trilho.querySelectorAll('.produto-slide')];
const miniaturas = [...id('produto-miniaturas').querySelectorAll('button')];
const ampliacao = id('produto-ampliacao');
const fotoGrande = id('produto-foto-grande');
const zoom = id('produto-zoom');
const anterior = id('produto-anterior');
const proxima = id('produto-proxima');
const dialogAnterior = id('produto-dialog-anterior');
const dialogProxima = id('produto-dialog-proxima');
let ativo = 0;
let ampliado = 0;

function selecionar(indice, deslocar = true) {
  ativo = Math.max(0, Math.min(slides.length - 1, indice));
  if (deslocar) {
    trilho.scrollTo({ left: ativo * trilho.clientWidth });
  }
  miniaturas.forEach((miniatura, i) => miniatura.setAttribute('aria-pressed', String(i === ativo)));
  slides.forEach((slide, i) => { slide.tabIndex = i === ativo ? 0 : -1; });
  id('produto-contagem').textContent = (ativo + 1) + ' de ' + slides.length;
  anterior.disabled = ativo === 0;
  proxima.disabled = ativo === slides.length - 1;
}

let quadro;
trilho.addEventListener('scroll', () => {
  cancelAnimationFrame(quadro);
  quadro = requestAnimationFrame(() => {
    const proximo = Math.round(trilho.scrollLeft / trilho.clientWidth);
    if (proximo !== ativo) selecionar(proximo, false);
  });
}, { passive: true });
miniaturas.forEach((miniatura, i) => miniatura.addEventListener('click', () => selecionar(i)));
anterior.addEventListener('click', () => selecionar(ativo - 1));
proxima.addEventListener('click', () => selecionar(ativo + 1));

function definirZoom(ampliar) {
  fotoGrande.parentElement.classList.toggle('ampliada', ampliar);
  zoom.setAttribute('aria-pressed', String(ampliar));
  zoom.textContent = ampliar ? 'Reduzir imagem' : 'Ampliar detalhes';
  if (!ampliar) fotoGrande.parentElement.scrollTo(0, 0);
}

function verImagem(indice) {
  ampliado = Math.max(0, Math.min(slides.length - 1, indice));
  const imagem = slides[ampliado].querySelector('img');
  fotoGrande.src = slides[ampliado].href;
  fotoGrande.alt = imagem.alt;
  fotoGrande.width = Number(imagem.getAttribute('width'));
  fotoGrande.height = Number(imagem.getAttribute('height'));
  dialogAnterior.disabled = ampliado === 0;
  dialogProxima.disabled = ampliado === slides.length - 1;
  id('produto-ampliacao-titulo').textContent = 'Imagem ' + (ampliado + 1) + ' de ' + slides.length;
  definirZoom(false);
}

slides.forEach((slide, i) => slide.addEventListener('click', evento => {
  evento.preventDefault();
  verImagem(i);
  ampliacao.showModal();
}));
dialogAnterior.addEventListener('click', () => verImagem(ampliado - 1));
dialogProxima.addEventListener('click', () => verImagem(ampliado + 1));
zoom.addEventListener('click', () => definirZoom(zoom.getAttribute('aria-pressed') !== 'true'));
ampliacao.addEventListener('keydown', evento => {
  if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return;
  if (zoom.getAttribute('aria-pressed') === 'true') return;
  evento.preventDefault();
  verImagem(ampliado + (evento.key === 'ArrowLeft' ? -1 : 1));
});
trilho.addEventListener('keydown', evento => {
  if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return;
  evento.preventDefault();
  selecionar(ativo + (evento.key === 'ArrowLeft' ? -1 : 1));
  slides[ativo].focus({ preventScroll: true });
});

document.querySelectorAll('[data-ir-checkout]').forEach(link => link.addEventListener('click', evento => {
  if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
  evento.preventDefault();
  if (location.hash !== '#checkout') history.pushState(null, '', '#checkout');
  id('checkout').scrollIntoView({ block: 'start' });
  id('checkout-titulo').focus({ preventScroll: true });
}));
const acoesVisiveis = new Set();
const observador = new IntersectionObserver(entradas => {
  for (const entrada of entradas) {
    if (entrada.isIntersecting) acoesVisiveis.add(entrada.target);
    else acoesVisiveis.delete(entrada.target);
  }
  id('produto-barra').hidden = acoesVisiveis.size > 0;
});
for (const alvo of [id('checkout'),id('produto-frete'),document.querySelector('.produto-compra [data-ir-checkout]')]) {
  if (alvo) observador.observe(alvo);
}
selecionar(0, false);
