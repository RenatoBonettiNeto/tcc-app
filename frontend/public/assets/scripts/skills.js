import { apiFetch } from './api/apiFetch.js';
import { mensagem, handleAuthError } from './padrao.js';

const PERMISSION_MESSAGE = 'Você não tem permissão para acessar esta página.';

const state = {
  filters: {
    q: '',
    status: '',
    page: 1,
    per_page: 10
  },
  pagination: {
    total: 0,
    page: 1,
    total_pages: 1,
    per_page: 10
  },
  currentSkill: null
};

const elements = {
  searchInput: document.getElementById('filter-search'),
  statusSelect: document.getElementById('filter-status'),
  clearFiltersBtn: document.getElementById('btn-clear-filters'),
  newSkillBtn: document.getElementById('btn-new-skill'),
  tableBody: document.getElementById('skills-table-body'),
  emptyState: document.getElementById('skills-empty-state'),
  paginationInfo: document.getElementById('skills-pagination-info'),
  prevPageBtn: document.getElementById('skills-prev-page'),
  nextPageBtn: document.getElementById('skills-next-page'),
  modal: document.getElementById('skill-modal'),
  modalTitle: document.getElementById('skill-modal-title'),
  modalClose: document.getElementById('skill-modal-close'),
  form: document.getElementById('skill-form'),
  formCancel: document.getElementById('skill-form-cancel'),
  hiddenId: document.getElementById('skill-id'),
  nameInput: document.getElementById('skill-name'),
  descriptionInput: document.getElementById('skill-description'),
  confirmModal: document.getElementById('skill-confirm-modal'),
  confirmTitle: document.getElementById('skill-confirm-title'),
  confirmMessage: document.getElementById('skill-confirm-message'),
  confirmClose: document.getElementById('skill-confirm-close'),
  confirmCancel: document.getElementById('skill-confirm-cancel'),
  confirmConfirm: document.getElementById('skill-confirm-confirm')
};

function ensureElement(el, name) {
  if (!el) {
    throw new Error(`Elemento ${name} não encontrado.`);
  }
}

Object.entries({
  searchInput: 'filter-search',
  statusSelect: 'filter-status',
  newSkillBtn: 'btn-new-skill',
  tableBody: 'skills-table-body',
  modal: 'skill-modal',
  form: 'skill-form'
}).forEach(([key]) => ensureElement(elements[key], key));

function encodeForAttr(value = '') {
  return encodeURIComponent(value ?? '');
}

function decodeFromAttr(value = '') {
  try {
    return decodeURIComponent(value);
  } catch (error) {
    return '';
  }
}

