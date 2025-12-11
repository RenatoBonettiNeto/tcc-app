import { apiFetch } from './api/apiFetch.js';
import { API_BASE_URL } from './api/apiConfig.js';
import { mensagem, handleAuthError } from './padrao.js';

const PERMISSION_MESSAGE = 'Você não tem permissão para acessar este módulo.';

const DOCUMENT_TYPE_LABEL = {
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

const DOCUMENT_STATUS_LABEL = {
  enviado: 'Enviado',
  aprovado: 'Aprovado',
  reprovado: 'Reprovado'
};

const DOCUMENT_STATUS_CLASS = {
  enviado: 'doc-status--pending',
  aprovado: 'doc-status--approved',
  reprovado: 'doc-status--rejected'
};

const SKILL_LEVEL_MIN = 1;
const SKILL_LEVEL_MAX = 5;
const MAX_SKILLS_PER_COLLECTION = 20;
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
  return result;
}

function formatSkillLabel(skill) {
  if (!skill) return '';
  const level = typeof skill.nivel === 'number' ? skill.nivel : 'a definir';
  const statusKey = typeof skill.status === 'string' ? skill.status : DEFAULT_SKILL_STATUS;
  const statusLabel = SKILL_STATUS_LABEL[statusKey] || SKILL_STATUS_LABEL[DEFAULT_SKILL_STATUS];
  return `${skill.nome} (Nível: ${level}, Status: ${statusLabel})`;
}

const state = {
  filters: {
    q: '',
    status: '',
    departamento_id: '',
    cargo_id: '',
    modelo_trabalho: '',
    page: 1,
    per_page: 10
  },
  pagination: {
    total: 0,
    page: 1,
    per_page: 10,
    total_pages: 1
  },
  list: [],
  options: {
    departamentos: [],
    cargos: []
  },
  currentEmployeeId: null,
  employeeSkills: [],
  userLink: {
    availableUsers: [],
    linkedUsers: [],
    searchTerm: '',
    selectedUserId: null,
    selectedUser: null,
    loadingAvailable: false,
    loadingLinked: false,
    availableTotal: 0,
    linkedTotal: 0
  }
};

const documentsState = {
  funcionarioId: null,
  funcionarioNome: '',
  documentos: [],
  openEditors: new Set()
};

const reviewModalState = {
  documentoId: null,
  status: null
};

const elements = {
  searchInput: document.getElementById('filter-search'),
  statusSelect: document.getElementById('filter-status'),
  deptSelect: document.getElementById('filter-departamento'),
  cargoSelect: document.getElementById('filter-cargo'),
  modeloSelect: document.getElementById('filter-modelo'),
  clearFiltersBtn: document.getElementById('btn-clear-filters'),
  newEmployeeBtn: document.getElementById('btn-new-employee'),
  tableBody: document.getElementById('employees-table-body'),
  emptyState: document.getElementById('employees-empty-state'),
  paginationInfo: document.getElementById('pagination-info'),
  prevPageBtn: document.getElementById('btn-prev-page'),
  nextPageBtn: document.getElementById('btn-next-page'),
  modal: document.getElementById('employee-modal'),
  modalClose: document.getElementById('employee-modal-close'),
  modalTitle: document.getElementById('employee-modal-title'),
  form: document.getElementById('employee-form'),
  formCancel: document.getElementById('employee-form-cancel'),
  matriculaInput: document.getElementById('input-matricula'),
  nomeInput: document.getElementById('input-nome-completo'),
  cpfInput: document.getElementById('input-cpf'),
  dataNascimentoInput: document.getElementById('input-data-nascimento'),
  generoInput: document.getElementById('input-genero'),
  emailCorpInput: document.getElementById('input-email-corporativo'),
  emailPessoalInput: document.getElementById('input-email-pessoal'),
  formDeptSelect: document.getElementById('select-departamento'),
  formCargoSelect: document.getElementById('select-cargo'),
  statusSelectForm: document.getElementById('select-status'),
  dataAdmissaoInput: document.getElementById('input-data-admissao'),
  modeloTrabalhoSelect: document.getElementById('select-modelo-trabalho'),
  jornadaInput: document.getElementById('input-jornada'),
  nivelCarreiraInput: document.getElementById('input-nivel-carreira'),
  skillsEditor: document.getElementById('employee-skills-editor'),
  skillsList: document.getElementById('employee-skills-list'),
  skillSelect: document.getElementById('employee-skill-select'),
  skillAddButton: document.getElementById('employee-skill-add'),
  skillsCatalog: document.getElementById('skills-catalog-options'),
  areasInteresseInput: document.getElementById('input-areas-interesse'),
  pretensaoInput: document.getElementById('input-pretensao'),
  mobilityHistory: document.getElementById('employee-mobility-history'),
  telefoneInput: document.getElementById('input-telefone'),
  cidadeInput: document.getElementById('input-cidade'),
  ufInput: document.getElementById('input-uf'),
  paisInput: document.getElementById('input-pais'),
  observacoesInput: document.getElementById('input-observacoes'),
  tabButtons: document.querySelectorAll('.tab-button'),
  tabPanels: document.querySelectorAll('.tab-panel'),
  detailModal: document.getElementById('employee-detail-modal'),
  detailClose: document.getElementById('detail-close'),
  detailName: document.getElementById('detail-name'),
  detailBody: document.getElementById('detail-body'),
  detailEdit: document.getElementById('detail-edit'),
  detailToggleStatus: document.getElementById('detail-toggle-status'),
  detailBackdrop: document.querySelector('#employee-detail-modal .modal-backdrop'),
  hiddenId: document.getElementById('employee-id'),
  userSearchInput: document.getElementById('user-search-input'),
  userSearchClear: document.getElementById('user-search-clear'),
  userAvailableList: document.getElementById('user-available-list'),
  userAvailableEmpty: document.getElementById('user-available-empty'),
  userAvailableCount: document.getElementById('user-available-count'),
  userLinkedList: document.getElementById('user-linked-list'),
  userLinkedEmpty: document.getElementById('user-linked-empty'),
  userLinkedCount: document.getElementById('user-linked-count'),
  userSelectionInfo: document.getElementById('user-selection-info'),
  userStatusModal: document.getElementById('user-status-modal'),
  userStatusModalTitle: document.getElementById('user-status-modal-title'),
  userStatusModalText: document.getElementById('user-status-modal-text'),
  userStatusModalConfirm: document.getElementById('user-status-modal-confirm'),
  userStatusModalCancel: document.getElementById('user-status-modal-cancel'),
  userStatusModalClose: document.getElementById('user-status-modal-close'),
  employeeStatusModal: document.getElementById('employee-status-modal'),
  employeeStatusModalTitle: document.getElementById('employee-status-modal-title'),
  employeeStatusModalText: document.getElementById('employee-status-modal-text'),
  employeeStatusModalConfirm: document.getElementById('employee-status-modal-confirm'),
  employeeStatusModalCancel: document.getElementById('employee-status-modal-cancel'),
  employeeStatusModalClose: document.getElementById('employee-status-modal-close'),
  userUnlinkBtn: document.getElementById('btn-user-unlink'),
  documentsModal: document.getElementById('employee-documents-modal'),
  documentsModalClose: document.getElementById('employee-documents-close'),
  documentsTitle: document.getElementById('employee-documents-title'),
  documentsList: document.getElementById('employee-documents-list'),
  documentsEmpty: document.getElementById('employee-documents-empty'),
  reviewModal: document.getElementById('document-review-modal'),
  reviewClose: document.getElementById('document-review-close'),
  reviewCancel: document.getElementById('document-review-cancel'),
  reviewForm: document.getElementById('document-review-form'),
  reviewTitle: document.getElementById('document-review-title'),
  reviewDescription: document.getElementById('document-review-description'),
  reviewObservation: document.getElementById('document-review-observation'),
  reviewSubmit: document.getElementById('document-review-submit'),
  reviewError: document.getElementById('document-review-error'),
  alertModal: document.getElementById('employee-alert-modal'),
  alertTitle: document.getElementById('employee-alert-title'),
  alertBody: document.getElementById('employee-alert-body'),
  alertClose: document.getElementById('employee-alert-close')
};

const detailState = {
  current: null,
  status: null
};

function handleDetailEscape(event) {
  if (event.key === 'Escape') {
    closeDetailModal();
  }
}

function openDetailModal() {
  if (!elements.detailModal) return;
  elements.detailModal.removeAttribute('hidden');
  document.addEventListener('keydown', handleDetailEscape);
}

function closeDetailModal() {
  if (!elements.detailModal) return;
  elements.detailModal.setAttribute('hidden', '');
  document.removeEventListener('keydown', handleDetailEscape);
}

const userStatusModalState = {
  userId: null,
  targetSituacao: null
};

const employeeStatusModalState = {
  employeeId: null,
  targetStatus: null,
  employeeName: ''
};

const alertState = {
  current: null
};

function findEmployeeById(id) {
  return state.list.find((item) => Number(item.id_funcionario) === Number(id));
}

function closeAlertModal() {
  if (elements.alertModal) {
    elements.alertModal.setAttribute('hidden', '');
  }
  alertState.current = null;
}

function openAlertModalFor(funcionario) {
  if (!funcionario || !funcionario.pendencias?.hasPendencias) {
    mensagem('alerta', 'Nenhuma pendência para este funcionário.');
    return;
  }
  alertState.current = funcionario;
  if (elements.alertTitle) {
    elements.alertTitle.textContent = `Pendências de ${funcionario.nome_completo || funcionario.matricula || 'Funcionário'}`;
  }
  if (elements.alertBody) {
    elements.alertBody.innerHTML = '';
    const lista = document.createElement('ul');
    lista.style.paddingLeft = '20px';
    lista.style.margin = '0';
    const mensagens = Array.isArray(funcionario.pendencias.mensagens) ? funcionario.pendencias.mensagens : [];
    mensagens.forEach((msg) => {
      const li = document.createElement('li');
      li.textContent = msg;
      lista.appendChild(li);
    });
    elements.alertBody.appendChild(lista);
  }
  elements.alertModal?.removeAttribute('hidden');
}

const skillCatalogElements = {
  datalist: elements.skillsCatalog,
  select: elements.skillSelect
};

const skillCatalogState = {
  items: [],
  map: new Map(),
  loading: false,
  loaded: false
};

function getDepartamentoNomeById(id) {
  if (!id) return null;
  const alvo = state.options.departamentos.find((dept) => Number(dept.id_departamento) === Number(id));
  return alvo?.nome || null;
}

function formatDepartamentosLista(ids) {
  if (!Array.isArray(ids) || !ids.length) return '—';
  const nomes = ids
    .map((id) => getDepartamentoNomeById(id) || `ID ${id}`)
    .filter(Boolean);
  return nomes.length ? nomes.join(', ') : '—';
}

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

