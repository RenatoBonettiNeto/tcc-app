import { apiFetch } from './api/apiFetch.js';
import { mensagem, handleAuthError } from './padrao.js';

const MAX_FILES_PER_USER = 20;
const VIEWABLE_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg']);
const TIPO_LABEL = {
  curriculo: 'Curriculo',
  certificado: 'Certificado',
  diploma: 'Diploma ou historico',
  comprovante_curso: 'Comprovante de curso online',
  portfolio: 'Portfolio',
  carta_apresentacao: 'Carta de apresentacao',
  comprovante_idioma: 'Comprovante de idioma',
  certificacao_tecnica: 'Certificacao tecnica',
  laudo_pcd: 'Laudo PCD',
  documento_legal: 'Documento legal',
  outro: 'Outro'
};

const PRINCIPAL_ALLOWED_TYPES = new Set(['curriculo', 'certificado', 'diploma', 'comprovante_curso']);

const PERMISSION_MESSAGE = 'Você não tem permissão para acessar este recurso.';
const FUNCIONARIO_PENDING_MESSAGE = 'Detalhes disponíveis após o recrutador vincular seu usuário a um funcionário.';
const MAX_SKILLS_PER_DOCUMENT = 20;

const STATUS_LABEL = {
  enviado: 'Enviado',
  aprovado: 'Aprovado',
  reprovado: 'Reprovado'
};

const STATUS_CLASS = {
  enviado: 'doc-status--pending',
  aprovado: 'doc-status--approved',
  reprovado: 'doc-status--rejected'
};

const SKILL_LEVEL_MIN = 1;
const SKILL_LEVEL_MAX = 5;
const DEFAULT_SKILL_LEVEL = 1;

function normalizeSkillLevelValue(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const intLevel = Math.trunc(number);
  if (intLevel < SKILL_LEVEL_MIN || intLevel > SKILL_LEVEL_MAX) return null;
  return intLevel;
}

function buildSkill(nome, nivel) {
  if (!nome) return null;
  const level = normalizeSkillLevelValue(nivel);
  return {
    nome,
    nivel: level !== null ? level : DEFAULT_SKILL_LEVEL
  };
}

function sanitizeSkillFromRaw(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    let nome = trimmed;
    let nivel = null;
    const colonIndex = trimmed.lastIndexOf(':');
    if (colonIndex > -1) {
      const potentialNome = trimmed.slice(0, colonIndex).trim();
      const potentialNivel = trimmed.slice(colonIndex + 1).trim();
      if (potentialNome) {
        const parsedNivel = normalizeSkillLevelValue(potentialNivel);
        if (parsedNivel !== null) {
          nome = potentialNome;
          nivel = parsedNivel;
        }
      }
    }
    return buildSkill(nome, nivel);
  }
  if (typeof raw === 'object') {
    const nome = typeof raw.nome === 'string' ? raw.nome.trim() : '';
    if (!nome) return null;
    return buildSkill(nome, raw.nivel);
  }
  return null;
}

function sanitizeSkillList(skills) {
  const result = [];
  const seen = new Set();
  (Array.isArray(skills) ? skills : []).forEach((item) => {
    const skill = sanitizeSkillFromRaw(item);
    if (!skill) return;
    const key = skill.nome.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(skill);
  });
  return result;
}

function parseSkillFromInput(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  let nome = trimmed;
  let nivel = DEFAULT_SKILL_LEVEL;
  const colonIndex = trimmed.lastIndexOf(':');
  if (colonIndex > -1) {
    const potentialNome = trimmed.slice(0, colonIndex).trim();
    const potentialNivel = trimmed.slice(colonIndex + 1).trim();
    if (!potentialNome) return null;
    const parsedNivel = normalizeSkillLevelValue(potentialNivel);
    if (parsedNivel === null) return null;
    nome = potentialNome;
    nivel = parsedNivel;
  }
  return { nome, nivel };
}

function formatSkillLabel(skill) {
  if (!skill) return '';
  const level = typeof skill.nivel === 'number' ? skill.nivel : DEFAULT_SKILL_LEVEL;
  return `${skill.nome} (Nível: ${level})`;
}

const metadataModalState = {
  mode: 'create',
  skills: [],
  docId: null,
  resolve: null,
  reject: null,
  locked: false,
  awaitResult: false
};

const metadataElements = {
  modal: document.getElementById('document-metadata-modal'),
  form: document.getElementById('document-metadata-form'),
  filename: document.getElementById('document-metadata-filename'),
  description: document.getElementById('document-description'),
  skillInput: document.getElementById('document-skill-input'),
  skillAdd: document.getElementById('document-skill-add'),
  skillTags: document.getElementById('document-skill-tags'),
  cancel: document.getElementById('document-metadata-cancel'),
  submit: document.getElementById('document-metadata-submit'),
  reviewInfo: document.getElementById('document-review-info'),
  reviewSummary: document.getElementById('document-review-summary'),
  reviewObservation: document.getElementById('document-review-observation')
};

