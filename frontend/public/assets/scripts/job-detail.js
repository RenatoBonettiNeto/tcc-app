import { apiFetch } from './api/apiFetch.js';
import { mensagem, handleAuthError } from './padrao.js';

let vagaAtual = null;
let curriculos = [];
let usuario = null;
let vagasDisponiveis = [];
let minhasCandidaturas = [];
const vagaCache = new Map();
const PERMISSION_MESSAGE = 'Você não tem permissão para acessar este recurso.';
const jobListElement = document.getElementById('job-list');
const jobListEmpty = document.getElementById('job-list-empty');
const applicationsList = document.getElementById('applications-list');
const applicationsEmpty = document.getElementById('applications-empty');
const tabButtons = document.querySelectorAll('.tab-button');
const tabPanels = document.querySelectorAll('.tab-panel');
const applicationModal = document.getElementById('application-detail-modal');
const applicationModalBody = document.getElementById('application-detail-body');
const applicationModalTitle = document.getElementById('application-detail-title');
const applicationModalClose = document.getElementById('application-detail-close');
const jobDetailModal = document.getElementById('job-detail-modal');
const jobDetailBody = document.getElementById('job-detail-body');
const jobDetailTitle = document.getElementById('job-detail-title');
const jobDetailMeta = document.getElementById('job-detail-meta');
const jobDetailClose = document.getElementById('job-detail-close');
const jobSummarySection = document.querySelector('.job-summary');
const jobContainer = document.querySelector('.job-container');
const applyCurriculumSelect = document.getElementById('apply-curriculum');
const applyDocumentsList = document.getElementById('apply-documents');
const applyDocumentsEmpty = document.getElementById('apply-documents-empty');
const applyJobIdElement = document.getElementById('apply-job-id');
const vagaIdInput = document.getElementById('vaga-id');
const applyFeedbackElement = document.getElementById('apply-feedback');
const jobFilterCargo = document.getElementById('job-filter-cargo');
const jobFilterInterest = document.getElementById('job-filter-interest');
const jobFilterInterestWrapper = document.getElementById('job-filter-interest-wrapper');
const quitModal = document.getElementById('quit-confirm-modal');
const quitModalText = document.getElementById('quit-modal-text');
const quitModalCancel = document.getElementById('quit-modal-cancel');
const quitModalConfirm = document.getElementById('quit-modal-confirm');
const quitModalClose = document.getElementById('quit-modal-close');

const jobFilters = {
  cargoKey: '',
  onlyInterest: false
};

let usuarioInteresseSet = new Set();
let ultimaNotificacaoCliqueDuplo = 0;
const AVISO_CLIQUE_DUPLO_INTERVALO = 6000;
let candidaturaParaDesistir = null;

if (applyJobIdElement) {
  applyJobIdElement.hidden = true;
}

const PRINCIPAL_DOCUMENT_TYPES = new Set(['curriculo', 'certificado', 'diploma', 'comprovante_curso']);
const PRINCIPAL_DOCUMENT_LABELS = {
  curriculo: 'Curriculo',
  certificado: 'Certificado',
  diploma: 'Diploma ou historico',
  comprovante_curso: 'Comprovante de curso online'
};

function formatDocumentoPrincipalNome(doc) {
  const tipoLabel = PRINCIPAL_DOCUMENT_LABELS[doc?.tipo] || (doc?.tipo ? doc.tipo.replace(/_/g, ' ') : '');
  return tipoLabel ? `${doc.nome_original} — ${tipoLabel}` : doc.nome_original;
}

function mapDocumentoApi(doc) {
  if (!doc || typeof doc !== 'object') return null;
  return {
    id: doc.id,
    nome_original: doc.nome_original,
    tipo: doc.tipo,
    status: doc.status || 'enviado',
    is_principal: Boolean(doc.is_principal)
  };
}

function normalizeNumericId(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getVagaDepartamentoId(vaga) {
  if (!vaga) return null;
  const possibilities = [vaga.departamento_id, vaga.departamentoId, vaga.departamento?.id, vaga.departamentoRef?.id_departamento, vaga.departamentoRef?.id];
  for (const candidate of possibilities) {
    const normalized = normalizeNumericId(candidate);
    if (normalized !== null) return normalized;
  }
  return null;
}

function getVagaCargoId(vaga) {
  if (!vaga) return null;
  const possibilities = [vaga.setor_id, vaga.setorId, vaga.setor?.id, vaga.setorRef?.id_cargo, vaga.setorRef?.id];
  for (const candidate of possibilities) {
    const normalized = normalizeNumericId(candidate);
    if (normalized !== null) {
      return normalized;
    }
  }
  return null;
}

function getVagaCargoKey(vaga) {
  if (!vaga) return null;
  const id = getVagaCargoId(vaga);
  if (id !== null) return `id:${id}`;
  const nome = getVagaCargoLabel(vaga);
  if (!nome) return null;
  return `nome:${nome.toLowerCase()}`;
}

function getVagaCargoLabel(vaga) {
  if (!vaga) return '';
  return vaga.setorRef?.nome || vaga.setor?.nome || vaga.setor || vaga.titulo || 'Cargo';
}

function isVagaNosInteresses(vaga) {
  if (!usuarioInteresseSet.size) return false;
  const departamentoId = getVagaDepartamentoId(vaga);
  if (departamentoId === null) return false;
  return usuarioInteresseSet.has(departamentoId);
}

function renderCargoFilterOptions() {
  if (!jobFilterCargo) return;
  const currentValue = jobFilters.cargoKey;
  const map = new Map();
  vagasDisponiveis.forEach((vaga) => {
    const key = getVagaCargoKey(vaga);
    if (!key || map.has(key)) return;
    map.set(key, getVagaCargoLabel(vaga));
  });

  jobFilterCargo.innerHTML = '<option value="">Todos os cargos</option>';
  const entries = Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  entries.forEach(([value, label]) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    jobFilterCargo.appendChild(option);
  });

  if (currentValue && map.has(currentValue)) {
    jobFilterCargo.value = currentValue;
    jobFilters.cargoKey = currentValue;
  } else {
    jobFilterCargo.value = '';
    jobFilters.cargoKey = '';
  }
}

