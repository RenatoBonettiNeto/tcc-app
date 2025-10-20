import { mensagem, handleAuthError } from "./padrao.js";
import { apiFetch } from "./api/apiFetch.js";

document.addEventListener('DOMContentLoaded', function(){
    const form = document.getElementById('vacancy-form');
    const modal = document.getElementById('vacancy-modal');
    const openBtn = document.getElementById('open-vacancy-modal');
    const closeBtn = document.getElementById('close-vacancy-modal');
    const tableBody = document.querySelector('#vacancy-table tbody');
    const editModal = document.getElementById('vacancy-edit-modal');
    const editCloseBtn = document.getElementById('close-vacancy-edit-modal');
    const editForm = document.getElementById('vacancy-edit-form');
    const viewModal = document.getElementById('vacancy-view-modal');
    const viewCloseBtn = document.getElementById('close-vacancy-view-modal');
    const PERMISSION_MESSAGE = 'Você não tem permissão para acessar este recurso.';

    const openModal = () => {
      if (!modal) return;
      modal.classList.add('open');
      document.body.classList.add('modal-open');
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

    const openEditModal = () => {
      if (!editModal) return;
      editModal.classList.add('open');
      document.body.classList.add('modal-open');
      const firstInput = editModal.querySelector('#edit-titulo');
      if (firstInput) setTimeout(() => firstInput.focus(), 50);
    };

    const closeEditModal = () => {
      if (!editModal) return;
      editModal.classList.remove('open');
      document.body.classList.remove('modal-open');
    };

    const openViewModal = () => {
      if (!viewModal) return;
      viewModal.classList.add('open');
      document.body.classList.add('modal-open');
    };

    const closeViewModal = () => {
      if (!viewModal) return;
      viewModal.classList.remove('open');
      document.body.classList.remove('modal-open');
    };

    if (openBtn) openBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (editCloseBtn) editCloseBtn.addEventListener('click', closeEditModal);
    if (viewCloseBtn) viewCloseBtn.addEventListener('click', closeViewModal);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
      });
    }
    if (editModal) {
      editModal.addEventListener('click', (e) => { if (e.target === editModal) closeEditModal(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && editModal.classList.contains('open')) closeEditModal(); });
    }
    if (viewModal) {
      viewModal.addEventListener('click', (e) => { if (e.target === viewModal) closeViewModal(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && viewModal.classList.contains('open')) closeViewModal(); });
    }

    const truncate = (text, max = 120) => {
      if (!text) return '';
      return text.length > max ? text.slice(0, max - 1) + '…' : text;
    };

    const PERMISSION_MESSAGE = 'Você não tem permissão para acessar este recurso.';

    async function loadVagas() {
      if (!tableBody) return;
      tableBody.innerHTML = '<tr><td colspan="4">Carregando...</td></tr>';
      try {
        const res = await apiFetch('/vagas');
        if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) return;
        if (!res.ok) throw new Error('Falha ao buscar vagas');
        const data = await res.json();
        const vagas = Array.isArray(data?.vagas) ? data.vagas : [];
        if (vagas.length === 0) {
          tableBody.innerHTML = '<tr><td colspan="4">Nenhuma vaga encontrada.</td></tr>';
          return;
        }
        const rows = vagas.map(v => {
          const titulo = v.titulo ?? '';
          const departamento = v.departamento ?? '';
          const descricao = truncate(v.descricao ?? '', 160);
          return `
            <tr class="vacancy-row" data-id="${v.id_vaga ?? ''}">
              <td data-label="Título">${titulo}</td>
              <td data-label="Departamento">${departamento}</td>
              <td data-label="Descrição">${descricao}</td>
              <td data-label="Ações">
                <button class="action-btn js-edit" data-id="${v.id_vaga ?? ''}">Editar</button>
                <button class="action-btn danger js-delete" data-id="${v.id_vaga ?? ''}">Excluir</button>
              </td>
            </tr>`;
        }).join('');
        tableBody.innerHTML = rows;
      } catch (err) {
        console.error(err);
        tableBody.innerHTML = '<tr><td colspan="4">Erro ao carregar vagas.</td></tr>';
        mensagem('erro', 'Não foi possível carregar as vagas.');
      }
    }
    
    loadVagas();

    async function fetchVaga(id) {
      const res = await apiFetch(`/vagas/${id}`);
      if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) throw new Error('Sem permissão');
      if (!res.ok) throw new Error('Falha ao buscar vaga');
      const data = await res.json();
      return data.vaga;
    }

    function fillView(v) {
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
      set('view-titulo', v.titulo);
      set('view-departamento', v.departamento);
      set('view-descricao', v.descricao);
      set('view-requisitos', v.requisitos);
      set('view-diferenciais', v.diferenciais);
      set('view-local', v.local);
      set('view-cargahoraria', v.cargahoraria);
      set('view-nivel', v.nivel);
      let prazo = '';
      if (v.prazocandidatura) {
        const d = new Date(v.prazocandidatura);
        prazo = isNaN(d) ? '' : d.toLocaleDateString('pt-BR');
      }
      set('view-prazocandidatura', prazo);
      set('view-gestorresponsavel', v.gestorresponsavel);
      set('view-tags', Array.isArray(v.tags) ? v.tags.join(', ') : '');
      set('view-situacao', v.situacao ? 'Ativa' : 'Inativa');
    }

    function fillEdit(v) {
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
      set('edit-id', v.id_vaga);
      set('edit-titulo', v.titulo);
      set('edit-departamento', v.departamento);
      set('edit-descricao', v.descricao);
      set('edit-requisitos', v.requisitos);
      set('edit-diferenciais', v.diferenciais);
      set('edit-local', v.local);
      set('edit-cargahoraria', v.cargahoraria);
      set('edit-nivel', v.nivel);
      if (v.prazocandidatura) {
        const d = new Date(v.prazocandidatura);
        if (!isNaN(d)) {
          const yyyy = d.getFullYear();
          const mm = String(d.getMonth()+1).padStart(2,'0');
          const dd = String(d.getDate()).padStart(2,'0');
          set('edit-prazocandidatura', `${yyyy}-${mm}-${dd}`);
        }
      } else set('edit-prazocandidatura','');
      set('edit-gestorresponsavel', v.gestorresponsavel);
      set('edit-tags', Array.isArray(v.tags) ? v.tags.join(', ') : '');
      const sit = document.getElementById('edit-situacao');
      if (sit) sit.value = v.situacao ? 'true' : 'false';
    }

    // Delegação de eventos na tabela
    if (tableBody) {
      tableBody.addEventListener('click', async (e) => {
        const target = e.target;
        const tr = target.closest('tr');
        const id = target.getAttribute('data-id') || tr?.getAttribute('data-id');
        if (!tr || !id) return;

        if (target.classList.contains('js-edit')) {
          e.stopPropagation();
          try {
            const vaga = await fetchVaga(id);
            fillEdit(vaga);
            openEditModal();
          } catch (err) {
            mensagem('erro', 'Não foi possível carregar a vaga para edição.');
          }
          return;
        }

        if (target.classList.contains('js-delete')) {
          e.stopPropagation();
          if (!confirm('Tem certeza que deseja excluir esta vaga?')) return;
          try {
            const res = await apiFetch(`/vagas/${id}`, { method: 'DELETE' });
            if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) return;
            if (res.ok || res.status === 204) {
              mensagem('sucesso', 'Vaga excluída com sucesso!');
              await loadVagas();
            } else {
              mensagem('erro', 'Falha ao excluir a vaga.');
            }
          } catch (err) {
            mensagem('erro', 'Erro ao excluir a vaga.');
          }
          return;
        }

        try {
          const vaga = await fetchVaga(id);
          fillView(vaga);
          openViewModal();
        } catch (err) {
          mensagem('erro', 'Não foi possível carregar os detalhes da vaga.');
        }
      });
    }

    if (editForm) {
      editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-id')?.value;
        if (!id) return;
        const dataRaw = {
          titulo: document.getElementById('edit-titulo')?.value?.trim() || '',
          departamento: document.getElementById('edit-departamento')?.value?.trim() || '',
          descricao: document.getElementById('edit-descricao')?.value?.trim() || '',
          requisitos: document.getElementById('edit-requisitos')?.value?.trim() || '',
          diferenciais: document.getElementById('edit-diferenciais')?.value?.trim() || '',
          local: document.getElementById('edit-local')?.value?.trim() || '',
          cargahoraria: document.getElementById('edit-cargahoraria')?.value?.trim() || '',
          nivel: document.getElementById('edit-nivel')?.value?.trim() || '',
          prazocandidatura: document.getElementById('edit-prazocandidatura')?.value || '',
          gestorresponsavel: document.getElementById('edit-gestorresponsavel')?.value?.trim() || '',
          tags: (document.getElementById('edit-tags')?.value || '')
            .split(',').map(t => t.trim()).filter(Boolean),
          situacao: (document.getElementById('edit-situacao')?.value === 'true')
        };

        if (!dataRaw.titulo || !dataRaw.departamento || !dataRaw.descricao) {
          mensagem('alerta', 'Título, Departamento e Descrição são obrigatórios.');
          return;
        }

        try {
          const res = await apiFetch(`/vagas/${id}`, {
            method: 'PUT',
            headers: { 'Content-type': 'application/json' },
            body: JSON.stringify(dataRaw)
          });
          if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) return;
          if (res.ok) {
            mensagem('sucesso', 'Vaga atualizada com sucesso!');
            closeEditModal();
            await loadVagas();
          } else {
            const d = await res.json().catch(() => ({}));
            mensagem('erro', d?.message || 'Falha ao atualizar a vaga.');
          }
        } catch (err) {
          mensagem('erro', 'Erro ao atualizar a vaga.');
        }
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

        if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
        const data = await response.json();
        if(response.ok){
            mensagem('sucesso', 'Vaga registrada com sucesso!');
            form.reset();
            closeModal();
            loadVagas();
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