function escapeHtml(value = '') {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const confirmationState = {
  resolve: null
};

function isConfirmationOpen() {
  return elements.confirmModal?.classList.contains('open');
}

function closeConfirmation(result) {
  if (elements.confirmModal) {
    elements.confirmModal.classList.remove('open');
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
  if (
    !elements.confirmModal ||
    !elements.confirmTitle ||
    !elements.confirmMessage ||
    !elements.confirmConfirm
  ) {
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
  elements.confirmModal.classList.add('open');
  return new Promise((resolve) => {
    confirmationState.resolve = resolve;
  });
}

async function ensureRecruiterAccess() {
  try {
    const res = await apiFetch('/usuarios/me');
    if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) return false;
    if (!res.ok) throw new Error();
    const data = await res.json();
    if (data?.usuario?.tipo !== 'R') {
      mensagem('alerta', PERMISSION_MESSAGE);
      window.location.href = './homepage.html';
      return false;
    }
    return true;
  } catch (error) {
    mensagem('erro', PERMISSION_MESSAGE);
    window.location.href = './homepage.html';
    return false;
  }
}

function openModal(skill = null) {
  state.currentSkill = skill;
  if (skill) {
    elements.modalTitle.textContent = 'Editar skill';
    elements.hiddenId.value = skill.id;
    elements.nameInput.value = skill.nome ?? '';
    elements.descriptionInput.value = skill.descricao ?? '';
  } else {
    elements.modalTitle.textContent = 'Nova skill';
    elements.hiddenId.value = '';
    elements.form.reset();
  }
  elements.modal.classList.add('open');
}

function closeModal() {
  elements.modal.classList.remove('open');
  elements.hiddenId.value = '';
  elements.form.reset();
  state.currentSkill = null;
}

function formatStatusChip(status) {
  const span = document.createElement('span');
  span.className = `status-chip ${status === 'Ativo' ? 'is-active' : 'is-inactive'}`;
  span.textContent = status || 'Ativo';
  return span.outerHTML;
}

function updatePagination(meta = {}) {
  const { total = 0, page = 1, pageSize = state.filters.per_page } = meta;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  state.pagination = {
    total,
    page,
    total_pages: totalPages,
    per_page: pageSize
  };
  if (elements.paginationInfo) {
    elements.paginationInfo.textContent = `Página ${page} de ${totalPages} • ${total} registro(s)`;
  }
  if (elements.prevPageBtn) {
    elements.prevPageBtn.disabled = page <= 1;
  }
  if (elements.nextPageBtn) {
    elements.nextPageBtn.disabled = page >= totalPages;
  }
}

function renderTable(items = []) {
  if (!elements.tableBody) return;
  if (!items.length) {
    elements.tableBody.innerHTML = '';
    elements.emptyState?.removeAttribute('hidden');
    return;
  }
  elements.emptyState?.setAttribute('hidden', '');
  elements.tableBody.innerHTML = items
    .map((item) => {
      const nameSafe = escapeHtml(item.nome || '');
      const fullDescription = item.descricao || '';
      const truncated = fullDescription
        ? `${fullDescription.slice(0, 140)}${fullDescription.length > 140 ? '…' : ''}`
        : '-';
      const actionLabel = item.status === 'Ativo' ? 'Inativar' : 'Reativar';
      const actionType = item.status === 'Ativo' ? 'archive' : 'restore';
      const truncatedSafe = escapeHtml(truncated);
      const titleSafe = escapeHtml(fullDescription);
      return `
        <tr data-id="${item.id}" data-descricao="${encodeForAttr(fullDescription)}">
          <td>${nameSafe}</td>
          <td title="${titleSafe}">${truncatedSafe}</td>
          <td>${formatStatusChip(item.status)}</td>
          <td>
            <div class="table-actions">
              <button type="button" data-action="edit">Editar</button>
              <button type="button" data-action="${actionType}">${actionLabel}</button>
              <button type="button" data-action="delete">Excluir</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

async function loadSkills() {
  if (!elements.tableBody) return;
  elements.tableBody.innerHTML = '<tr><td colspan="4">Carregando...</td></tr>';
  const params = new URLSearchParams({
    q: state.filters.q,
    status: state.filters.status,
    page: state.filters.page,
    per_page: state.filters.per_page
  });
  try {
    const response = await apiFetch(`/skills?${params.toString()}`);
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok) {
      throw new Error('Falha ao carregar skills.');
    }
    const data = await response.json();
    const items = data.items ?? data.data ?? [];
    renderTable(items);
    updatePagination({
      total: data.total ?? items.length,
      page: data.page ?? state.filters.page,
      pageSize: data.pageSize ?? state.filters.per_page
    });
  } catch (error) {
    console.error(error);
    mensagem('erro', error.message || 'Não foi possível carregar as skills.');
    elements.tableBody.innerHTML = '';
    updatePagination({ total: 0, page: 1, pageSize: state.filters.per_page });
    elements.emptyState?.removeAttribute('hidden');
  }
}

async function submitForm(event) {
  event.preventDefault();
  const id = elements.hiddenId.value;
  const payload = {
    nome: elements.nameInput.value.trim(),
    descricao: elements.descriptionInput.value.trim()
  };
  if (!payload.nome) {
    mensagem('alerta', 'Informe o nome da skill.');
    return;
  }
  const method = id ? 'PUT' : 'POST';
  const url = id ? `/skills/${id}` : '/skills';
  try {
    const response = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body.detail || 'Falha ao salvar skill.');
    }
    mensagem('sucesso', id ? 'Skill atualizada.' : 'Skill criada.');
    closeModal();
    await loadSkills();
  } catch (error) {
    console.error(error);
    mensagem('erro', error.message || 'Erro ao salvar skill.');
  }
}

async function toggleSkillStatus(id, action) {
  const endpoint = action === 'archive' ? 'inativar' : 'restaurar';
  const confirmed = await requestConfirmation({
    title: action === 'archive' ? 'Inativar skill' : 'Reativar skill',
    message: action === 'archive'
      ? 'Confirma inativar esta skill? Ela não poderá ser usada até ser reativada.'
      : 'Confirma reativar esta skill?',
    confirmLabel: action === 'archive' ? 'Inativar' : 'Reativar',
    variant: action === 'archive' ? 'danger' : 'primary'
  });
  if (!confirmed) return;
  try {
    const response = await apiFetch(`/skills/${id}/${endpoint}`, { method: 'PATCH' });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body.detail || 'Falha ao alterar status.');
    }
    mensagem('sucesso', action === 'archive' ? 'Skill inativada.' : 'Skill reativada.');
    await loadSkills();
  } catch (error) {
    console.error(error);
    mensagem('erro', error.message || 'Erro ao alterar status.');
  }
}

async function deleteSkill(id) {
  const confirmed = await requestConfirmation({
    title: 'Excluir skill',
    message: 'Confirma excluir definitivamente esta skill? Esta ação não pode ser desfeita.',
    confirmLabel: 'Excluir',
    variant: 'danger'
  });
  if (!confirmed) return;
  try {
    const response = await apiFetch(`/skills/${id}`, { method: 'DELETE' });
    if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!response.ok && response.status !== 204) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.detail || 'Falha ao excluir skill.');
    }
    mensagem('sucesso', 'Skill excluída.');
    await loadSkills();
  } catch (error) {
    console.error(error);
    mensagem('erro', error.message || 'Erro ao excluir skill.');
  }
}

function handleTableActions(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const row = button.closest('tr');
  const id = row?.dataset.id;
  if (!id) return;
  const action = button.dataset.action;
  if (action === 'edit') {
    const nome = row.querySelector('td:nth-child(1)')?.textContent || '';
    const descricao = decodeFromAttr(row.dataset.descricao || '');
    const statusElement = row.querySelector('.status-chip');
    openModal({
      id,
      nome,
      descricao,
      status: statusElement?.textContent || 'Ativo'
    });
    return;
  }
  if (action === 'archive' || action === 'restore') {
    toggleSkillStatus(id, action);
    return;
  }
  if (action === 'delete') {
    deleteSkill(id);
  }
}

function attachEvents() {
  elements.searchInput.addEventListener('input', (event) => {
    state.filters.q = event.target.value.trim();
    state.filters.page = 1;
    loadSkills();
  });

  elements.statusSelect.addEventListener('change', (event) => {
    state.filters.status = event.target.value;
    state.filters.page = 1;
    loadSkills();
  });

  elements.clearFiltersBtn?.addEventListener('click', () => {
    state.filters = { ...state.filters, q: '', status: '', page: 1 };
    elements.searchInput.value = '';
    elements.statusSelect.value = '';
    loadSkills();
  });

  elements.prevPageBtn.addEventListener('click', () => {
    if (state.pagination.page <= 1) return;
    state.filters.page = state.pagination.page - 1;
    loadSkills();
  });

  elements.nextPageBtn.addEventListener('click', () => {
    if (state.pagination.page >= state.pagination.total_pages) return;
    state.filters.page = state.pagination.page + 1;
    loadSkills();
  });

  elements.newSkillBtn.addEventListener('click', () => openModal(null));
  elements.modalClose.addEventListener('click', closeModal);
  elements.formCancel.addEventListener('click', closeModal);
  elements.form.addEventListener('submit', submitForm);
  elements.tableBody.addEventListener('click', handleTableActions);

  elements.modal.addEventListener('click', (event) => {
    if (event.target === elements.modal) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (isConfirmationOpen()) {
      closeConfirmation(false);
      return;
    }
    if (elements.modal.classList.contains('open')) {
      closeModal();
    }
  });
}

function setupConfirmationModal() {
  if (!elements.confirmModal) return;
  elements.confirmClose?.addEventListener('click', () => closeConfirmation(false));
  elements.confirmCancel?.addEventListener('click', () => closeConfirmation(false));
  elements.confirmConfirm?.addEventListener('click', () => closeConfirmation(true));
  elements.confirmModal.addEventListener('click', (event) => {
    if (event.target === elements.confirmModal) {
      closeConfirmation(false);
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  const allowed = await ensureRecruiterAccess();
  if (!allowed) return;
  attachEvents();
  setupConfirmationModal();
  await loadSkills();
});