function getFilteredVagas() {
  return vagasDisponiveis.filter((vaga) => {
    if (jobFilters.onlyInterest && !isVagaNosInteresses(vaga)) {
      return false;
    }
    if (jobFilters.cargoKey) {
      return getVagaCargoKey(vaga) === jobFilters.cargoKey;
    }
    return true;
  });
}

function updateUsuarioInteresses() {
  const lista = Array.isArray(usuario?.funcionario?.interessesDepartamentos)
    ? usuario.funcionario.interessesDepartamentos
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0)
    : [];
  usuarioInteresseSet = new Set(lista);
  if (jobFilterInterest) {
    const hasInterests = usuarioInteresseSet.size > 0;
    jobFilterInterest.disabled = !hasInterests;
    if (!hasInterests) {
      jobFilterInterest.checked = false;
      jobFilters.onlyInterest = false;
    }
  }
  if (jobFilterInterestWrapper) {
    jobFilterInterestWrapper.classList.toggle('is-disabled', Boolean(jobFilterInterest?.disabled));
  }
}

function normalizeDetailContent(value) {
  if (value === undefined || value === null) return 'Não informado.';
  const text = String(value).trim();
  return text || 'Não informado.';
}

function buildJobInfoTextBlock(vaga) {
  const linhas = [];
  if (vaga.local) linhas.push(`Local ou modelo: ${vaga.local}`);
  if (vaga.cargahoraria) linhas.push(`Carga horária: ${vaga.cargahoraria}`);
  if (vaga.nivel) linhas.push(`Nível: ${vaga.nivel}`);
  if (vaga.gestorresponsavel) linhas.push(`Gestor responsável: ${vaga.gestorresponsavel}`);
  if (vaga.tipocontrato) linhas.push(`Tipo de contrato: ${vaga.tipocontrato}`);
  if (vaga.faixasalarial) linhas.push(`Faixa salarial: ${vaga.faixasalarial}`);
  return linhas.join('\n');
}