function renderSkillCatalogOptions() {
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

  if (skillCatalogElements.select) {
    const currentValue = skillCatalogElements.select.value;
    skillCatalogElements.select.innerHTML = '<option value=\"\">Selecione uma skill</option>';
    skillCatalogState.items.forEach((item) => {
      const option = document.createElement('option');
      option.value = item.nome;
      option.textContent = item.nome;
      skillCatalogElements.select.appendChild(option);
    });
    if (currentValue && skillCatalogState.map.has(currentValue.toLowerCase())) {
      skillCatalogElements.select.value = currentValue;
    } else {
      skillCatalogElements.select.value = '';
    }
  }
}

async function loadSkillCatalog({ force = false } = {}) {
  if (skillCatalogState.loading) return skillCatalogState.items;
  if (skillCatalogState.loaded && !force) {
    renderSkillCatalogOptions();
    return skillCatalogState.items;
  }

  skillCatalogState.loading = true;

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
    renderSkillCatalogOptions();
    return skillCatalogState.items;
  } catch (error) {
    console.error('Erro ao carregar catálogo de skills:', error);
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

function sanitizeCPF(value) {
  return extractDigits(value, 11);
}

function formatCPFDisplay(value) {
  const digits = sanitizeCPF(value);
  if (digits.length !== 11) return value;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function extractDigits(value, maxLength = null) {
  const digits = (value || '').replace(/\D/g, '');
  return maxLength ? digits.slice(0, maxLength) : digits;
}

function formatTelefone(value) {
  const digits = extractDigits(value, 11);
  if (digits.length <= 10) {
    return digits.replace(/(\d{0,2})(\d{0,4})(\d{0,4})/, (match, a, b, c) => {
      let result = '';
      if (a) result += `(${a}`;
      if (a && a.length === 2) result += ') ';
      if (b) result += b;
      if (c) result += `-${c}`;
      return result;
    });
  }
  return digits.replace(/(\d{0,2})(\d{0,5})(\d{0,4})/, (match, a, b, c) => {
    let result = '';
    if (a) result += `(${a}`;
    if (a && a.length === 2) result += ') ';
    if (b) result += b;
    if (c) result += `-${c}`;
    return result;
  });
}

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '-';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function renderMobilityHistory(history = []) {
  if (!elements.mobilityHistory) return;
  elements.mobilityHistory.innerHTML = '';
  const list = Array.isArray(history) ? history : [];
  if (!list.length) {
    elements.mobilityHistory.textContent = 'Nenhum registro de mobilidade.';
    return;
  }
  list.forEach((item) => {
    const div = document.createElement('div');
    div.className = 'mobility-history-item';
    const departamento = state.options?.departamentos?.find((d) => Number(d.id_departamento) === Number(item.departamento_id))?.nome || item.departamento_id || 'Departamento';
    const cargo = state.options?.cargos?.find((c) => Number(c.id_cargo) === Number(item.cargo_id))?.nome || item.cargo_id || 'Cargo';
    const data = item.data_inicio ? new Date(item.data_inicio) : null;
    const dataLabel = data && !Number.isNaN(data.getTime()) ? data.toLocaleDateString('pt-BR') : '';
    div.innerHTML = `
      <strong>${cargo} · ${departamento}</strong>
      <span class="mobility-history-date">${dataLabel} ${item.origem ? `· ${item.origem}` : ''}</span>
    `;
    elements.mobilityHistory.appendChild(div);
  });
}

function normalizeSkillList(skills) {
  return sanitizeSkillList(skills);
}

function mapDocumentResponse(doc) {
  if (!doc || typeof doc !== 'object') return null;
  const downloadPath = doc.downloadPath || doc.download_path || '';
  const viewPath = doc.viewPath || doc.view_path || '';
  const inlineParamFromPath = viewPath ? '' : '?inline=1';
  const downloadUrl =
    doc.downloadUrl ||
    doc.download_url ||
    (downloadPath ? `${API_BASE_URL}${downloadPath}` : '');
  const inlineParam = downloadUrl && downloadUrl.includes('?') ? '&inline=1' : inlineParamFromPath;
  const viewUrl =
    doc.viewUrl ||
    doc.view_url ||
    (viewPath ? `${API_BASE_URL}${viewPath}` : '') ||
    (downloadUrl ? `${downloadUrl}${inlineParam}` : '');
  return {
    id: doc.id,
    nome_original: doc.nome_original,
    tipo: doc.tipo,
    tamanho_bytes: doc.tamanho_bytes,
    descricao: typeof doc.descricao === 'string' ? doc.descricao : '',
    skills: normalizeSkillList(doc.skills),
    editableSkills: normalizeSkillList(doc.skills),
    editableDescricao: typeof doc.descricao === 'string' ? doc.descricao : '',
    status: doc.status || 'enviado',
    observacaoRecrutador: doc.observacaoRecrutador || null,
    avaliadoEm: doc.avaliadoEm || null,
    downloadUrl,
    viewUrl,
    criadoEm: doc.criadoEm,
    vinculos: Array.isArray(doc.vinculos) ? doc.vinculos : []
  };
}

function debounce(fn, delay = 400) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

const debouncedLoadEmployees = debounce(() => {
  state.filters.page = 1;
  loadEmployees();
});

async function openDocumentInNewTab(doc) {
  const targetUrl = doc?.viewUrl || doc?.downloadUrl;
  if (!targetUrl) return;
  const win = window.open(targetUrl, '_blank', 'noopener');
  if (!win) {
    window.open(targetUrl, '_self');
  }
}

function buildQueryParams() {
  const params = new URLSearchParams();
  if (state.filters.q) params.set('q', state.filters.q);
  if (state.filters.status) params.set('status', state.filters.status);
  if (state.filters.departamento_id) params.set('departamento_id', state.filters.departamento_id);
  if (state.filters.cargo_id) params.set('cargo_id', state.filters.cargo_id);
  if (state.filters.modelo_trabalho) params.set('modelo_trabalho', state.filters.modelo_trabalho);
  params.set('page', state.filters.page);
  params.set('per_page', state.filters.per_page);
  return params.toString();
}

async function loadOptions() {
  try {
    const response = await apiFetch('/funcionarios/opcoes');
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      mensagem('erro', 'Falha ao carregar departamentos e cargos.');
      return;
    }
    const data = await response.json();
    state.options.departamentos = data.departamentos || [];
    state.options.cargos = data.cargos || [];
    renderDepartamentoOptions();
    renderCargoOptions();
  } catch (error) {
    console.error('Erro ao carregar opções:', error);
    mensagem('erro', 'Erro ao carregar opções do formulário.');
  }
}

function renderDepartamentoOptions() {
  const selects = [elements.deptSelect, elements.formDeptSelect];
  selects.forEach((select) => {
    if (!select) return;
    const currentValue = select.value;
    select.innerHTML = '';
    if (select === elements.deptSelect) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Todos';
      select.appendChild(option);
    } else {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Selecione';
      select.appendChild(option);
    }
    state.options.departamentos.forEach((dept) => {
      const option = document.createElement('option');
      option.value = String(dept.id_departamento);
      option.textContent = dept.nome;
      select.appendChild(option);
    });
    if (currentValue) {
      select.value = currentValue;
    }
  });
}

function renderCargoOptions(targetSelect = null) {
  const selects = targetSelect ? [targetSelect] : [elements.cargoSelect, elements.formCargoSelect];
  selects.forEach((select) => {
    if (!select) return;
    const currentValue = select.value;
    const selectedDepartamento = select === elements.formCargoSelect
      ? elements.formDeptSelect.value
      : elements.deptSelect.value;

    select.innerHTML = '';
    if (select === elements.cargoSelect) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Todos';
      select.appendChild(option);
    } else {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Selecione';
      select.appendChild(option);
    }

    state.options.cargos
      .filter((cargo) => !selectedDepartamento || String(cargo.departamento_id) === selectedDepartamento)
      .forEach((cargo) => {
        const option = document.createElement('option');
        option.value = String(cargo.id_cargo);
        option.textContent = cargo.nome;
        select.appendChild(option);
      });

    if (currentValue) {
      select.value = currentValue;
    }
  });
}

function getUserDisplayName(usuario) {
  if (!usuario) return 'Usuario';
  return usuario.nomecompleto || usuario.nome || 'Usuario';
}

function resetUserLinkState() {
  state.userLink.availableUsers = [];
  state.userLink.linkedUsers = [];
  state.userLink.searchTerm = '';
  state.userLink.selectedUserId = null;
  state.userLink.selectedUser = null;
  state.userLink.loadingAvailable = false;
  state.userLink.loadingLinked = false;
  state.userLink.availableTotal = 0;
  state.userLink.linkedTotal = 0;
  if (elements.userSearchInput) {
    elements.userSearchInput.value = '';
  }
  renderAvailableUsers();
  renderLinkedUsers();
  updateUserSelectionInfo();
}

function renderAvailableUsers() {
  if (!elements.userAvailableList) return;
  const { availableUsers, selectedUserId, linkedUsers } = state.userLink;
  const linkedIds = new Set(
    (linkedUsers || []).map((usuario) => Number(usuario.id_usuario)).filter((id) => !Number.isNaN(id))
  );
  const displayUsers = availableUsers.filter((usuario) => !linkedIds.has(Number(usuario.id_usuario)));

  elements.userAvailableList.innerHTML = '';
  if (elements.userAvailableCount) {
    elements.userAvailableCount.textContent = String(displayUsers.length);
  }

  if (!displayUsers.length) {
    if (elements.userAvailableEmpty) elements.userAvailableEmpty.hidden = false;
    return;
  }

  if (elements.userAvailableEmpty) elements.userAvailableEmpty.hidden = true;

  displayUsers.forEach((usuario) => {
    const li = document.createElement('li');
    li.className = 'user-item';
    li.dataset.userId = String(usuario.id_usuario);
    if (selectedUserId && Number(selectedUserId) === Number(usuario.id_usuario)) {
      li.classList.add('is-selected');
    }

    const title = document.createElement('strong');
    title.textContent = getUserDisplayName(usuario);

    const email = document.createElement('span');
    email.textContent = usuario.email || 'Sem e-mail cadastrado';

    const meta = document.createElement('div');
    meta.className = 'user-item-meta';
    const idSpan = document.createElement('span');
    idSpan.textContent = `ID: ${usuario.id_usuario}`;
    meta.appendChild(idSpan);

    const container = document.createElement('div');
    container.appendChild(title);
    container.appendChild(email);

    li.appendChild(container);
    li.appendChild(meta);
    elements.userAvailableList.appendChild(li);
  });
}

