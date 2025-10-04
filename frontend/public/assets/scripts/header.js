import { apiFetch } from './api/apiFetch.js';
import { voltarLogin } from './padrao.js';

async function hydrateUserInfo() {
  try {
    const res = await apiFetch('/usuarios/me');
    if (res.status === 401) {
      window.location.href = '/pages/login.html';
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    const nome = data?.usuario?.nome;
    const userInfo = document.getElementById('user-info');
    if (userInfo && nome) {
      userInfo.textContent = `Ola, ${nome}`;
    }
  } catch (err) {
    console.error('Falha ao carregar usuario no header:', err);
  }
}

async function loadHeader() {
  const response = await fetch('./header.html');
  const headerHTML = await response.text();
  document.body.insertAdjacentHTML('afterbegin', headerHTML);
  window.voltarLogin = voltarLogin;
  const navLinks = document.querySelectorAll('.menu .nav-link');
  const currentPath = window.location.pathname.split('/').pop();
  navLinks.forEach(link => {
    const href = link.getAttribute('href');
    if (href && href.endsWith(currentPath)) {
      link.classList.add('is-active');
    }
  });
  hydrateUserInfo();
}

loadHeader();