function formatDateTimeLong(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const datePart = date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  const timePart = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} • ${timePart}`;
}

function appendJobDetailField(label, value) {
  if (!jobDetailBody) return;
  const wrapper = document.createElement('label');
  wrapper.className = 'job-detail-field';
  const span = document.createElement('span');
  span.textContent = label;
  wrapper.appendChild(span);
  const textarea = document.createElement('textarea');
  textarea.readOnly = true;
  const textoNormalizado = normalizeDetailContent(value);
  textarea.value = textoNormalizado;
  const linhas = textoNormalizado.split(/\r?\n/).length;
  textarea.rows = Math.min(20, Math.max(6, linhas + 1));
  wrapper.appendChild(textarea);
  jobDetailBody.appendChild(wrapper);
}

function appendJobDetailGrid(title, entries = []) {
  if (!jobDetailBody || !Array.isArray(entries)) return;
  const validEntries = entries.filter((item) => item?.value);
  if (!validEntries.length) return;
  const section = document.createElement('section');
  section.className = 'job-detail-grid';
  const heading = document.createElement('h4');
  heading.textContent = title;
  section.appendChild(heading);
  const list = document.createElement('div');
  list.className = 'job-detail-grid-list';
  validEntries.forEach((entry) => {
    const item = document.createElement('div');
    item.className = 'job-detail-grid-item';
    const labelEl = document.createElement('span');
    labelEl.textContent = entry.label;
    const valueEl = document.createElement('strong');
    valueEl.textContent = entry.value;
    item.appendChild(labelEl);
    item.appendChild(valueEl);
    list.appendChild(item);
  });
  section.appendChild(list);
  jobDetailBody.appendChild(section);
}

function renderJobSkillsSection(vaga) {
  if (!jobDetailBody) return;
  const skills = Array.isArray(vaga?.tags) ? vaga.tags.filter(Boolean) : [];
  const section = document.createElement('section');
  section.className = 'job-detail-skills';
  const heading = document.createElement('h4');
  heading.textContent = 'Skills e competências valorizadas';
  section.appendChild(heading);
  if (!skills.length) {
    const empty = document.createElement('p');
    empty.textContent = 'Nenhuma skill foi cadastrada para esta vaga.';
    section.appendChild(empty);
  } else {
    const list = document.createElement('div');
    list.className = 'job-detail-skills-chips';
    skills.forEach((skill) => {
      const chip = document.createElement('span');
      chip.className = 'job-skill-chip';
      chip.textContent = skill;
      list.appendChild(chip);
    });
    section.appendChild(list);
  }
  jobDetailBody.appendChild(section);
}

function renderJobDetailModalContent(vaga) {
  if (!vaga || !jobDetailBody) return;
  jobDetailBody.innerHTML = '';
  if (jobDetailTitle) {
    jobDetailTitle.textContent = vaga.titulo || 'Detalhes da vaga';
  }
  if (jobDetailMeta) {
    const partes = [];
    if (vaga.departamento) partes.push(vaga.departamento);
    if (vaga.nivel) partes.push(`Nível: ${vaga.nivel}`);
    if (vaga.local) partes.push(vaga.local);
    if (vaga.prazocandidatura) partes.push(`Prazo: ${formatDate(vaga.prazocandidatura)}`);
    jobDetailMeta.textContent = partes.join(' • ');
  }

  const overview = document.createElement('div');
  overview.className = 'job-detail-overview';
  const idPill = document.createElement('span');
  idPill.className = 'job-detail-id';
  idPill.textContent = `ID ${vaga.id_vaga}`;
  overview.appendChild(idPill);
  const statusBadge = document.createElement('span');
  statusBadge.className = 'job-detail-status';
  statusBadge.dataset.status = vaga.situacao ? 'open' : 'closed';
  statusBadge.textContent = vaga.situacao ? 'Vaga aberta' : 'Vaga encerrada';
  overview.appendChild(statusBadge);
  const prazo = formatDate(vaga.prazocandidatura);
  if (prazo) {
    const prazoPill = document.createElement('span');
    prazoPill.className = 'job-detail-id';
    prazoPill.textContent = `Prazo: ${prazo}`;
    overview.appendChild(prazoPill);
  }
  jobDetailBody.appendChild(overview);

  const infoPairs = [];
  const departamentoNome = vaga.departamento || vaga.departamentoRef?.nome;
  if (departamentoNome) infoPairs.push({ label: 'Departamento', value: departamentoNome });
  const setorNome = vaga.setorRef?.nome;
  if (setorNome) infoPairs.push({ label: 'Setor', value: setorNome });
  if (vaga.local) infoPairs.push({ label: 'Local ou modelo', value: vaga.local });
  if (vaga.cargahoraria) infoPairs.push({ label: 'Carga horária', value: vaga.cargahoraria });
  if (vaga.nivel) infoPairs.push({ label: 'Nível', value: vaga.nivel });
  if (vaga.gestorresponsavel) infoPairs.push({ label: 'Gestor responsável', value: vaga.gestorresponsavel });
  if (vaga.tipocontrato) infoPairs.push({ label: 'Tipo de contrato', value: vaga.tipocontrato });
  if (vaga.faixasalarial) infoPairs.push({ label: 'Faixa salarial', value: vaga.faixasalarial });
  if (vaga.funcionarioSelecionado?.nome_completo) {
    const funcionarioDados = vaga.funcionarioSelecionado.matricula
      ? `${vaga.funcionarioSelecionado.nome_completo} (${vaga.funcionarioSelecionado.matricula})`
      : vaga.funcionarioSelecionado.nome_completo;
    infoPairs.push({ label: 'Colaborador selecionado', value: funcionarioDados });
  }
  appendJobDetailGrid('Dados da vaga', infoPairs);

  const timelinePairs = [];
  const criadoEm = formatDateTimeLong(vaga.criadoEm);
  if (criadoEm) timelinePairs.push({ label: 'Criada em', value: criadoEm });
  const atualizadoEm = formatDateTimeLong(vaga.atualizadoEm);
  if (atualizadoEm) timelinePairs.push({ label: 'Atualizada em', value: atualizadoEm });
  if (timelinePairs.length) {
    appendJobDetailGrid('Linha do tempo', timelinePairs);
  }

  renderJobSkillsSection(vaga);
  appendJobDetailField('Responsabilidades', vaga.descricao);
  appendJobDetailField('Requisitos', vaga.requisitos);
  appendJobDetailField('Diferenciais', vaga.diferenciais);
  const infoExtra = buildJobInfoTextBlock(vaga);
  appendJobDetailField('Informações gerais', infoExtra);

}

function openJobDetailModal() {
  if (!vagaAtual || !jobDetailModal || !jobDetailBody) return;
  renderJobDetailModalContent(vagaAtual);
  jobDetailModal.removeAttribute('hidden');
}

function closeJobDetailModal() {
  if (!jobDetailModal) return;
  jobDetailModal.setAttribute('hidden', '');
}

function openQuitModal(candidaturaId) {
  if (!quitModal) {
    desistirCandidatura(candidaturaId);
    return;
  }
  candidaturaParaDesistir = candidaturaId;
  if (quitModalText) {
    quitModalText.textContent = 'Deseja realmente desistir desta candidatura? Esta ação não poderá ser desfeita.';
  }
  quitModal.removeAttribute('hidden');
}

function closeQuitModal() {
  if (!quitModal) return;
  candidaturaParaDesistir = null;
  quitModal.setAttribute('hidden', '');
  if (quitModalConfirm) quitModalConfirm.disabled = false;
}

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

function getSelectedDocumentosExtras() {
  return Array.from(document.querySelectorAll('input[name="documentosAdicionais"]:checked'))
    .map((input) => Number(input.value))
    .filter((value) => Number.isInteger(value) && value > 0);
}

function atualizarApplyJobId(vagaId) {
  if (!applyJobIdElement) return;
  if (!vagaId) {
    applyJobIdElement.textContent = '';
    applyJobIdElement.hidden = true;
  } else {
    applyJobIdElement.textContent = `ID da vaga: ${vagaId}`;
    applyJobIdElement.hidden = false;
  }
}

function preencherFormUsuario() {
  if (!usuario) return;
  const nome = document.getElementById('apply-name');
  const email = document.getElementById('apply-email');
  const telefone = document.getElementById('apply-phone');
  if (nome) nome.value = usuario.nomeCompleto || usuario.nome || '';
  if (email && usuario.email) email.value = usuario.email;
  if (telefone && usuario.telefone) telefone.value = usuario.telefone;
}

function renderCurriculos() {
  const select = applyCurriculumSelect;
  const feedback = document.getElementById('apply-feedback');
  const submit = document.querySelector('#apply-form button[type="submit"]');
  if (!select || !submit) return;
  select.innerHTML = '';

  const documentosPrincipais = curriculos.filter(
    (item) => PRINCIPAL_DOCUMENT_TYPES.has(item.tipo) && item.status === 'aprovado'
  );
  const pendentesPrincipais = curriculos.some((item) => PRINCIPAL_DOCUMENT_TYPES.has(item.tipo));
  if (!documentosPrincipais.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Nenhum documento elegivel encontrado';
    select.appendChild(option);
    select.disabled = true;
    submit.disabled = true;
    if (feedback) {
      feedback.hidden = false;
      feedback.textContent = pendentesPrincipais
        ? 'Documentos aguardando aprovação. Acesse Meus Documentos para acompanhar a revisão.'
        : 'Nenhum documento aprovado disponível. Acesse Meus Documentos para enviar e solicitar aprovação.';
    }
    renderDocumentosExtras();
    return;
  }

  select.disabled = false;
  submit.disabled = false;
  documentosPrincipais.forEach((doc) => {
    const option = document.createElement('option');
    option.value = doc.id;
    const principalTag = doc.is_principal ? ' (Principal)' : '';
    option.textContent = `${formatDocumentoPrincipalNome(doc)}${principalTag}`;
    select.appendChild(option);
  });

  const principal = documentosPrincipais.find((doc) => doc.is_principal);
  if (principal) {
    select.value = principal.id;
  } else if (documentosPrincipais.length) {
    select.value = documentosPrincipais[0].id;
  }

  if (feedback) {
    feedback.hidden = true;
    feedback.textContent = '';
  }

  renderDocumentosExtras();
}

function renderDocumentosExtras() {
  if (!applyDocumentsList || !applyDocumentsEmpty) return;
  const previouslySelected = new Set(getSelectedDocumentosExtras());
  applyDocumentsList.innerHTML = '';

  const selectedCurriculoId = Number(applyCurriculumSelect?.value);
  const documentosDisponiveis = curriculos
    .filter((doc) => doc && doc.status === 'aprovado' && Number(doc.id) !== selectedCurriculoId)
    .sort((a, b) => {
      const nomeA = (a?.nome_original || '').toString();
      const nomeB = (b?.nome_original || '').toString();
      return nomeA.localeCompare(nomeB, 'pt-BR', { sensitivity: 'base' });
    });

  if (!documentosDisponiveis.length) {
    applyDocumentsEmpty.hidden = false;
    return;
  }

  applyDocumentsEmpty.hidden = true;
  documentosDisponiveis.forEach((doc) => {
    const label = document.createElement('label');
    label.className = 'documents-checkbox';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = doc.id;
    input.name = 'documentosAdicionais';
    if (previouslySelected.has(Number(doc.id))) {
      input.checked = true;
    }
    const span = document.createElement('span');
    const labelText = formatDocumentoPrincipalNome(doc);
    span.textContent = labelText;
    span.title = labelText;
    label.appendChild(input);
    label.appendChild(span);
    applyDocumentsList.appendChild(label);
  });
}

async function carregarCurriculos() {
  try {
    const resp = await apiFetch('/arquivos/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!resp.ok) {
      mensagem('erro', 'Falha ao carregar documentos.');
      curriculos = [];
      renderCurriculos();
      return;
    }
    const data = await resp.json();
    curriculos = Array.isArray(data) ? data.map(mapDocumentoApi).filter(Boolean) : [];
    renderCurriculos();
  } catch (err) {
    console.error('Erro ao carregar documentos:', err);
    mensagem('erro', 'Falha ao carregar documentos.');
    curriculos = [];
    renderCurriculos();
  }
}

async function carregarUsuario() {
  try {
    const resp = await apiFetch('/usuarios/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!resp.ok) return;
    const data = await resp.json();
    usuario = data.usuario;
    updateUsuarioInteresses();
    preencherFormUsuario();
  } catch (err) {
    console.error('Erro ao obter usuario:', err);
    updateUsuarioInteresses();
  }
}

async function carregarMinhasCandidaturas(options = {}) {
  const { silent = false } = options;
  try {
    const resp = await apiFetch('/candidaturas/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    if (!resp.ok) {
      if (!silent) {
        mensagem('erro', 'Falha ao carregar suas candidaturas.');
        minhasCandidaturas = [];
        await renderApplications();
      }
      return false;
    }
    const data = await resp.json();
    minhasCandidaturas = Array.isArray(data?.candidaturas) ? data.candidaturas : [];
    await renderApplications();
    return true;
  } catch (error) {
    console.error('Erro ao carregar candidaturas:', error);
    if (!silent) {
      mensagem('erro', 'Erro ao carregar candidaturas.');
      minhasCandidaturas = [];
      await renderApplications();
    }
    return false;
  }
}

function formatStatusLabel(status) {
  if (!status) return 'Enviada';
  const normalized = status.toLowerCase();
  if (normalized.includes('analise')) return 'Em análise';
  if (normalized.includes('aprov')) return 'Aprovada';
  if (normalized.includes('final')) return 'Finalizada';
  if (normalized.includes('reprov') || normalized.includes('cancel')) return 'Reprovada';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

async function obterVagaInfo(id) {
  const key = String(id);
  if (vagaCache.has(key)) return vagaCache.get(key);
  const resp = await apiFetch(`/vagas/${id}`);
  if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return null;
  if (!resp.ok) return null;
  const data = await resp.json().catch(() => ({}));
  const vaga = data?.vaga || null;
  if (vaga) vagaCache.set(key, vaga);
  return vaga;
}

async function renderApplications() {
  if (!applicationsList) return;
  applicationsList.innerHTML = '';

  if (!minhasCandidaturas.length) {
    if (applicationsEmpty) applicationsEmpty.hidden = false;
    return;
  }

  if (applicationsEmpty) applicationsEmpty.hidden = true;

  const detalhes = await Promise.all(minhasCandidaturas.map(async (cand) => {
    const vaga = await obterVagaInfo(cand.vagaId).catch(() => null);
    return { candidatura: cand, vaga };
  }));

  detalhes.forEach(({ candidatura, vaga }) => {
    const li = document.createElement('li');
    li.className = 'applications-item';
    li.dataset.id = candidatura.vagaId;
    li.dataset.candidaturaId = candidatura.id;

    const info = document.createElement('div');
    info.className = 'applications-info';
    const titulo = document.createElement('strong');
    titulo.textContent = vaga?.titulo || `Vaga #${candidatura.vagaId}`;
    const departamento = document.createElement('span');
    departamento.textContent = vaga?.departamento || 'Departamento não informado';
    info.appendChild(titulo);
    const vagaIdInfo = document.createElement('span');
    vagaIdInfo.className = 'applications-id';
    vagaIdInfo.textContent = formatVagaIdLabel(candidatura.vagaId);
    info.appendChild(vagaIdInfo);
    info.appendChild(departamento);
    const recruiterNote = candidatura.observacao_recrutador?.trim();
    if (recruiterNote) {
      const note = document.createElement('p');
      note.className = 'applications-note';
      note.textContent = recruiterNote;
      note.title = recruiterNote;
      info.appendChild(note);
    }
    if (candidatura.curriculo?.nome) {
      const tipoLabel = PRINCIPAL_DOCUMENT_LABELS[candidatura.curriculo.tipo] || candidatura.curriculo.tipo || '';
      const principalLabel = tipoLabel ? `${candidatura.curriculo.nome} (${tipoLabel})` : candidatura.curriculo.nome;
      const principalInfo = document.createElement('p');
      principalInfo.className = 'applications-documents applications-documents--highlight';
      principalInfo.textContent = `Documento principal: ${principalLabel}`;
      principalInfo.title = principalLabel;
      info.appendChild(principalInfo);
    }
    if (Array.isArray(candidatura.documentos) && candidatura.documentos.length) {
      const docs = document.createElement('p');
      docs.className = 'applications-documents';
      const nomesDocs = candidatura.documentos
        .map((doc) => {
          if (!doc?.nome) return null;
          const docTipo = PRINCIPAL_DOCUMENT_LABELS[doc.tipo] || doc.tipo || '';
          return docTipo ? `${doc.nome} (${docTipo})` : doc.nome;
        })
        .filter(Boolean)
        .join(', ');
      docs.textContent = nomesDocs ? `Documentos adicionais: ${nomesDocs}` : 'Documentos adicionais: -';
      docs.title = nomesDocs || '-';
      info.appendChild(docs);
    }

    const actions = document.createElement('div');
    actions.className = 'applications-actions';
    const status = document.createElement('span');
    status.className = 'applications-status';
    status.dataset.status = formatStatusLabel(candidatura.status);
    status.textContent = formatStatusLabel(candidatura.status);
    const quitBtn = document.createElement('button');
    quitBtn.type = 'button';
    quitBtn.className = 'applications-quit';
    quitBtn.dataset.candidaturaId = candidatura.id;
    quitBtn.textContent = 'Desistir';
    actions.appendChild(status);
    actions.appendChild(quitBtn);

    li.appendChild(info);
    li.appendChild(actions);
    applicationsList.appendChild(li);
  });
}

