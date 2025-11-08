import { mensagem } from "./padrao.js";
import { apiFetch } from './api/apiFetch.js';

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('login-form');
    if (!form) return;
    const roleButtons = document.querySelectorAll('.role-button');
    const registerButton = document.getElementById('register');
    let selectedType = '';

    const toggleFormVisibility = (show) => {
        if (show) {
            form.classList.remove('form-hidden');
        } else {
            form.classList.add('form-hidden');
        }
    };

    toggleFormVisibility(false);

    roleButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const role = button.dataset.role;
            if (!role) return;

            selectedType = role;
            roleButtons.forEach((btn) => {
                btn.classList.toggle('is-active', btn === button);
            });

            toggleFormVisibility(true);
            document.getElementById('login')?.focus();
        });
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        if (!selectedType) {
            mensagem('alerta', 'Selecione o tipo de usuário!');
            return;
        }

        const login = document.getElementById('login').value.trim();
        const senha = document.getElementById('password').value.trim();

        if (!login || !senha) {
            mensagem('alerta', 'Informe login e senha.');
            return;
        }

        try {
            const response = await apiFetch('/usuarios/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ login, senha, tipo: selectedType })
            });
            const data = await response.json();
            if (response.ok){
                try {
                    sessionStorage.setItem('onboardingTrigger', '1');
                } catch (_) {
                    // sessionStorage pode nao estar disponivel; segue fluxo normalmente
                }
                window.location.href = 'homepage.html';
            } else {
                mensagem('erro', data?.error || 'Falha no login. Verifique suas credenciais.');
            }

        } catch (error) {
            alert('Erro ao conectar com o servidor.');
        }
    });

    if (registerButton) {
        registerButton.addEventListener('click', () => {
            window.location.href = 'register.html';
        });
    }
});
