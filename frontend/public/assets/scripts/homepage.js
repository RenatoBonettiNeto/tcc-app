import { apiFetch } from './api/apiFetch.js';
import { mensagem, handleAuthError } from './padrao.js';

const PERMISSION_MESSAGE = 'Voce nao tem permissao para acessar este recurso.';

const DASHBOARD_CONFIG = {
  C: [
    {
      key: 'vagasDisponiveis',
      label: 'Vagas Disponiveis',
      description: 'Oportunidades abertas para se candidatar',
      color: 'is-blue'
    },
    {
      key: 'vagasCandidatadas',
      label: 'Vagas Candidatadas',
      description: 'Processos que voce esta acompanhando',
      color: 'is-purple'
    },
    {
      key: 'totalFuncionarios',
      label: 'Quantidade de Funcionarios',
      description: 'Colegas ativos na organizacao',
      color: 'is-teal'
    },
    {
      key: 'cargosAtivos',
      label: 'Cargos ativos',
      description: 'Funções disponíveis atualmente na empresa',
      color: 'is-emerald'
    },
    {
      key: 'departamentosAtivos',
      label: 'Departamentos ativos',
      description: 'Áreas em operação',
      color: 'is-orange'
    },
    {
      key: 'cargosInteresseComVagas',
      label: 'Vagas nos seus setores',
      description: 'Cargos com vagas abertas nos setores do seu interesse',
      color: 'is-rose'
    }
  ],
  R: [
    {
      key: 'totalFuncionarios',
      label: 'Funcionarios cadastrados',
      description: 'Colaboradores ativos na base',
      color: 'is-teal'
    },
    {
      key: 'vagasPublicadas',
      label: 'Vagas publicadas',
      description: 'Processos divulgados para os colaboradores',
      color: 'is-blue'
    },
    {
      key: 'vagasComCandidaturas',
      label: 'Vagas com candidaturas',
      description: 'Vagas que ja possuem movimentacao',
      color: 'is-purple'
    },
    {
      key: 'vagasConcluidas',
      label: 'Vagas concluidas',
      description: 'Processos encerrados pelo RH',
      color: 'is-emerald'
    },
    {
      key: 'cargosAtivos',
      label: 'Cargos ativos',
      description: 'Funcoes disponiveis atualmente',
      color: 'is-orange'
    },
    {
      key: 'departamentosAtivos',
      label: 'Departamentos ativos',
      description: 'Areas em funcionamento',
      color: 'is-rose'
    },
    {
      key: 'usuariosPendentesVinculo',
      label: 'Usuarios pendentes',
      description: 'Colaboradores aguardando vinculo com funcionarios',
      color: 'is-indigo'
    }
  ]
};

const TITLES = {
  C: {
    title: 'Resumo do colaborador',
    subtitle: 'Acompanhe rapidamente as oportunidades internas.'
  },
  R: {
    title: 'Resumo do recrutador',
    subtitle: 'Indicadores para monitorar seus processos e equipes.'
  }
};

const DEFAULT_COLORS = ['is-blue', 'is-purple', 'is-teal', 'is-orange', 'is-rose', 'is-emerald', 'is-slate', 'is-amber'];

const dashboardGrid = document.getElementById('dashboard-grid');
const dashboardTitle = document.getElementById('dashboard-title');
const dashboardSubtitle = document.getElementById('dashboard-subtitle');
let usuarioAtual = null;

const onboardingElements = {
  modal: document.getElementById('onboarding-modal'),
  form: document.getElementById('onboarding-form'),
  close: document.getElementById('onboarding-close'),
  cancel: document.getElementById('onboarding-cancel'),
  deptSelect: document.getElementById('onboarding-departments'),
  deptList: document.getElementById('onboarding-departments-list'),
  deptChips: document.getElementById('onboarding-selected-chips'),
  deptSearch: document.getElementById('onboarding-departments-search'),
  deptClear: document.getElementById('onboarding-departments-clear'),
  deptNotes: document.getElementById('onboarding-dept-notes'),
  development: document.getElementById('onboarding-development'),
  transfer: document.getElementById('onboarding-transfer-interest'),
  motivation: document.getElementById('onboarding-motivation'),
  improvement: document.getElementById('onboarding-improvement'),
  growth: document.getElementById('onboarding-growth'),
  teamSuggestion: document.getElementById('onboarding-team-suggestion'),
  projectIdea: document.getElementById('onboarding-project-idea'),
  backdrop: document.querySelector('#onboarding-modal .modal-backdrop')
};

const ONBOARDING_TRIGGER_KEY = 'onboardingTrigger';

const onboardingState = {
  departamentos: [],
  departamentosLoaded: false,
  dismissed: false,
  modalOpen: false,
  loading: false,
  departamentoSearch: ''
};

