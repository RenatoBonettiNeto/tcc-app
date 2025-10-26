import { mensagem, handleAuthError } from "./padrao.js";
import { apiFetch } from "./api/apiFetch.js";

const PERMISSION_MESSAGE = 'Voc\u00ea n\u00e3o tem permiss\u00e3o para acessar este recurso.';

document.addEventListener('DOMContentLoaded', async () => {
  const state = {
    departamentos: [],
    setores: []
  };

  const elements = {
    form: document.getElementById('vacancy-form'),
    modal: document.getElementById('vacancy-modal'),
    openModalBtn: document.getElementById('open-vacancy-modal'),
    closeModalBtn: document.getElementById('close-vacancy-modal'),
    tableBody: document.querySelector('#vacancy-table tbody'),
    editModal: document.getElementById('vacancy-edit-modal'),
    editForm: document.getElementById('vacancy-edit-form'),
    closeEditModalBtn: document.getElementById('close-vacancy-edit-modal'),
    viewModal: document.getElementById('vacancy-view-modal'),
    closeViewModalBtn: document.getElementById('close-vacancy-view-modal'),
    formDeptSelect: document.getElementById('departamento'),
    formSetorSelect: document.getElementById('setor'),
    editDeptSelect: document.getElementById('edit-departamento'),
    editSetorSelect: document.getElementById('edit-setor')
  };

  const truncate = (text, max = 120) => {
    if (!text) return '';
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  };

  const showModal = (modal) => {
    if (!modal) return;
    modal.classList.add('open');
    document.body.classList.add('modal-open');
  };

  const hideModal = (modal) => {
    if (!modal) return;
    modal.classList.remove('open');
    if (!document.querySelector('.modal.open')) {
      document.body.classList.remove('modal-open');
    }
  };

  const attachModalDismiss = (modal, closeFn) => {
    if (!modal) return;
    modal.addEventListener('click', (event) => {
      if (event.target === modal) closeFn();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && modal.classList.contains('open')) {
        closeFn();
      }
    });
  };

  function renderDepartamentoSelect(select, placeholderText = 'Selecione') {
    if (!select) return;
    const currentValue = select.value;
    select.innerHTML = `<option value="">${placeholderText}</option>`;
    state.departamentos
      .slice()
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      .forEach((dept) => {
        const option = document.createElement('option');
        option.value = dept.id;
        option.textContent = dept.nome;
        select.appendChild(option);
      });
    if (currentValue && select.querySelector(`option[value="${currentValue}"]`)) {
      select.value = currentValue;
    } else {
      select.value = '';
    }
    select.disabled = state.departamentos.length === 0;
  }

  function renderSetorSelect(select, departamentoId, selectedId = '') {
    if (!select) return;
    if (!departamentoId) {
      select.innerHTML = '<option value="">Selecione um departamento primeiro</option>';
      select.value = '';
      select.disabled = true;
      return;
    }
    const options = state.setores
      .filter((setor) => setor.departamentoId === String(departamentoId))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    select.innerHTML = '<option value="">Selecione um setor</option>';
    options.forEach((setor) => {
      const option = document.createElement('option');
      option.value = setor.id;
      option.textContent = setor.nome;
      select.appendChild(option);
    });
    select.disabled = options.length === 0;
    const desiredValue = selectedId || select.value;
    if (desiredValue && select.querySelector(`option[value="${desiredValue}"]`)) {
      select.value = desiredValue;
    } else {
      select.value = '';
    }
  }

  const resetFormSelects = () => {
    renderDepartamentoSelect(elements.formDeptSelect, 'Selecione um departamento');
    renderSetorSelect(elements.formSetorSelect, '', '');
  };

  async function loadDepartamentos() {
    try {
      const params = new URLSearchParams({
        status: 'Ativo',
        per_page: 200,
        page: 1,
        sortBy: 'nome',
        sortDir: 'asc'
      });
      const response = await apiFetch(`/departamentos?${params.toString()}`);
      if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!response.ok) {
        throw new Error('Falha ao carregar departamentos.');
      }
      const data = await response.json();
      const items = data.items ?? data.data ?? [];
      state.departamentos = items
        .map((item) => ({
          id: String(item.id_departamento ?? item.id ?? item.departamento_id ?? ''),
          nome: item.nome ?? ''
        }))
        .filter((item) => item.id && item.nome);
    } catch (error) {
      console.error(error);
      mensagem('alerta', 'N\u00e3o foi poss\u00edvel carregar os departamentos.');
      state.departamentos = [];
    } finally {
      renderDepartamentoSelect(elements.formDeptSelect, 'Selecione um departamento');
      renderDepartamentoSelect(elements.editDeptSelect, 'Selecione um departamento');
    }
  }

  async function loadSetores() {
    try {
      const params = new URLSearchParams({
        status: 'Ativo',
        per_page: 200,
        page: 1
      });
      const response = await apiFetch(`/cargos?${params.toString()}`);
      if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!response.ok) {
        throw new Error('Falha ao carregar setores.');
      }
      const data = await response.json();
      const items = data.items ?? data.data ?? [];
      state.setores = items
        .map((item) => {
          const departamento = item.departamento || item.department || {};
          const departamentoId = item.departamento_id ?? departamento.id_departamento ?? departamento.id ?? null;
          return {
            id: String(item.id_cargo ?? item.id ?? item.cargo_id ?? ''),
            nome: item.nome ?? '',
            departamentoId: departamentoId ? String(departamentoId) : ''
          };
        })
        .filter((item) => item.id && item.nome && item.departamentoId);
    } catch (error) {
      console.error(error);
      mensagem('alerta', 'N\u00e3o foi poss\u00edvel carregar os setores.');
      state.setores = [];
    } finally {
      renderSetorSelect(elements.formSetorSelect, elements.formDeptSelect?.value ?? '', '');
      renderSetorSelect(elements.editSetorSelect, elements.editDeptSelect?.value ?? '', '');
    }
  }

  async function loadReferenceData() {
    await Promise.all([loadDepartamentos(), loadSetores()]);
    if (elements.formDeptSelect) {
      elements.formDeptSelect.addEventListener('change', (event) => {
        renderSetorSelect(elements.formSetorSelect, event.target.value, '');
      });
    }
    if (elements.editDeptSelect) {
      elements.editDeptSelect.addEventListener('change', (event) => {
        renderSetorSelect(elements.editSetorSelect, event.target.value, '');
      });
    }
  }

  async function loadVagas() {
    if (!elements.tableBody) return;
    elements.tableBody.innerHTML = '<tr><td colspan="5">Carregando...</td></tr>';
    try {
      const res = await apiFetch('/vagas');
      if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!res.ok) throw new Error('Falha ao buscar vagas.');
      const data = await res.json();
      const vagas = Array.isArray(data?.vagas) ? data.vagas : [];
      if (!vagas.length) {
        elements.tableBody.innerHTML = '<tr><td colspan="5">Nenhuma vaga encontrada.</td></tr>';
        return;
      }
      const rows = vagas.map((vaga) => {
        const departamentoNome = vaga?.departamentoRef?.nome ?? vaga.departamento ?? '';
        const setorNome = vaga?.setorRef?.nome ?? '';
        const descricao = truncate(vaga.descricao ?? '', 160);
        return `
          <tr class="vacancy-row" data-id="${vaga.id_vaga ?? ''}">
            <td data-label="T\u00edtulo">${vaga.titulo ?? ''}</td>
            <td data-label="Departamento">${departamentoNome}</td>
            <td data-label="Setor">${setorNome || '-'}</td>
            <td data-label="Descri\u00e7\u00e3o">${descricao}</td>
            <td data-label="A\u00e7\u00f5es">
              <button class="action-btn js-edit" data-id="${vaga.id_vaga ?? ''}">Editar</button>
              <button class="action-btn danger js-delete" data-id="${vaga.id_vaga ?? ''}">Excluir</button>
            </td>
          </tr>`;
      }).join('');
      elements.tableBody.innerHTML = rows;
    } catch (error) {
      console.error(error);
      elements.tableBody.innerHTML = '<tr><td colspan="5">Erro ao carregar vagas.</td></tr>';
      mensagem('erro', 'N\u00e3o foi poss\u00edvel carregar as vagas.');
    }
  }

  async function fetchVaga(id) {
    const res = await apiFetch(`/vagas/${id}`);
    if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) {
      throw new Error('Sem permiss\u00e3o');
    }
    if (!res.ok) throw new Error('Falha ao buscar vaga.');
    const data = await res.json();
    return data.vaga;
  }

  function setFieldValue(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value ?? '';
  }

  function fillView(vaga) {
    setFieldValue('view-titulo', vaga.titulo);
    const departamentoNome = vaga?.departamentoRef?.nome ?? vaga.departamento ?? '';
    const setorNome = vaga?.setorRef?.nome ?? '';
    setFieldValue('view-departamento', departamentoNome);
    setFieldValue('view-setor', setorNome);
    setFieldValue('view-descricao', vaga.descricao);
    setFieldValue('view-requisitos', vaga.requisitos);
    setFieldValue('view-diferenciais', vaga.diferenciais);
    setFieldValue('view-local', vaga.local);
    setFieldValue('view-cargahoraria', vaga.cargahoraria);
    setFieldValue('view-nivel', vaga.nivel);
    if (vaga.prazocandidatura) {
      const d = new Date(vaga.prazocandidatura);
      setFieldValue('view-prazocandidatura', Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR'));
    } else {
      setFieldValue('view-prazocandidatura', '');
    }
    setFieldValue('view-gestorresponsavel', vaga.gestorresponsavel);
    setFieldValue('view-tags', Array.isArray(vaga.tags) ? vaga.tags.join(', ') : '');
    setFieldValue('view-situacao', vaga.situacao ? 'Ativa' : 'Inativa');
  }

  function fillEdit(vaga) {
    setFieldValue('edit-id', vaga.id_vaga);
    setFieldValue('edit-titulo', vaga.titulo);
    setFieldValue('edit-descricao', vaga.descricao);
    setFieldValue('edit-requisitos', vaga.requisitos);
    setFieldValue('edit-diferenciais', vaga.diferenciais);
    setFieldValue('edit-local', vaga.local);
    setFieldValue('edit-cargahoraria', vaga.cargahoraria);
    setFieldValue('edit-nivel', vaga.nivel);
    setFieldValue('edit-gestorresponsavel', vaga.gestorresponsavel);
    setFieldValue('edit-tags', Array.isArray(vaga.tags) ? vaga.tags.join(', ') : '');
    const situacaoSelect = document.getElementById('edit-situacao');
    if (situacaoSelect) situacaoSelect.value = vaga.situacao ? 'true' : 'false';

    if (vaga.prazocandidatura) {
      const d = new Date(vaga.prazocandidatura);
      if (!Number.isNaN(d.getTime())) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        setFieldValue('edit-prazocandidatura', `${yyyy}-${mm}-${dd}`);
      } else {
        setFieldValue('edit-prazocandidatura', '');
      }
    } else {
      setFieldValue('edit-prazocandidatura', '');
    }

    const departamentoId = String(vaga.departamento_id ?? vaga.departamentoRef?.id_departamento ?? '');
    if (elements.editDeptSelect) {
      elements.editDeptSelect.value = departamentoId;
      renderSetorSelect(elements.editSetorSelect, departamentoId, String(vaga.setor_id ?? vaga.setorRef?.id_cargo ?? ''));
    }
  }

  function collectFormValues(prefix = '') {
    const fields = [
      'titulo',
      'departamento',
      'setor',
      'descricao',
      'requisitos',
      'diferenciais',
      'local',
      'cargahoraria',
      'nivel',
      'prazocandidatura',
      'gestorresponsavel',
      'tags',
      'situacao'
    ];
    return fields.reduce((acc, field) => {
      const el = document.getElementById(prefix ? `${prefix}-${field}` : field);
      acc[field] = (el?.value ?? '').trim();
      return acc;
    }, {});
  }

  function validateRequired(values, labels) {
    for (const [field, label] of Object.entries(labels)) {
      if (!values[field]) {
        mensagem('alerta', `${label} \u00e9 obrigat\u00f3rio!`);
        return false;
      }
    }
    return true;
  }

  function buildPayload(values) {
    return {
      titulo: values.titulo,
      descricao: values.descricao,
      requisitos: values.requisitos,
      diferenciais: values.diferenciais,
      local: values.local,
      cargahoraria: values.cargahoraria,
      nivel: values.nivel,
      prazocandidatura: values.prazocandidatura,
      gestorresponsavel: values.gestorresponsavel,
      situacao: values.situacao === 'true',
      tags: values.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      departamento_id: Number(values.departamento),
      setor_id: Number(values.setor)
    };
  }

  async function handleCreate(event) {
    event.preventDefault();
    const values = collectFormValues('');
    const requiredLabels = {
      titulo: 'T\u00edtulo',
      departamento: 'Departamento',
      setor: 'Setor',
      descricao: 'Descri\u00e7\u00e3o',
      requisitos: 'Requisitos',
      diferenciais: 'Diferenciais',
      local: 'Local',
      cargahoraria: 'Carga hor\u00e1ria',
      nivel: 'N\u00edvel',
      prazocandidatura: 'Prazo para candidatura',
      gestorresponsavel: 'Gestor Respons\u00e1vel',
      tags: 'Tags',
      situacao: 'Situa\u00e7\u00e3o'
    };
    if (!validateRequired(values, requiredLabels)) return;
    const payload = buildPayload(values);
    if (!payload.tags.length) {
      mensagem('alerta', 'Informe ao menos uma tag.');
      return;
    }
    try {
      const response = await apiFetch('/vagas/register', {
        method: 'POST',
        headers: { 'Content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        mensagem('sucesso', 'Vaga registrada com sucesso!');
        elements.form.reset();
        renderSetorSelect(elements.formSetorSelect, '', '');
        hideModal(elements.modal);
        await loadVagas();
      } else if (response.status === 409 && data?.message) {
        mensagem('alerta', data.message);
      } else {
        mensagem('erro', data?.message || 'Falha no registro. Verifique os dados informados.');
      }
    } catch (error) {
      console.error(error);
      mensagem('erro', 'N\u00e3o foi poss\u00edvel registrar a vaga.');
    }
  }

  async function handleEditSubmit(event) {
    event.preventDefault();
    const id = document.getElementById('edit-id')?.value;
    if (!id) return;
    const values = collectFormValues('edit');
    const requiredLabels = {
      titulo: 'T\u00edtulo',
      departamento: 'Departamento',
      setor: 'Setor',
      descricao: 'Descri\u00e7\u00e3o'
    };
    if (!validateRequired(values, requiredLabels)) return;
    const payload = buildPayload(values);
    try {
      const response = await apiFetch(`/vagas/${id}`, {
        method: 'PUT',
        headers: { 'Content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        mensagem('sucesso', 'Vaga atualizada com sucesso!');
        hideModal(elements.editModal);
        await loadVagas();
      } else {
        mensagem('erro', data?.message || 'Falha ao atualizar a vaga.');
      }
    } catch (error) {
      console.error(error);
      mensagem('erro', 'Erro ao atualizar a vaga.');
    }
  }

  function attachTableEvents() {
    if (!elements.tableBody) return;
    elements.tableBody.addEventListener('click', async (event) => {
      const target = event.target;
      const actionBtn = target.closest('button');
      const row = target.closest('tr');
      const id = actionBtn?.dataset.id || row?.dataset.id;
      if (!row || !id) return;

      if (actionBtn?.classList.contains('js-edit')) {
        event.stopPropagation();
        try {
          const vaga = await fetchVaga(id);
          fillEdit(vaga);
          showModal(elements.editModal);
        } catch (error) {
          console.error(error);
          mensagem('erro', 'N\u00e3o foi poss\u00edvel carregar a vaga para edi\u00e7\u00e3o.');
        }
        return;
      }

      if (actionBtn?.classList.contains('js-delete')) {
        event.stopPropagation();
        if (!confirm('Tem certeza que deseja excluir esta vaga?')) return;
        try {
          const res = await apiFetch(`/vagas/${id}`, { method: 'DELETE' });
          if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) return;
          if (res.ok || res.status === 204) {
            mensagem('sucesso', 'Vaga exclu\u00edda com sucesso!');
            await loadVagas();
          } else {
            mensagem('erro', 'Falha ao excluir a vaga.');
          }
        } catch (error) {
          console.error(error);
          mensagem('erro', 'Erro ao excluir a vaga.');
        }
        return;
      }

      try {
        const vaga = await fetchVaga(id);
        fillView(vaga);
        showModal(elements.viewModal);
      } catch (error) {
        console.error(error);
        mensagem('erro', 'N\u00e3o foi poss\u00edvel carregar os detalhes da vaga.');
      }
    });
  }

  function attachModalEvents() {
    if (elements.openModalBtn) elements.openModalBtn.addEventListener('click', () => showModal(elements.modal));
    if (elements.closeModalBtn) elements.closeModalBtn.addEventListener('click', () => hideModal(elements.modal));
    if (elements.closeEditModalBtn) elements.closeEditModalBtn.addEventListener('click', () => hideModal(elements.editModal));
    if (elements.closeViewModalBtn) elements.closeViewModalBtn.addEventListener('click', () => hideModal(elements.viewModal));

    attachModalDismiss(elements.modal, () => hideModal(elements.modal));
    attachModalDismiss(elements.editModal, () => hideModal(elements.editModal));
    attachModalDismiss(elements.viewModal, () => hideModal(elements.viewModal));
  }

  function attachFormEvents() {
    if (elements.form) {
      elements.form.addEventListener('submit', handleCreate);
    }
    if (elements.editForm) {
      elements.editForm.addEventListener('submit', handleEditSubmit);
    }
  }

  // Initialize
  attachModalEvents();
  attachTableEvents();
  attachFormEvents();
  resetFormSelects();
  await loadReferenceData();
  await loadVagas();
});
