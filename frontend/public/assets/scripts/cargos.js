import { apiFetch } from './api/apiFetch.js';
import { mensagem, handleAuthError } from './padrao.js';

const PERMISSION_MESSAGE = 'Você não tem permissão para acessar este módulo.';
const DEFAULT_ERROR_MESSAGE = 'Não foi possível completar a operação.';

const state = {
  filters: {
    q: '',
    departamento_id: '',
    status: '',
    modelo_trabalho: '',
    page: 1,
    per_page: 10
  },
  pagination: {
    total: 0,
    page: 1,
    total_pages: 1,
    per_page: 10
  },
  options: {
    departamentos: [],
    skills: []
  },
  pendingDepartamento: null,
  currentDetail: null,
  skillsLoaded: false,
  selectedSkills: []
};

const elements = {
  searchInput: document.getElementById('filter-search'),
  departmentSelect: document.getElementById('filter-department'),
  statusSelect: document.getElementById('filter-status'),
  modeloSelect: document.getElementById('filter-modelo'),
  clearFiltersBtn: document.getElementById('btn-clear-filters'),
  newRoleBtn: document.getElementById('btn-new-role'),
  tableBody: document.getElementById('roles-table-body'),
  emptyState: document.getElementById('roles-empty-state'),
  paginationInfo: document.getElementById('pagination-info'),
  prevPageBtn: document.getElementById('btn-prev-page'),
  nextPageBtn: document.getElementById('btn-next-page'),
  modal: document.getElementById('role-modal'),
  modalClose: document.getElementById('role-modal-close'),
  modalTitle: document.getElementById('role-modal-title'),
  form: document.getElementById('role-form'),
  formCancel: document.getElementById('role-form-cancel'),
  formDelete: document.getElementById('role-form-delete'),
  hiddenId: document.getElementById('role-id'),
  nomeInput: document.getElementById('input-nome'),
  descricaoInput: document.getElementById('input-descricao'),
  departamentoSelect: document.getElementById('select-departamento'),
  modeloFormSelect: document.getElementById('select-modelo'),
  jornadaInput: document.getElementById('input-jornada'),
  regimeSelect: document.getElementById('select-regime'),
  escolaridadeSelect: document.getElementById('select-escolaridade'),
  experienciaInput: document.getElementById('input-experiencia'),
  requisitosMinText: document.getElementById('textarea-requisitos-min'),
  requisitosDesText: document.getElementById('textarea-requisitos-desejaveis'),
  objetivosText: document.getElementById('textarea-objetivos'),
  statusFormSelect: document.getElementById('select-status'),
  skillSelect: document.getElementById('role-skill-select'),
  skillAddBtn: document.getElementById('role-skill-add'),
  skillList: document.getElementById('role-skills-list'),
  skillManageLink: document.getElementById('role-skill-manage'),
  detailDrawer: document.getElementById('role-detail-modal'),
  detailClose: document.getElementById('detail-close'),
  detailName: document.getElementById('detail-name'),
  detailBody: document.getElementById('detail-body'),
  detailEdit: document.getElementById('detail-edit'),
  detailToggleStatus: document.getElementById('detail-toggle-status'),
  detailDelete: document.getElementById('detail-delete'),
  confirmModal: document.getElementById('role-confirm-modal'),
  confirmTitle: document.getElementById('role-confirm-title'),
  confirmMessage: document.getElementById('role-confirm-message'),
  confirmCancel: document.getElementById('role-confirm-cancel'),
  confirmConfirm: document.getElementById('role-confirm-confirm')
};

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
});

const confirmationState = {
  resolve: null
};