function highlightJobItem(id) {
  if (!jobListElement) return;
  Array.from(jobListElement.querySelectorAll('.job-item')).forEach((item) => {
    item.classList.toggle('is-active', item.dataset.id === String(id));
  });
}

function deselectJobSelection() {
  if (!vagaAtual && !jobListElement?.querySelector('.job-item.is-active')) return;
  highlightJobItem(null);
  limparDetalhesVagaUI();
  setApplyFormEnabled(false);
}

function renderJobList(preferredId) {
  if (!jobListElement) return null;
  jobListElement.innerHTML = '';

  if (!vagasDisponiveis.length) {
    jobListElement.hidden = true;
    if (jobListEmpty) {
      jobListEmpty.textContent = 'Nenhuma vaga disponível no momento.';
      jobListEmpty.hidden = false;
    }
    highlightJobItem(null);
    return null;
  }

  const filtered = getFilteredVagas();

  if (!filtered.length) {
    jobListElement.hidden = true;
    if (jobListEmpty) {
      jobListEmpty.textContent = jobFilters.onlyInterest
        ? 'Nenhuma vaga disponível nos seus setores de interesse.'
        : 'Nenhuma vaga encontrada para os filtros selecionados.';
      jobListEmpty.hidden = false;
    }
    highlightJobItem(null);
    return null;
  }

  jobListElement.hidden = false;
  if (jobListEmpty) jobListEmpty.hidden = true;

  let finalSelectedId = null;
  const preferredExists = filtered.some((vaga) => String(vaga.id_vaga) === String(preferredId));
  if (preferredId && preferredExists) {
    finalSelectedId = preferredId;
  } else {
    finalSelectedId = filtered[0]?.id_vaga ?? null;
  }

  filtered.forEach((vaga) => {
    const li = document.createElement('li');
    li.className = 'job-item';
    li.dataset.id = vaga.id_vaga;
    const isSelected = finalSelectedId && String(vaga.id_vaga) === String(finalSelectedId);
    if (isSelected) {
      li.classList.add('is-active');
    }
    const isInterest = isVagaNosInteresses(vaga);
    if (isInterest) {
      li.classList.add('job-item--interest');
    }

    const header = document.createElement('div');
    header.className = 'job-item-header';

    const title = document.createElement('strong');
    title.className = 'job-item-title';
    title.textContent = vaga.titulo || getVagaCargoLabel(vaga) || 'Vaga interna';
    header.appendChild(title);

    const metaWrapper = document.createElement('div');
    metaWrapper.className = 'job-item-meta-wrapper';
    const departamento = document.createElement('span');
    departamento.className = 'job-item-meta';
    departamento.textContent = `Departamento: ${vaga.departamento || vaga.departamentoRef?.nome || 'Não informado'}`;
    const cargo = document.createElement('span');
    cargo.className = 'job-item-meta';
    cargo.textContent = `Cargo: ${getVagaCargoLabel(vaga) || 'Não informado'}`;

    metaWrapper.appendChild(departamento);
    metaWrapper.appendChild(cargo);

    li.appendChild(header);
    li.appendChild(metaWrapper);

    if (isInterest) {
      const badge = document.createElement('span');
      badge.className = 'job-item-badge';
      badge.textContent = 'No seu interesse';
      header.appendChild(badge);
    }

    jobListElement.appendChild(li);
  });

  return finalSelectedId ? String(finalSelectedId) : null;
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
    const todas = Array.isArray(data?.vagas) ? data.vagas : [];
    todas.forEach((vaga) => {
      if (vaga?.id_vaga) {
        vagaCache.set(String(vaga.id_vaga), vaga);
      }
    });
    const appliedIds = new Set(minhasCandidaturas.map((cand) => String(cand.vagaId)));
    vagasDisponiveis = todas.filter((vaga) => !appliedIds.has(String(vaga.id_vaga)));

    renderCargoFilterOptions();

    if (!vagasDisponiveis.length) {
      jobListElement.innerHTML = '';
      jobListElement.hidden = true;
      if (jobListEmpty) {
        jobListEmpty.textContent = 'Nenhuma vaga disponível no momento.';
        jobListEmpty.hidden = false;
      }
      return null;
    }

    const preferred = preferredId ? vagasDisponiveis.find((vaga) => String(vaga.id_vaga) === String(preferredId)) : null;
    const finalId = renderJobList(preferred?.id_vaga ?? null);
    return finalId ? String(finalId) : null;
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
    if (vagaAtual) {
      vagaCache.set(String(vagaAtual.id_vaga), vagaAtual);
    }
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
  atualizarApplyJobId(vagaAtual.id_vaga);
}

