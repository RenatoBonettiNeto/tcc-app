import { mensagem } from './padrao.js';
import { apiFetch } from './api/apiFetch.js';

document.addEventListener('DOMContentLoaded', function(){
    const form = document.getElementById('register-form');

    form.addEventListener('submit', async function(event) {
        event.preventDefault();

        const nomeusuario = document.getElementById('nome').value.trim();
        const emailusuario = document.getElementById('email').value.trim();
        const senhausuario = document.getElementById('password').value.trim();
        const confirmasenha = document.getElementById('confirm-password').value.trim();

        if(!nomeusuario){
            mensagem('alerta', 'Nome de usuário é obrigatório!');
            return;
        }
        if(!emailusuario){
            mensagem('alerta', 'Email é obrigatório!');
            return;
        }
        if(emailusuario.length < 5 || !emailusuario.includes('@')){
            mensagem('alerta', 'E-mail invalido!')
                return;     
        }
        if(!senhausuario){
            mensagem('alerta', 'Senha é obrigatório!');
            return;
        }
        if(senhausuario.length < 8){
            mensagem('alerta', 'A senha deve ter pelo menos 8 caracteres!');
            return;
        }
        if(!confirmasenha){
            mensagem('alerta', 'Confirmação da senha é obrigatória!');
            return;
        }
        if (senhausuario !== confirmasenha){
            mensagem('alerta', 'As senhas não coincidem!');
            return;
        }
        try {
            const response = await apiFetch('/usuarios/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({nomeusuario, emailusuario, senhausuario })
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