function renderLinkedUsers() {
  if (!elements.userLinkedList) return;
  const { linkedUsers, linkedTotal, selectedUserId } = state.userLink;
  elements.userLinkedList.innerHTML = '';
  if (elements.userLinkedCount) {
    elements.userLinkedCount.textContent = String(linkedTotal || linkedUsers.length || 0);
  }

  if (!linkedUsers.length) {
    if (elements.userLinkedEmpty) elements.userLinkedEmpty.hidden = false;
    return;
  }

  if (elements.userLinkedEmpty) elements.userLinkedEmpty.hidden = true;

  linkedUsers.forEach((usuario) => {
    const li = document.createElement('li');
    li.className = 'user-item';
    li.dataset.userId = String(usuario.id_usuario);
    if (selectedUserId && Number(selectedUserId) === Number(usuario.id_usuario)) {
      li.classList.add('is-selected');
    }

    const title = document.createElement('strong');
    title.textContent = getUserDisplayName(usuario);
    const email = document.createElement('span');
    email.textContent = usuario.email || 'Sem e-mail cadastrado';

    const meta = document.createElement('div');
    meta.className = 'user-item-meta';

    const idSpan = document.createElement('span');
    idSpan.textContent = `ID usuário: ${usuario.id_usuario}`;
    meta.appendChild(idSpan);

    if (usuario.funcionario) {
      const funcionarioSpan = document.createElement('span');
      const nomeFuncionario = usuario.funcionario.nome_completo || 'Funcionário';
      const matricula = usuario.funcionario.matricula ? ` (${usuario.funcionario.matricula})` : '';
      funcionarioSpan.textContent = `Funcionário: ${nomeFuncionario}${matricula}`;
      meta.appendChild(funcionarioSpan);
    }

    const container = document.createElement('div');
    container.appendChild(title);
    container.appendChild(email);

    li.appendChild(container);
    li.appendChild(meta);
    elements.userLinkedList.appendChild(li);
  });
}

function updateUserSelectionInfo() {
  if (!elements.userSelectionInfo) return;
  const { selectedUserId } = state.userLink;
  elements.userSelectionInfo.innerHTML = '';

  if (!selectedUserId) {
    const paragraph = document.createElement('p');
    paragraph.textContent = 'Nenhum usuário selecionado.';
    elements.userSelectionInfo.appendChild(paragraph);
    if (elements.userUnlinkBtn) elements.userUnlinkBtn.disabled = true;
    return;
  }

  const selected = state.userLink.selectedUser
    || state.userLink.availableUsers.find((usuario) => Number(usuario.id_usuario) === Number(selectedUserId))
    || state.userLink.linkedUsers.find((usuario) => Number(usuario.id_usuario) === Number(selectedUserId));

  const fragment = document.createDocumentFragment();
  const name = document.createElement('strong');
  name.textContent = getUserDisplayName(selected);
  fragment.appendChild(name);

  const idSpan = document.createElement('span');
  idSpan.textContent = `ID: ${selectedUserId}`;
  fragment.appendChild(idSpan);

  if (selected?.email) {
    const emailSpan = document.createElement('span');
    emailSpan.textContent = selected.email;
    fragment.appendChild(emailSpan);
  }

  if (selected?.funcionario) {
    const funcionarioSpan = document.createElement('span');
    const nomeFuncionario = selected.funcionario.nome_completo || 'Funcionário';
    const matricula = selected.funcionario.matricula ? ` (${selected.funcionario.matricula})` : '';
    funcionarioSpan.textContent = `Atualmente vinculado a: ${nomeFuncionario}${matricula}`;
    fragment.appendChild(funcionarioSpan);
  }

  elements.userSelectionInfo.appendChild(fragment);
  if (elements.userUnlinkBtn) elements.userUnlinkBtn.disabled = false;
}

async function loadAvailableUsers(searchTerm = state.userLink.searchTerm) {
  if (!elements.userAvailableList) return;
  state.userLink.loadingAvailable = true;
  const term = (searchTerm || '').trim();
  state.userLink.searchTerm = term;
  try {
    const params = new URLSearchParams({ per_page: 20 });
    if (term) params.set('q', term);

    const response = await apiFetch(`/funcionarios/usuarios/disponiveis?${params.toString()}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      mensagem('alerta', 'Nao foi possivel carregar os usuarios disponiveis.');
      return;
    }

    const data = await response.json();
    const usuarios = (data?.usuarios?.items || []).filter(
      (usuario) => !usuario?.funcionario?.id_funcionario
    );

    state.userLink.availableUsers = usuarios;
    state.userLink.availableTotal = usuarios.length;
    renderAvailableUsers();
  } catch (error) {
    console.error('Erro ao carregar usuarios disponiveis:', error);
    mensagem('alerta', 'Nao foi possivel carregar os usuarios disponiveis.');
  } finally {
    state.userLink.loadingAvailable = false;
  }
}

async function loadLinkedUsers(searchTerm = '') {
  if (!elements.userLinkedList) return;
  state.userLink.loadingLinked = true;
  const term = (searchTerm || '').trim();
  try {
    const params = new URLSearchParams({ per_page: 20 });
    if (term) params.set('q', term);

    const response = await apiFetch(`/funcionarios/usuarios/vinculados?${params.toString()}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      mensagem('alerta', 'Nao foi possivel carregar os usuarios vinculados.');
      return;
    }

    const data = await response.json();
    const usuarios = data?.items || [];
    state.userLink.linkedUsers = usuarios;
    state.userLink.linkedTotal = data?.total ?? usuarios.length;

    if (state.userLink.selectedUserId) {
      const selected = usuarios.find((usuario) => Number(usuario.id_usuario) === Number(state.userLink.selectedUserId));
      if (selected) {
        state.userLink.selectedUser = selected;
      }
    }

    renderLinkedUsers();
    updateUserSelectionInfo();
    renderAvailableUsers();
  } catch (error) {
    console.error('Erro ao carregar usuarios vinculados:', error);
    mensagem('alerta', 'Nao foi possivel carregar os usuarios vinculados.');
  } finally {
    state.userLink.loadingLinked = false;
  }
}

async function refreshUserLinkData() {
  await loadAvailableUsers();
  await loadLinkedUsers();
}

function handleAvailableUserClick(event) {
  const item = event.target.closest('li[data-user-id]');
  if (!item) return;
  const userId = Number(item.dataset.userId);
  if (state.userLink.selectedUserId === userId) {
    mensagem('alerta', 'Usuario ja selecionado para este funcionario.');
    return;
  }
  const usuario = state.userLink.availableUsers.find((user) => Number(user.id_usuario) === userId);
  if (!usuario) return 'Usuario';
  state.userLink.selectedUserId = userId;
  state.userLink.selectedUser = usuario;
  renderAvailableUsers();
  renderLinkedUsers();
  updateUserSelectionInfo();
  mensagem('alerta', 'Usuario selecionado. Salve o formulario para confirmar.');
}

const debouncedLoadAvailableUsers = debounce(() => {
  loadAvailableUsers(state.userLink.searchTerm);
}, 400);