async function loadDepartmentsOptions() {
  try {
    const params = new URLSearchParams({
      status: 'Ativo',
      per_page: 200,
      page: 1,
      sortBy: 'nome',
      sortDir: 'asc'
    });
    const response = await apiFetch(`/departamentos?${params.toString()}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      throw new Error('Falha ao carregar departamentos.');
    }
    const data = await response.json();
    const items = data.items ?? data.data ?? [];
    state.options.departamentos = items
      .map((item) => ({
        id: String(item.id_departamento ?? item.id ?? item.departamento_id ?? ''),
        nome: item.nome ?? ''
      }))
      .filter((item) => item.id && item.nome);
  } catch (error) {
    console.error(error);
    mensagem('alerta', 'Não foi possível carregar os departamentos.');
    state.options.departamentos = [];
  } finally {
    renderDepartmentFilters();
  }
}

async function loadSkillsOptions() {
  state.skillsLoaded = false;
  try {
    const params = new URLSearchParams({
      status: 'Ativo',
      per_page: 200,
      page: 1,
      sortBy: 'nome',
      sortDir: 'asc'
    });
    const response = await apiFetch(`/skills?${params.toString()}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      throw new Error('Falha ao carregar skills.');
    }
    const data = await response.json();
    const items = data.items ?? data.data ?? [];
    state.options.skills = items
      .map((item) => ({
        id: String(item.id ?? item.id_skill ?? ''),
        nome: item.nome ?? '',
        descricao: item.descricao ?? ''
      }))
      .filter((skill) => skill.id && skill.nome)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  } catch (error) {
    console.error(error);
    mensagem('alerta', 'Não foi possível carregar as skills.');
    state.options.skills = [];
  } finally {
    state.skillsLoaded = true;
    renderSkillSelect();
  }
}

function isConfirmationOpen() {
  return elements.confirmModal && !elements.confirmModal.hasAttribute('hidden');
}

function closeConfirmation(result) {
  if (elements.confirmModal) {
    elements.confirmModal.setAttribute('hidden', '');
  }
  if (confirmationState.resolve) {
    confirmationState.resolve(result);
    confirmationState.resolve = null;
  }
}

function requestConfirmation({
  title = 'Confirmação',
  message = 'Deseja continuar?',
  confirmLabel = 'Confirmar',
  variant = 'danger'
} = {}) {
  if (!elements.confirmModal) {
    return Promise.resolve(window.confirm(message));
  }

  if (confirmationState.resolve) {
    confirmationState.resolve(false);
    confirmationState.resolve = null;
  }

  elements.confirmTitle.textContent = title;
  elements.confirmMessage.textContent = message;

  const confirmBtn = elements.confirmConfirm;
  confirmBtn.textContent = confirmLabel;
  confirmBtn.classList.remove('btn-primary', 'btn-danger');
  confirmBtn.classList.add(variant === 'primary' ? 'btn-primary' : 'btn-danger');

  elements.confirmModal.removeAttribute('hidden');

  return new Promise((resolve) => {
    confirmationState.resolve = resolve;
  });
}

function setupConfirmationModal() {
  if (!elements.confirmModal) return;
  const closeBtn = elements.confirmModal.querySelector('[data-confirm-close]');
  closeBtn?.addEventListener('click', () => closeConfirmation(false));
  elements.confirmCancel?.addEventListener('click', () => closeConfirmation(false));
  elements.confirmConfirm?.addEventListener('click', () => closeConfirmation(true));
  elements.confirmModal.addEventListener('click', (event) => {
    if (event.target === elements.confirmModal || event.target.classList.contains('modal-backdrop')) {
      closeConfirmation(false);
    }
  });
}

function formatDate(value) {
  if (!value) return '-';
  try {
    return dateFormatter.format(new Date(value));
  } catch (error) {
    return value;
  }
}