function atualizarFormularioDisponibilidade(vagaId) {
  const form = document.getElementById('apply-form');
  if (!form) return;
  const applied = minhasCandidaturas.some((cand) => String(cand.vagaId) === String(vagaId));
  const elements = Array.from(form.elements);
  elements.forEach((el) => {
    if (el.type === 'hidden') return;
    if (el.tagName === 'BUTTON') return;
    el.disabled = applied;
  });
  const submit = form.querySelector('button[type="submit"]');
  if (submit) submit.disabled = applied;

  const feedback = document.getElementById('apply-feedback');
  if (!feedback) return;
  if (applied) {
    feedback.textContent = 'Você já se candidatou a esta vaga.';
    feedback.hidden = false;
  } else {
    // Sempre ocultar/limpar quando não aplicado (não depender de comparação de string)
    feedback.textContent = '';
    feedback.hidden = true;
  }
}

function formatVagaIdLabel(vagaId) {
  return `ID da vaga: ${vagaId}`;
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
    mensagem('alerta', 'Documento principal obrigatorio para candidatar-se.');
    return;
  }
  if (!consent) {
    mensagem('alerta', 'Confirme o consentimento LGPD.');
    return;
  }

  const curriculoIdNumber = Number(curriculoId);
  if (!Number.isInteger(curriculoIdNumber)) {
    mensagem('erro', 'Documento principal invalido.');
    return;
  }
  const documentosExtras = getSelectedDocumentosExtras().filter((id) => id !== curriculoIdNumber);

  try {
    if (submit) submit.disabled = true;
    const resp = await apiFetch('/candidaturas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vagaId: Number(vagaId),
        curriculoId: curriculoIdNumber,
        nome,
        email,
        telefone,
        consentimentoLGPD: consent,
        documentosIds: documentosExtras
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
    await carregarMinhasCandidaturas();
    const proximaId = await loadJobList(vagaAtual?.id_vaga);
    if (proximaId) {
      await selectVaga(proximaId, true, false);
    } else {
      // Sem próxima vaga: limpar detalhes e desabilitar formulário até nova seleção
      limparDetalhesVagaUI();
      setApplyFormEnabled(false);
    }
  } catch (err) {
    console.error('Erro ao enviar candidatura:', err);
    mensagem('erro', 'Falha ao enviar candidatura.');
  } finally {
    if (submit) submit.disabled = false;
  }
}

