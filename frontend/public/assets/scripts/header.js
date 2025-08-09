import { apiFetch } from './api/apiFetch.js';

const loadHeader = async () => {
    const response = await fetch('./header.html');
    const headerHTML = await response.text();
    document.body.insertAdjacentHTML('afterbegin', headerHTML);

    try {
        const res = await apiFetch('/usuarios/me', { credentials: 'include' });
        if (res.ok) {
            const data = await res.json();
            const userInfo = document.getElementById('user-info');
            if (userInfo && data.usuario && data.usuario.nomeusuario) {
                userInfo.textContent = `Olá, ${data.usuario.nomeusuario}`;
            }
        }
    } catch (e) {
    }
};

loadHeader();

import { voltarLogin } from './padrao.js';
window.voltarLogin = voltarLogin;