let documentos = [];
let usuario = null;

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '-';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDateOnly(value) {
  if (!value) return 'Não informado';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Não informado';
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function formatVinculosList(vinculos = []) {
  if (!Array.isArray(vinculos) || !vinculos.length) return '';
  return vinculos
    .map((v) => {
      const titulo = v.vagaTitulo || 'Sem titulo';
      const vagaId = v.vagaId ? `#${v.vagaId}` : '-';
      return `${vagaId} - ${titulo}`;
    })
    .join(', ');
}

function buildVinculosAlertMessage(vinculos = []) {
  const lista = formatVinculosList(vinculos);
  if (!lista) return '';
  return `Este documento esta vinculado as seguintes vagas: ${lista}. Desista da candidatura correspondente para concluir a exclusao.`;
}

function normalizeSkillList(skills) {
  return sanitizeSkillList(skills);
}

function mapDocumentoApi(doc) {
  if (!doc || typeof doc !== 'object') return null;
  return {
    id: doc.id,
    nome_original: doc.nome_original,
    mime_type: doc.mime_type,
    tamanho_bytes: doc.tamanho_bytes,
    tipo: doc.tipo,
    descricao: typeof doc.descricao === 'string' ? doc.descricao : '',
    skills: normalizeSkillList(doc.skills),
    status: doc.status || 'enviado',
    observacaoRecrutador: doc.observacaoRecrutador || null,
    avaliadoPor: doc.avaliadoPor || null,
    avaliadoEm: doc.avaliadoEm || null,
    is_principal: Boolean(doc.is_principal),
    criadoEm: doc.criadoEm,
    downloadUrl: doc.downloadUrl || doc.download_url || '',
    vinculos: Array.isArray(doc.vinculos) ? doc.vinculos : []
  };
}

function updateDocumentCount() {
  const count = document.getElementById('document-count');
  if (count) {
    count.textContent = `${documentos.length} de ${MAX_FILES_PER_USER} arquivos`; 
  }
}

function resetMetadataModalState() {
  metadataModalState.mode = 'create';
  metadataModalState.skills = [];
  metadataModalState.docId = null;
  metadataModalState.resolve = null;
  metadataModalState.reject = null;
  metadataModalState.locked = false;
  metadataModalState.awaitResult = false;
}

function renderMetadataSkillTags() {
  if (!metadataElements.skillTags) return;
  metadataElements.skillTags.innerHTML = '';
  metadataModalState.skills.forEach((skill) => {
    const tag = document.createElement('span');
    tag.className = 'metadata-skill-tag';
    tag.textContent = formatSkillLabel(skill);
    if (!metadataModalState.locked) {
      tag.appendChild(document.createTextNode(' '));
    }
    if (!metadataModalState.locked) {
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'metadata-skill-remove';
      removeBtn.setAttribute('aria-label', `Remover skill ${skill.nome}`);
      removeBtn.dataset.skill = skill.nome;
      removeBtn.textContent = '×';
      tag.appendChild(removeBtn);
    }
    metadataElements.skillTags.appendChild(tag);
  });
  if (!metadataModalState.skills.length) {
    const empty = document.createElement('p');
    empty.className = 'metadata-skill-empty';
    empty.textContent = 'Nenhuma skill adicionada.';
    metadataElements.skillTags.appendChild(empty);
  }
}

function addMetadataSkill(rawValue) {
  const parsed = parseSkillFromInput(rawValue || '');
  if (!parsed) {
    mensagem('alerta', 'Informe a skill no formato Nome:nível, com nível entre 1 e 5. Ex.: Java:3');
    return;
  }
  if (metadataModalState.skills.length >= MAX_SKILLS_PER_DOCUMENT) {
    mensagem('alerta', `Limite de ${MAX_SKILLS_PER_DOCUMENT} skills por documento.`);
    return;
  }
  const key = parsed.nome.toLowerCase();
  const exists = metadataModalState.skills.some((skill) => skill.nome.toLowerCase() === key);
  if (exists) {
    mensagem('alerta', 'Esta skill já foi adicionada.');
    return;
  }
  metadataModalState.skills.push(buildSkill(parsed.nome, parsed.nivel));
  renderMetadataSkillTags();
}

function removeMetadataSkill(name) {
  const key = (name || '').toLowerCase();
  metadataModalState.skills = metadataModalState.skills.filter((skill) => skill.nome.toLowerCase() !== key);
  renderMetadataSkillTags();
}

function handleMetadataEscape(event) {
  if (event.key === 'Escape') {
    cancelMetadataModal();
  }
}

function closeMetadataModal() {
  if (!metadataElements.modal) return;
  metadataElements.modal.setAttribute('hidden', '');
  metadataElements.form?.reset();
  if (metadataElements.skillTags) metadataElements.skillTags.innerHTML = '';
  if (metadataElements.reviewInfo) metadataElements.reviewInfo.setAttribute('hidden', '');
  document.removeEventListener('keydown', handleMetadataEscape);
  resetMetadataModalState();
}

function cancelMetadataModal() {
  if (metadataModalState.awaitResult && typeof metadataModalState.reject === 'function') {
    metadataModalState.reject(new Error('cancelled'));
  }
  closeMetadataModal();
}

function openMetadataModal({ mode, filename, description = '', skills = [], doc = null, canEdit = true }) {
  if (!metadataElements.modal || !metadataElements.form) return null;

  metadataModalState.mode = mode;
  metadataModalState.skills = normalizeSkillList(skills);
  metadataModalState.docId = doc?.id || null;
  metadataModalState.locked = !canEdit;
  metadataModalState.awaitResult = mode === 'create';
  metadataModalState.resolve = null;
  metadataModalState.reject = null;

  if (metadataElements.filename) {
    metadataElements.filename.textContent = filename || '-';
  }
  if (metadataElements.description) {
    metadataElements.description.value = description || '';
    metadataElements.description.disabled = metadataModalState.locked;
  }
  if (metadataElements.skillInput) {
    metadataElements.skillInput.value = '';
    metadataElements.skillInput.disabled = metadataModalState.locked;
  }
  if (metadataElements.skillAdd) {
    metadataElements.skillAdd.disabled = metadataModalState.locked;
  }
  if (metadataElements.submit) {
    metadataElements.submit.textContent = mode === 'create' ? 'Continuar' : 'Salvar';
    metadataElements.submit.disabled = metadataModalState.locked;
  }

  renderMetadataSkillTags();

  if (metadataElements.reviewInfo && metadataElements.reviewSummary && metadataElements.reviewObservation) {
    const statusKey = typeof doc?.status === 'string' ? doc.status.toLowerCase() : '';
    if (doc?.observacaoRecrutador || doc?.avaliadoEm) {
      const statusLabel = STATUS_LABEL[statusKey] || doc?.status || 'Revisão';
      const dataLabel = doc?.avaliadoEm ? formatDate(doc.avaliadoEm) : '';
      metadataElements.reviewSummary.textContent = dataLabel
        ? `${statusLabel} em ${dataLabel}`
        : statusLabel;
      metadataElements.reviewObservation.textContent = doc?.observacaoRecrutador || '';
      metadataElements.reviewObservation.hidden = !doc?.observacaoRecrutador;
      metadataElements.reviewInfo.removeAttribute('hidden');
    } else {
      metadataElements.reviewInfo.setAttribute('hidden', '');
    }
  }

  metadataElements.modal.removeAttribute('hidden');
  document.addEventListener('keydown', handleMetadataEscape);
  if (!metadataModalState.locked && metadataElements.description) {
    metadataElements.description.focus();
  }

  if (metadataModalState.awaitResult) {
    return new Promise((resolve, reject) => {
      metadataModalState.resolve = resolve;
      metadataModalState.reject = reject;
    });
  }

  return null;
}

function openMetadataEditor(doc) {
  if (!doc) return;
  const canEdit = !(Array.isArray(doc.vinculos) && doc.vinculos.length);
  openMetadataModal({
    mode: 'edit',
    filename: doc.nome_original,
    description: doc.descricao || '',
    skills: doc.skills || [],
    doc,
    canEdit
  });
}

async function updateDocumentoMetadata(id, payload) {
  try {
    const resp = await apiFetch(`/arquivos/${id}/metadata`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        descricao: payload?.descricao || '',
        skills: sanitizeSkillList(payload?.skills)
      })
    });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) {
      return { ok: false, handled: true };
    }
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      mensagem('erro', data?.error || 'Falha ao atualizar informações do documento.');
      return { ok: false };
    }
    mensagem('sucesso', 'Informações do documento atualizadas.');
    return { ok: true, data };
  } catch (err) {
    console.error('Erro ao atualizar metadados do documento:', err);
    mensagem('erro', 'Falha ao atualizar documento.');
    return { ok: false };
  }
}