function formatNumber(value) {
  const number = Number.isFinite(Number(value)) ? Number(value) : 0;
  return number.toLocaleString('pt-BR');
}

function createCard({ label, description, color }, value, index) {
  const colorClass = color || DEFAULT_COLORS[index % DEFAULT_COLORS.length];
  const safeValue = formatNumber(value);
  return `
    <article class="dashboard-card ${colorClass}" role="group" aria-label="${label}">
      <span>${label}</span>
      <strong>${safeValue}</strong>
      ${description ? `<p>${description}</p>` : ''}
    </article>
  `;
}

function renderDashboard(tipo, resumo) {
  const config = DASHBOARD_CONFIG[tipo] || [];
  if (!dashboardGrid) return;

  if (!config.length) {
    dashboardGrid.innerHTML = '<p class="dashboard-empty">Nenhum indicador disponivel.</p>';
    return;
  }

  dashboardGrid.innerHTML = config
    .map((item, index) => createCard(item, resumo[item.key] ?? 0, index))
    .join('');
}

function normalizeTextValue(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function collectSelectedDepartamentos() {
  return getOnboardingSelectedDepartamentos();
}

function collectOnboardingPayload() {
  return {
    interessesDepartamentos: collectSelectedDepartamentos(),
    interessesDepartamentosObservacao: normalizeTextValue(onboardingElements.deptNotes?.value || ''),
    interesseDesenvolvimento: normalizeTextValue(onboardingElements.development?.value || ''),
    interesseMudancaDepartamento: normalizeTextValue(onboardingElements.transfer?.value || ''),
    motivacaoTrabalho: normalizeTextValue(onboardingElements.motivation?.value || ''),
    melhoriaEmpresa: normalizeTextValue(onboardingElements.improvement?.value || ''),
    satisfacaoCrescimento: normalizeTextValue(onboardingElements.growth?.value || ''),
    sugestaoMelhoriaSetor: normalizeTextValue(onboardingElements.teamSuggestion?.value || ''),
    sugestaoProjeto: normalizeTextValue(onboardingElements.projectIdea?.value || ''),
    formularioEngajamentoPreenchido: true
  };
}

async function ensureDepartamentosLoaded() {
  if (onboardingState.departamentosLoaded) return onboardingState.departamentos;
  try {
    const params = new URLSearchParams({
      status: 'Ativo',
      per_page: 500,
      page: 1
    });
    const resp = await apiFetch(`/departamentos?${params.toString()}`);
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return [];
    if (!resp.ok) {
      mensagem('alerta', 'Não foi possível carregar os departamentos.');
      return [];
    }
    const data = await resp.json();
    const items = Array.isArray(data?.items) ? data.items : Array.isArray(data?.data) ? data.data : [];
    onboardingState.departamentos = items
      .map((item) => ({
        id: Number(item.id_departamento ?? item.id ?? item.departamento_id ?? 0),
        nome: item.nome ?? ''
      }))
      .filter((item) => Number.isInteger(item.id) && item.id > 0 && item.nome);
    onboardingState.departamentosLoaded = true;
  } catch (error) {
    console.error('Erro ao carregar departamentos:', error);
    mensagem('alerta', 'Falha ao carregar lista de departamentos.');
  }
  return onboardingState.departamentos;
}

function getOnboardingSelectedDepartamentos() {
  if (!onboardingElements.deptSelect) return [];
  return Array.from(onboardingElements.deptSelect.options || [])
    .filter((option) => option.selected)
    .map((option) => Number.parseInt(option.value, 10))
    .filter((id) => Number.isInteger(id) && id > 0);
}

function setOnboardingSelectedDepartamentos(ids = []) {
  if (!onboardingElements.deptSelect) return;
  const allowed = new Set((Array.isArray(ids) ? ids : []).map((id) => Number(id)));
  Array.from(onboardingElements.deptSelect.options || []).forEach((option) => {
    const optionId = Number.parseInt(option.value, 10);
    option.selected = allowed.has(optionId);
  });
  refreshOnboardingDepartmentsUI();
}

function toggleOnboardingDepartamento(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) return;
  const selected = new Set(getOnboardingSelectedDepartamentos());
  if (selected.has(numericId)) {
    selected.delete(numericId);
  } else {
    selected.add(numericId);
  }
  setOnboardingSelectedDepartamentos(Array.from(selected));
}

function renderOnboardingDepartments(selectedIds = []) {
  if (!onboardingElements.deptSelect) return;
  const selectedSet = new Set((Array.isArray(selectedIds) ? selectedIds : []).map((id) => Number(id)));
  onboardingElements.deptSelect.innerHTML = '';
  onboardingState.departamentos.forEach((dept) => {
    const option = document.createElement('option');
    option.value = String(dept.id);
    option.selected = selectedSet.has(dept.id);
    onboardingElements.deptSelect.appendChild(option);
  });
  refreshOnboardingDepartmentsUI();
}

