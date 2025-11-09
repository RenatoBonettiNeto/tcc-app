import { apiFetch } from './api/apiFetch.js';
import { mensagem, handleAuthError } from './padrao.js';

const elements = {
  cargosGrid: document.getElementById('careers-cargos-grid'),
  deptGrid: document.getElementById('careers-dept-grid'),
  cargosCounter: document.getElementById('careers-cargos-counter'),
  deptCounter: document.getElementById('careers-dept-counter')
};

const state = {
  cargos: [],
  departamentos: [],
  loadingCargos: true,
  loadingDepartamentos: true
};

function formatText(value, fallback = 'Informação não disponível.') {
  if (!value) return fallback;
  const trimmed = String(value).trim();
  return trimmed || fallback;
}

function renderChips(list = []) {
  if (!list.length) {
    return '<p class="careers-empty">Nenhuma skill cadastrada.</p>';
  }
  return `
    <div class="careers-chip-list">
      ${list.map((skill) => `<span class="careers-chip">${skill}</span>`).join('')}
    </div>
  `;
}

function renderCargos() {
  if (!elements.cargosGrid) return;
  if (state.loadingCargos) {
    elements.cargosGrid.innerHTML = '<p class="careers-empty">Carregando cargos...</p>';
    return;
  }
  if (!state.cargos.length) {
    elements.cargosGrid.innerHTML = '<p class="careers-empty">Nenhum cargo ativo encontrado.</p>';
    if (elements.cargosCounter) elements.cargosCounter.textContent = '0 cargos';
    return;
  }

  elements.cargosGrid.innerHTML = state.cargos.map((cargo) => `
    <article class="careers-card careers-card--cargo">
      <div>
        <h3>${cargo.nome}</h3>
        <small>${cargo.departamento || 'Departamento não informado'}</small>
      </div>
      <div class="careers-card-section">
        <span>Objetivos</span>
        <p>${formatText(cargo.objetivos)}</p>
      </div>
      <div class="careers-card-section">
        <span>Requisitos mínimos</span>
        <p>${formatText(cargo.requisitosMinimos)}</p>
      </div>
      <div class="careers-card-section">
        <span>Requisitos desejáveis</span>
        <p>${formatText(cargo.requisitosDesejaveis)}</p>
      </div>
      <div class="careers-card-section">
        <span>Skills essenciais</span>
        ${renderChips(cargo.skills)}
      </div>
    </article>
  `).join('');

  if (elements.cargosCounter) {
    elements.cargosCounter.textContent = `${state.cargos.length} cargo${state.cargos.length === 1 ? '' : 's'}`;
  }
}

function renderDepartamentos() {
  if (!elements.deptGrid) return;
  if (state.loadingDepartamentos) {
    elements.deptGrid.innerHTML = '<p class="careers-empty">Carregando departamentos...</p>';
    return;
  }
  if (!state.departamentos.length) {
    elements.deptGrid.innerHTML = '<p class="careers-empty">Nenhum departamento ativo encontrado.</p>';
    if (elements.deptCounter) elements.deptCounter.textContent = '0 departamentos';
    return;
  }

  elements.deptGrid.innerHTML = state.departamentos.map((dept) => `
    <article class="careers-card careers-card--department">
      <div>
        <h3>${dept.nome}</h3>
        <small>${dept.sigla || ''}</small>
      </div>
      <div class="careers-card-section">
        <span>Missão</span>
        <p>${formatText(dept.missao)}</p>
      </div>
      <div class="careers-card-section">
        <span>Objetivos</span>
        <p>${formatText(dept.objetivos)}</p>
      </div>
      <div class="careers-card-section">
        <span>Descrição</span>
        <p>${formatText(dept.descricao)}</p>
      </div>
    </article>
  `).join('');

  if (elements.deptCounter) {
    elements.deptCounter.textContent = `${state.departamentos.length} departamento${state.departamentos.length === 1 ? '' : 's'}`;
  }
}

async function loadCargos() {
  state.loadingCargos = true;
  renderCargos();
  try {
    const params = new URLSearchParams({
      status: 'Ativo',
      includeSkills: true,
      per_page: 200,
      page: 1
    });
    const resp = await apiFetch(`/cargos?${params}`);
    if (await handleAuthError(resp, { fallbackMessage: 'Você não tem permissão para visualizar os cargos.' })) return;
    if (!resp.ok) {
      throw new Error('Falha ao carregar cargos.');
    }
    const data = await resp.json();
    const items = data.items ?? data.data ?? [];
    state.cargos = items.map((item) => ({
      id: item.id_cargo ?? item.id,
      nome: item.nome,
      departamento: item.departamento?.nome || item.departamento_nome || '',
      objetivos: item.objetivos,
      requisitosMinimos: item.requisitos_minimos,
      requisitosDesejaveis: item.requisitos_desejaveis,
      skills: Array.isArray(item.skills)
        ? item.skills.map((skill) => skill.skill_nome || skill.catalogo?.nome || skill.nome).filter(Boolean)
        : []
    }));
  } catch (error) {
    console.error('Erro ao carregar cargos:', error);
    mensagem('erro', 'Não foi possível carregar os cargos ativos.');
    state.cargos = [];
  } finally {
    state.loadingCargos = false;
    renderCargos();
  }
}

async function loadDepartamentos() {
  state.loadingDepartamentos = true;
  renderDepartamentos();
  try {
    const params = new URLSearchParams({
      status: 'Ativo',
      per_page: 200,
      page: 1,
      sortBy: 'nome',
      sortDir: 'asc'
    });
    const resp = await apiFetch(`/departamentos?${params}`);
    if (await handleAuthError(resp, { fallbackMessage: 'Você não tem permissão para visualizar os departamentos.' })) return;
    if (!resp.ok) {
      throw new Error('Falha ao carregar departamentos.');
    }
    const data = await resp.json();
    const items = data.items ?? data.data ?? [];
    state.departamentos = items.map((dept) => ({
      id: dept.id_departamento ?? dept.id,
      nome: dept.nome,
      sigla: dept.sigla,
      missao: dept.missao,
      objetivos: dept.objetivos,
      descricao: dept.descricao
    }));
  } catch (error) {
    console.error('Erro ao carregar departamentos:', error);
    mensagem('erro', 'Não foi possível carregar os departamentos ativos.');
    state.departamentos = [];
  } finally {
    state.loadingDepartamentos = false;
    renderDepartamentos();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadCargos();
  loadDepartamentos();
});