function truncateText(value, maxLength = 80) {
  if (!value) return '';
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1)}…`;
}

function normalizeCargo(raw) {
  if (!raw) return null;
  const departamento = raw.departamento || raw.department || null;
  return {
    id: raw.id_cargo ?? raw.id ?? raw.cargo_id ?? null,
    nome: raw.nome ?? raw.name ?? '',
    descricao: raw.descricao ?? raw.description ?? '',
    departamentoId: raw.departamento_id ?? raw.departamentoId ?? departamento?.id_departamento ?? departamento?.id ?? null,
    departamentoNome: departamento?.nome ?? raw.departamento_nome ?? raw.department_name ?? raw.departamentoNome ?? '',
    modeloTrabalho: raw.modelo_trabalho ?? raw.modeloTrabalho ?? '',
    jornada: raw.jornada ?? '',
    regimeContratual: raw.regime_contratual ?? raw.regimeContratual ?? '',
    escolaridadeMinima: raw.escolaridade_minima ?? raw.escolaridadeMinima ?? '',
    tempoExperiencia: raw.tempo_experiencia_meses ?? raw.tempo_experiencia ?? raw.tempoExperiencia ?? null,
    requisitosMinimos: raw.requisitos_minimos ?? raw.requisitosMinimos ?? '',
    requisitosDesejaveis: raw.requisitos_desejaveis ?? raw.requisitosDesejaveis ?? '',
    objetivos: raw.objetivos ?? raw.objetivosDescricao ?? '',
    status: raw.status ?? 'Ativo',
    updatedAt: raw.updated_at ?? raw.updatedAt ?? null,
    createdAt: raw.created_at ?? raw.createdAt ?? null,
    skills: Array.isArray(raw.skills)
      ? raw.skills
        .map((skill) => ({
          id: skill.id ?? skill.id_cargo_skill ?? null,
          skillId: skill.skill_id ?? skill.skillId ?? skill.catalogo?.id_skill ?? skill.catalogo_id ?? null,
          nome: skill.skill_nome ?? skill.nome ?? skill.catalogo?.nome ?? '',
          descricao: skill.skill_descricao ?? skill.descricao ?? skill.catalogo?.descricao ?? '',
          nivelMinimo: skill.nivel_minimo ?? skill.nivelMinimo ?? null,
          observacao: skill.observacao ?? null
        }))
        .filter((skill) => skill.skillId)
      : []
  };
}

function resetForm() {
  elements.form.reset();
  elements.hiddenId.value = '';
  state.selectedSkills = [];
  renderSelectedSkills();
  renderSkillSelect();
  if (elements.skillSelect) {
    elements.skillSelect.value = '';
  }
  if (elements.objetivosText) {
    elements.objetivosText.value = '';
  }
  if (elements.formDelete) {
    elements.formDelete.setAttribute('hidden', '');
  }
}

function openModal(isEdit, cargo = null) {
  if (isEdit && cargo) {
    elements.modalTitle.textContent = 'Editar cargo';
    populateForm(cargo);
    if (elements.formDelete) {
      elements.formDelete.removeAttribute('hidden');
    }
  } else {
    elements.modalTitle.textContent = 'Novo cargo';
    resetForm();
  }
  elements.modal.removeAttribute('hidden');
  elements.nomeInput.focus();
}

function closeModal() {
  elements.modal.setAttribute('hidden', '');
  resetForm();
}

function populateForm(cargo) {
  const data = normalizeCargo(cargo);
  if (!data) return;
  elements.hiddenId.value = data.id ?? '';
  elements.nomeInput.value = data.nome ?? '';
  elements.descricaoInput.value = data.descricao ?? '';
  elements.departamentoSelect.value = data.departamentoId ? String(data.departamentoId) : '';
  state.pendingDepartamento = data.departamentoId
    ? { id: String(data.departamentoId), nome: data.departamentoNome || '' }
    : null;
  setSelectValue(elements.modeloFormSelect, data.modeloTrabalho ?? '');
  elements.jornadaInput.value = data.jornada ?? '';
  setSelectValue(elements.regimeSelect, data.regimeContratual ?? '');
  setSelectValue(elements.escolaridadeSelect, data.escolaridadeMinima ?? '');
  elements.experienciaInput.value = data.tempoExperiencia ?? '';
  elements.requisitosMinText.value = data.requisitosMinimos ?? '';
  elements.requisitosDesText.value = data.requisitosDesejaveis ?? '';
  if (elements.objetivosText) {
    elements.objetivosText.value = data.objetivos ?? '';
  }
  elements.statusFormSelect.value = data.status ?? 'Ativo';

  const seenSkills = new Set();
  state.selectedSkills = (data.skills || [])
    .map((skill) => {
      const resolvedId = skill.skillId ?? skill.id ?? null;
      return {
        skillId: resolvedId !== null && resolvedId !== undefined ? String(resolvedId) : null,
        nome: skill.nome || 'Skill',
        descricao: skill.descricao || ''
      };
    })
    .filter((skill) => {
      if (!skill.skillId) return false;
      if (seenSkills.has(skill.skillId)) return false;
      seenSkills.add(skill.skillId);
      return true;
    });
  renderSelectedSkills();
  renderSkillSelect();
}

function setSelectValue(selectEl, value) {
  if (!selectEl) return;
  selectEl.value = value ?? '';
}

function renderDepartmentFilters() {
  const currentFilter = elements.departmentSelect.value;
  const currentForm = elements.departamentoSelect.value;
  elements.departmentSelect.innerHTML = '<option value="">Todos</option>';
  elements.departamentoSelect.innerHTML = '<option value="">Selecione</option>';
  
  const list = [...state.options.departamentos];
  if (state.pendingDepartamento && !list.some((d) => String(d.id) === String(state.pendingDepartamento.id))) {
    list.push({ id: state.pendingDepartamento.id, nome: state.pendingDepartamento.nome || 'Departamento' });
  }
  list
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    .forEach((dept) => {
      const optFilter = document.createElement('option');
      optFilter.value = String(dept.id);
      optFilter.textContent = dept.nome;
      elements.departmentSelect.appendChild(optFilter);

      const optForm = optFilter.cloneNode(true);
      elements.departamentoSelect.appendChild(optForm);
    });
  if (currentFilter) elements.departmentSelect.value = currentFilter;
  if (currentForm) {
    elements.departamentoSelect.value = currentForm;
  } else if (state.pendingDepartamento?.id) {
    elements.departamentoSelect.value = String(state.pendingDepartamento.id);
  }
}

function renderSkillSelect() {
  const select = elements.skillSelect;
  const addBtn = elements.skillAddBtn;
  if (!select) return;

  select.innerHTML = '';

  if (!state.skillsLoaded) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Carregando skills...';
    select.appendChild(option);
    select.disabled = true;
    if (addBtn) addBtn.disabled = true;
    return;
  }

  if (!state.options.skills.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Nenhuma skill disponível';
    select.appendChild(option);
    select.disabled = true;
    if (addBtn) addBtn.disabled = true;
    return;
  }

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Selecione uma skill';
  select.appendChild(placeholder);

  const selectedIds = new Set(state.selectedSkills.map((skill) => String(skill.skillId)));

  state.options.skills.forEach((skill) => {
    const option = document.createElement('option');
    option.value = skill.id;
    option.textContent = skill.nome;
    option.disabled = selectedIds.has(String(skill.id));
    select.appendChild(option);
  });

  select.disabled = false;
  if (addBtn) addBtn.disabled = false;
  select.value = '';
}

function renderSelectedSkills() {
  if (!elements.skillList) return;
  elements.skillList.innerHTML = '';

  if (!state.selectedSkills.length) {
    const empty = document.createElement('p');
    empty.className = 'skills-empty';
    empty.textContent = 'Nenhuma skill adicionada até o momento.';
    elements.skillList.appendChild(empty);
    return;
  }

  const sorted = [...state.selectedSkills].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  sorted.forEach((skill) => {
    const row = document.createElement('div');
    row.className = 'role-skill-chip';
    row.dataset.skillId = skill.skillId;

    const info = document.createElement('div');
    info.className = 'role-skill-chip-info';

    const title = document.createElement('strong');
    title.textContent = skill.nome;
    info.appendChild(title);

    if (skill.descricao) {
      const desc = document.createElement('span');
      desc.textContent = skill.descricao;
      info.appendChild(desc);
    }

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'role-skill-chip-remove';
    removeBtn.dataset.removeSkill = skill.skillId;
    removeBtn.setAttribute('aria-label', `Remover skill ${skill.nome}`);
    removeBtn.textContent = 'x';

    row.appendChild(info);
    row.appendChild(removeBtn);

    elements.skillList.appendChild(row);
  });
}

function addSkillToSelection(skillId) {
  if (!skillId) {
    mensagem('alerta', 'Selecione uma skill para adicionar.');
    return;
  }

  const normalizedId = String(skillId);
  if (state.selectedSkills.some((skill) => String(skill.skillId) === normalizedId)) {
    mensagem('alerta', 'Esta skill já foi adicionada ao cargo.');
    return;
  }

  const catalogSkill = state.options.skills.find((skill) => String(skill.id) === normalizedId);
  if (!catalogSkill) {
    mensagem('alerta', 'Skill selecionada não encontrada no catálogo.');
    return;
  }

  state.selectedSkills = [
    ...state.selectedSkills,
    {
      skillId: normalizedId,
      nome: catalogSkill.nome,
      descricao: catalogSkill.descricao || ''
    }
  ];

  renderSelectedSkills();
  renderSkillSelect();
  if (elements.skillSelect) {
    elements.skillSelect.value = '';
  }
}

function removeSkillFromSelection(skillId) {
  if (!skillId) return;
  const normalizedId = String(skillId);
  const next = state.selectedSkills.filter((skill) => String(skill.skillId) !== normalizedId);
  if (next.length === state.selectedSkills.length) return;
  state.selectedSkills = next;
  renderSelectedSkills();
  renderSkillSelect();
}

function renderStatusChip(status) {
  const span = document.createElement('span');
  span.className = `status-chip ${status === 'Ativo' ? 'is-active' : 'is-inactive'}`;
  span.textContent = status || 'Ativo';
  return span;
}

function renderTable(items = []) {
  elements.tableBody.innerHTML = '';
  if (!items.length) {
    elements.emptyState.hidden = false;
    return;
  }
  elements.emptyState.hidden = true;

  items.map(normalizeCargo).filter(Boolean).forEach((cargo) => {
    const row = document.createElement('tr');
    row.dataset.id = cargo.id;
    const objetivosFull = cargo.objetivos ? String(cargo.objetivos) : '';
    const objetivosDisplay = objetivosFull ? truncateText(objetivosFull, 60) : '-';
    const objetivosTitle = objetivosFull ? objetivosFull.replace(/"/g, '&quot;') : '';
    row.innerHTML = `
      <td>
        <div class="table-cell-title">${cargo.nome || '-'}</div>
        
      </td>
      <td>${cargo.departamentoNome || '-'}</td>
      <td>${cargo.modeloTrabalho || '-'}</td>
      <td>${cargo.regimeContratual || '-'}</td>
      <td title="${objetivosTitle}">${objetivosDisplay}</td>
      <td></td>
      <td>${formatDate(cargo.updatedAt)}</td>
      <td>
        <div class="table-actions">
          <button type="button" class="table-action" data-action="view">Detalhes</button>
          <button type="button" class="table-action" data-action="edit">Editar</button>
          <button type="button" class="table-action" data-action="${cargo.status === 'Ativo' ? 'archive' : 'restore'}">
            ${cargo.status === 'Ativo' ? 'Inativar' : 'Reativar'}
          </button>
        </div>
      </td>
    `;
    row.children[5].appendChild(renderStatusChip(cargo.status));
    elements.tableBody.appendChild(row);
  });
}

function renderPagination() {
  const { page, total_pages: totalPages, total } = state.pagination;
  elements.paginationInfo.textContent = `Página ${page} de ${totalPages} • ${total} registros`;
  elements.prevPageBtn.disabled = page <= 1;
  elements.nextPageBtn.disabled = page >= totalPages;
}

async function loadRoles() {
  try {
    const params = new URLSearchParams({
      page: state.filters.page,
      per_page: state.filters.per_page,
      sortBy: 'nome',
      sortDir: 'asc'
    });
    if (state.filters.q) params.set('q', state.filters.q);
    if (state.filters.status) params.set('status', state.filters.status);
    if (state.filters.departamento_id) params.set('departamento_id', state.filters.departamento_id);
    if (state.filters.modelo_trabalho) params.set('modelo_trabalho', state.filters.modelo_trabalho);

    const response = await apiFetch(`/cargos?${params.toString()}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      throw new Error('Falha ao carregar cargos.');
    }
    const data = await response.json();
    const items = data.items ?? data.data ?? [];
    const total = data.total ?? data.meta?.total ?? items.length;
    const page = data.page ?? data.meta?.page ?? state.filters.page;
    const perPage = data.pageSize ?? data.meta?.pageSize ?? state.filters.per_page;
    state.pagination = {
      total,
      page,
      per_page: perPage,
      total_pages: total && perPage ? Math.max(1, Math.ceil(total / perPage)) : 1
    };
    renderTable(items);
    renderPagination();
  } catch (error) {
    console.error(error);
    mensagem('erro', 'Falha ao carregar os cargos.');
  }
}