function appendModalSection(title, content, options = {}) {
  if (!applicationModalBody) return;
  const { highlight = false, fallbackText = '' } = options;
  const baseText = (content ?? '').trim() || fallbackText.trim();
  if (!baseText) return;

  const section = document.createElement('section');
  section.className = 'job-modal-section';
  if (highlight) section.classList.add('job-modal-section--highlight');

  const sectionTitle = document.createElement('h4');
  sectionTitle.textContent = title;
  section.appendChild(sectionTitle);

  const paragraphs = baseText.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);

  if (!paragraphs.length) {
    const paragraph = document.createElement('p');
    paragraph.textContent = baseText;
    section.appendChild(paragraph);
    applicationModalBody.appendChild(section);
    return;
  }

  if (paragraphs.length === 1) {
    const paragraph = document.createElement('p');
    paragraph.textContent = paragraphs[0];
    section.appendChild(paragraph);
    applicationModalBody.appendChild(section);
    return;
  }

  const list = document.createElement('ul');
  paragraphs.forEach((item) => {
    const li = document.createElement('li');
    li.textContent = item;
    list.appendChild(li);
  });
  section.appendChild(list);
  applicationModalBody.appendChild(section);
}

async function mostrarDetalhesCandidatura(vagaId) {
  if (!applicationModal || !applicationModalBody || !applicationModalTitle) return;
  await carregarMinhasCandidaturas({ silent: true });
  const vaga = await obterVagaInfo(vagaId);
  if (!vaga) {
    mensagem('erro', 'Não foi possível carregar os detalhes da candidatura.');
    return;
  }

  applicationModalBody.innerHTML = '';
  applicationModalTitle.textContent = vaga.titulo || `Vaga #${vagaId}`;
  const candidaturaInfo = minhasCandidaturas.find((cand) => String(cand.vagaId) === String(vagaId));

  const meta = document.createElement('p');
  const partes = [];
  partes.push(formatVagaIdLabel(vagaId));
  if (vaga.departamento) partes.push(vaga.departamento);
  if (vaga.nivel) partes.push(`Nível: ${vaga.nivel}`);
  if (vaga.local) partes.push(vaga.local);
  meta.textContent = partes.join(' • ');
  applicationModalBody.appendChild(meta);

  if (vaga.prazocandidatura) {
    const prazo = document.createElement('p');
    prazo.textContent = `Prazo: ${formatDate(vaga.prazocandidatura)}`;
    applicationModalBody.appendChild(prazo);
  }
  const documentosSelecionados = [];
  if (candidaturaInfo?.curriculo?.nome) {
    const principalTipoLabel = PRINCIPAL_DOCUMENT_LABELS[candidaturaInfo.curriculo.tipo] || candidaturaInfo.curriculo.tipo || '';
    const principalDescricao = principalTipoLabel
      ? `${candidaturaInfo.curriculo.nome} (${principalTipoLabel})`
      : candidaturaInfo.curriculo.nome;
    documentosSelecionados.push(`Documento principal: ${principalDescricao}`);
  }
  (candidaturaInfo?.documentos || []).forEach((doc) => {
    if (!doc?.nome) return;
    const docTipo = PRINCIPAL_DOCUMENT_LABELS[doc.tipo] || doc.tipo || '';
    const descricao = docTipo ? `${doc.nome} (${docTipo})` : doc.nome;
    documentosSelecionados.push(descricao);
  });
  const documentosDescricao = documentosSelecionados.join('\n');
  appendModalSection('Documentos anexados', documentosDescricao, {
    fallbackText: 'Nenhum documento adicional selecionado.'
  });
  const observacao = candidaturaInfo?.observacao_recrutador;
  appendModalSection('Observações do recrutador', observacao, {
    highlight: true,
    fallbackText: 'Nenhuma observacao do recrutador registrada.'
  });

  appendModalSection('Responsabilidades', vaga.descricao);
  appendModalSection('Requisitos', vaga.requisitos);
  appendModalSection('Diferenciais', vaga.diferenciais);

  applicationModal.removeAttribute('hidden');
}

