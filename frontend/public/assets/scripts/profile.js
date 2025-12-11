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
const SKILL_STATUS = {
  PENDENTE: 'pendente',
  APROVADA: 'aprovada',
  REPROVADA: 'reprovada'
};
const SKILL_STATUS_LABEL = {
  pendente: 'Pendente',
  aprovada: 'Aprovada',
  reprovada: 'Reprovada'
};
const DEFAULT_SKILL_STATUS = SKILL_STATUS.PENDENTE;

function normalizeSkillLevelValue(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const intLevel = Math.trunc(number);
  if (intLevel < SKILL_LEVEL_MIN || intLevel > SKILL_LEVEL_MAX) return null;
  return intLevel;
}

function normalizeSkillStatusValue(value) {
  if (typeof value !== 'string') return DEFAULT_SKILL_STATUS;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return DEFAULT_SKILL_STATUS;
  if (normalized === SKILL_STATUS.APROVADA || normalized === SKILL_STATUS.REPROVADA) {
    return normalized;
  }
  return DEFAULT_SKILL_STATUS;
}

function normalizeCatalogIdValue(value) {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) return null;
  return number;
}

function normalizeSkillDescriptionValue(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 500);
}

function buildSkill(nome, options = {}) {
  if (!nome) return null;
  const normalizedNome = typeof nome === 'string' ? nome.trim() : '';
  if (!normalizedNome) return null;

  const {
    nivel = null,
    status = DEFAULT_SKILL_STATUS,
    descricao = null,
    catalogoId = null
  } = options;

  const level = normalizeSkillLevelValue(nivel);
  const finalStatus = normalizeSkillStatusValue(status);
  const finalDescricao = normalizeSkillDescriptionValue(descricao);
  const finalCatalogoId = normalizeCatalogIdValue(catalogoId);

  const skill = {
    nome: normalizedNome,
    nivel: level,
    status: finalStatus
  };

  if (finalDescricao) {
    skill.descricao = finalDescricao;
  }

  if (finalCatalogoId !== null) {
    skill.catalogoId = finalCatalogoId;
  }

  return skill;
}

function sanitizeSkillFromRaw(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const parsed = parseSkillFromInput(raw);
    if (!parsed) return null;
    return buildSkill(parsed.nome, parsed);
  }
  if (typeof raw === 'object') {
    const nome = typeof raw.nome === 'string' ? raw.nome.trim() : '';
    if (!nome) return null;
    return buildSkill(nome, {
      nivel: raw.nivel,
      status: raw.status,
      descricao: raw.descricao,
      catalogoId: raw.catalogoId ?? raw.id ?? raw.catalogo_id
    });
  }
  return null;
}

function sanitizeSkillList(skills) {
  const result = [];
  const indexByName = new Map();
  (Array.isArray(skills) ? skills : []).forEach((item) => {
    const skill = sanitizeSkillFromRaw(item);
    if (!skill) return;
    const key = skill.nome.toLowerCase();
    if (indexByName.has(key)) {
      const existing = result[indexByName.get(key)];
      if (typeof skill.nivel === 'number') {
        existing.nivel = skill.nivel;
      }
      if (skill.descricao) {
        existing.descricao = skill.descricao;
      }
      if (skill.catalogoId) {
        existing.catalogoId = skill.catalogoId;
      }
      existing.status = skill.status || existing.status;
      return;
    }
    indexByName.set(key, result.length);
    result.push(skill);
  });
  if (result.length > MAX_SKILLS_PER_DOCUMENT) {
    return result.slice(0, MAX_SKILLS_PER_DOCUMENT);
  }
  return result;
}