function resetFilters() {
  state.filters = {
    ...state.filters,
    q: '',
    status: '',
    departamento_id: '',
    modelo_trabalho: '',
    page: 1
  };
  elements.searchInput.value = '';
  elements.statusSelect.value = '';
  elements.departmentSelect.value = '';
  elements.modeloSelect.value = '';
  loadRoles();
}

function collectFormData() {
  const payload = {
    nome: elements.nomeInput.value.trim(),
    descricao: elements.descricaoInput.value.trim() || null,
    departamento_id: elements.departamentoSelect.value ? Number(elements.departamentoSelect.value) : null,
    modelo_trabalho: elements.modeloFormSelect.value || null,
    jornada: elements.jornadaInput.value.trim() || null,
    regime_contratual: elements.regimeSelect.value || null,
    escolaridade_minima: elements.escolaridadeSelect.value || null,
    tempo_experiencia_meses: elements.experienciaInput.value ? Number(elements.experienciaInput.value) : null,
    requisitos_minimos: elements.requisitosMinText.value.trim() || null,
    requisitos_desejaveis: elements.requisitosDesText.value.trim() || null,
    objetivos: elements.objetivosText.value.trim() || null,
    status: elements.statusFormSelect.value,
    skills: state.selectedSkills
      .map((skill) => ({ skill_id: Number(skill.skillId) }))
      .filter((skill) => !Number.isNaN(skill.skill_id) && skill.skill_id > 0)
  };
  const pendingSkill = elements.skillSelect?.value;
  if (pendingSkill && !state.selectedSkills.some((skill) => String(skill.skillId) === String(pendingSkill))) {
    throw new Error('Clique em "Adicionar skill" para incluir a skill selecionada.');
  }
  if (!payload.nome) {
    throw new Error('O nome do cargo é obrigatório.');
  }
  return payload;
}