async function handleMetadataFormSubmit(event) {
  event.preventDefault();
  if (metadataModalState.locked) {
    cancelMetadataModal();
    return;
  }
  const descricao = metadataElements.description?.value?.trim() || '';
  const payload = {
    descricao,
    skills: sanitizeSkillList(metadataModalState.skills)
  };

  if (metadataModalState.mode === 'create' && typeof metadataModalState.resolve === 'function') {
    metadataModalState.resolve(payload);
    closeMetadataModal();
    return;
  }

  if (metadataModalState.mode === 'edit' && metadataModalState.docId) {
    if (metadataElements.submit) {
      metadataElements.submit.disabled = true;
      metadataElements.submit.textContent = 'Salvando...';
    }
    const resultado = await updateDocumentoMetadata(metadataModalState.docId, payload);
    if (metadataElements.submit) {
      metadataElements.submit.disabled = false;
      metadataElements.submit.textContent = 'Salvar';
    }
    if (resultado.ok) {
      closeMetadataModal();
      await carregarDocumentos();
    }
    return;
  }

  closeMetadataModal();
}

async function promptMetadataForUpload(filename) {
  try {
    const result = await openMetadataModal({
      mode: 'create',
      filename,
      description: '',
      skills: []
    });
    return {
      descricao: result?.descricao || '',
      skills: sanitizeSkillList(result?.skills)
    };
  } catch (err) {
    if (err?.message === 'cancelled') {
      return null;
    }
    throw err;
  }
}

