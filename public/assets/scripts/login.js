import { mensagem } from "./padrao.js";

document.getElementById('login-form').addEventListener('submit', async (event) => {
    event.preventDefault();

    const login = document.getElementById('login').value.trim();
    const senhausuario = document.getElementById('password').value.trim();

    try{
        const response = await fetch('/api/usuarios/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({login, senhausuario})
        });
        const data = await response.json();
        if (response.ok){
            localStorage.setItem('usuario', JSON.stringify(data.usuario));
            window.location.href = 'homepage.html';
        } else {
            mensagem('erro', 'Falha no login. Verifique suas credenciais.');
        }

    } catch (error) {
        alert('Erro ao conectar com o servidor.');
    }
});

document.getElementById('register').addEventListener('click', () => {
    window.location.href = 'register.html';
});