async function submitForm(event) {
  event.preventDefault();
  try {
    const payload = collectFormData();
    const id = elements.hiddenId.value;
    const method = id ? 'PUT' : 'POST';
    const url = id ? `/cargos/${id}` : '/cargos';
    const response = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (response.status === 400) {
      const body = await response.json().catch(() => ({}));
      const errors = body.errors ?? {};
      const firstError = Object.values(errors)[0];
      mensagem('alerta', Array.isArray(firstError) ? firstError[0] : firstError || DEFAULT_ERROR_MESSAGE);
      return;
    }
    if (!response.ok) {
      throw new Error('Falha ao salvar cargo.');
    }
    const body = await response.json().catch(() => ({}));
    const cargoData = body.data ?? body.cargo ?? body;
    const cargoId = cargoData?.id_cargo ?? cargoData?.id ?? id;
    mensagem('sucesso', id ? 'Cargo atualizado com sucesso.' : 'Cargo criado com sucesso.');
    closeModal();
    await loadRoles();
  } catch (error) {
    mensagem('erro', error.message || DEFAULT_ERROR_MESSAGE);
  }
}

async function fetchRole(id) {
  try {
    const cargoRes = await apiFetch(`/cargos/${id}`);
    if (await handleAuthError(cargoRes, { fallbackMessage: PERMISSION_MESSAGE })) return null;
    if (cargoRes.status === 404) {
      mensagem('alerta', 'Cargo não encontrado.');
      return null;
    }
    if (!cargoRes.ok) {
      throw new Error('Falha ao carregar cargo.');
    }
    const cargoData = await cargoRes.json();
    return normalizeCargo(cargoData.data ?? cargoData.cargo ?? cargoData);
  } catch (error) {
    mensagem('erro', error.message || DEFAULT_ERROR_MESSAGE);
    return null;
  }
}