function formatSkillLabel(skill) {
  if (!skill) return '';
  const level = typeof skill.nivel === 'number' ? skill.nivel : 'a definir';
  const statusKey = typeof skill.status === 'string' ? skill.status : DEFAULT_SKILL_STATUS;
  const statusLabel = SKILL_STATUS_LABEL[statusKey] || SKILL_STATUS_LABEL[DEFAULT_SKILL_STATUS];
  return `${skill.nome} (Nível: ${level}, Status: ${statusLabel})`;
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

const engagementElements = {
  button: document.getElementById('engagement-button'),
  modal: document.getElementById('engagement-modal'),
  close: document.getElementById('engagement-close'),
  form: document.getElementById('engagement-form'),
  edit: document.getElementById('engagement-edit'),
  cancel: document.getElementById('engagement-cancel'),
  save: document.getElementById('engagement-save'),
  actions: document.getElementById('engagement-actions'),
  departments: document.getElementById('engagement-departments'),
  deptList: document.getElementById('engagement-departments-list'),
  deptChips: document.getElementById('engagement-selected-chips'),
  deptSearch: document.getElementById('engagement-departments-search'),
  deptClear: document.getElementById('engagement-departments-clear'),
  deptSummary: document.getElementById('engagement-departments-summary'),
  deptNotes: document.getElementById('engagement-dept-notes'),
  development: document.getElementById('engagement-development'),
  transfer: document.getElementById('engagement-transfer'),
  motivation: document.getElementById('engagement-motivation'),
  improvement: document.getElementById('engagement-improvement'),
  growth: document.getElementById('engagement-growth'),
  team: document.getElementById('engagement-team'),
  project: document.getElementById('engagement-project')
};

const engagementState = {
  editing: false,
  departamentos: [],
  departamentosLoaded: false,
  departamentoSearch: ''
};

const skillCatalogElements = {
  datalist: document.getElementById('document-skill-options'),
  list: document.getElementById('document-skill-catalog-list'),
  empty: document.getElementById('document-skill-catalog-empty'),
  refresh: document.getElementById('document-skill-refresh'),
  suggestions: document.getElementById('document-skill-suggestions')
};

const deleteModalState = {
  doc: null
};

const deleteModalElements = {
  modal: document.getElementById('delete-modal'),
  message: document.getElementById('delete-modal-message'),
  cancel: document.getElementById('delete-modal-cancel'),
  confirm: document.getElementById('delete-modal-confirm')
};

const renameModalState = {
  doc: null,
  ext: ''
};

const renameModalElements = {
  modal: document.getElementById('rename-modal'),
  form: document.getElementById('rename-form'),
  input: document.getElementById('rename-input'),
  hint: document.getElementById('rename-hint'),
  cancel: document.getElementById('rename-cancel'),
  submit: document.getElementById('rename-submit')
};

const skillCatalogState = {
  items: [],
  map: new Map(),
  loading: false,
  loaded: false
};

function getCatalogSkillByName(nome) {
  if (!nome) return null;
  const key = nome.trim().toLowerCase();
  return skillCatalogState.map.get(key) || null;
}

function updateSkillCatalogState(items) {
  const normalized = Array.isArray(items) ? items : [];
  skillCatalogState.items = normalized
    .filter((item) => item && typeof item.nome === 'string')
    .map((item) => ({
      id: normalizeCatalogIdValue(item.id ?? item.catalogoId),
      nome: item.nome.trim(),
      descricao: normalizeSkillDescriptionValue(item.descricao)
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  skillCatalogState.map.clear();
  skillCatalogState.items.forEach((item) => {
    skillCatalogState.map.set(item.nome.toLowerCase(), item);
  });
}

function renderSkillInputSuggestions(query = '') {
  if (!skillCatalogElements.suggestions) return;
  const container = skillCatalogElements.suggestions;
  container.innerHTML = '';
  const term = typeof query === 'string' ? query.trim().toLowerCase() : '';

  if (!term) {
    container.hidden = true;
    return;
  }

  const suggestions = skillCatalogState.items
    .filter((item) => item.nome.toLowerCase().includes(term))
    .slice(0, 8);

  if (!suggestions.length) {
    container.hidden = true;
    return;
  }

  suggestions.forEach((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'metadata-skill-suggestion metadata-skill-suggestion--inline';
    button.dataset.skill = item.nome;
    button.setAttribute('role', 'option');

    const name = document.createElement('span');
    name.className = 'metadata-skill-suggestion__name';
    name.textContent = item.nome;
    button.appendChild(name);

    if (item.descricao) {
      const description = document.createElement('span');
      description.className = 'metadata-skill-suggestion__desc';
      description.textContent = item.descricao;
      button.appendChild(description);
    }

    container.appendChild(button);
  });

  container.hidden = false;
}

function renderSkillCatalogSuggestions() {
  if (skillCatalogElements.datalist) {
    skillCatalogElements.datalist.innerHTML = '';
    skillCatalogState.items.forEach((item) => {
      const option = document.createElement('option');
      option.value = item.nome;
      if (item.descricao) {
        option.label = item.descricao;
      }
      skillCatalogElements.datalist.appendChild(option);
    });
  }

  if (skillCatalogElements.list) {
    skillCatalogElements.list.innerHTML = '';
    if (!skillCatalogState.items.length) {
      if (skillCatalogElements.empty) {
        skillCatalogElements.empty.textContent = skillCatalogState.loaded
          ? 'Nenhuma skill cadastrada até o momento.'
          : 'Carregando catálogo de skills...';
        skillCatalogElements.empty.hidden = false;
      }
      return;
    }

    if (skillCatalogElements.empty) {
      skillCatalogElements.empty.hidden = true;
    }

    skillCatalogState.items.slice(0, 30).forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'metadata-skill-suggestion';
      button.dataset.skill = item.nome;
      button.textContent = item.descricao ? `${item.nome} • ${item.descricao}` : item.nome;
      skillCatalogElements.list.appendChild(button);
    });
  }

  renderSkillInputSuggestions(metadataElements.skillInput?.value || '');
}

async function loadSkillCatalog({ force = false } = {}) {
  if (skillCatalogState.loading) return skillCatalogState.items;
  if (skillCatalogState.loaded && !force) {
    renderSkillCatalogSuggestions();
    return skillCatalogState.items;
  }

  skillCatalogState.loading = true;
  if (skillCatalogElements.empty) {
    skillCatalogElements.empty.textContent = 'Carregando catálogo de skills...';
    skillCatalogElements.empty.hidden = false;
  }

  try {
    const resp = await apiFetch('/skills');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) {
      skillCatalogState.loaded = false;
      return [];
    }
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      mensagem('erro', data?.detail || 'Falha ao carregar catálogo de skills.');
      skillCatalogState.loaded = false;
      return [];
    }
    const items = Array.isArray(data?.items) ? data.items : [];
    updateSkillCatalogState(items);
    skillCatalogState.loaded = true;
    renderSkillCatalogSuggestions();
    return skillCatalogState.items;
  } catch (err) {
    console.error('Erro ao carregar catálogo de skills:', err);
    if (skillCatalogElements.empty) {
      skillCatalogElements.empty.textContent = 'Não foi possível carregar o catálogo de skills.';
      skillCatalogElements.empty.hidden = false;
    }
    skillCatalogState.loaded = false;
    return [];
  } finally {
    skillCatalogState.loading = false;
  }
}

