import { apiLoja } from './loja.js';

const id = nome => document.getElementById(nome);
const elem = (tag, texto = '') => Object.assign(document.createElement(tag), { textContent: texto });
const pagina = document.body.dataset.pagina;
const rota = (acao, dados) => apiLoja('/disciplina/' + acao, dados);
const fragmento = new URLSearchParams(location.hash.slice(1));
export let rotinaAtual;

if (pagina === 'disciplina' && fragmento.has('cancelar')) {
  const token = fragmento.get('cancelar');
  history.replaceState(history.state, '', location.pathname + location.search);
  id('disciplina-cancelar').hidden = false;
  const botao = id('disciplina-cancelar-botao');
  botao.addEventListener('click', async () => {
    botao.disabled = true;
    try {
      await rota('cancelar', { token });
      id('disciplina-cancelar-status').textContent = 'A preferência deste link foi cancelada. Horários configurados depois dele podem ser alterados no painel.';
    } catch (erro) {
      id('disciplina-cancelar-status').textContent = erro.message;
      botao.disabled = false;
    }
  });
}

if (pagina === 'disciplina-painel') {
  const painel = id('disciplina-painel');
  const status = id('disciplina-status');
  const form = id('disciplina-meta');
  const lembreteForm = id('disciplina-lembrete');
  const fmtDia = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' });
  const fmtMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const date = dia => new Date(dia + 'T00:00:00Z');
  const diaPt = dia => fmtDia.format(date(dia));
  const rotulo = resumo => resumo.percentual === null ? 'Sem metas' : resumo.percentual + '%';
  let mes;
  let dataAtiva;
  let versao = 0;

  async function executar(botao, acao) {
    if (botao) botao.disabled = true;
    status.textContent = '';
    try { await acao(); } catch (erro) { status.textContent = erro.message; }
    finally { if (botao) botao.disabled = false; }
  }
  function escutar(el, acao) {
    el.addEventListener('submit', evento => {
      evento.preventDefault();
      executar(evento.submitter, () => acao(Object.fromEntries(new FormData(el))));
    });
  }
  function limparMeta() {
    form.reset();
    id('disciplina-editor-titulo').textContent = 'Nova meta';
    id('disciplina-limpar-meta').hidden = true;
  }
  function editar(meta) {
    form.elements.id.value = meta.id;
    if (form.elements.habito) {
      const opcao = [...form.elements.habito.options].find(o => o.textContent === meta.titulo);
      if (!opcao) return;
      form.elements.habito.value = opcao.value;
    } else {
      form.elements.titulo.value = meta.titulo;
      form.elements.categoria.value = meta.categoria;
    }
    id('disciplina-editor-titulo').textContent = 'Editar meta';
    id('disciplina-limpar-meta').hidden = false;
    (form.elements.habito || form.elements.titulo).focus();
  }
  function botao(rotulo, acao) {
    const b = elem('button', rotulo);
    b.type = 'button';
    b.className = 'secundario';
    b.addEventListener('click', acao);
    return b;
  }
  function metaCard(meta) {
    const card = elem('article');
    const label = elem('label');
    label.className = 'disciplina-check';
    const check = elem('input');
    check.type = 'checkbox';
    check.checked = meta.marcada;
    check.dataset.meta = meta.id;
    const detalhes = elem('span', meta.titulo);
    detalhes.append(elem('small', meta.categoria));
    label.append(check, detalhes);
    const acoes = elem('div');
    acoes.className = 'acoes';
    acoes.append(botao('Editar', () => editar(meta)), botao('Excluir', evento => {
      if (!window.confirm('Excluir esta meta do checklist? O histórico dos dias anteriores será preservado.')) return;
      executar(evento.currentTarget, async () => {
        await rota('arquivar', { id: meta.id });
        if (form.elements.id.value === meta.id) limparMeta();
        await carregar();
        status.textContent = 'Meta excluída do checklist.';
      });
    }));
    check.addEventListener('change', () => {
      const marcada = check.checked;
      const focado = document.activeElement === check;
      executar(check, async () => {
        try { await rota('checkin', { id: meta.id, marcada }); }
        catch (erro) { check.checked = !marcada; throw erro; }
        await carregar();
        if (focado) painel.querySelector('[data-meta="' + CSS.escape(meta.id) + '"]')?.focus({ preventScroll: true });
      });
    });
    card.append(label, acoes);
    return card;
  }
  function mostrarDia(item) {
    dataAtiva = item.dia;
    id('disciplina-calendario').querySelectorAll('button').forEach(b => {
      b.classList.toggle('ativo', b.dataset.dia === dataAtiva);
      b.setAttribute('aria-pressed', String(b.dataset.dia === dataAtiva));
    });
    id('disciplina-data-status').textContent = diaPt(item.dia) + ' · ' + (item.total
      ? item.concluidas + ' de ' + item.total + ' metas concluídas (' + item.percentual + '%).' : 'Sem metas ativas nesse dia.')
      + (item.pontuado ? ' Pontos de rotina registrados.' : '');
  }
  function calendario(dados) {
    const dias = dados.calendario;
    const primeiro = date(dados.mes + '-01');
    const mesComMetas = dias.filter(d => d.total);
    const plenos = mesComMetas.filter(d => d.percentual === 100).length;
    id('disciplina-mes').textContent = fmtMes.format(primeiro);
    id('disciplina-proximo').disabled = dados.mes === dados.hoje.slice(0, 7);
    id('disciplina-anterior').disabled = dados.mes === '2000-01';
    const tarefas = mesComMetas.reduce((a, dia) => a + dia.total, 0);
    const feitas = mesComMetas.reduce((a, dia) => a + dia.concluidas, 0);
    id('disciplina-resumo-mes').textContent = tarefas
      ? feitas + ' de ' + tarefas + ' metas concluídas · ' + plenos + ' de ' + mesComMetas.length + ' dias completos.'
      : 'Nenhum dia com metas ativas neste mês.';
    const grade = id('disciplina-calendario');
    grade.replaceChildren(...['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(texto => elem('span', texto)));
    for (let vazios = 0; vazios < primeiro.getUTCDay(); vazios++) grade.append(elem('span'));
    for (const item of dias) {
      const b = elem('button', String(Number(item.dia.slice(-2))));
      b.type = 'button';
      b.dataset.dia = item.dia;
      b.disabled = Boolean(item.futuro);
      b.setAttribute('aria-label', diaPt(item.dia) + ' · ' + (item.futuro ? 'dia futuro' : rotulo(item)) + (item.pontuado ? ' · 3 pontos de rotina' : ''));
      if (!item.futuro) {
        b.append(elem('small', item.percentual === null ? '—' : rotulo(item)));
        if (item.pontuado) b.append(elem('small', '+3 pts'));
        b.classList.toggle('completo', item.percentual === 100);
        b.addEventListener('click', () => mostrarDia(item));
        b.setAttribute('aria-pressed', 'false');
      }
      grade.append(b);
    }
    const escolhido = dias.find(d => !d.futuro && d.dia === (dataAtiva || dados.hoje));
    if (escolhido) mostrarDia(escolhido);
    else id('disciplina-data-status').textContent = 'Selecione um dia para ver seu progresso.';
  }

  function render(dados) {
    rotinaAtual = dados;
    mes = dados.mes;
    id('disciplina-dia').textContent = diaPt(dados.hoje);
    id('disciplina-percentual').textContent = dados.diario.percentual === null ? '—' : rotulo(dados.diario);
    id('disciplina-progresso').value = dados.diario.percentual || 0;
    id('disciplina-progresso').hidden = dados.diario.percentual === null;
    id('disciplina-sequencia').textContent = dados.sequencia + (dados.sequencia === 1 ? ' dia' : ' dias');
    const premios = dados.recompensas;
    const dias = n => n + (n === 1 ? ' dia' : ' dias');
    id('disciplina-premio-sequencia').textContent = dias(premios.sequencia);
    id('disciplina-premio-recorde').textContent = dias(premios.recorde);
    id('disciplina-premio-pontos').textContent = premios.pontos.toLocaleString('pt-BR');
    id('disciplina-premio-saldo').textContent = premios.saldoClube.toLocaleString('pt-BR');
    id('disciplina-premio-proximos').textContent = 'Próximos bônus · +10 pontos em ' + dias(7 - premios.sequencia % 7)
      + ' · +30 pontos em ' + dias(30 - premios.sequencia % 30);
    const rotulos = { cadastro:'Primeiro cadastro',rotina:'Rotina concluída',constancia_7:'Bônus de 7 dias',constancia_30:'Bônus de 30 dias' };
    id('disciplina-premio-historico').replaceChildren(...(premios.historico.length
      ? premios.historico.map(r=>elem('li',diaPt(r.dia) + ' · ' + rotulos[r.tipo] + ' · +' + r.pontos + ' pontos'))
      : [elem('li','Você ainda não ganhou pontos pelo Disciplina.')]));
    id('disciplina-contagem').textContent = dados.diario.total ? dados.diario.concluidas + ' de ' + dados.diario.total + ' concluídas hoje.' : 'Adicione uma meta para iniciar seu checklist.';
    id('disciplina-metas').replaceChildren(...dados.metas.map(metaCard));
    id('disciplina-semana').replaceChildren(...dados.semana.map(item => {
      const linha = elem('div');
      linha.append(elem('span', diaPt(item.dia)), elem('strong', item.total
        ? item.concluidas + '/' + item.total + ' · ' + rotulo(item) : 'Sem metas'));
      return linha;
    }));
    calendario(dados);
    if (lembreteForm) {
    if (!lembreteForm.contains(document.activeElement)) lembreteForm.elements.horario.value = dados.lembrete.horario;
    id('disciplina-cancelar-lembrete').hidden = !dados.lembrete.ativo;
    id('disciplina-email-estado').textContent = dados.lembrete.envioDisponivel
      ? (dados.lembrete.ativo ? 'Lembrete configurado para ' + dados.lembrete.horario + '.' : 'Você pode optar por um lembrete diário.')
      : 'O envio de e-mails ainda não está configurado. Você pode salvar ou cancelar sua preferência. Nenhum lembrete será enviado neste ambiente.';
    }
    painel.hidden = false;
    id('disciplina-login').hidden = true;
    window.dispatchEvent(new Event('razeon-rotina'));
  }
  async function carregar(destino = mes) {
    const atual = ++versao;
    try {
      const dados = await rota('painel', destino ? { mes: destino } : {});
      if (atual === versao) render(dados);
    } catch (erro) {
      if (atual !== versao) return;
      if (erro.message.startsWith('Entre na sua conta')) {
        painel.hidden = true;
        id('disciplina-login').hidden = false;
        status.textContent = '';
        return;
      }
      throw erro;
    }
  }
  escutar(form, async dados => {
    await rota('meta', dados);
    limparMeta();
    await carregar();
    status.textContent = 'Meta salva.';
  });
  id('disciplina-limpar-meta').addEventListener('click', limparMeta);
  document.querySelectorAll('[data-categoria]').forEach(b => b.addEventListener('click', () => {
    limparMeta();
    form.elements.titulo.value = b.textContent.trim();
    form.elements.categoria.value = b.dataset.categoria;
    form.elements.titulo.focus();
  }));
  const trocar = passo => {
    const primeiro = date(mes + '-01');
    primeiro.setUTCMonth(primeiro.getUTCMonth() + passo);
    dataAtiva = null;
    return carregar(primeiro.toISOString().slice(0, 7));
  };
  id('disciplina-anterior').addEventListener('click', () => executar(null, () => trocar(-1)));
  id('disciplina-proximo').addEventListener('click', () => executar(null, () => trocar(1)));
  if (lembreteForm) escutar(lembreteForm, async dados => {
    const resposta = await rota('lembrete', { ativo: true, horario: dados.horario, consentimento: dados.consentimento === 'on' });
    lembreteForm.elements.consentimento.checked = false;
    await carregar();
    status.textContent = resposta.envioDisponivel ? 'Lembrete salvo.' : 'Preferência salva. O envio ainda está indisponível.';
  });
  id('disciplina-cancelar-lembrete')?.addEventListener('click', e => executar(e.currentTarget, async () => {
    await rota('lembrete', { ativo: false });
    lembreteForm.elements.consentimento.checked = false;
    await carregar();
    status.textContent = 'Lembretes cancelados.';
  }));
  window.addEventListener('pagehide', () => { versao++; painel.hidden = true; });
  window.addEventListener('pageshow', e => { if (e.persisted) executar(null, carregar); });
  executar(null, carregar);
}
