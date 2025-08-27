import { mensagem } from "./padrao";
import { apiFetch } from "./api/apiFetch";

document.addEventListener('DOMContentLoaded', function(){
    const form = document.getElementById('vacancy-form');

    form.addEventListener('submit', async function (event) {
    event.preventDefault;
    
        const titulo = document.getElementById('titulo').value.trim();
        const departamento = document.getElementById('departamento').value.trim();
        const descricao = document.getElementById('descricao').value.trim();
        const requisitos = document.getElementById('requisitos').value.trim();
        const diferenciais = document.getElementById('diferenciais').value.trim();
        const local = document.getElementById('local').value.trim();
        const cargahoraria = document.getElementById('cargahoraria').value.trim();
        const nivel = document.getElementById('nivel').value.trim();
        const prazocandidatura = document.getElementById('prazocandidatura').value.trim();
        const gestorresponsavel = document.getElementById('gestorresponsavel').value.trim();
        const tags = document.getElementById('tags').value.trim();
        const situacao = document.getElementById('situacao').value.trim();
        
        if(!titulo){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!departamento){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!descricao){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!requisitos){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!diferenciais){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!local){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!cargahoraria){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!nivel){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!prazocandidatura){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!gestorresponsavel){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!tags){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        if(!situacao){
            mensagem('alerta', 'Titulo é obrigatório!');
            return;
        }
        try {
            const response = await apiFetch('/vagas/register',{
                method: 'POST',
                headers: {
                    'Content-type': 'application/json'
                },
                body: JSON.stringify({titulo,departamento,descricao,requisitos,diferenciais,local,cargahoraria,nivel,prazocandidatura,gestorresponsavel,tags,situacao})
            });

            const data = await response.json();
            if(response.ok){
                mensagem('sucesso', 'Vaga registrada com sucesso!')
            } else if(response.status === 409 && data && data.message){
                mensagem('alerta', data.message);
            } else {
                mensagem('erro', 'Falha no registro. Verifique os dados informados.');
            }
        } catch (error){
            console.error('Erro ao registrar o vaga:', error);
                mensagem('alerta', 'Não foi possivel registrar a vaga!')
        }
    })
});