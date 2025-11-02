import { mensagem } from './padrao.js';
import { apiFetch } from './api/apiFetch.js';

document.addEventListener('DOMContentLoaded', function(){
    const form = document.getElementById('register-form');
    if (!form) return;
    const roleButtons = document.querySelectorAll('.role-button');
    const tipoInput = document.getElementById('user-type');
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
            if (tipoInput) {
                tipoInput.value = selectedType;
            }

            roleButtons.forEach((btn) => {
                btn.classList.toggle('is-active', btn === button);
            });

            toggleFormVisibility(true);
            document.getElementById('nome')?.focus();
        });
    });

    form.addEventListener('submit', async function(event) {
        event.preventDefault();

        if (!selectedType) {
            mensagem('alerta', 'Selecione o tipo de usuário!');
            return;
        }

        const nome = document.getElementById('nome').value.trim();
        const email = document.getElementById('email').value.trim();
        const senha = document.getElementById('password').value.trim();
        const confirmasenha = document.getElementById('confirm-password').value.trim();

        if(!nome){
            mensagem('alerta', 'Nome de usuário é obrigatório!');
            return;
        }
        if(!email){
            mensagem('alerta', 'Email é obrigatório!');
            return;
        }
        if(email.length < 5 || !email.includes('@')){
            mensagem('alerta', 'E-mail invalido!')
                return;     
        }
        if(!senha){
            mensagem('alerta', 'Senha é obrigatório!');
            return;
        }
        if(senha.length < 8){
            mensagem('alerta', 'A senha deve ter pelo menos 8 caracteres!');
            return;
        }
        if(!confirmasenha){
            mensagem('alerta', 'Confirmação da senha é obrigatória!');
            return;
        }
        if (senha !== confirmasenha){
            mensagem('alerta', 'As senhas não coincidem!');
            return;
        }
        try {
            const response = await apiFetch('/usuarios/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({nome, email, senha, tipo: selectedType })
            });

            const data = await response.json();
            if (response.ok){
                const textoSucesso = data?.mensagem || 'Usuario cadastrado, aguarde liberacao do recrutador.';
                mensagem('sucesso', textoSucesso);
                setTimeout(() => {
                    window.location.href = './login.html';
                }, 1800);            
            } else if (response.status === 409 && data && data.message) {
                mensagem('alerta', data.message);
            } else {
                mensagem('erro', 'Falha no registro. Verifique os dados informados.');
            }
        } catch (error){
            console.error('Erro ao registrar o usuário:', error);
            mensagem('alerta', 'Não foi possivel registrar o usuário!')
        }
    })
});
