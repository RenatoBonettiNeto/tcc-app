import { apiFetch } from './api/apiFetch.js';
import { mensagem, handleAuthError } from './padrao.js';

const PERMISSION_MESSAGE = 'Você não tem permissão para acessar este módulo.';
const DEFAULT_ERROR_MESSAGE = 'Não foi possível concluir a operação. Tente novamente.';

const state = {
  filters: {
    q: '',
    status: '',
    view: 'list',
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
    gestores: []
  },
  tree: [],
  currentDetail: null
};

const elements = {
  searchInput: document.getElementById('filter-search'),
  statusSelect: document.getElementById('filter-status'),
  viewSelect: document.getElementById('filter-tree-view'),
  clearFiltersBtn: document.getElementById('btn-clear-filters'),
  newDepartmentBtn: document.getElementById('btn-new-department'),
  tableSection: document.getElementById('departments-table-section'),
  treeSection: document.getElementById('departments-tree-section'),
  tableBody: document.getElementById('departments-table-body'),
  emptyState: document.getElementById('departments-empty-state'),
  paginationInfo: document.getElementById('pagination-info'),
  prevPageBtn: document.getElementById('btn-prev-page'),
  nextPageBtn: document.getElementById('btn-next-page'),
  treeContainer: document.getElementById('departments-tree'),
  modal: document.getElementById('department-modal'),
  modalClose: document.getElementById('department-modal-close'),
  modalTitle: document.getElementById('department-modal-title'),
  form: document.getElementById('department-form'),
  formCancel: document.getElementById('department-form-cancel'),
  formDelete: document.getElementById('department-form-delete'),
  hiddenId: document.getElementById('department-id'),
  nomeInput: document.getElementById('input-nome'),
  siglaInput: document.getElementById('input-sigla'),
  parentSelect: document.getElementById('select-parent'),
  gestorSelect: document.getElementById('select-gestor'),
  emailInput: document.getElementById('input-email'),
  localizacaoInput: document.getElementById('input-localizacao'),
  statusSelectForm: document.getElementById('select-status'),
  missaoInput: document.getElementById('input-missao'),
  objetivosInput: document.getElementById('input-objetivos'),
  detailDrawer: document.getElementById('department-detail-modal'),
  detailClose: document.getElementById('detail-close'),
  detailName: document.getElementById('detail-name'),
  detailBody: document.getElementById('detail-body'),
  detailEdit: document.getElementById('detail-edit'),
  detailToggleStatus: document.getElementById('detail-toggle-status'),
  detailDelete: document.getElementById('detail-delete'),
  confirmModal: document.getElementById('department-confirm-modal'),
  confirmTitle: document.getElementById('department-confirm-title'),
  confirmMessage: document.getElementById('department-confirm-message'),
  confirmCancel: document.getElementById('department-confirm-cancel'),
  confirmConfirm: document.getElementById('department-confirm-confirm')
};

const treeTemplate = document.getElementById('tree-node-template');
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

function normalizeDepartment(raw) {
  if (!raw) return null;
  const manager = raw.gestor || raw.manager || null;
  const parent = raw.parent || raw.departamento_pai || null;
  const funcionarios = raw.funcionarios || raw.funcionarios_preview || raw.employees || [];
  return {
    id: raw.id_departamento ?? raw.id ?? raw.departamento_id ?? null,
    nome: raw.nome ?? '',
    sigla: raw.sigla ?? '',
    status: raw.status ?? 'Ativo',
    gestorId: raw.gestor_id ?? manager?.id_funcionario ?? manager?.id ?? null,
    gestorNome: raw.gestor_nome ?? manager?.nome ?? manager?.name ?? '',
    email: raw.email_setorial ?? raw.email ?? null,
    localizacao: raw.localizacao ?? '',
    missao: raw.missao ?? '',
    objetivos: raw.objetivos ?? '',
    parentId: raw.parent_departamento_id ?? parent?.id_departamento ?? parent?.id ?? null,
    parentNome: parent?.nome ?? raw.parent_nome ?? '',
    updatedAt: raw.updated_at ?? raw.updatedAt ?? null,
    createdAt: raw.created_at ?? raw.createdAt ?? null,
    deletedAt: raw.deleted_at ?? null,
    funcionariosCount: raw.funcionarios_count ?? raw.funcionariosCount ?? raw.total_funcionarios ?? 0,
    funcionariosPreview: Array.isArray(funcionarios) ? funcionarios : [],
    children: raw.children ?? raw.subdepartamentos ?? [],
    raw
  };
}