async function archiveRole(id) {
  try {
    const response = await apiFetch(`/cargos/${id}`, { method: 'DELETE' });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    if (!response.ok) {
      throw new Error('Falha ao inativar cargo.');
    }
    mensagem('sucesso', 'Cargo inativado.');
    await loadRoles();
    return true;
  } catch (error) {
    mensagem('erro', error.message || DEFAULT_ERROR_MESSAGE);
    return false;
  }
}

async function restoreRole(id) {
  try {
    const response = await apiFetch(`/cargos/${id}/restaurar`, { method: 'PATCH' });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    if (!response.ok) {
      throw new Error('Falha ao reativar cargo.');
    }
    mensagem('sucesso', 'Cargo reativado.');
    await loadRoles();
    return true;
  } catch (error) {
    mensagem('erro', error.message || DEFAULT_ERROR_MESSAGE);
    return false;
  }
}

async function deleteRole(id) {
  try {
    const response = await apiFetch(`/cargos/${id}/excluir`, { method: 'DELETE' });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      const detail = body.detail || body.message || DEFAULT_ERROR_MESSAGE;
      throw new Error(detail);
    }
    mensagem('sucesso', 'Cargo excluído.');
    await loadRoles();
    return true;
  } catch (error) {
    mensagem('erro', error.message || DEFAULT_ERROR_MESSAGE);
    return false;
  }
}