async function loadEmployees() {
  try {
    const query = buildQueryParams();
    const response = await apiFetch(`/funcionarios?${query}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      mensagem('erro', error?.detail || 'Falha ao carregar funcionários.');
      return;
    }
    const data = await response.json();
    state.pagination = data.meta;
    renderEmployees(data.data || []);
    renderPagination();
  } catch (error) {
    console.error('Erro ao carregar funcionários:', error);
    mensagem('erro', 'Erro ao carregar funcionários.');
  }
}

function renderEmployees(funcionarios) {
  elements.tableBody.innerHTML = '';
  state.list = funcionarios;
  if (!funcionarios.length) {
    elements.emptyState.hidden = false;
    return;
  }
  elements.emptyState.hidden = true;

  funcionarios.forEach((funcionario) => {
    const tr = document.createElement('tr');
    const pendencias = funcionario.pendencias || {};
    const hasPendencias = Boolean(pendencias.hasPendencias);
    if (hasPendencias) {
      tr.classList.add('pending-row');
    }
    const isInactive = funcionario.status === 'Desativado';
    const toggleLabel = isInactive ? 'Ativar' : 'Inativar';
    const toggleClass = isInactive ? 'btn-primary' : 'btn-danger';
    const targetStatus = isInactive ? 'Ativo' : 'Desativado';
    const pendenciasContent = hasPendencias
      ? `<div class="pending-chip">Pendências</div>
         <button type="button" class="pending-indicator" data-action="pendencias" data-id="${funcionario.id_funcionario}" aria-label="Ver pendências">!</button>`
      : '—';
    tr.innerHTML = `
      <td>${funcionario.matricula || '—'}</td>
      <td>${funcionario.nome_completo}</td>
      <td>${funcionario.email_corporativo}</td>
      <td>${funcionario.departamento?.nome || '—'}</td>
      <td>${funcionario.cargo?.nome || '—'}</td>
      <td>${pendenciasContent}</td>
      <td><span class="status-chip" data-status="${funcionario.status}">${funcionario.status}</span></td>
      <td>
        <div class="actions">
          <button type="button" class="btn-outline btn-small" data-action="detail" data-id="${funcionario.id_funcionario}">Detalhes</button>
          <button type="button" class="btn-outline btn-small" data-action="documents" data-id="${funcionario.id_funcionario}">Documentos</button>
          <button type="button" class="btn-outline btn-small" data-action="edit" data-id="${funcionario.id_funcionario}">Editar</button>
          <button type="button" class="${toggleClass} btn-small" data-action="toggle-status" data-target-status="${targetStatus}" data-id="${funcionario.id_funcionario}">${toggleLabel}</button>
        </div>
      </td>
    `;
    const toggleButton = tr.querySelector('button[data-action="toggle-status"]');
    if (toggleButton) {
      toggleButton.dataset.name = funcionario.nome_completo || '';
      toggleButton.dataset.matricula = funcionario.matricula || '';
    }
    elements.tableBody.appendChild(tr);
  });
}

function renderPagination() {
  const { page, total_pages } = state.pagination;
  elements.paginationInfo.textContent = `Página ${page} de ${Math.max(total_pages, 1)}`;
  elements.prevPageBtn.disabled = page <= 1;
  elements.nextPageBtn.disabled = page >= total_pages;
}

function resetFilters() {
  state.filters.q = '';
  state.filters.status = '';
  state.filters.departamento_id = '';
  state.filters.cargo_id = '';
  state.filters.modelo_trabalho = '';
  state.filters.page = 1;
  elements.searchInput.value = '';
  elements.statusSelect.value = '';
  elements.deptSelect.value = '';
  renderCargoOptions(elements.cargoSelect);
  elements.cargoSelect.value = '';
  elements.modeloSelect.value = '';
  loadEmployees();
}

function openModal(isEdit = false, funcionario = null) {
  state.currentEmployeeId = isEdit && funcionario ? funcionario.id_funcionario : null;
  state.employeeSkills = [];
  elements.form.reset();
  resetUserLinkState();
  loadSkillCatalog().catch(() => {});
  elements.matriculaInput.value = '';
  elements.matriculaInput.parentElement.hidden = !isEdit;
  elements.modalTitle.textContent = isEdit ? 'Editar funcionário' : 'Novo funcionário';
  elements.statusSelectForm.value = 'Ativo';
  closeDetailModal();

  if (funcionario) {
    const {
      matricula,
      nome_completo,
      cpf,
      data_nascimento,
      genero,
      email_corporativo,
      email_pessoal,
      departamento_id,
      cargo_id,
      status,
      gestor_id,
      user_id,
      data_admissao,
      modelo_trabalho,
      jornada,
      nivel_carreira,
      skills_principais,
      areas_interesse,
      pretensao_movimentacao,
      telefone,
      cidade,
      uf,
      pais,
      observacoes
    } = funcionario;

    elements.hiddenId.value = funcionario.id_funcionario;
    elements.matriculaInput.value = matricula || '';
    elements.nomeInput.value = nome_completo || '';
    elements.cpfInput.value = formatCPFDisplay(cpf || '');
    elements.dataNascimentoInput.value = data_nascimento || '';
    elements.generoInput.value = genero || '';
    elements.emailCorpInput.value = email_corporativo || '';
    elements.emailPessoalInput.value = email_pessoal || '';
    elements.formDeptSelect.value = departamento_id ? String(departamento_id) : '';
    renderCargoOptions(elements.formCargoSelect);
    elements.formCargoSelect.value = cargo_id ? String(cargo_id) : '';
    elements.statusSelectForm.value = status || 'Ativo';
    elements.dataAdmissaoInput.value = data_admissao || '';
    elements.modeloTrabalhoSelect.value = modelo_trabalho || '';
    elements.jornadaInput.value = jornada || '';
    elements.nivelCarreiraInput.value = nivel_carreira || '';
    state.employeeSkills = sanitizeSkillList(skills_principais);
    elements.areasInteresseInput.value = areas_interesse || '';
    elements.pretensaoInput.value = pretensao_movimentacao || '';
    elements.telefoneInput.value = telefone ? formatTelefone(telefone) : '';
    elements.cidadeInput.value = cidade || '';
    elements.ufInput.value = uf || '';
    elements.paisInput.value = pais || '';
    elements.observacoesInput.value = observacoes || '';
    renderMobilityHistory(funcionario.historico_mobilidade);

    const existingUserId = user_id || funcionario?.usuario?.id_usuario || null;
    if (existingUserId) {
      state.userLink.selectedUserId = Number(existingUserId);
      if (funcionario.usuario) {
        state.userLink.selectedUser = {
          ...funcionario.usuario,
          id_usuario: Number(existingUserId),
          funcionario: {
            id_funcionario: funcionario.id_funcionario,
            nome_completo,
            matricula: matricula || null
          }
        };
      }
    }
  } else {
    elements.hiddenId.value = '';
    elements.formDeptSelect.value = '';
    renderCargoOptions(elements.formCargoSelect);
    resetUserLinkState();
    renderMobilityHistory([]);
  }

  toggleMobilidadeFieldLock(Boolean(isEdit));
  renderEmployeeSkills();
  updateUserSelectionInfo();
  activateTab('dados');
  elements.modal.removeAttribute('hidden');
  elements.nomeInput.focus();
  refreshUserLinkData();
}

function closeModal() {
  elements.modal.setAttribute('hidden', '');
  state.currentEmployeeId = null;
  resetUserLinkState();
}

function toggleMobilidadeFieldLock(isLocked) {
  const hint = isLocked ? 'Campo preenchido pelo colaborador no perfil.' : '';
  [elements.areasInteresseInput, elements.pretensaoInput].forEach((field) => {
    if (!field) return;
    field.readOnly = isLocked;
    field.classList.toggle('field-readonly', isLocked);
    if (isLocked) {
      field.setAttribute('title', hint);
    } else {
      field.removeAttribute('title');
    }
  });
}

function activateTab(tabName) {
  elements.tabButtons.forEach((button) => {
    const isActive = button.dataset.tab === tabName;
    button.classList.toggle('is-active', isActive);
  });
  elements.tabPanels.forEach((panel) => {
    const isActive = panel.dataset.content === tabName;
    panel.classList.toggle('is-active', isActive);
    panel.hidden = !isActive;
  });
}

function renderEmployeeSkills() {
  if (!elements.skillsList) return;
  elements.skillsList.innerHTML = '';
  state.employeeSkills = sanitizeSkillList(state.employeeSkills);

  if (!state.employeeSkills.length) {
    const empty = document.createElement('p');
    empty.className = 'skills-editor-empty';
    empty.textContent = 'Nenhuma skill adicionada.';
    elements.skillsList.appendChild(empty);
    return;
  }

  state.employeeSkills.forEach((skill, index) => {
    const row = document.createElement('div');
    row.className = 'skills-editor-row';
    row.dataset.index = index;

    const name = document.createElement('span');
    name.className = 'skills-editor-name';
    name.textContent = skill.nome;
    name.title = buildSkillTooltip(skill);
    row.appendChild(name);

    const controls = document.createElement('div');
    controls.className = 'skills-editor-controls';

    const levelWrapper = document.createElement('label');
    levelWrapper.className = 'skills-editor-field';
    levelWrapper.textContent = 'Nível';
    const levelInput = document.createElement('input');
    levelInput.type = 'number';
    levelInput.min = SKILL_LEVEL_MIN;
    levelInput.max = SKILL_LEVEL_MAX;
    levelInput.placeholder = '1-5';
    levelInput.value = typeof skill.nivel === 'number' ? skill.nivel : '';
    levelInput.addEventListener('input', () => {
      const value = normalizeSkillLevelValue(levelInput.value);
      state.employeeSkills[index].nivel = value;
      levelInput.value = value ?? '';
      name.title = buildSkillTooltip(state.employeeSkills[index]);
    });
    levelWrapper.appendChild(levelInput);
    controls.appendChild(levelWrapper);

    const descWrapper = document.createElement('label');
    descWrapper.className = 'skills-editor-field skills-editor-field--wide';
    descWrapper.textContent = 'Descrição';
    const descInput = document.createElement('input');
    descInput.type = 'text';
    descInput.placeholder = 'Resumo opcional';
    descInput.maxLength = 200;
    descInput.value = skill.descricao || '';
    descInput.addEventListener('input', () => {
      state.employeeSkills[index].descricao = descInput.value;
      name.title = buildSkillTooltip({
        ...state.employeeSkills[index],
        descricao: normalizeSkillDescriptionValue(descInput.value)
      });
    });
    descInput.addEventListener('blur', () => {
      const value = normalizeSkillDescriptionValue(descInput.value);
      state.employeeSkills[index].descricao = value;
      descInput.value = value || '';
      name.title = buildSkillTooltip(state.employeeSkills[index]);
    });
    descWrapper.appendChild(descInput);
    controls.appendChild(descWrapper);

    row.appendChild(controls);

    const actions = document.createElement('div');
    actions.className = 'skills-editor-actions';
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'skills-editor-remove';
    removeBtn.textContent = 'Remover';
    removeBtn.addEventListener('click', () => {
      removeEmployeeSkill(index);
    });
    actions.appendChild(removeBtn);
    row.appendChild(actions);

    elements.skillsList.appendChild(row);
  });
}

function addEmployeeSkill(rawValue) {
  const parsed = parseSkillFromInput(rawValue || '');
  if (!parsed || !parsed.nome) {
    mensagem('alerta', 'Informe o nome da skill que deseja adicionar.');
    return;
  }
  if (state.employeeSkills.length >= MAX_SKILLS_PER_COLLECTION) {
    mensagem('alerta', `Limite de ${MAX_SKILLS_PER_COLLECTION} skills atingido.`);
    return;
  }
  const key = parsed.nome.toLowerCase();
  const exists = state.employeeSkills.some((skill) => skill.nome.toLowerCase() === key);
  if (exists) {
    mensagem('alerta', 'Esta skill já está na lista.');
    return;
  }
  const skill = buildSkill(parsed.nome, parsed);
  if (!skill) {
    mensagem('alerta', 'Não foi possível adicionar a skill informada.');
    return;
  }
  skill.status = SKILL_STATUS.APROVADA;
  state.employeeSkills.push(skill);
  renderEmployeeSkills();
  if (elements.skillSelect) {
    elements.skillSelect.value = '';
    elements.skillSelect.focus();
  }
}

function removeEmployeeSkill(index) {
  state.employeeSkills.splice(index, 1);
  renderEmployeeSkills();
}

function serializeForm() {
  const payload = {
    nome_completo: elements.nomeInput.value.trim(),
    cpf: sanitizeCPF(elements.cpfInput.value),
    data_nascimento: elements.dataNascimentoInput.value || null,
    genero: elements.generoInput.value.trim() || null,
    email_corporativo: elements.emailCorpInput.value.trim(),
    email_pessoal: elements.emailPessoalInput.value.trim() || null,
    departamento_id: elements.formDeptSelect.value ? Number(elements.formDeptSelect.value) : null,
    cargo_id: elements.formCargoSelect.value ? Number(elements.formCargoSelect.value) : null,
    status: elements.statusSelectForm.value,
    user_id: state.userLink.selectedUserId ? Number(state.userLink.selectedUserId) : null,
    data_admissao: elements.dataAdmissaoInput.value || null,
    modelo_trabalho: elements.modeloTrabalhoSelect.value || null,
    jornada: elements.jornadaInput.value.trim() || null,
    nivel_carreira: elements.nivelCarreiraInput.value.trim() || null,
    skills_principais: sanitizeSkillList(state.employeeSkills).map((skill) => ({
      ...skill,
      status: SKILL_STATUS.APROVADA
    })),
    areas_interesse: elements.areasInteresseInput.value.trim() || null,
    pretensao_movimentacao: elements.pretensaoInput.value.trim() || null,
    telefone: extractDigits(elements.telefoneInput.value, 11),
    cidade: elements.cidadeInput.value.trim() || null,
    uf: elements.ufInput.value.trim().toUpperCase() || null,
    pais: elements.paisInput.value.trim() || null,
    observacoes: elements.observacoesInput.value.trim() || null
  };

  if (!payload.departamento_id) delete payload.departamento_id;
  if (!payload.cargo_id) delete payload.cargo_id;
  if (!payload.gestor_id) delete payload.gestor_id;
  if (!payload.telefone) {
    payload.telefone = null;
  }

  if (state.currentEmployeeId) {
    delete payload.areas_interesse;
    delete payload.pretensao_movimentacao;
  }

  return payload;
}

async function submitForm(event) {
  event.preventDefault();

  if (!elements.nomeInput.value.trim()) {
    mensagem('alerta', 'Informe o nome completo.');
    activateTab('dados');
    elements.nomeInput.focus();
    return;
  }
  if (!elements.cpfInput.value.trim()) {
    mensagem('alerta', 'Informe o CPF.');
    activateTab('dados');
    elements.cpfInput.focus();
    return;
  }
  if (!elements.emailCorpInput.value.trim()) {
    mensagem('alerta', 'Informe o e-mail corporativo.');
    activateTab('organizacao');
    elements.emailCorpInput.focus();
    return;
  }
  if (!elements.formDeptSelect.value) {
    mensagem('alerta', 'Selecione o departamento.');
    activateTab('organizacao');
    elements.formDeptSelect.focus();
    return;
  }
  if (!elements.formCargoSelect.value) {
    mensagem('alerta', 'Selecione o cargo.');
    activateTab('organizacao');
    elements.formCargoSelect.focus();
    return;
  }
  if (!elements.dataAdmissaoInput.value) {
    mensagem('alerta', 'Informe a data de admissão.');
    activateTab('trabalho');
    elements.dataAdmissaoInput.focus();
    return;
  }

  const payload = serializeForm();
  const isEdit = Boolean(state.currentEmployeeId);

  try {
    const response = await apiFetch(isEdit ? `/funcionarios/${state.currentEmployeeId}` : '/funcionarios', {
      method: isEdit ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (data?.errors) {
        const firstError = Object.values(data.errors)[0];
        mensagem('erro', Array.isArray(firstError) ? firstError[0] : firstError);
      } else {
        mensagem('erro', data?.detail || 'Falha ao salvar funcionário.');
      }
      return;
    }

    mensagem('sucesso', isEdit ? 'Funcionário atualizado com sucesso.' : 'Funcionário criado com sucesso.');
    closeModal();
    await loadEmployees();
  } catch (error) {
    console.error('Erro ao salvar funcionário:', error);
    mensagem('erro', 'Erro ao salvar funcionário.');
  }
}

async function fetchEmployee(id) {
  try {
    const response = await apiFetch(`/funcionarios/${id}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return null;
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      mensagem('erro', data?.detail || 'Não foi possível carregar o funcionário.');
      return null;
    }
    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error('Erro ao buscar funcionário:', error);
    mensagem('erro', 'Erro ao buscar funcionário.');
    return null;
  }
}

