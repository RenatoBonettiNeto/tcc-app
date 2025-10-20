import { apiFetch } from './api/apiFetch.js';
import { mensagem, handleAuthError } from './padrao.js';

let vagaAtual = null;
let curriculos = [];
let usuario = null;
let vagasDisponiveis = [];
const PERMISSION_MESSAGE = 'Você não tem permissão para acessar este recurso.';
const jobListElement = document.getElementById('job-list');
const jobListEmpty = document.getElementById('job-list-empty');

function getVagaId() {
  const params = new URLSearchParams(window.location.search);
  return params.get('id');
}

function formatDate(date) {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function renderSection(container, titulo, conteudo) {
  if (!container) return;
  if (!conteudo) {
    container.innerHTML = '';
    container.hidden = true;
    return;
  }
  container.hidden = false;
  container.innerHTML = '';
  const heading = document.createElement('h3');
  heading.textContent = titulo;
  container.appendChild(heading);

  const paragraphs = conteudo.split(/\r?\n/).map(item => item.trim()).filter(Boolean);
  if (!paragraphs.length) {
    const p = document.createElement('p');
    p.textContent = conteudo;
    container.appendChild(p);
    return;
  }

  if (paragraphs.length === 1) {
    const p = document.createElement('p');
    p.textContent = paragraphs[0];
    container.appendChild(p);
    return;
  }

  const list = document.createElement('ul');
  paragraphs.forEach(line => {
    const li = document.createElement('li');
    li.textContent = line;
    list.appendChild(li);
  });
  container.appendChild(list);
}

function renderJobInfo(vaga) {
  const info = document.getElementById('job-info');
  if (!info) return;
  const itens = [];
  if (vaga.local) itens.push({ label: 'Local ou modelo', value: vaga.local });
  if (vaga.cargahoraria) itens.push({ label: 'Carga horaria', value: vaga.cargahoraria });
  if (vaga.nivel) itens.push({ label: 'Nivel', value: vaga.nivel });
  if (vaga.gestorresponsavel) itens.push({ label: 'Gestor responsavel', value: vaga.gestorresponsavel });
  if (!itens.length) {
    info.innerHTML = '';
    info.hidden = true;
    return;
  }
  info.hidden = false;
  info.innerHTML = '';
  const heading = document.createElement('h3');
  heading.textContent = 'Informacoes gerais';
  info.appendChild(heading);
  const list = document.createElement('ul');
  itens.forEach(item => {
    const li = document.createElement('li');
    li.textContent = `${item.label}: ${item.value}`;
    list.appendChild(li);
  });
  info.appendChild(list);
}

function renderTags(tags) {
  const container = document.getElementById('job-tags');
  if (!container) return;
  container.innerHTML = '';
  if (!Array.isArray(tags) || !tags.length) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  tags.forEach(tag => {
    if (!tag) return;
    const badge = document.createElement('span');
    badge.className = 'job-tag';
    badge.textContent = tag;
    container.appendChild(badge);
  });
}

function atualizarStatus(status) {
  const statusEl = document.getElementById('job-status');
  if (!statusEl) return;
  const isOpen = status === true || status === 'aberta' || status === 'Aberta';
  statusEl.textContent = `Status: ${isOpen ? 'Aberta' : 'Fechada'}`;
  statusEl.classList.remove('is-open', 'is-closed');
  statusEl.classList.add(isOpen ? 'is-open' : 'is-closed');
}

function preencherFormUsuario() {
  if (!usuario) return;
  const nome = document.getElementById('apply-name');
  const email = document.getElementById('apply-email');
  const telefone = document.getElementById('apply-phone');
  if (nome && usuario.nome) nome.value = usuario.nome;
  if (email && usuario.email) email.value = usuario.email;
  if (telefone && usuario.telefone) telefone.value = usuario.telefone;
}

function renderCurriculos() {
  const select = document.getElementById('apply-curriculum');
  const feedback = document.getElementById('apply-feedback');
  const submit = document.querySelector('#apply-form button[type="submit"]');
  if (!select || !submit) return;
  select.innerHTML = '';

  const curriculosDisponiveis = curriculos.filter(item => item.tipo === 'curriculo');
  if (!curriculosDisponiveis.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Nenhum curriculo encontrado';
    select.appendChild(option);
    select.disabled = true;
    submit.disabled = true;
    if (feedback) {
      feedback.hidden = false;
      feedback.textContent = 'Curriculo principal nao definido. Acesse Meus Documentos para enviar e marcar um curriculo.';
    }
    return;
  }

  select.disabled = false;
  submit.disabled = false;
  curriculosDisponiveis.forEach(doc => {
    const option = document.createElement('option');
    option.value = doc.id;
    option.textContent = doc.is_principal ? `${doc.nome_original} (Principal)` : doc.nome_original;
    select.appendChild(option);
  });

  const principal = curriculosDisponiveis.find(doc => doc.is_principal);
  if (principal) {
    select.value = principal.id;
  }

  if (feedback) {
    feedback.hidden = true;
    feedback.textContent = '';
  }
}

async function carregarCurriculos() {
  try {
    const resp = await apiFetch('/arquivos/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!resp.ok) {
      mensagem('erro', 'Falha ao carregar curriculos.');
      return;
    }
    curriculos = await resp.json();
    renderCurriculos();
  } catch (err) {
    console.error('Erro ao carregar curriculos:', err);
    mensagem('erro', 'Falha ao carregar curriculos.');
  }
}

async function carregarUsuario() {
  try {
    const resp = await apiFetch('/usuarios/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!resp.ok) return;
    const data = await resp.json();
    usuario = data.usuario;
    preencherFormUsuario();
  } catch (err) {
    console.error('Erro ao obter usuario:', err);
  }
}

function highlightJobItem(id) {
  if (!jobListElement) return;
  Array.from(jobListElement.querySelectorAll('.job-item')).forEach((item) => {
    item.classList.toggle('is-active', item.dataset.id === String(id));
  });
}

function renderJobList(selectedId) {
  if (!jobListElement) return;
  jobListElement.innerHTML = '';

  vagasDisponiveis.forEach((vaga) => {
    const li = document.createElement('li');
    li.className = 'job-item';
    li.dataset.id = vaga.id_vaga;
    if (String(vaga.id_vaga) === String(selectedId)) {
      li.classList.add('is-active');
    }

    const title = document.createElement('strong');
    title.textContent = vaga.titulo || 'Vaga interna';

    const department = document.createElement('span');
    department.textContent = vaga.departamento || '';

    li.appendChild(title);
    li.appendChild(department);
    jobListElement.appendChild(li);
  });
}

async function loadJobList(preferredId) {
  if (!jobListElement) return null;
  try {
    const resp = await apiFetch('/vagas');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return null;
    if (!resp.ok) {
      mensagem('erro', 'Falha ao carregar vagas disponíveis.');
      jobListElement.innerHTML = '';
      jobListElement.hidden = true;
      if (jobListEmpty) jobListEmpty.hidden = false;
      return null;
    }
    const data = await resp.json();
    vagasDisponiveis = Array.isArray(data?.vagas) ? data.vagas : [];
    if (!vagasDisponiveis.length) {
      jobListElement.innerHTML = '';
      jobListElement.hidden = true;
      if (jobListEmpty) jobListEmpty.hidden = false;
      return null;
    }
    jobListElement.hidden = false;
    if (jobListEmpty) jobListEmpty.hidden = true;
    const preferred = preferredId ? vagasDisponiveis.find((vaga) => String(vaga.id_vaga) === String(preferredId)) : null;
    const selected = preferred || vagasDisponiveis[0];
    renderJobList(selected?.id_vaga);
    return selected?.id_vaga ? String(selected.id_vaga) : null;
  } catch (error) {
    console.error('Erro ao carregar lista de vagas:', error);
    mensagem('erro', 'Erro ao carregar vagas disponíveis.');
    return null;
  }
}

async function carregarVaga(id) {
  try {
    const resp = await apiFetch(`/vagas/${id}`);
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    if (resp.status === 404) {
      mensagem('alerta', 'Vaga nao encontrada.');
      return false;
    }
    if (!resp.ok) {
      mensagem('erro', 'Falha ao carregar vaga.');
      return false;
    }
    const data = await resp.json();
    vagaAtual = data.vaga;
    preencherDetalhesVaga();
    highlightJobItem(id);
    return true;
  } catch (err) {
    console.error('Erro ao carregar vaga:', err);
    mensagem('erro', 'Falha ao carregar dados da vaga.');
    return false;
  }
}

function preencherDetalhesVaga() {
  if (!vagaAtual) return;
  document.getElementById('vaga-id').value = vagaAtual.id_vaga;
  const titulo = document.getElementById('job-title');
  if (titulo) titulo.textContent = vagaAtual.titulo || 'Vaga interna';
  const depto = document.getElementById('job-department');
  if (depto) {
    const partes = [];
    if (vagaAtual.departamento) partes.push(vagaAtual.departamento);
    if (vagaAtual.nivel) partes.push(`Nivel: ${vagaAtual.nivel}`);
    depto.textContent = partes.join(' • ');
  }
  const prazo = document.getElementById('job-deadline');
  if (prazo) {
    const formatted = formatDate(vagaAtual.prazocandidatura);
    prazo.textContent = formatted ? `Prazo para candidatura: ${formatted}` : '';
  }
  atualizarStatus(vagaAtual.situacao);
  renderTags(vagaAtual.tags);
  renderSection(document.getElementById('job-description'), 'Responsabilidades', vagaAtual.descricao);
  renderSection(document.getElementById('job-requirements'), 'Requisitos', vagaAtual.requisitos);
  renderSection(document.getElementById('job-differentials'), 'Diferenciais', vagaAtual.diferenciais);
  renderJobInfo(vagaAtual);
}

async function enviarCandidatura(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  const vagaId = form.querySelector('#vaga-id')?.value;
  const nome = form.querySelector('#apply-name')?.value?.trim();
  const email = form.querySelector('#apply-email')?.value?.trim();
  const telefone = form.querySelector('#apply-phone')?.value?.trim();
  const curriculoId = form.querySelector('#apply-curriculum')?.value;
  const consent = form.querySelector('#apply-lgpd')?.checked;

  if (!vagaId) {
    mensagem('erro', 'Vaga nao encontrada.');
    return;
  }
  if (!nome || !email || !telefone) {
    mensagem('alerta', 'Preencha os campos obrigatorios.');
    return;
  }
  if (!curriculoId) {
    mensagem('alerta', 'Curriculo principal obrigatorio para candidatar-se.');
    return;
  }
  if (!consent) {
    mensagem('alerta', 'Confirme o consentimento LGPD.');
    return;
  }

  try {
    if (submit) submit.disabled = true;
    const resp = await apiFetch('/candidaturas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vagaId: Number(vagaId),
        curriculoId: Number(curriculoId),
        nome,
        email,
        telefone,
        consentimentoLGPD: consent
      })
    });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      mensagem('erro', data?.error || 'Falha ao enviar candidatura.');
      return;
    }
    mensagem('sucesso', 'Candidatura enviada.');
    const feedback = document.getElementById('apply-feedback');
    if (feedback) {
      feedback.hidden = false;
      feedback.textContent = `Candidatura registrada com ID ${data?.candidatura?.id}. Voce recebera atualizacoes por e-mail.`;
    }
  } catch (err) {
    console.error('Erro ao enviar candidatura:', err);
    mensagem('erro', 'Falha ao enviar candidatura.');
  } finally {
    if (submit) submit.disabled = false;
  }
}