function renderDetail(cargo) {
  const buildGrid = (entries = []) => `
    <dl class="detail-grid">
      ${entries.map((entry) => `
        <div>
          <dt>${entry.label}</dt>
          <dd>${entry.value ?? '-'}</dd>
        </div>
      `).join('')}
    </dl>
  `;

  state.currentDetail = { cargo };
  elements.detailName.textContent = cargo.nome || 'Cargo';
  const statusBadge = `<span class="badge">${cargo.status}</span>`;
  const overviewSection = `
    <section class="detail-section">
      <h3>Informações gerais</h3>
      ${buildGrid([
        { label: 'Status', value: statusBadge },
        { label: 'Departamento', value: cargo.departamentoNome || '-' },
        { label: 'Modelo de trabalho', value: cargo.modeloTrabalho || '-' },
        { label: 'Regime contratual', value: cargo.regimeContratual || '-' }
      ])}
    </section>
  `;

  const detalhesSection = `
    <section class="detail-section">
      <h3>Detalhes do cargo</h3>
      ${buildGrid([
        { label: 'Descrição', value: cargo.descricao || '-' },
        { label: 'Jornada', value: cargo.jornada || '-' },
        { label: 'Escolaridade mínima', value: cargo.escolaridadeMinima || '-' },
        { label: 'Experiência', value: cargo.tempoExperiencia ? `${cargo.tempoExperiencia} meses` : '-' }
      ])}
    </section>
  `;

  const requisitosSection = `
    <section class="detail-section">
      <h3>Requisitos</h3>
      ${buildGrid([
        { label: 'Mínimos', value: cargo.requisitosMinimos || '-' },
        { label: 'Desejáveis', value: cargo.requisitosDesejaveis || '-' }
      ])}
    </section>
  `;

  const skillsSection = (() => {
    if (!Array.isArray(cargo.skills) || !cargo.skills.length) {
      return `
        <section class="detail-section">
          <h3>Skills mínimas</h3>
          <p class="detail-empty">Nenhuma skill vinculada.</p>
        </section>
      `;
    }
    const items = cargo.skills
      .map((skill) => `
        <li>
          <span class="detail-skill-name">${skill.nome || 'Skill'}</span>
          ${skill.descricao ? `<span class="detail-skill-description">${skill.descricao}</span>` : ''}
        </li>
      `)
      .join('');
    return `
      <section class="detail-section">
        <h3>Skills mínimas</h3>
        <ul class="detail-skills">${items}</ul>
      </section>
    `;
  })();

  const auditoriaSection = `
    <section class="detail-section">
      <h3>Auditoria</h3>
      ${buildGrid([
        { label: 'Criado em', value: formatDate(cargo.createdAt) },
        { label: 'Atualizado em', value: formatDate(cargo.updatedAt) }
      ])}
    </section>
  `;

  elements.detailBody.innerHTML = overviewSection + detalhesSection + requisitosSection + skillsSection + auditoriaSection;
  updateDetailActions(cargo.status);
  elements.detailDrawer.removeAttribute('hidden');
}

function updateDetailActions(status) {
  if (status === 'Ativo') {
    elements.detailToggleStatus.textContent = 'Inativar';
    elements.detailToggleStatus.dataset.action = 'archive';
  } else {
    elements.detailToggleStatus.textContent = 'Reativar';
    elements.detailToggleStatus.dataset.action = 'restore';
  }
}

async function handleTableAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const row = button.closest('tr');
  const id = row?.dataset.id;
  if (!id) return;
  const action = button.dataset.action;

  if (action === 'edit') {
    if (elements.detailDrawer) {
      elements.detailDrawer.setAttribute('hidden', '');
      state.currentDetail = null;
    }
    const cargo = await fetchRole(id);
    if (cargo) {
      openModal(true, cargo);
    }
    return;
  }

  if (action === 'view') {
    const cargo = await fetchRole(id);
    if (cargo) {
      renderDetail(cargo);
    }
    return;
  }

  if (action === 'archive') {
    const confirmed = await requestConfirmation({
      title: 'Inativar cargo',
      message: 'Confirma inativar este cargo? Ele não poderá ser utilizado até ser reativado.',
      confirmLabel: 'Inativar',
      variant: 'danger'
    });
    if (!confirmed) return;
    await archiveRole(id);
    return;
  }

  if (action === 'restore') {
    await restoreRole(id);
  }
}

async function handleDetailAction(event) {
  const action = event.target.dataset.action;
  if (!state.currentDetail?.cargo?.id) return;
  const id = state.currentDetail.cargo.id;
  if (action === 'archive') {
    const confirmed = await requestConfirmation({
      title: 'Inativar cargo',
      message: 'Confirma inativar este cargo? Ele não poderá ser utilizado até ser reativado.',
      confirmLabel: 'Inativar',
      variant: 'danger'
    });
    if (!confirmed) return;
    const success = await archiveRole(id);
    if (success) {
      const cargo = await fetchRole(id);
      if (cargo) {
        renderDetail(cargo);
      } else {
        elements.detailDrawer.setAttribute('hidden', '');
      }
    }
    return;
  }
  if (action === 'restore') {
    const success = await restoreRole(id);
    if (success) {
      const cargo = await fetchRole(id);
      if (cargo) {
        renderDetail(cargo);
      } else {
        elements.detailDrawer.setAttribute('hidden', '');
      }
    }
  }
}