function setElementText(id, value) {
  const element = document.getElementById(id);
  if (element) {
    element.textContent = value;
  }
}

function fillEmployeeDetails(funcionario) {
  const body = document.getElementById('employee-details-body');
  const empty = document.getElementById('employee-details-empty');
  if (!body || !empty) return;

  if (!funcionario) {
    body.setAttribute('hidden', '');
    empty.removeAttribute('hidden');
    return;
  }

  empty.setAttribute('hidden', '');
  body.removeAttribute('hidden');

  setElementText('employee-detail-matricula', funcionario.matricula || 'Não informado');
  setElementText('employee-detail-status', funcionario.status || 'Não informado');
  setElementText('employee-detail-admissao', formatDateOnly(funcionario.dataAdmissao));
  setElementText('employee-detail-departamento', funcionario.departamento?.nome || 'Não informado');
  setElementText('employee-detail-cargo', funcionario.cargo?.nome || 'Não informado');
  setElementText('employee-detail-modelo', funcionario.modeloTrabalho || 'Não informado');
  setElementText('employee-detail-email', funcionario.emailCorporativo || 'Não informado');
  setElementText('employee-detail-telefone', funcionario.telefone || 'Não informado');

  const gestorNome = funcionario.gestor?.nomeCompleto || null;
  const gestorMatricula = funcionario.gestor?.matricula || null;
  let gestorTexto = 'Não informado';
  if (gestorNome || gestorMatricula) {
    gestorTexto = gestorNome || gestorMatricula || 'Não informado';
    if (gestorNome && gestorMatricula) {
      gestorTexto = `${gestorNome} (${gestorMatricula})`;
    }
  }
  setElementText('employee-detail-gestor', gestorTexto);
}

function updateDetailsButtonState() {
  const detailsButton = document.getElementById('contact-details-button');
  if (!detailsButton) return;
  const hasFuncionario = Boolean(usuario?.funcionario);
  detailsButton.dataset.state = hasFuncionario ? 'vinculado' : 'pendente';
  if (hasFuncionario) {
    detailsButton.removeAttribute('title');
  } else {
    detailsButton.title = FUNCIONARIO_PENDING_MESSAGE;
  }
}

function refreshFuncionarioDetailsUI() {
  updateDetailsButtonState();
  fillEmployeeDetails(usuario?.funcionario || null);
}

function initFuncionarioModal() {
  const modal = document.getElementById('employee-details-modal');
  const openBtn = document.getElementById('contact-details-button');
  const closeBtn = document.getElementById('employee-details-close');
  const backdrop = modal?.querySelector('.modal-backdrop');

  if (!modal || !openBtn || !closeBtn) return;

  const closeModal = () => {
    modal.setAttribute('hidden', '');
    document.removeEventListener('keydown', handleEscape);
    openBtn.focus();
  };

  const handleEscape = (event) => {
    if (event.key === 'Escape') {
      closeModal();
    }
  };

  const openModalHandler = () => {
    if (!usuario?.funcionario) {
      mensagem('alerta', FUNCIONARIO_PENDING_MESSAGE);
      return;
    }
    fillEmployeeDetails(usuario.funcionario);
    modal.removeAttribute('hidden');
    document.addEventListener('keydown', handleEscape);
    closeBtn.focus();
  };

  openBtn.addEventListener('click', openModalHandler);
  closeBtn.addEventListener('click', closeModal);

  if (backdrop) {
    backdrop.addEventListener('click', closeModal);
  }

  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      closeModal();
    }
  });

  updateDetailsButtonState();
}