async function selectVaga(id, updateHistory = true) {
  if (!id) return;
  const carregada = await carregarVaga(id);
  if (!carregada) return;
  if (updateHistory) {
    const url = new URL(window.location.href);
    url.searchParams.set('id', id);
    window.history.replaceState({}, '', url);
  }
}

if (jobListElement) {
  jobListElement.addEventListener('click', (event) => {
    const item = event.target.closest('.job-item');
    if (!item) return;
    const id = item.dataset.id;
    if (!id || id === String(vagaAtual?.id_vaga)) return;
    selectVaga(id);
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  const vagaIdParam = getVagaId();

  const form = document.getElementById('apply-form');
  if (form) form.addEventListener('submit', enviarCandidatura);

  await Promise.all([carregarUsuario(), carregarCurriculos()]);
  const initialId = await loadJobList(vagaIdParam);

  if (!initialId) {
    mensagem('alerta', 'Nenhuma vaga disponível no momento.');
    const formElement = document.getElementById('apply-form');
    if (formElement) {
      Array.from(formElement.elements).forEach((el) => {
        el.disabled = true;
      });
    }
    return;
  }

  const shouldUpdateHistory = !vagaIdParam || (vagaIdParam && String(vagaIdParam) !== String(initialId));
  await selectVaga(initialId, shouldUpdateHistory);
  preencherFormUsuario();
});