function setupEvents() {
  elements.searchInput.addEventListener('input', (event) => {
    state.filters.q = event.target.value.trim();
    state.filters.page = 1;
    loadRoles();
  });

  elements.statusSelect.addEventListener('change', (event) => {
    state.filters.status = event.target.value;
    state.filters.page = 1;
    loadRoles();
  });

  elements.departmentSelect.addEventListener('change', (event) => {
    state.filters.departamento_id = event.target.value;
    state.filters.page = 1;
    loadRoles();
  });

  elements.modeloSelect.addEventListener('change', (event) => {
    state.filters.modelo_trabalho = event.target.value;
    state.filters.page = 1;
    loadRoles();
  });

  elements.clearFiltersBtn.addEventListener('click', resetFilters);

  elements.newRoleBtn.addEventListener('click', () => {
    openModal(false, null);
  });

  elements.modalClose.addEventListener('click', closeModal);
  elements.formCancel.addEventListener('click', closeModal);
  elements.skillAddBtn?.addEventListener('click', () => {
    addSkillToSelection(elements.skillSelect?.value || '');
  });
  elements.skillList?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-skill]');
    if (!button) return;
    removeSkillFromSelection(button.dataset.removeSkill);
  });
  elements.formDelete?.addEventListener('click', async () => {
    const id = elements.hiddenId.value;
    if (!id) return;
    const confirmed = await requestConfirmation({
      title: 'Excluir cargo',
      message: 'Confirma excluir definitivamente este cargo? Esta ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      variant: 'danger'
    });
    if (!confirmed) return;
    const success = await deleteRole(id);
    if (success) {
      closeModal();
      if (elements.detailDrawer) {
        elements.detailDrawer.setAttribute('hidden', '');
      }
      state.currentDetail = null;
    }
  });
  elements.form.addEventListener('submit', submitForm);

  elements.tableBody.addEventListener('click', handleTableAction);

  elements.prevPageBtn.addEventListener('click', () => {
    if (state.pagination.page <= 1) return;
    state.filters.page = state.pagination.page - 1;
    loadRoles();
  });

  elements.nextPageBtn.addEventListener('click', () => {
    if (state.pagination.page >= state.pagination.total_pages) return;
    state.filters.page = state.pagination.page + 1;
    loadRoles();
  });

  elements.detailClose.addEventListener('click', () => {
    elements.detailDrawer.setAttribute('hidden', '');
    state.currentDetail = null;
  });

  elements.detailEdit.addEventListener('click', async () => {
    if (!state.currentDetail?.cargo?.id) return;
    elements.detailDrawer.setAttribute('hidden', '');
    const cargo = await fetchRole(state.currentDetail.cargo.id);
    if (cargo) {
      openModal(true, cargo);
    }
  });

  elements.detailToggleStatus.addEventListener('click', handleDetailAction);
  elements.detailDelete?.addEventListener('click', async () => {
    if (!state.currentDetail?.cargo?.id && !state.currentDetail?.id) return;
    const id = state.currentDetail?.cargo?.id ?? state.currentDetail?.id;
    if (!id) return;
    const confirmed = await requestConfirmation({
      title: 'Excluir cargo',
      message: 'Confirma excluir definitivamente este cargo? Esta ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      variant: 'danger'
    });
    if (!confirmed) return;
    const success = await deleteRole(id);
    if (success) {
      elements.detailDrawer.setAttribute('hidden', '');
      state.currentDetail = null;
    }
  });

  elements.detailDrawer.addEventListener('click', (event) => {
    if (event.target === elements.detailDrawer || event.target.classList.contains('modal-backdrop')) {
      elements.detailDrawer.setAttribute('hidden', '');
      state.currentDetail = null;
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (isConfirmationOpen()) {
      closeConfirmation(false);
      return;
    }
    if (elements.detailDrawer && !elements.detailDrawer.hasAttribute('hidden')) {
      elements.detailDrawer.setAttribute('hidden', '');
      state.currentDetail = null;
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  renderSelectedSkills();
  renderSkillSelect();
  await Promise.all([loadDepartmentsOptions(), loadSkillsOptions()]);
  await loadRoles();
  setupConfirmationModal();
  setupEvents();
});