function initMetadataModal() {
  if (!metadataElements.modal || !metadataElements.form) return;

  const backdrop = metadataElements.modal.querySelector('.modal-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', cancelMetadataModal);
  }

  metadataElements.modal.addEventListener('click', (event) => {
    if (event.target === metadataElements.modal) {
      cancelMetadataModal();
    }
  });

  metadataElements.cancel?.addEventListener('click', () => cancelMetadataModal());

  if (metadataElements.skillAdd) {
    metadataElements.skillAdd.addEventListener('click', () => {
      if (metadataModalState.locked) return;
      addMetadataSkill(metadataElements.skillInput?.value);
      if (metadataElements.skillInput) metadataElements.skillInput.value = '';
    });
  }

  if (metadataElements.skillInput) {
    metadataElements.skillInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (metadataModalState.locked) return;
        addMetadataSkill(metadataElements.skillInput.value);
        metadataElements.skillInput.value = '';
      }
    });
  }

  if (metadataElements.skillTags) {
    metadataElements.skillTags.addEventListener('click', (event) => {
      if (metadataModalState.locked) return;
      const button = event.target.closest('button.metadata-skill-remove');
      if (!button) return;
      removeMetadataSkill(button.dataset.skill);
    });
  }

  metadataElements.form.addEventListener('submit', handleMetadataFormSubmit);
}