function buildSkillTooltip(skill) {
  const parts = [];
  const statusKey = normalizeSkillStatusValue(skill?.status);
  const statusLabel = SKILL_STATUS_LABEL[statusKey] || SKILL_STATUS_LABEL[DEFAULT_SKILL_STATUS];
  parts.push(`Status: ${statusLabel}`);
  const levelText = typeof skill?.nivel === 'number' ? skill.nivel : 'a definir';
  parts.push(`Nível: ${levelText}`);
  if (skill?.descricao) {
    parts.push(skill.descricao);
  }
  return parts.join('\n');
}

function parseSkillFromInput(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  let nome = trimmed;
  const colonIndex = trimmed.lastIndexOf(':');
  if (colonIndex > -1) {
    const potentialNome = trimmed.slice(0, colonIndex).trim();
    const potentialNivel = trimmed.slice(colonIndex + 1).trim();
    if (potentialNome) {
      const parsedNivel = normalizeSkillLevelValue(potentialNivel);
      if (parsedNivel !== null) {
        nome = potentialNome;
      }
    }
  }
  const catalogSkill = getCatalogSkillByName(nome);
  const normalizedNome = catalogSkill?.nome || nome;
  return {
    nome: normalizedNome,
    nivel: null,
    status: DEFAULT_SKILL_STATUS,
    descricao: catalogSkill?.descricao || null,
    catalogoId: catalogSkill?.id || null
  };
}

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
    viewUrl: doc.viewUrl || doc.view_url || ((doc.downloadUrl || doc.download_url) ? `${doc.downloadUrl || doc.download_url}?inline=1` : ''),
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
  metadataModalState.skills = sanitizeSkillList(metadataModalState.skills);
  metadataModalState.skills.forEach((skill) => {
    const statusKey = normalizeSkillStatusValue(skill.status);
    const tag = document.createElement('span');
    tag.className = `metadata-skill-tag metadata-skill-tag--${statusKey}`;
    tag.dataset.status = statusKey;
    tag.textContent = formatSkillLabel(skill);
    tag.title = buildSkillTooltip(skill);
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
    mensagem('alerta', 'Digite o nome da skill que deseja cadastrar.');
    return;
  }
  if (metadataModalState.skills.length >= MAX_SKILLS_PER_DOCUMENT) {
    mensagem('alerta', `Limite de ${MAX_SKILLS_PER_DOCUMENT} skills por documento.`);
    return;
  }
  const key = parsed.nome.toLowerCase();
  const exists = metadataModalState.skills.some((skill) => skill.nome.toLowerCase() === key);
  if (exists) {
    mensagem('alerta', 'Esta skill já está na lista.');
    return;
  }
  const skill = buildSkill(parsed.nome, parsed);
  if (!skill) {
    mensagem('alerta', 'Não foi possível adicionar a skill informada.');
    return;
  }
  metadataModalState.skills.push(skill);
  metadataModalState.skills = sanitizeSkillList(metadataModalState.skills);
  renderMetadataSkillTags();
  renderSkillInputSuggestions(metadataElements.skillInput?.value || '');
}