function renderDetail(funcionario) {
  detailState.current = funcionario;
  detailState.status = funcionario.status;
  elements.detailName.textContent = `${funcionario.nome_completo} (${funcionario.matricula || 'sem matrícula'})`;

  const setoresInteresse = formatDepartamentosLista(funcionario.interesses_departamentos);
  const gestorNome = funcionario.gestor
    ? `${funcionario.gestor.nome_completo}${funcionario.gestor.matricula ? ` (${funcionario.gestor.matricula})` : ''}`
    : '—';
  const sections = [
    {
      title: 'Dados pessoais',
      items: [
        { label: 'CPF', value: formatCPFDisplay(funcionario.cpf) },
        { label: 'Data de nascimento', value: funcionario.data_nascimento || '—' },
        { label: 'Gênero', value: funcionario.genero || '—' }
      ]
    },
    {
      title: 'Vínculo organizacional',
      items: [
        { label: 'E-mail corporativo', value: funcionario.email_corporativo },
        { label: 'Departamento', value: funcionario.departamento?.nome || '—' },
        { label: 'Cargo', value: funcionario.cargo?.nome || '—' },
        { label: 'Status', value: funcionario.status },
        { label: 'Gestor', value: gestorNome },
        { label: 'Usuário vinculado', value: funcionario.usuario ? `${funcionario.usuario.nome} (${funcionario.usuario.email})` : '—' }
      ]
    },
    {
      title: 'Trabalho',
      items: [
        { label: 'Data de admissão', value: funcionario.data_admissao || '—' },
        { label: 'Modelo de trabalho', value: funcionario.modelo_trabalho || '—' },
        { label: 'Jornada', value: funcionario.jornada || '—' },
        { label: 'Nível de carreira', value: funcionario.nivel_carreira || '—' }
      ]
    },
    {
      title: 'Mobilidade interna',
      items: [
        { label: 'Áreas de interesse', value: funcionario.areas_interesse || '—' },
        { label: 'Pretensão de movimentação', value: funcionario.pretensao_movimentacao || '—' }
      ]
    },
    {
      title: 'Interesses e objetivos',
      items: [
        { label: 'Setores de interesse', value: setoresInteresse },
        { label: 'Detalhes sobre áreas', value: funcionario.interesses_departamentos_observacao || '—' },
        { label: 'Áreas para desenvolvimento', value: funcionario.interesse_desenvolvimento || '—' },
        { label: 'Interesse em mudança de departamento', value: funcionario.interesse_mudanca_departamento || '—' }
      ]
    },
    {
      title: 'Satisfação e engajamento',
      items: [
        { label: 'Motivação atual', value: funcionario.motivacao_trabalho || '—' },
        { label: 'Melhorias para a empresa', value: funcionario.melhoria_empresa || '—' },
        { label: 'Satisfação com crescimento', value: funcionario.satisfacao_crescimento || '—' },
        { label: 'Sugestão para o setor', value: funcionario.sugestao_melhoria_setor || '—' },
        { label: 'Projetos ou iniciativas desejadas', value: funcionario.sugestao_projeto || '—' }
      ]
    },
    {
      title: 'Contato',
      items: [
        { label: 'Telefone', value: funcionario.telefone ? formatTelefone(funcionario.telefone) : '—' },
        { label: 'E-mail pessoal', value: funcionario.email_pessoal || '—' }
      ]
    },
    {
      title: 'Localização',
      items: [
        { label: 'Cidade', value: funcionario.cidade || '—' },
        { label: 'UF', value: funcionario.uf || '—' },
        { label: 'País', value: funcionario.pais || '—' }
      ]
    },
    {
      title: 'Observações',
      items: [
        { label: 'Observações', value: funcionario.observacoes || '—' },
        {
          label: 'Skills principais',
          value: funcionario.skills_principais?.length
            ? sanitizeSkillList(funcionario.skills_principais).map((skill) => formatSkillLabel(skill)).join(', ')
            : '—'
        }
      ]
    }
  ];

  elements.detailBody.innerHTML = '';
  sections.forEach((section) => {
    const wrapper = document.createElement('section');
    wrapper.className = 'detail-section';
    const title = document.createElement('h3');
    title.textContent = section.title;
    wrapper.appendChild(title);

    const list = document.createElement('dl');
    list.className = 'detail-grid';

    section.items.forEach((item) => {
      const term = document.createElement('dt');
      term.textContent = item.label;
      const description = document.createElement('dd');
      description.textContent = item.value ?? '—';
      list.appendChild(term);
      list.appendChild(description);
    });

    wrapper.appendChild(list);

    elements.detailBody.appendChild(wrapper);
  });

  const isInactiveDetail = detailState.status === 'Desativado';
  elements.detailToggleStatus.textContent = isInactiveDetail ? 'Ativar' : 'Inativar';
  elements.detailToggleStatus.dataset.action = 'toggle-status';
  elements.detailToggleStatus.dataset.targetStatus = isInactiveDetail ? 'Ativo' : 'Desativado';
  elements.detailToggleStatus.className = isInactiveDetail ? 'btn-primary' : 'btn-outline btn-danger';

  openDetailModal();
}

async function openDetail(id) {
  const funcionario = await fetchEmployee(id);
  if (!funcionario) return;
  renderDetail(funcionario);
}