function resetForm() {
  elements.form.reset();
  elements.hiddenId.value = '';
  if (elements.formDelete) {
    elements.formDelete.setAttribute('hidden', '');
  }
}

function closeModal() {
  elements.modal.setAttribute('hidden', '');
  resetForm();
}

function openModal(isEdit, department = null) {
  if (isEdit && department) {
    elements.modalTitle.textContent = 'Editar departamento';
    populateForm(department);
    if (elements.formDelete) {
      elements.formDelete.removeAttribute('hidden');
    }
  } else {
    elements.modalTitle.textContent = 'Novo departamento';
    resetForm();
    renderParentOptions();
  }
  elements.modal.removeAttribute('hidden');
  elements.nomeInput.focus();
}

function populateForm(department) {
  const dept = normalizeDepartment(department);
  if (!dept) return;
  elements.hiddenId.value = dept.id ?? '';
  elements.nomeInput.value = dept.nome ?? '';
  elements.siglaInput.value = dept.sigla ?? '';
  elements.emailInput.value = dept.email ?? '';
  elements.localizacaoInput.value = dept.localizacao ?? '';
  elements.statusSelectForm.value = dept.status ?? 'Ativo';
  elements.missaoInput.value = dept.missao ?? '';
  elements.objetivosInput.value = dept.objetivos ?? '';
  renderParentOptions(collectDescendantIds(dept.id));
  elements.parentSelect.value = dept.parentId ?? '';
  renderGestorOptions();
  elements.gestorSelect.value = dept.gestorId ?? '';
}

function collectDescendantIds(rootId) {
  if (!rootId || !state.tree.length) return [];
  const ids = new Set();
  function walk(nodes) {
    nodes.forEach((node) => {
      const normalized = normalizeDepartment(node);
      if (!normalized) return;
      if (String(normalized.id) === String(rootId)) {
        gather(node.children ?? []);
      } else {
        walk(node.children ?? node.subdepartamentos ?? []);
      }
    });
  }
  function gather(children) {
    children.forEach((child) => {
      const childNormalized = normalizeDepartment(child);
      if (!childNormalized) return;
      ids.add(String(childNormalized.id));
      gather(child.children ?? child.subdepartamentos ?? []);
    });
  }
  walk(state.tree);
  return Array.from(ids);
}