function removeMetadataSkill(name) {
  const key = (name || '').toLowerCase();
  metadataModalState.skills = metadataModalState.skills
    .filter((skill) => skill.nome.toLowerCase() !== key);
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
  if (skillCatalogElements.suggestions) {
    skillCatalogElements.suggestions.innerHTML = '';
    skillCatalogElements.suggestions.hidden = true;
  }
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

  if (!skillCatalogState.loaded && !skillCatalogState.loading) {
    loadSkillCatalog().catch(() => {});
  } else {
    renderSkillCatalogSuggestions();
  }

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
  if (skillCatalogElements.suggestions) {
    skillCatalogElements.suggestions.innerHTML = '';
    skillCatalogElements.suggestions.hidden = true;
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
      await loadSkillCatalog({ force: true });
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
  updateEngagementButtonState();
  fillEmployeeDetails(usuario?.funcionario || null);
}

function updateEngagementButtonState() {
  if (!engagementElements.button) return;
  if (usuario?.funcionario) {
    engagementElements.button.removeAttribute('disabled');
    engagementElements.button.title = 'Preferencias e sugestoes';
  } else {
    engagementElements.button.setAttribute('disabled', '');
    engagementElements.button.title = FUNCIONARIO_PENDING_MESSAGE;
  }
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

  if (renameModalElements.form && renameModalElements.input && renameModalElements.cancel && renameModalElements.submit) {
    renameModalElements.form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const raw = renameModalElements.input.value || '';
      const trimmed = raw.trim();
      if (!trimmed) {
        mensagem('alerta', 'Informe um nome válido.');
        return;
      }
      if (trimmed.length > 255) {
        mensagem('alerta', 'Nome muito longo. Limite de 255 caracteres.');
        return;
      }
      const finalName = renameModalState.ext && !trimmed.toLowerCase().endsWith(renameModalState.ext.toLowerCase())
        ? `${trimmed}${renameModalState.ext}`
        : trimmed;

      renameModalElements.submit.disabled = true;
      renameModalElements.submit.textContent = 'Salvando...';
      const ok = await submitRename(finalName, renameModalState.doc);
      renameModalElements.submit.disabled = false;
      renameModalElements.submit.textContent = 'Salvar';
      if (ok) {
        closeRenameModal();
      }
    });

    renameModalElements.cancel.addEventListener('click', () => closeRenameModal());

    const renameBackdrop = renameModalElements.modal.querySelector('.modal-backdrop');
    if (renameBackdrop) {
      renameBackdrop.addEventListener('click', closeRenameModal);
    }

    renameModalElements.modal.addEventListener('click', (event) => {
      if (event.target === renameModalElements.modal) {
        closeRenameModal();
      }
    });
  }

  updateDetailsButtonState();
}

