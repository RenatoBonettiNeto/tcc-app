import { apiFetch } from './api/apiFetch.js';
import { voltarLogin, handleAuthError } from './padrao.js';

const NAV_LINKS = {
  common: [{ href: './homepage.html', label: 'Inicio' }],
  R: [
    { href: './departamentos.html', label: 'Departamentos' },
    { href: './cargos.html', label: 'Cargos' },
    { href: './skills.html', label: 'Skills' },
    { href: './funcionarios.html', label: 'Cadastro de funcionarios' }
  ],
  C: [
    { href: './profile.html', label: 'Perfil e meus documentos' },
    { href: './mapa-carreiras.html', label: 'Mapa de carreiras' }
  ]
};

const ACTION_BUTTONS = {
  R: [{ href: './vacancy.html', label: 'Publicar Vaga', className: 'btn btn-outline' }],
  C: [{ href: './job-detail.html', label: 'Candidatar-se a Vaga', className: 'btn btn-outline' }]
};

function highlightActiveLink() {
  const currentPath = window.location.pathname.split('/').pop();
  document.querySelectorAll('#nav-links .nav-link').forEach((link) => {
    const href = link.getAttribute('href');
    if (href && href.endsWith(currentPath)) {
      link.classList.add('is-active');
    }
  });
}

function renderActions(tipo) {
  const container = document.getElementById('header-action-buttons');
  if (!container) return;
  container.innerHTML = '';
  const buttons = ACTION_BUTTONS[tipo] || [];
  buttons.forEach((btn) => {
    const anchor = document.createElement('a');
    anchor.href = btn.href;
    anchor.textContent = btn.label;
    anchor.className = btn.className || 'btn btn-outline';
    container.appendChild(anchor);
  });
}

function renderNavigation(tipo) {
  const navList = document.getElementById('nav-links');
  if (!navList) return;
  navList.innerHTML = '';

  const links = [...NAV_LINKS.common];
  if (tipo && NAV_LINKS[tipo]) {
    links.push(...NAV_LINKS[tipo]);
  }

  links.forEach((linkConfig) => {
    const li = document.createElement('li');
    const anchor = document.createElement('a');
    anchor.className = 'nav-link';
    anchor.href = linkConfig.href;
    anchor.textContent = linkConfig.label;
    li.appendChild(anchor);
    navList.appendChild(li);
  });
}

function updateUserArea(usuario) {
  const userArea = document.getElementById('user-area');
  const userInfo = document.getElementById('user-info');
  if (!usuario) {
    if (userArea) userArea.hidden = true;
    return;
  }
  if (userArea) userArea.hidden = false;
  if (userInfo) userInfo.textContent = `Ola, ${usuario.nome}`;
}

async function fetchUsuario() {
  try {
    const res = await apiFetch('/usuarios/me');
    if (await handleAuthError(res, { redirectHome: false, silent: true })) return null;
    if (!res.ok) return null;
    const data = await res.json();
    return data?.usuario || null;
  } catch (error) {
    console.error('Falha ao buscar usuario para o header:', error);
    return null;
  }
}

async function loadHeader() {
  const response = await fetch('./header.html');
  const headerHTML = await response.text();
  document.body.insertAdjacentHTML('afterbegin', headerHTML);
  window.voltarLogin = voltarLogin;

  const usuario = await fetchUsuario();
  renderNavigation(usuario?.tipo);
  renderActions(usuario?.tipo);
  updateUserArea(usuario);
  highlightActiveLink();
}

loadHeader();