async function desistirCandidatura(candidaturaId) {
  if (!candidaturaId) return;
  try {
    if (quitModalConfirm) quitModalConfirm.disabled = true;
    const resp = await apiFetch(`/candidaturas/${candidaturaId}`, { method: 'DELETE' });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (resp.status !== 204) {
      const data = await resp.json().catch(() => ({}));
      mensagem('erro', data?.error || 'Falha ao cancelar candidatura.');
      return;
    }
    mensagem('sucesso', 'Candidatura cancelada.');
    closeQuitModal();
    await carregarMinhasCandidaturas();
    const currentVagaId = vagaAtual?.id_vaga;
    const nextId = await loadJobList(currentVagaId);
    if (nextId) {
      await selectVaga(nextId, true, false);
    } else {
      // Sem vagas na lista: limpar tela e aguardar nova seleção quando houver
      limparDetalhesVagaUI();
      setApplyFormEnabled(false);
    }
  } catch (error) {
    console.error('Erro ao cancelar candidatura:', error);
    mensagem('erro', 'Erro ao cancelar candidatura.');
  } finally {
    if (quitModalConfirm) quitModalConfirm.disabled = false;
  }
}

async function selectVaga(id, updateHistory = true, mostrarModal = false) {
  if (!id) return;
  const carregada = await carregarVaga(id);
  if (!carregada) return;
  if (updateHistory) {
    const url = new URL(window.location.href);
    url.searchParams.set('id', id);
    window.history.replaceState({}, '', url);
  }
  atualizarFormularioDisponibilidade(id);
  if (mostrarModal) {
    openJobDetailModal();
  }
}

if (jobListElement) {
  jobListElement.addEventListener('click', async (event) => {
    const item = event.target.closest('.job-item');
    if (!item) return;
    const id = item.dataset.id;
    if (!id) return;
    if (id === String(vagaAtual?.id_vaga)) {
      openJobDetailModal();
      return;
    }
    await selectVaga(id, true, false);
    const agora = Date.now();
    if (agora - ultimaNotificacaoCliqueDuplo > AVISO_CLIQUE_DUPLO_INTERVALO) {
      mensagem('alerta', 'Clique novamente para abrir os detalhes completos da vaga.');
      ultimaNotificacaoCliqueDuplo = agora;
    }
  });
}

if (jobFilterCargo) {
  jobFilterCargo.addEventListener('change', () => {
    jobFilters.cargoKey = jobFilterCargo.value;
    handleJobFiltersChanged();
  });
}

if (jobFilterInterest) {
  jobFilterInterest.addEventListener('change', () => {
    if (jobFilterInterest.disabled) return;
    jobFilters.onlyInterest = jobFilterInterest.checked;
    handleJobFiltersChanged();
  });
}