function normalizeEngagementText(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

async function loadEngagementDepartamentos() {
  if (engagementState.departamentosLoaded) return engagementState.departamentos;
  try {
    const params = new URLSearchParams({ status: 'Ativo', per_page: 500, page: 1 });
    const resp = await apiFetch(`/departamentos?${params.toString()}`);
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return [];
    if (!resp.ok) {
      mensagem('erro', 'Falha ao carregar departamentos.');
      return [];
    }
    const data = await resp.json();
    const items = Array.isArray(data?.items) ? data.items : Array.isArray(data?.data) ? data.data : [];
    engagementState.departamentos = items
      .map((item) => ({
        id: Number(item.id_departamento ?? item.id ?? item.departamento_id ?? 0),
        nome: item.nome ?? ''
      }))
      .filter((item) => Number.isInteger(item.id) && item.id > 0 && item.nome);
    engagementState.departamentosLoaded = true;
  } catch (error) {
    console.error('Erro ao carregar departamentos:', error);
    mensagem('alerta', 'Nao foi possivel carregar os departamentos.');
  }
  return engagementState.departamentos;
}

function renderEngagementDepartamentos(selectedIds = []) {
  if (!engagementElements.departments) return;
  const selectedSet = new Set((Array.isArray(selectedIds) ? selectedIds : []).map((id) => Number(id)));
  engagementElements.departments.innerHTML = '';
  if (!engagementState.departamentos.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Nenhum departamento disponível';
    engagementElements.departments.appendChild(option);
    return;
  }
  engagementState.departamentos.forEach((dept) => {
    const option = document.createElement('option');
    option.value = String(dept.id);
    option.textContent = dept.nome;
    if (selectedSet.has(dept.id)) {
      option.selected = true;
    }
    engagementElements.departments.appendChild(option);
  });

  refreshEngagementDepartmentsUI();
}

function getSelectedEngagementDepartamentos() {
  if (!engagementElements.departments) return [];
  return Array.from(engagementElements.departments.options || [])
    .filter((option) => option.selected)
    .map((option) => Number.parseInt(option.value, 10))
    .filter((id) => Number.isInteger(id) && id > 0);
}

function setSelectedEngagementDepartamentos(ids = []) {
  if (!engagementElements.departments) return;
  const allowed = new Set((Array.isArray(ids) ? ids : []).map((id) => Number(id)));
  Array.from(engagementElements.departments.options || []).forEach((option) => {
    const optionId = Number.parseInt(option.value, 10);
    option.selected = allowed.has(optionId);
  });
  refreshEngagementDepartmentsUI();
}

function toggleEngagementDepartamento(id) {
  if (!Number.isInteger(Number(id))) return;
  const current = new Set(getSelectedEngagementDepartamentos());
  const numericId = Number(id);
  if (current.has(numericId)) {
    current.delete(numericId);
  } else {
    current.add(numericId);
  }
  setSelectedEngagementDepartamentos(Array.from(current));
}

function renderEngagementDepartmentsList(selectedIds = getSelectedEngagementDepartamentos()) {
  if (!engagementElements.deptList) return;
  engagementElements.deptList.innerHTML = '';
  if (!engagementState.departamentos.length) {
    const empty = document.createElement('p');
    empty.className = 'engagement-multiselect-empty';
    empty.textContent = 'Nenhum departamento disponível.';
    engagementElements.deptList.appendChild(empty);
    return;
  }

  const term = (engagementState.departamentoSearch || '').trim().toLowerCase();
  const filtered = engagementState.departamentos.filter((dept) =>
    dept.nome.toLowerCase().includes(term)
  );

  if (!filtered.length) {
    const empty = document.createElement('p');
    empty.className = 'engagement-multiselect-empty';
    empty.textContent = 'Nenhum departamento encontrado para o termo digitado.';
    engagementElements.deptList.appendChild(empty);
    return;
  }

  const selectedSet = new Set(selectedIds.map((id) => Number(id)));
  filtered.forEach((dept) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'engagement-multiselect-option';
    if (selectedSet.has(dept.id)) {
      button.classList.add('is-selected');
    }
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', selectedSet.has(dept.id) ? 'true' : 'false');
    button.disabled = !engagementState.editing;
    button.textContent = dept.nome;
    button.dataset.id = dept.id;
    button.addEventListener('click', () => {
      if (button.disabled) return;
      toggleEngagementDepartamento(dept.id);
    });
    engagementElements.deptList.appendChild(button);
  });
}

function renderEngagementDepartmentChips(selectedIds = getSelectedEngagementDepartamentos()) {
  if (!engagementElements.deptChips) return;
  engagementElements.deptChips.innerHTML = '';
  if (!selectedIds.length) return;

  selectedIds.forEach((id) => {
    const dept = engagementState.departamentos.find((item) => Number(item.id) === Number(id));
    const chip = document.createElement('span');
    chip.className = 'engagement-chip';
    chip.textContent = dept?.nome || `Depto ${id}`;

    if (engagementState.editing) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'engagement-chip-remove';
      remove.setAttribute('aria-label', `Remover ${dept?.nome || 'departamento'}`);
      remove.textContent = '×';
      remove.disabled = !engagementState.editing;
      remove.addEventListener('click', () => {
        if (remove.disabled) return;
        toggleEngagementDepartamento(id);
      });
      chip.appendChild(remove);
    }

    engagementElements.deptChips.appendChild(chip);
  });
}

function refreshEngagementDepartmentsUI() {
  const selectedIds = getSelectedEngagementDepartamentos();
  updateEngagementDepartmentsSummary(selectedIds);
  renderEngagementDepartmentChips(selectedIds);
  renderEngagementDepartmentsList(selectedIds);

  const wrapper = engagementElements.deptList?.closest('.engagement-multiselect');
  if (wrapper) {
    wrapper.classList.toggle('is-disabled', !engagementState.editing);
  }
  if (engagementElements.deptSearch) {
    engagementElements.deptSearch.disabled = !engagementState.editing;
  }
  if (engagementElements.deptClear) {
    engagementElements.deptClear.disabled = !engagementState.editing || !selectedIds.length;
  }
}