function renderOnboardingDepartmentsList(selectedIds = getOnboardingSelectedDepartamentos()) {
  if (!onboardingElements.deptList) return;
  onboardingElements.deptList.innerHTML = '';
  if (!onboardingState.departamentos.length) {
    onboardingElements.deptList.innerHTML = '<p class="engagement-multiselect-empty">Nenhum departamento disponível.</p>';
    return;
  }

  const term = (onboardingState.departamentoSearch || '').trim().toLowerCase();
  const filtered = onboardingState.departamentos.filter((dept) =>
    dept.nome.toLowerCase().includes(term)
  );

  if (!filtered.length) {
    onboardingElements.deptList.innerHTML = '<p class="engagement-multiselect-empty">Nenhum departamento encontrado para o termo digitado.</p>';
    return;
  }

  const selectedSet = new Set(selectedIds.map((id) => Number(id)));
  filtered.forEach((dept) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'engagement-multiselect-option';
    if (selectedSet.has(dept.id)) {
      button.classList.add('is-selected');
      button.setAttribute('aria-selected', 'true');
    } else {
      button.setAttribute('aria-selected', 'false');
    }
    button.setAttribute('role', 'option');
    button.textContent = dept.nome;
    button.dataset.id = dept.id;
    button.addEventListener('click', () => toggleOnboardingDepartamento(dept.id));
    onboardingElements.deptList.appendChild(button);
  });
}

function renderOnboardingDepartmentChips(selectedIds = getOnboardingSelectedDepartamentos()) {
  if (!onboardingElements.deptChips) return;
  onboardingElements.deptChips.innerHTML = '';
  if (!selectedIds.length) return;

  selectedIds.forEach((id) => {
    const dept = onboardingState.departamentos.find((item) => Number(item.id) === Number(id));
    const chip = document.createElement('span');
    chip.className = 'engagement-chip';
    const label = document.createElement('span');
    label.textContent = dept?.nome || `Departamento ${id}`;
    chip.appendChild(label);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'engagement-chip-remove';
    remove.setAttribute('aria-label', `Remover ${dept?.nome || 'departamento'}`);
    remove.textContent = 'x';
    remove.addEventListener('click', () => toggleOnboardingDepartamento(id));
    chip.appendChild(remove);

    onboardingElements.deptChips.appendChild(chip);
  });
}

function refreshOnboardingDepartmentsUI() {
  const selectedIds = getOnboardingSelectedDepartamentos();
  renderOnboardingDepartmentChips(selectedIds);
  renderOnboardingDepartmentsList(selectedIds);
  if (onboardingElements.deptClear) {
    onboardingElements.deptClear.disabled = !selectedIds.length;
  }
}

function fillOnboardingFields(funcionario) {
  const prefs = Array.isArray(funcionario?.interessesDepartamentos) ? funcionario.interessesDepartamentos : [];
  onboardingState.departamentoSearch = '';
  if (onboardingElements.deptSearch) {
    onboardingElements.deptSearch.value = '';
  }
  renderOnboardingDepartments(prefs);
  if (onboardingElements.deptNotes) {
    onboardingElements.deptNotes.value = funcionario?.interessesDepartamentosObservacao || '';
  }
  if (onboardingElements.development) {
    onboardingElements.development.value = funcionario?.interesseDesenvolvimento || '';
  }
  if (onboardingElements.transfer) {
    onboardingElements.transfer.value = funcionario?.interesseMudancaDepartamento || '';
  }
  if (onboardingElements.motivation) {
    onboardingElements.motivation.value = funcionario?.motivacaoTrabalho || '';
  }
  if (onboardingElements.improvement) {
    onboardingElements.improvement.value = funcionario?.melhoriaEmpresa || '';
  }
  if (onboardingElements.growth) {
    onboardingElements.growth.value = funcionario?.satisfacaoCrescimento || '';
  }
  if (onboardingElements.teamSuggestion) {
    onboardingElements.teamSuggestion.value = funcionario?.sugestaoMelhoriaSetor || '';
  }
  if (onboardingElements.projectIdea) {
    onboardingElements.projectIdea.value = funcionario?.sugestaoProjeto || '';
  }
}

function handleOnboardingEscape(event) {
  if (event.key === 'Escape') {
    closeOnboardingModal({ dismissed: true });
  }
}

function clearOnboardingTrigger() {
  try {
    sessionStorage.removeItem(ONBOARDING_TRIGGER_KEY);
  } catch (_) {
    // ignore
  }
}

function closeOnboardingModal({ dismissed = true } = {}) {
  if (!onboardingElements.modal || !onboardingState.modalOpen) return;
  onboardingElements.modal.setAttribute('hidden', '');
  document.removeEventListener('keydown', handleOnboardingEscape);
  onboardingState.modalOpen = false;
  if (dismissed) {
    onboardingState.dismissed = true;
  }
  clearOnboardingTrigger();
}