async function updateEmployeeStatus(id, status) {
  try {
    const response = await apiFetch(`/funcionarios/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      mensagem('erro', data?.detail || 'Falha ao atualizar status do funcionário.');
      return null;
    }
    mensagem('sucesso', status === 'Desativado' ? 'Funcionário inativado.' : 'Funcionário ativado.');
    return data.data;
  } catch (error) {
    console.error('Erro ao atualizar status do funcionário:', error);
    mensagem('erro', 'Erro ao atualizar status do funcionário.');
    return null;
  }
}

async function updateUserSituacao(userId, situacao) {
  try {
    const response = await apiFetch(`/usuarios/${userId}/situacao`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ situacao })
    });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      mensagem('erro', data?.error || data?.detail || 'Falha ao atualizar usuário vinculado.');
      return false;
    }
    mensagem('sucesso', situacao === 'S' ? 'Usuário ativado.' : 'Usuário inativado.');
    return true;
  } catch (error) {
    console.error('Erro ao atualizar situação do usuário vinculado:', error);
    mensagem('erro', 'Erro ao atualizar situação do usuário.');
    return false;
  }
}

function showUserStatusModal(funcionario, targetStatus) {
  if (!elements.userStatusModal || !funcionario?.usuario) return;
  const usuario = funcionario.usuario;
  const isInactivate = targetStatus === 'Desativado';
  userStatusModalState.userId = usuario.id_usuario;
  userStatusModalState.targetSituacao = isInactivate ? 'N' : 'S';
  elements.userStatusModalConfirm.classList.remove('btn-danger', 'btn-primary');
  elements.userStatusModalConfirm.classList.add(isInactivate ? 'btn-danger' : 'btn-primary');
  elements.userStatusModal.removeAttribute('hidden');

  const userModalVerb = isInactivate ? 'Inativar' : 'Ativar';
  const userModalAction = isInactivate ? 'inativar' : 'ativar';
  setUserStatusModalCopy({
    verb: userModalVerb,
    action: userModalAction,
    usuario,
    funcionario
  });
}
function closeUserStatusModal() {
  if (!elements.userStatusModal) return;
  elements.userStatusModal.setAttribute('hidden', '');
  userStatusModalState.userId = null;
  userStatusModalState.targetSituacao = null;
}

async function confirmUserStatusModal() {
  if (!userStatusModalState.userId || !userStatusModalState.targetSituacao) {
    closeUserStatusModal();
    return;
  }
  const success = await updateUserSituacao(userStatusModalState.userId, userStatusModalState.targetSituacao);
  if (success) {
    closeUserStatusModal();
  }
}

function cancelUserStatusModal() {
  closeUserStatusModal();
}

function setUserStatusModalCopy({ verb, action, usuario, funcionario }) {
  elements.userStatusModalTitle.textContent = `${verb} usuário vinculado?`;
  elements.userStatusModalText.textContent = `Deseja também ${action} o usuário ${usuario.nome} (${usuario.email}) vinculado ao funcionário ${funcionario.nome_completo}?`;
  elements.userStatusModalConfirm.textContent = `Sim, ${action} usuário`;
  elements.userStatusModalCancel.textContent = 'Não, manter como está';
}


function showEmployeeStatusModal({ id, targetStatus, name }) {
  if (!elements.employeeStatusModal) {
    handleEmployeeStatusChange(id, targetStatus);
    return;
  }
  const isInactivate = targetStatus === 'Desativado';
  employeeStatusModalState.employeeId = id;
  employeeStatusModalState.targetStatus = targetStatus;
  employeeStatusModalState.employeeName = name || 'selecionado';
  elements.employeeStatusModalConfirm.classList.remove('btn-danger', 'btn-primary');
  elements.employeeStatusModalConfirm.classList.add(isInactivate ? 'btn-danger' : 'btn-primary');
  elements.employeeStatusModal.removeAttribute('hidden');

  const employeeModalVerb = isInactivate ? 'Inativar' : 'Ativar';
  const employeeModalAction = isInactivate ? 'inativar' : 'ativar';
  setEmployeeStatusModalCopy({
    verb: employeeModalVerb,
    action: employeeModalAction,
    employeeName: employeeStatusModalState.employeeName
  });
}


function closeEmployeeStatusModal() {
  if (!elements.employeeStatusModal) return;
  elements.employeeStatusModal.setAttribute('hidden', '');
  employeeStatusModalState.employeeId = null;
  employeeStatusModalState.targetStatus = null;
  employeeStatusModalState.employeeName = '';
}

function cancelEmployeeStatusModal() {
  closeEmployeeStatusModal();
}

function setEmployeeStatusModalCopy({ verb, action, employeeName }) {
  elements.employeeStatusModalTitle.textContent = `${verb} funcionário?`;
  elements.employeeStatusModalText.textContent = `Deseja ${action} o funcionário ${employeeName}?`;
}


async function confirmEmployeeStatusModal() {
  const { employeeId, targetStatus } = employeeStatusModalState;
  if (!employeeId || !targetStatus) {
    closeEmployeeStatusModal();
    return;
  }
  closeEmployeeStatusModal();
  await handleEmployeeStatusChange(employeeId, targetStatus);
}

async function handleEmployeeStatusChange(id, targetStatus) {
  const funcionario = await updateEmployeeStatus(id, targetStatus);
  if (!funcionario) return;
  if (detailState.current && detailState.current.id_funcionario === id) {
    renderDetail(funcionario);
  }
  loadEmployees();
  if (funcionario.usuario) {
    showUserStatusModal(funcionario, targetStatus);
  }
}

function handleDocumentsEscape(event) {
  if (event.key === 'Escape') {
    closeDocumentsModal();
  }
}

function resetDocumentsModal() {
  documentsState.funcionarioId = null;
  documentsState.funcionarioNome = '';
  documentsState.documentos = [];
  documentsState.openEditors.clear();
  if (elements.documentsList) {
    elements.documentsList.innerHTML = '';
  }
}

function closeDocumentsModal() {
  if (!elements.documentsModal) return;
  elements.documentsModal.setAttribute('hidden', '');
  document.removeEventListener('keydown', handleDocumentsEscape);
  if (elements.documentsEmpty) {
    elements.documentsEmpty.textContent = 'Nenhum documento enviado.';
  }
  resetDocumentsModal();
}

function openReviewModal(doc, status) {
  if (!elements.reviewModal || !elements.reviewForm) return;
  reviewModalState.documentoId = doc.id;
  reviewModalState.status = status;
  if (elements.reviewTitle) {
    elements.reviewTitle.textContent = status === 'aprovado' ? 'Aprovar documento' : 'Reprovar documento';
  }
  if (elements.reviewDescription) {
    const action = status === 'aprovado' ? 'aprovar' : 'reprovar';
    elements.reviewDescription.textContent = `Informe uma observação para ${action} o documento “${doc.nome_original}”.`;
  }
  if (elements.reviewObservation) {
    elements.reviewObservation.value = '';
    elements.reviewObservation.focus();
  }
  if (elements.reviewError) {
    elements.reviewError.setAttribute('hidden', '');
  }
  if (elements.reviewSubmit) {
    elements.reviewSubmit.textContent = status === 'aprovado' ? 'Aprovar' : 'Reprovar';
    elements.reviewSubmit.classList.toggle('btn-danger', status === 'reprovado');
    elements.reviewSubmit.classList.toggle('btn-primary', status !== 'reprovado');
  }
  elements.reviewModal.removeAttribute('hidden');
  document.addEventListener('keydown', handleReviewEscape);
}

function closeReviewModal() {
  if (!elements.reviewModal) return;
  elements.reviewModal.setAttribute('hidden', '');
  document.removeEventListener('keydown', handleReviewEscape);
  reviewModalState.documentoId = null;
  reviewModalState.status = null;
  if (elements.reviewObservation) {
    elements.reviewObservation.value = '';
  }
  if (elements.reviewError) {
    elements.reviewError.setAttribute('hidden', '');
  }
}

function handleReviewEscape(event) {
  if (event.key === 'Escape') {
    closeReviewModal();
  }
}

function renderDocumentsModal() {
  if (!elements.documentsList) return;
  elements.documentsList.innerHTML = '';

  if (elements.documentsTitle) {
    elements.documentsTitle.textContent = documentsState.funcionarioNome
      ? `Documentos de ${documentsState.funcionarioNome}`
      : 'Documentos do colaborador';
  }

  const documentos = Array.isArray(documentsState.documentos) ? documentsState.documentos : [];

  if (!documentos.length) {
    if (elements.documentsEmpty) {
      elements.documentsEmpty.textContent = 'Nenhum documento enviado.';
      elements.documentsEmpty.removeAttribute('hidden');
    }
    return;
  }

  if (elements.documentsEmpty) {
    elements.documentsEmpty.setAttribute('hidden', '');
  }

  documentos.forEach((doc) => {
    const card = createDocumentCard(doc);
    elements.documentsList.appendChild(card);
  });
}

function createDocumentCard(doc) {
  const card = document.createElement('article');
  card.className = 'documents-card';
  card.dataset.docId = doc.id;

  const header = document.createElement('div');
  header.className = 'documents-card__header';

  const titleBox = document.createElement('div');
  titleBox.className = 'documents-card__title';
  const title = document.createElement('h3');
  title.textContent = doc.nome_original;
  titleBox.appendChild(title);

  const meta = document.createElement('p');
  meta.className = 'documents-card__meta';
  const tipoLabel = DOCUMENT_TYPE_LABEL[doc.tipo] || doc.tipo;
  meta.textContent = `${tipoLabel} · ${formatBytes(doc.tamanho_bytes)} · ${formatDateTime(doc.criadoEm)}`;
  titleBox.appendChild(meta);

  header.appendChild(titleBox);

  const statusKey = typeof doc.status === 'string' ? doc.status.toLowerCase() : 'enviado';
  const statusBadge = document.createElement('span');
  statusBadge.className = ['doc-status', DOCUMENT_STATUS_CLASS[statusKey] || ''].join(' ').trim();
  statusBadge.textContent = DOCUMENT_STATUS_LABEL[statusKey] || doc.status || 'Enviado';
  header.appendChild(statusBadge);

  card.appendChild(header);

  if (doc.descricao) {
    const descricao = document.createElement('p');
    descricao.className = 'doc-description documents-card__description';
    descricao.textContent = doc.descricao;
    card.appendChild(descricao);
  }

  const skillsWrapper = document.createElement('div');
  skillsWrapper.className = 'doc-skill-tags documents-card__skills';
  if (Array.isArray(doc.skills) && doc.skills.length) {
    doc.skills.forEach((skill) => {
      const statusKey = normalizeSkillStatusValue(skill.status);
      const tag = document.createElement('span');
      tag.className = `doc-skill-tag doc-skill-tag--${statusKey}`;
      tag.dataset.status = statusKey;
      tag.textContent = formatSkillLabel(skill);
      tag.title = buildSkillTooltip(skill);
      skillsWrapper.appendChild(tag);
    });
  } else {
    const emptyTag = document.createElement('span');
    emptyTag.className = 'doc-skill-tag';
    emptyTag.textContent = 'Nenhuma skill cadastrada';
    skillsWrapper.appendChild(emptyTag);
  }
  card.appendChild(skillsWrapper);

  if (doc.avaliadoEm) {
    const reviewInfo = document.createElement('p');
    reviewInfo.className = 'documents-card__review';
    reviewInfo.textContent = `Última revisão: ${formatDateTime(doc.avaliadoEm)}`;
    card.appendChild(reviewInfo);
  }

  if (doc.observacaoRecrutador) {
    const obs = document.createElement('p');
    obs.className = 'doc-observation documents-card__observation';
    obs.textContent = doc.observacaoRecrutador;
    card.appendChild(obs);
  }

  const skillEditor = buildDocumentSkillEditor(doc);
  if (skillEditor) {
    card.appendChild(skillEditor);
  }

  const actions = document.createElement('div');
  actions.className = 'documents-card__actions';

  const viewBtn = document.createElement('button');
  viewBtn.className = 'btn-outline btn-small';
  viewBtn.type = 'button';
  viewBtn.textContent = 'Ver';
  viewBtn.addEventListener('click', () => openDocumentInNewTab(doc));
  actions.appendChild(viewBtn);

  const downloadBtn = document.createElement('button');
  downloadBtn.className = 'btn-outline btn-small';
  downloadBtn.type = 'button';
  downloadBtn.textContent = 'Baixar';
  downloadBtn.addEventListener('click', () => {
    if (!doc.downloadUrl) return;
    const link = document.createElement('a');
    link.href = doc.downloadUrl;
    link.download = doc.nome_original;
    document.body.appendChild(link);
    link.click();
    link.remove();
  });
  actions.appendChild(downloadBtn);

  const approveBtn = document.createElement('button');
  approveBtn.className = 'btn-primary btn-small';
  approveBtn.type = 'button';
  approveBtn.textContent = 'Aprovar';
  approveBtn.addEventListener('click', () => openReviewModal(doc, 'aprovado'));
  actions.appendChild(approveBtn);

  const rejectBtn = document.createElement('button');
  rejectBtn.className = 'btn-danger btn-small';
  rejectBtn.type = 'button';
  rejectBtn.textContent = 'Reprovar';
  rejectBtn.addEventListener('click', () => openReviewModal(doc, 'reprovado'));
  actions.appendChild(rejectBtn);

  card.appendChild(actions);

  return card;
}

function renderDocumentSkillRows(doc, container) {
  if (!container) return;
  container.innerHTML = '';
  doc.editableSkills = sanitizeSkillList(doc.editableSkills || []);

  if (!doc.editableSkills.length) {
    const empty = document.createElement('p');
    empty.className = 'skills-editor-empty';
    empty.textContent = 'Nenhuma skill adicionada.';
    container.appendChild(empty);
    return;
  }

  doc.editableSkills.forEach((skill, index) => {
    const row = document.createElement('div');
    row.className = 'skills-editor-row';
    row.dataset.index = index;

    const nameField = document.createElement('label');
    nameField.className = 'skills-editor-field skills-editor-field--wide';
    nameField.textContent = 'Skill';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.placeholder = 'Nome da skill';
    nameInput.setAttribute('list', 'skills-catalog-options');
    nameInput.value = skill.nome;
    nameInput.addEventListener('change', () => {
      const value = nameInput.value.trim();
      if (!value) {
        mensagem('alerta', 'Informe o nome da skill.');
        nameInput.value = skill.nome;
        return;
      }
      const key = value.toLowerCase();
      const duplicateIndex = doc.editableSkills.findIndex((item, idx) => item.nome.toLowerCase() === key && idx !== index);
      if (duplicateIndex >= 0) {
        mensagem('alerta', 'Esta skill já está na lista.');
        nameInput.value = skill.nome;
        return;
      }
      const catalogSkill = getCatalogSkillByName(value);
      const current = doc.editableSkills[index];
      doc.editableSkills[index] = buildSkill(value, {
        nivel: current.nivel,
        status: current.status,
        descricao: current.descricao,
        catalogoId: catalogSkill?.id || current.catalogoId || null
      });
      if (catalogSkill?.descricao && !doc.editableSkills[index].descricao) {
        doc.editableSkills[index].descricao = catalogSkill.descricao;
      }
      nameInput.value = doc.editableSkills[index].nome;
      nameInput.title = buildSkillTooltip(doc.editableSkills[index]);
    });
    nameInput.title = buildSkillTooltip(skill);
    nameField.appendChild(nameInput);
    row.appendChild(nameField);

    const levelField = document.createElement('label');
    levelField.className = 'skills-editor-field';
    levelField.textContent = 'Nível';
    const levelInput = document.createElement('input');
    levelInput.type = 'number';
    levelInput.min = SKILL_LEVEL_MIN;
    levelInput.max = SKILL_LEVEL_MAX;
    levelInput.placeholder = '1-5';
    levelInput.value = typeof skill.nivel === 'number' ? skill.nivel : '';
    levelInput.addEventListener('input', () => {
      const value = normalizeSkillLevelValue(levelInput.value);
      doc.editableSkills[index].nivel = value;
      levelInput.value = value ?? '';
      nameInput.title = buildSkillTooltip(doc.editableSkills[index]);
    });
    levelField.appendChild(levelInput);
    row.appendChild(levelField);

    const statusField = document.createElement('label');
    statusField.className = 'skills-editor-field';
    statusField.textContent = 'Status';
    const statusSelect = document.createElement('select');
    [SKILL_STATUS.PENDENTE, SKILL_STATUS.APROVADA, SKILL_STATUS.REPROVADA].forEach((status) => {
      const option = document.createElement('option');
      option.value = status;
      option.textContent = SKILL_STATUS_LABEL[status];
      statusSelect.appendChild(option);
    });
    statusSelect.value = normalizeSkillStatusValue(skill.status);
    statusSelect.addEventListener('change', () => {
      doc.editableSkills[index].status = statusSelect.value;
      nameInput.title = buildSkillTooltip(doc.editableSkills[index]);
    });
    statusField.appendChild(statusSelect);
    row.appendChild(statusField);

    const descField = document.createElement('label');
    descField.className = 'skills-editor-field skills-editor-field--block';
    descField.textContent = 'Descrição';
    const descTextarea = document.createElement('textarea');
    descTextarea.rows = 2;
    descTextarea.maxLength = 500;
    descTextarea.placeholder = 'Detalhes opcional';
    descTextarea.value = skill.descricao || '';
    descTextarea.addEventListener('input', () => {
      doc.editableSkills[index].descricao = descTextarea.value;
      nameInput.title = buildSkillTooltip({
        ...doc.editableSkills[index],
        descricao: normalizeSkillDescriptionValue(descTextarea.value)
      });
    });
    descTextarea.addEventListener('blur', () => {
      const value = normalizeSkillDescriptionValue(descTextarea.value);
      doc.editableSkills[index].descricao = value;
      descTextarea.value = value || '';
      nameInput.title = buildSkillTooltip(doc.editableSkills[index]);
    });
    descField.appendChild(descTextarea);
    row.appendChild(descField);

    const actions = document.createElement('div');
    actions.className = 'skills-editor-actions';
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'skills-editor-remove';
    removeBtn.textContent = 'Remover';
    removeBtn.addEventListener('click', () => {
      removeDocumentSkill(doc, index, container);
    });
    actions.appendChild(removeBtn);
    row.appendChild(actions);

    container.appendChild(row);
  });
}

function refreshDocumentDescriptionDisplay(doc) {
  if (!elements.documentsList) return;
  const card = elements.documentsList.querySelector(`.documents-card[data-doc-id="${doc.id}"]`);
  if (!card) return;
  const description = card.querySelector('.documents-card__description');
  if (description) {
    description.textContent = doc.editableDescricao || '';
  }
}

function addDocumentSkill(doc, rawValue, container) {
  const parsed = parseSkillFromInput(rawValue || '');
  if (!parsed || !parsed.nome) {
    mensagem('alerta', 'Informe o nome da skill que deseja adicionar.');
    return;
  }
  if (doc.editableSkills.length >= MAX_SKILLS_PER_COLLECTION) {
    mensagem('alerta', `Limite de ${MAX_SKILLS_PER_COLLECTION} skills atingido.`);
    return;
  }
  const key = parsed.nome.toLowerCase();
  const exists = doc.editableSkills.some((skill) => skill.nome.toLowerCase() === key);
  if (exists) {
    mensagem('alerta', 'Esta skill já está na lista.');
    return;
  }
  const skill = buildSkill(parsed.nome, parsed);
  if (!skill) {
    mensagem('alerta', 'Não foi possível adicionar a skill informada.');
    return;
  }
  doc.editableSkills.push(skill);
  renderDocumentSkillRows(doc, container);
}

function removeDocumentSkill(doc, index, container) {
  doc.editableSkills.splice(index, 1);
  renderDocumentSkillRows(doc, container);
}

function buildDocumentSkillEditor(doc) {
  if (!doc) return null;
  doc.editableSkills = sanitizeSkillList(doc.editableSkills || doc.skills);
  doc.editableDescricao = typeof doc.editableDescricao === 'string' ? doc.editableDescricao : doc.descricao || '';

  const wrapper = document.createElement('details');
  wrapper.className = 'documents-card__skills-editor';
  if (documentsState.openEditors.has(doc.id)) {
    wrapper.open = true;
  }
  wrapper.addEventListener('toggle', () => {
    if (wrapper.open) {
      documentsState.openEditors.add(doc.id);
    } else {
      documentsState.openEditors.delete(doc.id);
    }
  });

  const summary = document.createElement('summary');
  summary.textContent = 'Editar skills do documento';
  wrapper.appendChild(summary);

  const body = document.createElement('div');
  body.className = 'skills-editor';
  wrapper.appendChild(body);

  const descriptionField = document.createElement('label');
  descriptionField.className = 'skills-editor-field skills-editor-field--block';
  descriptionField.textContent = 'Descrição do documento';
  const descTextarea = document.createElement('textarea');
  descTextarea.rows = 3;
  descTextarea.placeholder = 'Resumo do documento (opcional)';
  descTextarea.value = doc.editableDescricao || '';
  descTextarea.addEventListener('input', () => {
    doc.editableDescricao = descTextarea.value.slice(0, 2000);
    refreshDocumentDescriptionDisplay(doc);
  });
  descriptionField.appendChild(descTextarea);
  body.appendChild(descriptionField);

  const list = document.createElement('div');
  list.className = 'skills-editor-list';
  body.appendChild(list);
  renderDocumentSkillRows(doc, list);

  const addControls = document.createElement('div');
  addControls.className = 'skills-editor-add';
  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.placeholder = 'Nome da skill';
  nameInput.setAttribute('list', 'skills-catalog-options');
  nameInput.autocomplete = 'off';
  addControls.appendChild(nameInput);

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn-outline btn-small';
  addBtn.textContent = 'Adicionar skill';
  addBtn.addEventListener('click', () => {
    addDocumentSkill(doc, nameInput.value, list);
    nameInput.value = '';
    nameInput.focus();
  });
  addControls.appendChild(addBtn);
  body.appendChild(addControls);

  nameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addDocumentSkill(doc, nameInput.value, list);
      nameInput.value = '';
    }
  });

  nameInput.addEventListener('change', (event) => {
    const value = event.target.value;
    if (!value) return;
    if (getCatalogSkillByName(value)) {
      addDocumentSkill(doc, value, list);
      event.target.value = '';
    }
  });

  const footer = document.createElement('div');
  footer.className = 'skills-editor-footer';
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'btn-primary btn-small';
  saveBtn.textContent = 'Salvar alterações';
  saveBtn.addEventListener('click', () => {
    saveDocumentSkills(doc, saveBtn);
  });
  footer.appendChild(saveBtn);
  body.appendChild(footer);

  return wrapper;
}

async function saveDocumentSkills(doc, triggerButton) {
  if (!documentsState.funcionarioId) return;
  const button = triggerButton;
  if (button) {
    button.disabled = true;
    button.textContent = 'Salvando...';
  }

  const payload = {
    descricao: typeof doc.editableDescricao === 'string' ? doc.editableDescricao.trim() : '',
    skills: sanitizeSkillList(doc.editableSkills)
  };

  try {
    const response = await apiFetch(
      `/funcionarios/${documentsState.funcionarioId}/documentos/${doc.id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }
    );

    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) {
      return;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      mensagem('erro', data?.detail || data?.error || 'Falha ao atualizar skills do documento.');
      return;
    }

    documentsState.openEditors.add(doc.id);
    await loadEmployeeDocuments(documentsState.funcionarioId);
    await loadSkillCatalog({ force: true });
    mensagem('sucesso', 'Skills do documento atualizadas.');
  } catch (error) {
    console.error('Erro ao atualizar skills do documento:', error);
    mensagem('erro', 'Erro ao atualizar skills do documento.');
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = 'Salvar alterações';
    }
  }
}