if (jobContainer) {
  document.addEventListener('click', (event) => {
    const clickedInsideJobContainer = jobContainer.contains(event.target);
    const clickedInsideJobDetailModal =
      jobDetailModal && !jobDetailModal.hasAttribute('hidden') && jobDetailModal.contains(event.target);
    const clickedInsideApplicationModal =
      applicationModal && !applicationModal.hasAttribute('hidden') && applicationModal.contains(event.target);

    if (clickedInsideJobContainer || clickedInsideJobDetailModal || clickedInsideApplicationModal) {
      return;
    }
    deselectJobSelection();
  });
}

async function handleJobFiltersChanged() {
  if (!vagasDisponiveis.length) return;
  const previousId = vagaAtual?.id_vaga;
  const finalId = renderJobList(previousId);
  if (finalId) {
    if (!previousId || String(previousId) !== String(finalId)) {
      await selectVaga(finalId, false, false);
    } else {
      highlightJobItem(finalId);
      atualizarFormularioDisponibilidade(finalId);
    }
  } else {
    setApplyFormEnabled(false);
    limparDetalhesVagaUI();
  }
}

if (applicationsList) {
  applicationsList.addEventListener('click', (event) => {
    const quitButton = event.target.closest('.applications-quit');
    if (quitButton) {
      const candidaturaId = quitButton.dataset.candidaturaId;
      if (!candidaturaId) return;
      openQuitModal(candidaturaId);
      return;
    }
    const item = event.target.closest('.applications-item');
    if (!item) return;
    const id = item.dataset.id;
    if (!id) return;
    mostrarDetalhesCandidatura(id);
  });
}

if (quitModalConfirm) {
  quitModalConfirm.addEventListener('click', async () => {
    if (!candidaturaParaDesistir) return;
    await desistirCandidatura(candidaturaParaDesistir);
  });
}

if (quitModalCancel) quitModalCancel.addEventListener('click', closeQuitModal);
if (quitModalClose) quitModalClose.addEventListener('click', closeQuitModal);

if (quitModal) {
  quitModal.addEventListener('click', (event) => {
    if (event.target.classList.contains('job-modal-backdrop')) {
      closeQuitModal();
    }
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && quitModal && !quitModal.hasAttribute('hidden')) {
    closeQuitModal();
  }
});

function setApplyFormEnabled(enabled) {
  const form = document.getElementById('apply-form');
  if (!form) return;
  Array.from(form.elements).forEach((el) => {
    if (el.type === 'hidden') return;
    el.disabled = !enabled;
  });
  const submit = form.querySelector('button[type="submit"]');
  if (submit) submit.disabled = !enabled;
}

function limparDetalhesVagaUI() {
  vagaAtual = null;
  closeJobDetailModal();
  if (vagaIdInput) vagaIdInput.value = '';
  atualizarApplyJobId(null);
  // Também limpa feedback de aplicação
  if (applyFeedbackElement) {
    applyFeedbackElement.textContent = '';
    applyFeedbackElement.hidden = true;
  }
}

if (applyCurriculumSelect) {
  applyCurriculumSelect.addEventListener('change', () => {
    renderDocumentosExtras();
  });
}

if (applicationModalClose) {
  applicationModalClose.addEventListener('click', () => {
    applicationModal?.setAttribute('hidden', '');
  });
}

if (applicationModal) {
  applicationModal.addEventListener('click', (event) => {
    if (event.target === applicationModal) {
      applicationModal.setAttribute('hidden', '');
    }
  });
}

if (jobDetailClose) {
  jobDetailClose.addEventListener('click', () => closeJobDetailModal());
}

if (jobDetailModal) {
  jobDetailModal.addEventListener('click', (event) => {
    if (event.target === jobDetailModal) {
      closeJobDetailModal();
    }
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (applicationModal && !applicationModal.hasAttribute('hidden')) {
    applicationModal.setAttribute('hidden', '');
  }
  if (jobDetailModal && !jobDetailModal.hasAttribute('hidden')) {
    closeJobDetailModal();
  }
});

tabButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    const tab = button.dataset.tab;
    tabButtons.forEach((btn) => {
      const isActive = btn === button;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    tabPanels.forEach((panel) => {
      const isActive = panel.id === `${tab}-content`;
      panel.classList.toggle('is-active', isActive);
      panel.hidden = !isActive;
    });
    const showApplications = tab === 'applications';
    if (jobSummarySection) jobSummarySection.classList.toggle('is-hidden', showApplications);
    if (jobContainer) jobContainer.classList.toggle('applications-view', showApplications);
    if (showApplications) {
      await carregarMinhasCandidaturas({ silent: true });
    }
  });
});

document.addEventListener('DOMContentLoaded', async () => {
  const vagaIdParam = getVagaId();

  const backButton = document.getElementById('back-to-list');
  if (backButton) {
    backButton.addEventListener('click', () => {
      if (document.referrer && document.referrer.includes('vacancy')) {
        window.history.back();
      } else {
        window.location.href = './homepage.html';
      }
    });
  }

  const form = document.getElementById('apply-form');
  if (form) form.addEventListener('submit', enviarCandidatura);

  await Promise.all([carregarUsuario(), carregarCurriculos(), carregarMinhasCandidaturas()]);
  const initialId = await loadJobList(vagaIdParam);

  if (!initialId) {
    mensagem('alerta', 'Nenhuma vaga disponível no momento.');
    if (form) {
      Array.from(form.elements).forEach((el) => {
        el.disabled = true;
      });
    }
    atualizarApplyJobId(null);
    limparDetalhesVagaUI();
    return;
  }

  const shouldUpdateHistory = !vagaIdParam || (vagaIdParam && String(vagaIdParam) !== String(initialId));
  await selectVaga(initialId, shouldUpdateHistory, false);
  preencherFormUsuario();
});
