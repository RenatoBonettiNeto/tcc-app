import { mensagem } from './padrao.js';
import { apiFetch } from './api/apiFetch.js';

document.addEventListener('DOMContentLoaded', function(){
    const form = document.getElementById('register-form');

    form.addEventListener('submit', async function(event) {
        event.preventDefault();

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
                body: JSON.stringify({nome, email, senha })
            });

            const data = await response.json();
            if (response.ok){
                mensagem('sucesso', 'Usuário registrado com sucesso!');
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