function formatEngagementDepartmentsSummary(selectedIds = []) {
  if (!Array.isArray(selectedIds) || !selectedIds.length) {
    return 'Nenhum departamento selecionado.';
  }
  const nomes = selectedIds.map((id) => {
    const match = engagementState.departamentos.find((dept) => Number(dept.id) === Number(id));
    return match?.nome || `ID ${id}`;
  });
  return nomes.join(', ');
}

function updateEngagementDepartmentsSummary(selectedIds = []) {
  if (!engagementElements.deptSummary) return;
  engagementElements.deptSummary.textContent = formatEngagementDepartmentsSummary(selectedIds);
}

function fillEngagementFormFromUsuario() {
  if (!engagementElements.form) return;
  const funcionario = usuario?.funcionario;
  const selected = funcionario?.interessesDepartamentos || [];
  engagementState.departamentoSearch = '';
  if (engagementElements.deptSearch) {
    engagementElements.deptSearch.value = '';
  }
  renderEngagementDepartamentos(selected);
  engagementElements.deptNotes.value = funcionario?.interessesDepartamentosObservacao || '';
  engagementElements.development.value = funcionario?.interesseDesenvolvimento || '';
  engagementElements.transfer.value = funcionario?.interesseMudancaDepartamento || '';
  engagementElements.motivation.value = funcionario?.motivacaoTrabalho || '';
  engagementElements.improvement.value = funcionario?.melhoriaEmpresa || '';
  engagementElements.growth.value = funcionario?.satisfacaoCrescimento || '';
  engagementElements.team.value = funcionario?.sugestaoMelhoriaSetor || '';
  engagementElements.project.value = funcionario?.sugestaoProjeto || '';
}

function toggleEngagementEditing(enable) {
  engagementState.editing = enable;
  if (!engagementElements.form) return;
  const controls = engagementElements.form.querySelectorAll('select, textarea');
  controls.forEach((control) => {
    control.disabled = !enable;
  });
  if (engagementElements.actions) {
    if (enable) {
      engagementElements.actions.removeAttribute('hidden');
    } else {
      engagementElements.actions.setAttribute('hidden', '');
    }
  }
  if (engagementElements.edit) {
    if (enable) {
      engagementElements.edit.setAttribute('hidden', '');
    } else {
      engagementElements.edit.removeAttribute('hidden');
    }
  }

  refreshEngagementDepartmentsUI();
}

function handleEngagementEscape(event) {
  if (event.key === 'Escape') {
    closeEngagementModal();
  }
}

async function openEngagementModal() {
  if (!engagementElements.modal) return;
  if (!usuario?.funcionario) {
    mensagem('alerta', FUNCIONARIO_PENDING_MESSAGE);
    return;
  }
  await loadEngagementDepartamentos();
  fillEngagementFormFromUsuario();
  toggleEngagementEditing(false);
  engagementElements.modal.removeAttribute('hidden');
  document.addEventListener('keydown', handleEngagementEscape);
}

function closeEngagementModal() {
  if (!engagementElements.modal) return;
  engagementElements.modal.setAttribute('hidden', '');
  toggleEngagementEditing(false);
  document.removeEventListener('keydown', handleEngagementEscape);
}

function collectEngagementPayload() {
  const selected = getSelectedEngagementDepartamentos();
  return {
    interessesDepartamentos: selected,
    interessesDepartamentosObservacao: normalizeEngagementText(engagementElements.deptNotes?.value || ''),
    interesseDesenvolvimento: normalizeEngagementText(engagementElements.development?.value || ''),
    interesseMudancaDepartamento: normalizeEngagementText(engagementElements.transfer?.value || ''),
    motivacaoTrabalho: normalizeEngagementText(engagementElements.motivation?.value || ''),
    melhoriaEmpresa: normalizeEngagementText(engagementElements.improvement?.value || ''),
    satisfacaoCrescimento: normalizeEngagementText(engagementElements.growth?.value || ''),
    sugestaoMelhoriaSetor: normalizeEngagementText(engagementElements.team?.value || ''),
    sugestaoProjeto: normalizeEngagementText(engagementElements.project?.value || ''),
    formularioEngajamentoPreenchido: true
  };
}