async function loadGestorOptions() {
  try {
    const params = new URLSearchParams({
      status: 'Ativo',
      per_page: 100,
      page: 1,
      sortBy: 'nome',
      sortDir: 'asc'
    });
    const response = await apiFetch(`/funcionarios?${params.toString()}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      throw new Error('Falha ao carregar lista de gestores.');
    }
    const data = await response.json();
    const items = data.items ?? data.data ?? [];
    state.options.gestores = items.map((item) => ({
      id: item.id_funcionario ?? item.id ?? null,
      nome: item.nome ?? item.nome_completo ?? 'Funcionário sem nome',
      cargo: item.cargo?.nome ?? item.cargo_nome ?? ''
    })).filter((item) => item.id);
    renderGestorOptions();
  } catch (error) {
    console.error(error);
    mensagem('alerta', 'Não foi possível carregar a lista de gestores.');
  }
}

async function loadParentOptions() {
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
    state.options.departamentos = items.map(normalizeDepartment).filter(Boolean);
    renderParentOptions();
  } catch (error) {
    console.error(error);
    mensagem('alerta', 'Não foi possível carregar os departamentos.');
  }
}

function renderGestorOptions() {
  const current = elements.gestorSelect.value;
  elements.gestorSelect.innerHTML = '<option value="">Selecione</option>';
  state.options.gestores
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    .forEach((gestor) => {
      const option = document.createElement('option');
      option.value = gestor.id;
      option.textContent = gestor.cargo ? `${gestor.nome} • ${gestor.cargo}` : gestor.nome;
      elements.gestorSelect.appendChild(option);
    });
  if (current) {
    elements.gestorSelect.value = current;
  }
}

function renderParentOptions(disabledIds = []) {
  const currentValue = elements.parentSelect.value;
  elements.parentSelect.innerHTML = '<option value="">Sem vínculo</option>';
  state.options.departamentos
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    .forEach((dept) => {
      const option = document.createElement('option');
      option.value = dept.id;
      option.textContent = dept.sigla ? `${dept.nome} (${dept.sigla})` : dept.nome;
      if (disabledIds.includes(String(dept.id))) {
        option.disabled = true;
      }
      elements.parentSelect.appendChild(option);
    });
  if (currentValue && !disabledIds.includes(currentValue)) {
    elements.parentSelect.value = currentValue;
  }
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
  items.map(normalizeDepartment).filter(Boolean).forEach((dept) => {
    const row = document.createElement('tr');
    row.dataset.id = dept.id;
    row.innerHTML = `
      <td>
        <div class="table-cell-title">${dept.nome || '-'}</div>
        ${dept.parentNome ? `<small class="table-cell-sub">${dept.parentNome}</small>` : ''}
      </td>
      <td>${dept.sigla || '-'}</td>
      <td>${dept.gestorNome || '-'}</td>
      <td>${dept.email || '-'}</td>
      <td></td>
      <td>${formatDate(dept.updatedAt)}</td>
      <td>
        <div class="table-actions">
          <button type="button" class="table-action" data-action="view">Detalhes</button>
          <button type="button" class="table-action" data-action="edit">Editar</button>
          <button type="button" class="table-action" data-action="${dept.status === 'Ativo' ? 'archive' : 'restore'}">
            ${dept.status === 'Ativo' ? 'Inativar' : 'Reativar'}
          </button>
        </div>
      </td>
    `;
    const statusCell = row.children[4];
    statusCell.appendChild(renderStatusChip(dept.status));
    elements.tableBody.appendChild(row);
  });
}

function renderPagination() {
  const { page, total_pages: totalPages, total, per_page: perPage } = state.pagination;
  elements.paginationInfo.textContent = `Página ${page} de ${totalPages} • ${total} registros`;
  elements.prevPageBtn.disabled = page <= 1;
  elements.nextPageBtn.disabled = page >= totalPages;
  elements.prevPageBtn.dataset.disabled = elements.prevPageBtn.disabled;
  elements.nextPageBtn.dataset.disabled = elements.nextPageBtn.disabled;
  elements.prevPageBtn.dataset.page = page - 1;
  elements.nextPageBtn.dataset.page = page + 1;
  elements.prevPageBtn.dataset.perPage = perPage;
  elements.nextPageBtn.dataset.perPage = perPage;
}

async function loadDepartments() {
  try {
    const params = new URLSearchParams({
      page: state.filters.page,
      per_page: state.filters.per_page,
      sortBy: 'nome',
      sortDir: 'asc'
    });
    if (state.filters.q) params.set('q', state.filters.q);
    if (state.filters.status) params.set('status', state.filters.status);
    const response = await apiFetch(`/departamentos?${params.toString()}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      throw new Error('Falha ao carregar departamentos.');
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
    mensagem('erro', 'Falha ao carregar os departamentos.');
  }
}

async function loadTree(force = false) {
  if (!force && state.filters.view !== 'tree') return;
  try {
    const params = new URLSearchParams();
    params.set('tree', 'true');
    if (state.filters.status) params.set('status', state.filters.status);
    const response = await apiFetch(`/departamentos?${params.toString()}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      throw new Error('Falha ao carregar hierarquia.');
    }
    const data = await response.json();
    const nodes = data.items ?? data.tree ?? data.data ?? [];
    state.tree = nodes;
    renderTree(nodes);
  } catch (error) {
    console.error(error);
    mensagem('alerta', 'Não foi possível carregar a árvore de departamentos.');
  }
}

function createTreeNode(node) {
  const dept = normalizeDepartment(node);
  if (!dept || !treeTemplate) return null;
  const fragment = treeTemplate.content.cloneNode(true);
  const details = fragment.querySelector('.tree-node');
  const summary = fragment.querySelector('.tree-node-summary');
  const nameEl = summary.querySelector('.tree-node-name');
  const metaEl = summary.querySelector('.tree-node-meta');
  const actionBtn = summary.querySelector('.tree-node-action');
  const childrenContainer = fragment.querySelector('.tree-children');

  nameEl.textContent = dept.nome || 'Departamento';
  const metaParts = [];
  if (dept.sigla) metaParts.push(dept.sigla);
  if (dept.gestorNome) metaParts.push(`Gestor: ${dept.gestorNome}`);
  metaParts.push(dept.status === 'Ativo' ? 'Ativo' : 'Inativo');
  metaEl.textContent = metaParts.join(' • ');
  actionBtn.dataset.id = dept.id;

  const children = node.children ?? node.subdepartamentos ?? [];
  if (children.length) {
    children.forEach((child) => {
      const childNode = createTreeNode(child);
      if (childNode) childrenContainer.appendChild(childNode);
    });
  } else {
    details.removeAttribute('open');
  }

  return fragment;
}

function renderTree(nodes = []) {
  elements.treeContainer.innerHTML = '';
  if (!nodes.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Nenhum departamento encontrado para exibir.';
    elements.treeContainer.appendChild(empty);
    return;
  }
  nodes.forEach((node) => {
    const treeNode = createTreeNode(node);
    if (treeNode) {
      elements.treeContainer.appendChild(treeNode);
    }
  });
}

function switchView(view) {
  state.filters.view = view;
  if (view === 'tree') {
    elements.tableSection.hidden = true;
    elements.treeSection.hidden = false;
    loadTree(true);
  } else {
    elements.tableSection.hidden = false;
    elements.treeSection.hidden = true;
  }
}

function resetFilters() {
  state.filters = {
    ...state.filters,
    q: '',
    status: '',
    page: 1,
    view: 'list'
  };
  elements.searchInput.value = '';
  elements.statusSelect.value = '';
  elements.viewSelect.value = 'list';
  switchView('list');
  loadDepartments();
}

function collectFormData() {
  const payload = {
    nome: elements.nomeInput.value.trim(),
    sigla: elements.siglaInput.value.trim() || null,
    gestor_id: elements.gestorSelect.value ? Number(elements.gestorSelect.value) : null,
    parent_departamento_id: elements.parentSelect.value ? Number(elements.parentSelect.value) : null,
    email_setorial: elements.emailInput.value.trim() || null,
    localizacao: elements.localizacaoInput.value.trim() || null,
    missao: elements.missaoInput.value.trim() || null,
    objetivos: elements.objetivosInput.value.trim() || null,
    status: elements.statusSelectForm.value
  };
  if (!payload.nome) {
    throw new Error('O nome do departamento é obrigatório.');
  }
  return payload;
}

async function submitForm(event) {
  event.preventDefault();
  try {
    const payload = collectFormData();
    const id = elements.hiddenId.value;
    const method = id ? 'PUT' : 'POST';
    const url = id ? `/departamentos/${id}` : '/departamentos';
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
      throw new Error('Falha ao salvar departamento.');
    }
    mensagem('sucesso', id ? 'Departamento atualizado com sucesso.' : 'Departamento criado com sucesso.');
    closeModal();
    await Promise.all([loadDepartments(), loadParentOptions(), loadTree(true)]);
  } catch (error) {
    mensagem('erro', error.message || DEFAULT_ERROR_MESSAGE);
  }
}

async function fetchDepartment(id) {
  try {
    const response = await apiFetch(`/departamentos/${id}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return null;
    if (response.status === 404) {
      mensagem('alerta', 'Departamento não encontrado.');
      return null;
    }
    if (!response.ok) {
      throw new Error('Não foi possível carregar o departamento selecionado.');
    }
    const data = await response.json();
    return normalizeDepartment(data.data ?? data.departamento ?? data);
  } catch (error) {
    mensagem('erro', error.message || DEFAULT_ERROR_MESSAGE);
    return null;
  }
}

async function archiveDepartment(id) {
  try {
    const response = await apiFetch(`/departamentos/${id}`, { method: 'DELETE' });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    if (!response.ok) {
      throw new Error('Falha ao inativar departamento.');
    }
    mensagem('sucesso', 'Departamento inativado.');
    await Promise.all([loadDepartments(), loadParentOptions(), loadTree(true)]);
    return true;
  } catch (error) {
    mensagem('erro', error.message || DEFAULT_ERROR_MESSAGE);
    return false;
  }
}

async function restoreDepartment(id) {
  try {
    const response = await apiFetch(`/departamentos/${id}/restaurar`, { method: 'PATCH' });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    if (!response.ok) {
      throw new Error('Falha ao reativar departamento.');
    }
    mensagem('sucesso', 'Departamento reativado.');
    await Promise.all([loadDepartments(), loadParentOptions(), loadTree(true)]);
    return true;
  } catch (error) {
    mensagem('erro', error.message || DEFAULT_ERROR_MESSAGE);
    return false;
  }
}

async function deleteDepartment(id) {
  try {
    const response = await apiFetch(`/departamentos/${id}/excluir`, { method: 'DELETE' });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      const detail = body.detail || body.message || DEFAULT_ERROR_MESSAGE;
      throw new Error(detail);
    }
    mensagem('sucesso', 'Departamento excluído.');
    await Promise.all([loadDepartments(), loadParentOptions(), loadTree(true)]);
    return true;
  } catch (error) {
    mensagem('erro', error.message || DEFAULT_ERROR_MESSAGE);
    return false;
  }
}

function buildDetailGrid(entries = []) {
  if (!Array.isArray(entries) || !entries.length) return '';
  return `
    <dl class="detail-grid">
      ${entries.map((entry) => `
        <div>
          <dt>${entry.label}</dt>
          <dd>${entry.value ?? '-'}</dd>
        </div>
      `).join('')}
    </dl>
  `;
}

function renderDetail(dept) {
  if (!dept) return;
  state.currentDetail = dept;
  elements.detailName.textContent = dept.nome || 'Departamento';
  const gestao = dept.gestorNome ? `${dept.gestorNome}` : 'Sem gestor definido';
  const statusBadge = `<span class="badge">${dept.status}</span>`;
  const parentInfo = dept.parentNome || 'Sem vínculo';
  const infoSection = `
    <section class="detail-section">
      <h3>Informações gerais</h3>
      ${buildDetailGrid([
        { label: 'Status', value: statusBadge },
        { label: 'Sigla', value: dept.sigla || '-' },
        { label: 'Departamento pai', value: parentInfo },
        { label: 'Gestor responsável', value: gestao }
      ])}
    </section>
  `;
  const contatoSection = `
    <section class="detail-section">
      <h3>Contato e localização</h3>
      ${buildDetailGrid([
        { label: 'E-mail setorial', value: dept.email || '-' },
        { label: 'Localização', value: dept.localizacao || '-' }
      ])}
    </section>
  `;
  const estrategiaSection = `
    <section class="detail-section">
      <h3>Direcionadores</h3>
      ${buildDetailGrid([
        { label: 'Missão', value: dept.missao || '-' },
        { label: 'Objetivos', value: dept.objetivos || '-' }
      ])}
    </section>
  `;

  const funcionariosPreview = Array.isArray(dept.funcionariosPreview) ? dept.funcionariosPreview : [];
  const totalFuncionarios = dept.funcionariosCount ?? funcionariosPreview.length;
  const funcionariosSection = `
    <section class="detail-section">
      <h3>Funcionários vinculados</h3>
      <div class="detail-item"><span>Total</span>${totalFuncionarios}</div>
      ${
        funcionariosPreview.length
          ? `<ul class="employees-list">${funcionariosPreview.slice(0, 5).map((func) => {
            const nome = func?.nome || func?.nome_completo || func?.nomeCompleto || func;
            return `<li>${nome}</li>`;
          }).join('')}</ul>`
          : '<p class="detail-item">Nenhum funcionário listado.</p>'
      }
    </section>
  `;

  const auditoriaSection = `
    <section class="detail-section">
      <h3>Auditoria</h3>
      ${buildDetailGrid([
        { label: 'Criado em', value: formatDate(dept.createdAt) },
        { label: 'Atualizado em', value: formatDate(dept.updatedAt) }
      ])}
    </section>
  `;

  elements.detailBody.innerHTML = infoSection + contatoSection + estrategiaSection + funcionariosSection + auditoriaSection;
  updateDetailActions(dept.status);
  elements.detailDrawer.removeAttribute('hidden');
}

function updateDetailActions(status) {
  if (!elements.detailToggleStatus) return;
  if (status === 'Ativo') {
    elements.detailToggleStatus.textContent = 'Inativar';
    elements.detailToggleStatus.dataset.action = 'archive';
  } else {
    elements.detailToggleStatus.textContent = 'Reativar';
    elements.detailToggleStatus.dataset.action = 'restore';
  }
}

async function handleTableAction(event) {
  const actionBtn = event.target.closest('button[data-action]');
  if (!actionBtn) return;
  const row = actionBtn.closest('tr');
  const id = row?.dataset.id;
  if (!id) return;
  const action = actionBtn.dataset.action;

  if (action === 'edit') {
    if (elements.detailDrawer) {
      elements.detailDrawer.setAttribute('hidden', '');
      state.currentDetail = null;
    }
    const department = await fetchDepartment(id);
    if (department) {
      openModal(true, department.raw ?? department);
    }
    return;
  }

  if (action === 'view') {
    const department = await fetchDepartment(id);
    if (department) {
      renderDetail(department);
    }
    return;
  }

  if (action === 'archive') {
    const confirmed = await requestConfirmation({
      title: 'Inativar departamento',
      message: 'Confirma inativar este departamento? Ele não poderá ser utilizado até ser reativado.',
      confirmLabel: 'Inativar',
      variant: 'danger'
    });
    if (!confirmed) return;
    await archiveDepartment(id);
    return;
  }

  if (action === 'restore') {
    await restoreDepartment(id);
  }
}

async function handleTreeAction(event) {
  const button = event.target.closest('button[data-action="view"]');
  if (!button) return;
  const id = button.dataset.id;
  if (!id) return;
  const department = await fetchDepartment(id);
  if (department) {
    renderDetail(department);
  }
}

async function handleDetailAction(event) {
  if (!state.currentDetail) return;
  const action = event.target.dataset.action;
  const id = state.currentDetail.id;
  if (!id) return;
  if (action === 'archive') {
    const confirmed = await requestConfirmation({
      title: 'Inativar departamento',
      message: 'Confirma inativar este departamento? Ele não poderá ser utilizado até ser reativado.',
      confirmLabel: 'Inativar',
      variant: 'danger'
    });
    if (!confirmed) return;
    const success = await archiveDepartment(id);
    if (success) {
      const updated = await fetchDepartment(id);
      if (updated) renderDetail(updated);
      else elements.detailDrawer.setAttribute('hidden', '');
    }
    return;
  }
  if (action === 'restore') {
    const success = await restoreDepartment(id);
    if (success) {
      const updated = await fetchDepartment(id);
      if (updated) renderDetail(updated);
      else elements.detailDrawer.setAttribute('hidden', '');
    }
  }
}

function setupEvents() {
  elements.searchInput.addEventListener('input', (event) => {
    state.filters.q = event.target.value.trim();
    state.filters.page = 1;
    loadDepartments();
    if (state.filters.view === 'tree') {
      loadTree(true);
    }
  });

  elements.statusSelect.addEventListener('change', (event) => {
    state.filters.status = event.target.value;
    state.filters.page = 1;
    loadDepartments();
    if (state.filters.view === 'tree') {
      loadTree(true);
    }
  });

  elements.viewSelect.addEventListener('change', (event) => {
    const view = event.target.value;
    switchView(view);
    if (view === 'tree') {
      loadTree(true);
    }
  });

  elements.clearFiltersBtn.addEventListener('click', resetFilters);

  elements.newDepartmentBtn.addEventListener('click', () => openModal(false, null));
  elements.modalClose.addEventListener('click', closeModal);
  elements.formCancel.addEventListener('click', closeModal);
  elements.formDelete?.addEventListener('click', async () => {
    const id = elements.hiddenId.value;
    if (!id) return;
    const confirmed = await requestConfirmation({
      title: 'Excluir departamento',
      message: 'Confirma excluir definitivamente este departamento? Esta ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      variant: 'danger'
    });
    if (!confirmed) return;
    const success = await deleteDepartment(id);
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
  elements.treeContainer.addEventListener('click', handleTreeAction);

  elements.prevPageBtn.addEventListener('click', () => {
    if (state.pagination.page <= 1) return;
    state.filters.page = state.pagination.page - 1;
    loadDepartments();
  });

  elements.nextPageBtn.addEventListener('click', () => {
    if (state.pagination.page >= state.pagination.total_pages) return;
    state.filters.page = state.pagination.page + 1;
    loadDepartments();
  });

  elements.detailClose.addEventListener('click', () => {
    elements.detailDrawer.setAttribute('hidden', '');
    state.currentDetail = null;
  });

  elements.detailEdit.addEventListener('click', async () => {
    if (!state.currentDetail?.id) return;
    elements.detailDrawer.setAttribute('hidden', '');
    const department = await fetchDepartment(state.currentDetail.id);
    if (department) {
      openModal(true, department.raw ?? department);
    }
  });

  elements.detailToggleStatus.addEventListener('click', handleDetailAction);
  elements.detailDelete?.addEventListener('click', async () => {
    if (!state.currentDetail?.id) return;
    const confirmed = await requestConfirmation({
      title: 'Excluir departamento',
      message: 'Confirma excluir definitivamente este departamento? Esta ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      variant: 'danger'
    });
    if (!confirmed) return;
    const success = await deleteDepartment(state.currentDetail.id);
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
  await loadParentOptions();
  await loadGestorOptions();
  await loadDepartments();
  await loadTree(true);
  setupConfirmationModal();
  setupEvents();
});