async function openOnboardingModal(funcionario) {
  if (!onboardingElements.modal || onboardingState.modalOpen) return;
  await ensureDepartamentosLoaded();
  onboardingElements.form?.reset();
  fillOnboardingFields(funcionario);
  onboardingElements.modal.removeAttribute('hidden');
  onboardingState.modalOpen = true;
  document.addEventListener('keydown', handleOnboardingEscape);
  clearOnboardingTrigger();
}

function shouldShowOnboarding(usuario) {
  let triggerActive = false;
  try {
    triggerActive = sessionStorage.getItem(ONBOARDING_TRIGGER_KEY) === '1';
  } catch (_) {
    triggerActive = false;
  }
  return Boolean(
    usuario &&
    usuario.tipo === 'C' &&
    usuario.funcionario &&
    !usuario.funcionario.formularioEngajamentoPreenchido &&
    triggerActive &&
    !onboardingState.dismissed
  );
}

async function maybeShowOnboardingModal() {
  if (!shouldShowOnboarding(usuarioAtual)) return;
  try {
    await openOnboardingModal(usuarioAtual.funcionario);
  } catch (error) {
    console.error('Erro ao abrir formulário de onboarding:', error);
  }
}

async function handleOnboardingSubmit(event) {
  event.preventDefault();
  if (!onboardingElements.form) return;
  if (onboardingState.loading) return;
  const payload = collectOnboardingPayload();
  if (!payload.interessesDepartamentos.length) {
    mensagem('alerta', 'Selecione ao menos um setor de interesse.');
    return;
  }
  onboardingState.loading = true;
  const submitBtn = onboardingElements.form.querySelector('button[type="submit"]');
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
      mensagem('erro', data?.error || 'Não foi possível salvar suas respostas.');
      return;
    }
    mensagem('sucesso', 'Preferências salvas com sucesso.');
    onboardingState.dismissed = false;
    closeOnboardingModal({ dismissed: false });
    await carregarUsuarioAtual();
  } catch (error) {
    console.error('Erro ao salvar formulário:', error);
    mensagem('erro', 'Falha ao salvar formulário.');
  } finally {
    onboardingState.loading = false;
    if (submitBtn) submitBtn.disabled = false;
  }
}

function initOnboardingModal() {
  if (!onboardingElements.modal || !onboardingElements.form) return;
  onboardingElements.form.addEventListener('submit', handleOnboardingSubmit);
  onboardingElements.close?.addEventListener('click', () => closeOnboardingModal({ dismissed: true }));
  onboardingElements.cancel?.addEventListener('click', () => closeOnboardingModal({ dismissed: true }));
  onboardingElements.backdrop?.addEventListener('click', () => closeOnboardingModal({ dismissed: true }));
  onboardingElements.deptSearch?.addEventListener('input', (event) => {
    onboardingState.departamentoSearch = event.target.value || '';
    renderOnboardingDepartmentsList();
  });
  onboardingElements.deptClear?.addEventListener('click', () => {
    if (onboardingElements.deptClear.disabled) return;
    setOnboardingSelectedDepartamentos([]);
  });
}

async function carregarResumo(tipo) {
  try {
    const resp = await apiFetch('/dashboard/resumo');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!resp.ok) {
      mensagem('erro', 'Falha ao carregar dados do dashboard.');
      return;
    }
    const data = await resp.json();
    renderDashboard(tipo, data?.resumo || {});
  } catch (error) {
    console.error('Erro ao carregar dashboard:', error);
    mensagem('erro', 'Nao foi possivel carregar o dashboard.');
  }
}

async function carregarUsuarioAtual() {
  try {
    const resp = await apiFetch('/usuarios/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return null;
    if (!resp.ok) {
      mensagem('erro', 'Falha ao carregar usuario.');
      return null;
    }
    const data = await resp.json();
    usuarioAtual = data?.usuario || null;
    return usuarioAtual;
  } catch (error) {
    console.error('Erro ao carregar usuario:', error);
    mensagem('erro', 'Nao foi possivel carregar o usuario logado.');
    return null;
  }
}

async function inicializarDashboard() {
  try {
    const usuario = await carregarUsuarioAtual();
    if (!usuario) return;
    const tipo = usuario.tipo || 'C';

    const header = TITLES[tipo] || TITLES.C;
    if (dashboardTitle) dashboardTitle.textContent = header.title;
    if (dashboardSubtitle) dashboardSubtitle.textContent = header.subtitle;

    await carregarResumo(tipo);
    await maybeShowOnboardingModal();
  } catch (error) {
    console.error('Erro ao inicializar homepage:', error);
    mensagem('erro', 'Nao foi possivel carregar o resumo.');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initOnboardingModal();
  inicializarDashboard();
});
