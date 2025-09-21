import { mensagem } from "./padrao.js";
import { apiFetch } from "./api/apiFetch.js";

document.addEventListener('DOMContentLoaded', function(){
    const form = document.getElementById('vacancy-form');
    const modal = document.getElementById('vacancy-modal');
    const openBtn = document.getElementById('open-vacancy-modal');
    const closeBtn = document.getElementById('close-vacancy-modal');

    const openModal = () => {
      if (!modal) return;
      modal.classList.add('open');
      document.body.classList.add('modal-open');
      // Foca no primeiro campo para acessibilidade
      const firstInput = modal.querySelector('#titulo');
      if (firstInput) {
        setTimeout(() => firstInput.focus(), 50);
      }
    };

    const closeModal = () => {
      if (!modal) return;
      modal.classList.remove('open');
      document.body.classList.remove('modal-open');
    };

    if (openBtn) openBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
      });
    }

    form.addEventListener('submit', async function (event) {
      event.preventDefault();

      const getValue = (id) => document.getElementById(id).value.trim();

      const fields = {
        titulo: { label: 'Título', required: true },
        departamento: { label: 'Departamento', required: true },
        descricao: { label: 'Descrição', required: true },
        requisitos: { label: 'Requisitos', required: true },
        diferenciais: { label: 'Diferenciais', required: true },
        local: { label: 'Local', required: true },
        cargahoraria: { label: 'Carga Horária', required: true },
        nivel: { label: 'Nível', required: true },
        prazocandidatura: { label: 'Prazo para candidatura', required: true },
        gestorresponsavel: { label: 'Gestor Responsável', required: true },
        tags: { label: 'Tags', required: true },
        situacao: { label: 'Situação', required: true },
      };

      const dataRaw = Object.keys(fields).reduce((acc, key) => {
        acc[key] = getValue(key);
        return acc;
      }, {});

      for (const [key, meta] of Object.entries(fields)) {
        if (meta.required && !dataRaw[key]) {
          mensagem('alerta', `${meta.label} é obrigatório!`);
          return;
        }
      }

      const payload = {
        ...dataRaw,
        situacao: dataRaw.situacao === 'true',
        tags: dataRaw.tags
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t.length > 0),
      };

      if (fields.tags.required && payload.tags.length === 0) {
        mensagem('alerta', 'Informe ao menos uma tag.');
        return;
      }

      try {
        const response = await apiFetch('/vagas/register',{
            method: 'POST',
            headers: {
                'Content-type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();
        if(response.ok){
            mensagem('sucesso', 'Vaga registrada com sucesso!');
            form.reset();
            closeModal();
        } else if(response.status === 409 && data && data.message){
            mensagem('alerta', data.message);
        } else {
            mensagem('erro', 'Falha no registro. Verifique os dados informados.');
        }
      } catch (error){
          console.error('Erro ao registrar a vaga:', error);
          mensagem('alerta', 'Não foi possível registrar a vaga!')
      }
    })
});