function renderDocumentList() {
  const tbody = document.getElementById('documents-table');
  const emptyState = document.getElementById('empty-state');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!documentos.length) {
    if (emptyState) emptyState.hidden = false;
    updateDocumentCount();
    return;
  }
  if (emptyState) emptyState.hidden = true;

  documentos.forEach((doc) => {
    const tr = document.createElement('tr');

    const nameTd = document.createElement('td');
    const nameContainer = document.createElement('div');
    nameContainer.classList.add('name-cell');
    const nameSpan = document.createElement('span');
    nameSpan.textContent = doc.nome_original;
    nameContainer.appendChild(nameSpan);
    if (doc.is_principal) {
      const badge = document.createElement('span');
      badge.className = 'badge-principal';
      badge.textContent = 'Principal';
      nameContainer.appendChild(badge);
    }
    const vinculosBadgeTitle = formatVinculosList(doc.vinculos);
    if (vinculosBadgeTitle) {
      const vincBadge = document.createElement('span');
      vincBadge.className = 'badge-linked';
      vincBadge.textContent = 'Vinculado';
      vincBadge.title = vinculosBadgeTitle;
      nameContainer.appendChild(vincBadge);
    }
    if (doc.descricao) {
      const desc = document.createElement('p');
      desc.className = 'doc-description';
      desc.textContent = doc.descricao;
      nameContainer.appendChild(desc);
    }
    if (Array.isArray(doc.skills) && doc.skills.length) {
      const skillsWrapper = document.createElement('div');
      skillsWrapper.className = 'doc-skill-tags';
      doc.skills.forEach((skill) => {
        const tag = document.createElement('span');
        tag.className = 'doc-skill-tag';
        tag.textContent = formatSkillLabel(skill);
        skillsWrapper.appendChild(tag);
      });
      nameContainer.appendChild(skillsWrapper);
    }
    nameTd.appendChild(nameContainer);
    tr.appendChild(nameTd);

    const tipoTd = document.createElement('td');
    tipoTd.textContent = TIPO_LABEL[doc.tipo] || doc.tipo;
    tr.appendChild(tipoTd);

    const tamanhoTd = document.createElement('td');
    tamanhoTd.textContent = formatBytes(doc.tamanho_bytes);
    tr.appendChild(tamanhoTd);

    const dataTd = document.createElement('td');
    dataTd.textContent = formatDate(doc.criadoEm);
    tr.appendChild(dataTd);

    const statusTd = document.createElement('td');
    const statusKey = typeof doc.status === 'string' ? doc.status.toLowerCase() : 'enviado';
    const statusLabel = STATUS_LABEL[statusKey] || doc.status || 'Enviado';
    const statusBadge = document.createElement('span');
    statusBadge.className = ['doc-status', STATUS_CLASS[statusKey] || ''].join(' ').trim();
    statusBadge.textContent = statusLabel;
    statusTd.appendChild(statusBadge);

    if (statusKey === 'enviado') {
      const note = document.createElement('span');
      note.className = 'doc-status-note';
      note.textContent = 'Aguardando revisão do recrutador.';
      statusTd.appendChild(note);
    }

    if (statusKey === 'aprovado') {
      const note = document.createElement('span');
      note.className = 'doc-status-note';
      note.textContent = 'Documento liberado para candidaturas.';
      statusTd.appendChild(note);
    }

    if (statusKey === 'reprovado') {
      const note = document.createElement('span');
      note.className = 'doc-status-note doc-status-note--warning';
      note.textContent = 'Revise as informações e solicite nova avaliação.';
      statusTd.appendChild(note);
    }

    if (doc.avaliadoEm) {
      const review = document.createElement('span');
      review.className = 'doc-status-note';
      review.textContent = `Revisado em ${formatDate(doc.avaliadoEm)}`;
      statusTd.appendChild(review);
    }

    if (doc.observacaoRecrutador) {
      const obs = document.createElement('p');
      obs.className = 'doc-observation';
      obs.textContent = doc.observacaoRecrutador;
      statusTd.appendChild(obs);
    }
    tr.appendChild(statusTd);

    const actionTd = document.createElement('td');
    const actionList = document.createElement('div');
    actionList.className = 'action-list';

    const viewBtn = document.createElement('button');
    viewBtn.className = 'action-button';
    viewBtn.type = 'button';
    viewBtn.textContent = 'Ver';
    viewBtn.setAttribute('aria-label', `Visualizar ${doc.nome_original}`);
    viewBtn.addEventListener('click', () => {
      window.open(doc.downloadUrl, '_blank', 'noopener');
    });
    actionList.appendChild(viewBtn);

    const downloadBtn = document.createElement('button');
    downloadBtn.className = 'action-button';
    downloadBtn.type = 'button';
    downloadBtn.textContent = 'Baixar';
    downloadBtn.setAttribute('aria-label', `Baixar ${doc.nome_original}`);
    downloadBtn.addEventListener('click', () => {
      const link = document.createElement('a');
      link.href = doc.downloadUrl;
      link.download = doc.nome_original;
      document.body.appendChild(link);
      link.click();
      link.remove();
    });
    actionList.appendChild(downloadBtn);

    const canEditMetadata = !(Array.isArray(doc.vinculos) && doc.vinculos.length);
    const editMetaBtn = document.createElement('button');
    editMetaBtn.className = 'action-button';
    editMetaBtn.type = 'button';
    editMetaBtn.textContent = 'Editar info';
    editMetaBtn.setAttribute('aria-label', `Editar informações de ${doc.nome_original}`);
    if (canEditMetadata) {
      editMetaBtn.addEventListener('click', () => openMetadataEditor(doc));
    } else {
      editMetaBtn.disabled = true;
      editMetaBtn.title = 'Documento vinculado a candidaturas. Desvincule para editar.';
    }
    actionList.appendChild(editMetaBtn);

    const renameBtn = document.createElement('button');
    renameBtn.className = 'action-button';
    renameBtn.type = 'button';
    renameBtn.textContent = 'Renomear';
    renameBtn.setAttribute('aria-label', `Renomear ${doc.nome_original}`);
    renameBtn.addEventListener('click', () => handleRename(doc));
    actionList.appendChild(renameBtn);

    if (PRINCIPAL_ALLOWED_TYPES.has(doc.tipo) && !doc.is_principal) {
      const principalBtn = document.createElement('button');
      principalBtn.className = 'action-button';
      principalBtn.type = 'button';
      principalBtn.textContent = 'Definir principal';
      principalBtn.addEventListener('click', () => handleSetPrincipal(doc));
      actionList.appendChild(principalBtn);
    }

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'action-button is-danger';
    deleteBtn.type = 'button';
    deleteBtn.textContent = 'Excluir';
    deleteBtn.setAttribute('aria-label', `Excluir ${doc.nome_original}`);
    deleteBtn.addEventListener('click', () => handleDelete(doc));
    actionList.appendChild(deleteBtn);

    actionTd.appendChild(actionList);
    tr.appendChild(actionTd);

    tbody.appendChild(tr);
  });

  updateDocumentCount();
}

async function carregarDocumentos() {
  try {
    const resp = await apiFetch('/arquivos/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!resp.ok) {
      mensagem('erro', 'Falha ao carregar documentos.');
      return;
    }
    const data = await resp.json();
    documentos = Array.isArray(data) ? data.map(mapDocumentoApi).filter(Boolean) : [];
    renderDocumentList();
  } catch (err) {
    console.error('Erro ao carregar documentos:', err);
    mensagem('erro', 'Falha ao carregar documentos.');
  }
}