async function loadEmployeeDocuments(funcionarioId) {
  try {
    const response = await apiFetch(`/funcionarios/${funcionarioId}/documentos`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      mensagem('erro', payload?.detail || 'Falha ao carregar documentos.');
      return false;
    }

    documentsState.funcionarioId = funcionarioId;
    documentsState.funcionarioNome = payload?.funcionario?.nome || '';
    documentsState.documentos = Array.isArray(payload?.documentos)
      ? payload.documentos.map(mapDocumentResponse).filter(Boolean)
      : [];

    renderDocumentsModal();
    return true;
  } catch (error) {
    console.error('Erro ao carregar documentos do funcionário:', error);
    mensagem('erro', 'Erro ao carregar documentos do funcionário.');
    return false;
  }
}

function openDocumentsModal(funcionarioId) {
  if (!elements.documentsModal) return;
  resetDocumentsModal();
  loadSkillCatalog().catch(() => {});
  if (elements.documentsEmpty) {
    elements.documentsEmpty.textContent = 'Carregando documentos...';
    elements.documentsEmpty.removeAttribute('hidden');
  }
  if (elements.documentsList) {
    elements.documentsList.innerHTML = '';
  }
  elements.documentsModal.removeAttribute('hidden');
  document.addEventListener('keydown', handleDocumentsEscape);
  loadEmployeeDocuments(funcionarioId).then((success) => {
    if (!success && elements.documentsEmpty) {
      elements.documentsEmpty.textContent = 'Não foi possível carregar os documentos.';
    }
  });
}

async function sendDocumentReview({ documentId, status, observacao }) {
  if (!documentsState.funcionarioId) return false;
  try {
    const response = await apiFetch(
      `/funcionarios/${documentsState.funcionarioId}/documentos/${documentId}/revisao`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, observacao })
      }
    );

    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      mensagem('erro', data?.detail || data?.error || 'Falha ao registrar revisão.');
      return false;
    }

    mensagem('sucesso', status === 'aprovado' ? 'Documento aprovado.' : 'Documento reprovado.');
    await loadEmployeeDocuments(documentsState.funcionarioId);
    await loadEmployees();
    await loadSkillCatalog({ force: true });
    return true;
  } catch (error) {
    console.error('Erro ao revisar documento:', error);
    mensagem('erro', 'Erro ao registrar revisão do documento.');
    return false;
  }
}

