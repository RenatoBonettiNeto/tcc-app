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

async function inicializarDashboard() {
  try {
    const resp = await apiFetch('/usuarios/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!resp.ok) {
      mensagem('erro', 'Falha ao carregar usuario.');
      return;
    }

    const data = await resp.json();
    const usuario = data?.usuario;
    const tipo = usuario?.tipo || 'C';

    const header = TITLES[tipo] || TITLES.C;
    if (dashboardTitle) dashboardTitle.textContent = header.title;
    if (dashboardSubtitle) dashboardSubtitle.textContent = header.subtitle;

    await carregarResumo(tipo);
  } catch (error) {
    console.error('Erro ao inicializar homepage:', error);
    mensagem('erro', 'Nao foi possivel carregar o resumo.');
  }
}

document.addEventListener('DOMContentLoaded', inicializarDashboard);