async function carregarUsuario() {
  try {
    const resp = await apiFetch('/usuarios/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!resp.ok) return;
    const data = await resp.json();
    usuario = data.usuario;
    refreshFuncionarioDetailsUI();
    const usernameInput = document.getElementById('contact-username');
    const fullNameInput = document.getElementById('contact-name');
    const emailInput = document.getElementById('contact-email');
    const phoneInput = document.getElementById('contact-phone');
    if (usernameInput) usernameInput.value = usuario?.nome || '';
    if (fullNameInput) fullNameInput.value = usuario?.nomeCompleto || '';
    if (emailInput) emailInput.value = usuario?.email || '';
    if (phoneInput) phoneInput.value = usuario?.telefone || '';
  } catch (err) {
    console.error('Erro ao carregar usuario:', err);
  }
}

async function handleRename(doc) {
  const current = doc.nome_original || '';
  const dotIndex = current.lastIndexOf('.');
  const base = dotIndex > 0 ? current.substring(0, dotIndex) : current;
  const ext = dotIndex > 0 ? current.substring(dotIndex) : '';
  const novoNomeBase = window.prompt('Informe o novo nome do arquivo', base);
  if (novoNomeBase === null) return;
  const trimmed = novoNomeBase.trim();
  if (!trimmed) {
    mensagem('alerta', 'Informe um nome valido.');
    return;
  }
  const finalName = trimmed.toLowerCase().endsWith(ext.toLowerCase()) ? trimmed : `${trimmed}${ext}`;

  try {
    const resp = await apiFetch(`/arquivos/${doc.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: finalName })
    });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      mensagem('erro', data?.error || 'Falha ao renomear.');
      return;
    }
    mensagem('sucesso', 'Arquivo renomeado.');
    await carregarDocumentos();
  } catch (err) {
    console.error('Erro ao renomear:', err);
    mensagem('erro', 'Falha ao renomear arquivo.');
  }
}

async function handleSetPrincipal(doc) {
  try {
    const resp = await apiFetch(`/arquivos/${doc.id}/principal`, { method: 'PATCH' });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      mensagem('erro', data?.error || 'Nao foi possivel definir como principal.');
      return;
    }
    mensagem('sucesso', 'Documento marcado como principal.');
    await Promise.all([carregarDocumentos(), carregarUsuario()]);
  } catch (err) {
    console.error('Erro ao definir principal:', err);
    mensagem('erro', 'Falha ao definir documento principal.');
  }
}

async function handleDelete(doc) {
  if (Array.isArray(doc.vinculos) && doc.vinculos.length) {
    const mensagemVinculo = buildVinculosAlertMessage(doc.vinculos);
    mensagem('alerta', mensagemVinculo);
    return;
  }
  const confirmar = window.confirm(`Excluir o arquivo "${doc.nome_original}"? Esta acao nao pode ser desfeita.`);
  if (!confirmar) return;
  try {
    const resp = await apiFetch(`/arquivos/${doc.id}`, { method: 'DELETE' });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (resp.status === 204) {
      mensagem('sucesso', 'Arquivo removido.');
      await carregarDocumentos();
      await carregarUsuario();
      return;
    }
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 409 && Array.isArray(data?.vinculos) && data.vinculos.length) {
      mensagem('alerta', buildVinculosAlertMessage(data.vinculos));
      return;
    }
    mensagem('erro', data?.error || 'Falha ao excluir arquivo.');
  } catch (err) {
    console.error('Erro ao remover arquivo:', err);
    mensagem('erro', 'Falha ao excluir arquivo.');
  }
}

async function uploadArquivo(file, tipo, metadata = {}) {
  const formData = new FormData();
  formData.append('arquivo', file);
  formData.append('tipo', tipo);
  formData.append('descricao', metadata?.descricao || '');
  formData.append('skills', JSON.stringify(Array.isArray(metadata?.skills) ? metadata.skills : []));
  const resp = await apiFetch('/arquivos/upload', {
    method: 'POST',
    body: formData
  });
  if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) {
    throw new Error(PERMISSION_MESSAGE);
  }
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.error || 'Erro no upload.');
  }
  return data;
}

async function processFiles(files, tipo) {
  if (!files.length) return;
  const dropzone = document.getElementById('dropzone');
  dropzone?.classList.add('is-loading');
  let uploadedCount = 0;
  let cancelled = false;
  try {
    for (const file of files) {
      const metadata = await promptMetadataForUpload(file.name);
      if (!metadata) {
        cancelled = true;
        break;
      }
      await uploadArquivo(file, tipo, metadata);
      uploadedCount += 1;
    }

    if (uploadedCount > 0) {
      mensagem('sucesso', uploadedCount > 1 ? 'Arquivos enviados.' : 'Arquivo enviado.');
      await carregarDocumentos();
      await carregarUsuario();
    } else if (cancelled) {
      mensagem('alerta', 'Envio cancelado.');
    }
  } catch (err) {
    console.error('Erro no upload:', err);
    mensagem('erro', err.message || 'Falha ao enviar arquivo.');
  } finally {
    dropzone?.classList.remove('is-loading');
    const input = document.getElementById('file-input');
    if (input) input.value = '';
  }
}

function initUploadArea() {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-input');
  const selectFilesButton = document.getElementById('select-files');
  const documentType = document.getElementById('document-type');

  if (!dropzone || !fileInput || !selectFilesButton || !documentType) return;

  const getSelectedType = () => documentType.value || 'curriculo';

  selectFilesButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    fileInput.click();
  });
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      fileInput.click();
    }
  });

  dropzone.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });
  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('is-dragover');
  });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
    const files = Array.from(e.dataTransfer.files || []);
    if (!files.length) return;
    processFiles(files, getSelectedType());
  });

  fileInput.addEventListener('change', () => {
    const files = Array.from(fileInput.files || []);
    if (!files.length) return;
    processFiles(files, getSelectedType());
  });
}

function initContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const nome = form.nome?.value?.trim();
    const nomeCompleto = form.nomeCompleto?.value?.trim();
    const email = form.email?.value?.trim();
    const telefone = form.telefone?.value?.trim();

    if (!nome || !nomeCompleto || !email) {
      mensagem('alerta', 'Informe nome de usuario, nome completo e e-mail.');
      return;
    }

    try {
      if (submitBtn) submitBtn.disabled = true;
      const resp = await apiFetch('/usuarios/alteruser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, nomeCompleto, email, telefone })
      });
      if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        mensagem('erro', data?.error || 'Falha ao salvar dados.');
        return;
      }
      mensagem('sucesso', 'Dados salvos.');
      await carregarUsuario();
    } catch (err) {
      console.error('Erro ao salvar contato:', err);
      mensagem('erro', 'Falha ao salvar dados.');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

function initPasswordModal() {
  const modal = document.getElementById('password-modal');
  const openBtn = document.getElementById('change-password-button');
  const cancelBtn = document.getElementById('password-cancel');
  const form = document.getElementById('password-form');
  const backdrop = modal?.querySelector('.modal-backdrop');

  if (!modal || !openBtn || !cancelBtn || !form) return;

  const closeModal = () => {
    modal.setAttribute('hidden', '');
    form.reset();
    document.removeEventListener('keydown', handleEscape);
  };

  const openModal = () => {
    modal.removeAttribute('hidden');
    document.addEventListener('keydown', handleEscape);
    const currentPasswordInput = document.getElementById('current-password');
    currentPasswordInput?.focus();
  };

  const handleEscape = (event) => {
    if (event.key === 'Escape') {
      closeModal();
    }
  };

  openBtn.addEventListener('click', () => {
    openModal();
  });

  cancelBtn.addEventListener('click', () => {
    closeModal();
  });

  if (backdrop) {
    backdrop.addEventListener('click', () => closeModal());
  }

  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      closeModal();
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const senhaAtual = form.senhaAtual?.value?.trim();
    const novaSenha = form.novaSenha?.value?.trim();
    const confirmarSenha = form.confirmarSenha?.value?.trim();

    if (!senhaAtual) {
      mensagem('alerta', 'Informe a senha atual.');
      return;
    }

    if (!novaSenha) {
      mensagem('alerta', 'Informe a nova senha.');
      return;
    }

    if (novaSenha.length < 8) {
      mensagem('alerta', 'A nova senha deve ter pelo menos 8 caracteres!');
      return;
    }

    if (!confirmarSenha) {
      mensagem('alerta', 'Confirme a nova senha.');
      return;
    }

    if (novaSenha !== confirmarSenha) {
      mensagem('alerta', 'As novas senhas nao coincidem!');
      return;
    }

    try {
      if (submitBtn) submitBtn.disabled = true;
      const resp = await apiFetch('/usuarios/alterar-senha', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senhaAtual, novaSenha })
      });
      if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        mensagem('erro', data?.error || 'Falha ao alterar senha.');
        return;
      }
      mensagem('sucesso', data?.mensagem || 'Senha alterada com sucesso.');
      closeModal();
    } catch (err) {
      console.error('Erro ao alterar senha:', err);
      mensagem('erro', 'Falha ao alterar senha.');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  initUploadArea();
  initMetadataModal();
  initContactForm();
  initFuncionarioModal();
  initPasswordModal();
  await Promise.all([carregarUsuario(), carregarDocumentos()]);
  updateDocumentCount();
});