async function handleReviewSubmit(event) {
  event.preventDefault();
  if (!reviewModalState.documentoId || !reviewModalState.status) {
    closeReviewModal();
    return;
  }

  const value = elements.reviewObservation?.value?.trim() || '';
  if (!value) {
    if (elements.reviewError) elements.reviewError.removeAttribute('hidden');
    elements.reviewObservation?.focus();
    return;
  }
  if (elements.reviewError) elements.reviewError.setAttribute('hidden', '');

  const observacao = value.slice(0, 2000);
  if (elements.reviewSubmit) {
    elements.reviewSubmit.disabled = true;
  }
  const success = await sendDocumentReview({
    documentId: reviewModalState.documentoId,
    status: reviewModalState.status,
    observacao
  });
  if (elements.reviewSubmit) {
    elements.reviewSubmit.disabled = false;
  }
  if (success) {
    closeReviewModal();
  }
}

function handleTableAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = Number(button.dataset.id);
  const action = button.dataset.action;

  if (action === 'detail') {
    openDetail(id);
    return;
  }
  if (action === 'documents') {
    openDocumentsModal(id);
    return;
  }
  if (action === 'edit') {
    fetchEmployee(id).then((funcionario) => {
      if (funcionario) {
        openModal(true, funcionario);
      }
    });
    return;
  }
  if (action === 'pendencias') {
    const funcionario = findEmployeeById(id);
    if (funcionario) {
      openAlertModalFor(funcionario);
    }
    return;
  }
  if (action === 'toggle-status') {
    const targetStatus = button.dataset.targetStatus;
    if (!targetStatus) return;
    const name = button.dataset.name;
    const matricula = button.dataset.matricula;
    const label = name ? `${name}${matricula ? ` (${matricula})` : ''}` : 'selecionado';
    showEmployeeStatusModal({ id, targetStatus, name: label });
  }
}

function handleDetailAction() {
  if (!detailState.current) return;
  const id = detailState.current.id_funcionario;
  const currentStatus = detailState.status;
  const targetStatus = currentStatus === 'Desativado' ? 'Ativo' : 'Desativado';
  const label = detailState.current
    ? `${detailState.current.nome_completo}${detailState.current.matricula ? ` (${detailState.current.matricula})` : ''}`
    : 'selecionado';
  showEmployeeStatusModal({ id, targetStatus, name: label });
}

function setupEvents() {
  elements.searchInput.addEventListener('input', (event) => {
    state.filters.q = event.target.value.trim();
    debouncedLoadEmployees();
  });

  elements.statusSelect.addEventListener('change', (event) => {
    state.filters.status = event.target.value;
    state.filters.page = 1;
    loadEmployees();
  });

  elements.deptSelect.addEventListener('change', (event) => {
    state.filters.departamento_id = event.target.value;
    state.filters.cargo_id = '';
    renderCargoOptions(elements.cargoSelect);
    elements.cargoSelect.value = '';
    state.filters.page = 1;
    loadEmployees();
  });

  elements.cargoSelect.addEventListener('change', (event) => {
    state.filters.cargo_id = event.target.value;
    state.filters.page = 1;
    loadEmployees();
  });

  elements.modeloSelect.addEventListener('change', (event) => {
    state.filters.modelo_trabalho = event.target.value;
    state.filters.page = 1;
    loadEmployees();
  });

  elements.clearFiltersBtn.addEventListener('click', resetFilters);

  elements.newEmployeeBtn.addEventListener('click', () => openModal(false, null));
  elements.modalClose.addEventListener('click', closeModal);
  elements.formCancel.addEventListener('click', closeModal);
  elements.form.addEventListener('submit', submitForm);

  elements.formDeptSelect.addEventListener('change', () => {
    renderCargoOptions(elements.formCargoSelect);
  });

  elements.cpfInput.addEventListener('input', (event) => {
    event.target.value = formatCPFDisplay(event.target.value);
  });

  elements.telefoneInput.addEventListener('input', (event) => {
    event.target.value = formatTelefone(event.target.value);
  });

  if (elements.skillAddButton) {
    elements.skillAddButton.addEventListener('click', () => {
      addEmployeeSkill(elements.skillSelect?.value || '');
    });
  }

  if (elements.skillSelect) {
    elements.skillSelect.addEventListener('change', (event) => {
      const value = event.target.value;
      if (!value) return;
      addEmployeeSkill(value);
    });
  }

  if (elements.userSearchInput) {
    elements.userSearchInput.addEventListener('input', (event) => {
      state.userLink.searchTerm = event.target.value.trim();
      debouncedLoadAvailableUsers();
    });
  }

  if (elements.userSearchClear) {
    elements.userSearchClear.addEventListener('click', () => {
      if (elements.userSearchInput) {
        elements.userSearchInput.value = '';
      }
      state.userLink.searchTerm = '';
      loadAvailableUsers('');
    });
  }

  if (elements.userAvailableList) {
    elements.userAvailableList.addEventListener('click', handleAvailableUserClick);
  }

  if (elements.userUnlinkBtn) {
    elements.userUnlinkBtn.addEventListener('click', () => {
      if (!state.userLink.selectedUserId) {
        mensagem('alerta', 'Selecione um usu\u00E1rio antes de remover o v\u00EDnculo.');
        return;
      }

      const removedId = Number(state.userLink.selectedUserId);
      const linkedIndex = state.userLink.linkedUsers.findIndex(
        (usuario) => Number(usuario.id_usuario) === removedId
      );
      if (linkedIndex >= 0) {
        const [removedUser] = state.userLink.linkedUsers.splice(linkedIndex, 1);
        state.userLink.linkedTotal = state.userLink.linkedUsers.length;
        if (removedUser) {
          const alreadyAvailable = state.userLink.availableUsers.some(
            (usuario) => Number(usuario.id_usuario) === removedId
          );
          if (!alreadyAvailable) {
            state.userLink.availableUsers.push(removedUser);
            state.userLink.availableTotal = state.userLink.availableUsers.length;
          }
        }
      }

      state.userLink.selectedUserId = null;
      state.userLink.selectedUser = null;
      renderLinkedUsers();
      renderAvailableUsers();
      updateUserSelectionInfo();
      mensagem('alerta', 'Vinculo marcado para remoção. Salve o formulário para confirmar.');
    });
  }

  elements.tabButtons.forEach((button) => {
    button.addEventListener('click', () => activateTab(button.dataset.tab));
  });

  if (elements.documentsModalClose) {
    elements.documentsModalClose.addEventListener('click', closeDocumentsModal);
  }

  const documentsBackdrop = elements.documentsModal?.querySelector('.modal-backdrop');
  if (documentsBackdrop) {
    documentsBackdrop.addEventListener('click', closeDocumentsModal);
  }

  if (elements.documentsModal) {
    elements.documentsModal.addEventListener('click', (event) => {
      if (event.target === elements.documentsModal) {
        closeDocumentsModal();
      }
    });
  }

  if (elements.reviewClose) {
    elements.reviewClose.addEventListener('click', closeReviewModal);
  }
  if (elements.reviewCancel) {
    elements.reviewCancel.addEventListener('click', closeReviewModal);
  }
  const reviewBackdrop = elements.reviewModal?.querySelector('.modal-backdrop');
  if (reviewBackdrop) {
    reviewBackdrop.addEventListener('click', closeReviewModal);
  }
  if (elements.reviewModal) {
    elements.reviewModal.addEventListener('click', (event) => {
      if (event.target === elements.reviewModal) {
        closeReviewModal();
      }
    });
  }
  if (elements.reviewForm) {
    elements.reviewForm.addEventListener('submit', handleReviewSubmit);
  }
  if (elements.reviewObservation) {
    elements.reviewObservation.addEventListener('input', () => {
      elements.reviewError?.setAttribute('hidden', '');
    });
  }

  if (elements.alertClose) {
    elements.alertClose.addEventListener('click', closeAlertModal);
  }
  if (elements.alertModal) {
    const alertBackdrop = elements.alertModal.querySelector('.modal-backdrop');
    if (alertBackdrop) {
      alertBackdrop.addEventListener('click', closeAlertModal);
    }
    elements.alertModal.addEventListener('click', (event) => {
      if (event.target === elements.alertModal) {
        closeAlertModal();
      }
    });
  }

  elements.tableBody.addEventListener('click', handleTableAction);

  elements.prevPageBtn.addEventListener('click', () => {
    if (state.pagination.page <= 1) return;
    state.filters.page = state.pagination.page - 1;
    loadEmployees();
  });

  elements.nextPageBtn.addEventListener('click', () => {
    if (state.pagination.page >= state.pagination.total_pages) return;
    state.filters.page = state.pagination.page + 1;
    loadEmployees();
  });

  if (elements.detailClose) {
    elements.detailClose.addEventListener('click', () => closeDetailModal());
  }
  if (elements.detailBackdrop) {
    elements.detailBackdrop.addEventListener('click', () => closeDetailModal());
  }

  if (elements.detailEdit) {
    elements.detailEdit.addEventListener('click', () => {
      if (detailState.current) {
        openModal(true, detailState.current);
      }
    });
  }

  elements.detailToggleStatus.addEventListener('click', handleDetailAction);
  if (elements.userStatusModalConfirm) {
    elements.userStatusModalConfirm.addEventListener('click', confirmUserStatusModal);
  }
  if (elements.userStatusModalCancel) {
    elements.userStatusModalCancel.addEventListener('click', cancelUserStatusModal);
  }
  if (elements.userStatusModalClose) {
    elements.userStatusModalClose.addEventListener('click', cancelUserStatusModal);
  }
  if (elements.userStatusModal) {
    elements.userStatusModal.addEventListener('click', (event) => {
      if (event.target === elements.userStatusModal || event.target.classList.contains('modal-backdrop')) {
        cancelUserStatusModal();
      }
    });
  }
  if (elements.employeeStatusModalConfirm) {
    elements.employeeStatusModalConfirm.addEventListener('click', confirmEmployeeStatusModal);
  }
  if (elements.employeeStatusModalCancel) {
    elements.employeeStatusModalCancel.addEventListener('click', cancelEmployeeStatusModal);
  }
  if (elements.employeeStatusModalClose) {
    elements.employeeStatusModalClose.addEventListener('click', cancelEmployeeStatusModal);
  }
  if (elements.employeeStatusModal) {
    elements.employeeStatusModal.addEventListener('click', (event) => {
      if (event.target === elements.employeeStatusModal || event.target.classList.contains('modal-backdrop')) {
        cancelEmployeeStatusModal();
      }
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (elements.userStatusModal && !elements.userStatusModal.hasAttribute('hidden')) {
        cancelUserStatusModal();
      }
      if (elements.employeeStatusModal && !elements.employeeStatusModal.hasAttribute('hidden')) {
        cancelEmployeeStatusModal();
      }
    }
  });

  if (elements.detailModal) {
    elements.detailModal.addEventListener('click', (event) => {
      if (event.target === elements.detailModal) {
        closeDetailModal();
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  loadSkillCatalog().catch(() => {});
  await loadOptions();
  setupEvents();
  renderEmployeeSkills();
  resetUserLinkState();
  await loadEmployees();
});