async function handleEngagementSubmit(event) {
  event.preventDefault();
  if (!engagementState.editing) {
    mensagem('alerta', 'Clique em editar para alterar as informações.');
    return;
  }
  const payload = collectEngagementPayload();
  if (!payload.interessesDepartamentos.length) {
    mensagem('alerta', 'Selecione ao menos um departamento de interesse.');
    return;
  }
  const submitBtn = engagementElements.save;
  if (submitBtn) submitBtn.disabled = true;
  try {
    const resp = await apiFetch('/usuarios/me/formulario-engajamento', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      mensagem('erro', data?.error || 'Falha ao salvar formulario.');
      return;
    }
    mensagem('sucesso', 'Preferencias atualizadas.');
    closeEngagementModal();
    await carregarUsuario();
  } catch (error) {
    console.error('Erro ao salvar formulario de engajamento:', error);
    mensagem('erro', 'Falha ao salvar formulario.');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

function initEngagementModal() {
  if (!engagementElements.button || !engagementElements.modal) return;
  engagementElements.button.addEventListener('click', () => {
    if (!usuario?.funcionario) {
      mensagem('alerta', FUNCIONARIO_PENDING_MESSAGE);
      return;
    }
    openEngagementModal();
  });
  engagementElements.close?.addEventListener('click', () => closeEngagementModal());
  engagementElements.edit?.addEventListener('click', async () => {
    if (!usuario?.funcionario) {
      mensagem('alerta', FUNCIONARIO_PENDING_MESSAGE);
      return;
    }
    toggleEngagementEditing(true);
  });
  engagementElements.cancel?.addEventListener('click', () => {
    fillEngagementFormFromUsuario();
    toggleEngagementEditing(false);
  });
  engagementElements.form?.addEventListener('submit', handleEngagementSubmit);
  engagementElements.departments?.addEventListener('change', () => {
    refreshEngagementDepartmentsUI();
  });
  engagementElements.deptSearch?.addEventListener('input', (event) => {
    engagementState.departamentoSearch = event.target.value || '';
    renderEngagementDepartmentsList();
  });
  engagementElements.deptClear?.addEventListener('click', () => {
    if (!engagementState.editing) return;
    setSelectedEngagementDepartamentos([]);
  });
  const backdrop = engagementElements.modal.querySelector('.modal-backdrop');
  backdrop?.addEventListener('click', () => closeEngagementModal());
  engagementElements.modal.addEventListener('click', (event) => {
    if (event.target === engagementElements.modal) {
      closeEngagementModal();
    }
  });
  toggleEngagementEditing(false);
  updateEngagementButtonState();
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
      if (metadataElements.skillInput) {
        metadataElements.skillInput.value = '';
        renderSkillInputSuggestions('');
      }
    });
  }

  if (metadataElements.skillInput) {
    metadataElements.skillInput.addEventListener('input', (event) => {
      if (metadataModalState.locked) return;
      renderSkillInputSuggestions(event.target.value);
    });

    metadataElements.skillInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (skillCatalogElements.suggestions) {
          skillCatalogElements.suggestions.hidden = true;
        }
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (metadataModalState.locked) return;
        addMetadataSkill(metadataElements.skillInput.value);
        metadataElements.skillInput.value = '';
        renderSkillInputSuggestions('');
      }
    });

    metadataElements.skillInput.addEventListener('change', (event) => {
      if (metadataModalState.locked) return;
      const value = event.target.value;
      if (!value) return;
      if (!getCatalogSkillByName(value)) return;
      addMetadataSkill(value);
      event.target.value = '';
      renderSkillInputSuggestions('');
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

  if (skillCatalogElements.list) {
    skillCatalogElements.list.addEventListener('click', (event) => {
      if (metadataModalState.locked) return;
      const button = event.target.closest('button.metadata-skill-suggestion');
      if (!button) return;
      addMetadataSkill(button.dataset.skill || '');
      if (metadataElements.skillInput) {
        metadataElements.skillInput.value = '';
        metadataElements.skillInput.focus();
      }
      renderSkillInputSuggestions('');
    });
  }

  if (skillCatalogElements.suggestions) {
    skillCatalogElements.suggestions.addEventListener('click', (event) => {
      if (metadataModalState.locked) return;
      const button = event.target.closest('button.metadata-skill-suggestion');
      if (!button) return;
      addMetadataSkill(button.dataset.skill || '');
      if (metadataElements.skillInput) {
        metadataElements.skillInput.value = '';
        metadataElements.skillInput.focus();
      }
      renderSkillInputSuggestions('');
    });
  }

  if (skillCatalogElements.refresh) {
    skillCatalogElements.refresh.addEventListener('click', async () => {
      await loadSkillCatalog({ force: true });
      mensagem('sucesso', 'Catálogo de skills atualizado.');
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
        const statusKey = normalizeSkillStatusValue(skill.status);
        const tag = document.createElement('span');
        tag.className = `doc-skill-tag doc-skill-tag--${statusKey}`;
        tag.dataset.status = statusKey;
        tag.textContent = formatSkillLabel(skill);
        tag.title = buildSkillTooltip(skill);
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
      const targetUrl = doc.viewUrl || doc.downloadUrl;
      if (!targetUrl) return;
      window.open(targetUrl, '_blank', 'noopener');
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
    renameBtn.addEventListener('click', () => openRenameModal(doc));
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

async function submitRename(finalName, doc) {
  try {
    const resp = await apiFetch(`/arquivos/${doc.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: finalName })
    });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      mensagem('erro', data?.error || 'Falha ao renomear.');
      return false;
    }
    mensagem('sucesso', 'Arquivo renomeado.');
    await carregarDocumentos();
    return true;
  } catch (err) {
    console.error('Erro ao renomear:', err);
    mensagem('erro', 'Falha ao renomear arquivo.');
    return false;
  }
}

function closeRenameModal() {
  if (renameModalElements.modal) {
    renameModalElements.modal.setAttribute('hidden', '');
  }
  renameModalState.doc = null;
  renameModalState.ext = '';
  if (renameModalElements.form) {
    renameModalElements.form.reset();
  }
}

function openRenameModal(doc) {
  if (!renameModalElements.modal || !renameModalElements.form || !renameModalElements.input) {
    // fallback
    mensagem('alerta', 'Não foi possível abrir o modal de renomear.');
    return;
  }

  const current = doc.nome_original || '';
  const dotIndex = current.lastIndexOf('.');
  const base = dotIndex > 0 ? current.substring(0, dotIndex) : current;
  const ext = dotIndex > 0 ? current.substring(dotIndex) : '';

  renameModalState.doc = doc;
  renameModalState.ext = ext;

  if (renameModalElements.input) {
    renameModalElements.input.value = base;
    renameModalElements.input.focus();
    renameModalElements.input.select();
  }
  if (renameModalElements.hint) {
    renameModalElements.hint.textContent = ext ? `A extensão será mantida: ${ext}` : 'Sem extensão definida.';
  }

  renameModalElements.modal.removeAttribute('hidden');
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

async function performDelete(doc) {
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

function openDeleteModal(doc) {
  if (!deleteModalElements.modal || !deleteModalElements.message || !deleteModalElements.cancel || !deleteModalElements.confirm) {
    const confirmar = window.confirm(`Excluir o arquivo "${doc.nome_original}"? Esta acao nao pode ser desfeita.`);
    if (confirmar) {
      performDelete(doc);
    }
    return;
  }

  deleteModalState.doc = doc;
  deleteModalElements.message.textContent = `Excluir o arquivo "${doc.nome_original}"? Esta acao nao pode ser desfeita.`;
  deleteModalElements.modal.removeAttribute('hidden');

  const handleEscape = (event) => {
    if (event.key === 'Escape') {
      closeDeleteModal();
    }
  };

  deleteModalElements.modal.dataset.escapeHandler = true;
  document.addEventListener('keydown', handleEscape, { once: true });

  const backdrop = deleteModalElements.modal.querySelector('.modal-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', closeDeleteModal, { once: true });
  }

  deleteModalElements.cancel.onclick = closeDeleteModal;
  deleteModalElements.confirm.onclick = async () => {
    if (deleteModalElements.confirm.disabled) return;
    deleteModalElements.confirm.disabled = true;
    deleteModalElements.confirm.textContent = 'Excluindo...';
    await performDelete(deleteModalState.doc);
    deleteModalElements.confirm.disabled = false;
    deleteModalElements.confirm.textContent = 'Excluir';
    closeDeleteModal();
  };

  deleteModalElements.confirm.focus();
}

function closeDeleteModal() {
  if (deleteModalElements.modal) {
    deleteModalElements.modal.setAttribute('hidden', '');
  }
  deleteModalState.doc = null;
}

function handleDelete(doc) {
  if (Array.isArray(doc.vinculos) && doc.vinculos.length) {
    const mensagemVinculo = buildVinculosAlertMessage(doc.vinculos);
    mensagem('alerta', mensagemVinculo);
    return;
  }
  openDeleteModal(doc);
}

async function uploadArquivo(file, tipo, metadata = {}) {
  const formData = new FormData();
  formData.append('tipo', tipo);
  // Envia o tipo antes do arquivo para o Multer já receber o campo ao criar a pasta/validar extensão
  formData.append('arquivo', file);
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
      await loadSkillCatalog({ force: true });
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
  loadSkillCatalog().catch(() => {});
  initUploadArea();
  initMetadataModal();
  initContactForm();
  initFuncionarioModal();
  initEngagementModal();
  initPasswordModal();
  await Promise.all([carregarUsuario(), carregarDocumentos()]);
  updateDocumentCount();
});
