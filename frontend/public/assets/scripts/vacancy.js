import { mensagem, handleAuthError } from "./padrao.js";
import { apiFetch } from "./api/apiFetch.js";
import { API_BASE_URL } from "./api/apiConfig.js";

const PERMISSION_MESSAGE = 'Voc\u00ea n\u00e3o tem permiss\u00e3o para acessar este recurso.';

document.addEventListener('DOMContentLoaded', async () => {
  const state = {
    departamentos: [],
    setores: [],
    currentVagaId: null,
    currentVagaDetails: null,
    viewTab: 'details',
    applicants: {
      items: [],
      loading: false,
      lastLoadedVagaId: null
    },
    skills: [],
    skillsLoaded: false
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
    viewTabs: document.querySelectorAll('.vacancy-view-tab'),
    viewPanels: document.querySelectorAll('.vacancy-tab-panel'),
    applicantsPanel: document.getElementById('vacancy-view-applicants'),
    applicantsList: document.getElementById('applicants-list'),
    applicantsLoader: document.getElementById('applicants-loader'),
    applicantsEmpty: document.getElementById('applicants-empty'),
    applicantsSummary: document.getElementById('applicants-summary'),
    reopenVacancyBtn: document.getElementById('btn-reopen-vacancy'),
    formDeptSelect: document.getElementById('departamento'),
    formSetorSelect: document.getElementById('setor'),
    editDeptSelect: document.getElementById('edit-departamento'),
    editSetorSelect: document.getElementById('edit-setor'),
    formTagsSelect: document.getElementById('tags'),
    editTagsSelect: document.getElementById('edit-tags')
  };

  const truncate = (text, max = 120) => {
    if (!text) return '';
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  };

  const showModal = (modal) => {
    if (!modal) return;
    modal.classList.add('open');
    document.body.classList.add('modal-open');
    if (modal === elements.viewModal) {
      setViewTab('details');
    }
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

  function renderSkillSelect(select, selectedValues = null) {
    if (!select) return;

    let normalizedSelection = Array.isArray(selectedValues)
      ? selectedValues.map((value) => value.trim()).filter(Boolean)
      : Array.from(select.selectedOptions || [])
        .map((option) => option.value.trim())
        .filter(Boolean);

    if (!normalizedSelection.length && select.dataset.pendingSkills) {
      try {
        const stored = JSON.parse(select.dataset.pendingSkills);
        if (Array.isArray(stored)) {
          normalizedSelection = stored;
        }
      } catch (error) {
        select.dataset.pendingSkills = '[]';
      }
    } else {
      select.dataset.pendingSkills = JSON.stringify(normalizedSelection);
    }

    const selectedSet = new Set(normalizedSelection);
    const listSize = Math.min(Math.max(state.skills.length, 4), 8);

    select.innerHTML = '';
    select.multiple = true;
    if (listSize > 0) {
      select.size = listSize;
    }

    if (!state.skillsLoaded) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Carregando skills...';
      option.disabled = true;
      option.selected = true;
      select.appendChild(option);
      select.disabled = true;
      return;
    }

    if (!state.skills.length) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Nenhuma skill disponível';
      option.disabled = true;
      option.selected = true;
      select.appendChild(option);
      select.disabled = true;
      return;
    }

    select.disabled = false;

    state.skills.forEach((skill) => {
      const option = document.createElement('option');
      option.value = skill.nome;
      option.textContent = skill.nome;
      if (selectedSet.has(skill.nome)) {
        option.selected = true;
        selectedSet.delete(skill.nome);
      }
      select.appendChild(option);
    });

    if (selectedSet.size) {
      selectedSet.forEach((value) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        option.selected = true;
        select.appendChild(option);
      });
    }

    select.dataset.pendingSkills = JSON.stringify(
      Array.from(select.selectedOptions || []).map((option) => option.value.trim()).filter(Boolean)
    );
  }

  const resetFormSelects = () => {
    renderDepartamentoSelect(elements.formDeptSelect, 'Selecione um departamento');
    renderSetorSelect(elements.formSetorSelect, '', '');
    renderSkillSelect(elements.formTagsSelect, []);
    renderSkillSelect(elements.editTagsSelect, []);
  };

  const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  function formatDateTime(value) {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '-';
    return `${dateFormatter.format(date)} às ${date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  }

  function formatStatusLabel(status = '') {
    const normalized = String(status).toLowerCase();
    if (normalized.includes('aprov')) return 'Aprovado';
    if (normalized.includes('triagem')) return 'Em triagem';
    if (normalized.includes('entrevista')) return 'Entrevista';
    if (normalized.includes('nao') || normalized.includes('desconsider')) return 'Não selecionado';
    return 'Recebido';
  }

  function getApplicantDocuments(item) {
    const docs = [];
    const seen = new Set();
    if (item.curriculo?.id) {
      docs.push({
        ...item.curriculo,
        label: 'Currículo principal'
      });
      seen.add(item.curriculo.id);
    }
    if (Array.isArray(item.documentos)) {
      item.documentos.forEach((doc) => {
        if (!doc?.id || seen.has(doc.id)) return;
        docs.push(doc);
        seen.add(doc.id);
      });
    }
    return docs;
  }

  function resetApplicantsState() {
    state.applicants.items = [];
    state.applicants.loading = false;
    state.applicants.lastLoadedVagaId = null;
    if (elements.applicantsList) elements.applicantsList.innerHTML = '';
    if (elements.applicantsEmpty) elements.applicantsEmpty.setAttribute('hidden', '');
    if (elements.applicantsLoader) elements.applicantsLoader.setAttribute('hidden', '');
    if (elements.applicantsSummary) elements.applicantsSummary.textContent = 'Selecione a aba para visualizar os candidatos.';
  }

  function updateReopenButtonVisibility() {
    if (!elements.reopenVacancyBtn) return;
    const isClosed = state.currentVagaDetails?.situacao === false;
    elements.reopenVacancyBtn.hidden = !isClosed;
    elements.reopenVacancyBtn.disabled = false;
  }

  function setViewTab(tab) {
    state.viewTab = tab;
    if (elements.viewTabs?.length) {
      elements.viewTabs.forEach((button) => {
        const isActive = button.dataset.viewTab === tab;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
    }
    if (elements.viewPanels?.length) {
      elements.viewPanels.forEach((panel) => {
        const isActive = panel.dataset.viewPanel === tab;
        panel.classList.toggle('is-active', isActive);
        if (isActive) {
          panel.removeAttribute('hidden');
        } else {
          panel.setAttribute('hidden', '');
        }
      });
    }
    if (tab === 'applicants' && state.currentVagaId) {
      loadApplicants(state.currentVagaId);
    }
  }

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

  async function loadSkills() {
    state.skillsLoaded = false;
    try {
      const params = new URLSearchParams({
        status: 'Ativo',
        per_page: 200,
        page: 1
      });
      const response = await apiFetch(`/skills?${params.toString()}`);
      if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!response.ok) {
        throw new Error('Falha ao carregar skills.');
      }
      const data = await response.json();
      const items = data.items ?? data.data ?? [];
      state.skills = items
        .map((item) => ({
          id: String(item.id ?? item.id_skill ?? ''),
          nome: item.nome ?? '',
          descricao: item.descricao ?? ''
        }))
        .filter((skill) => skill.nome)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    } catch (error) {
      console.error(error);
      mensagem('alerta', 'Não foi possível carregar as skills.');
      state.skills = [];
    } finally {
      state.skillsLoaded = true;
      renderSkillSelect(elements.formTagsSelect);
      renderSkillSelect(elements.editTagsSelect);
    }
  }

  async function loadReferenceData() {
    await Promise.all([loadDepartamentos(), loadSetores(), loadSkills()]);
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
    elements.tableBody.innerHTML = '<tr><td colspan="6">Carregando...</td></tr>';
    try {
      const res = await apiFetch('/vagas');
      if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!res.ok) throw new Error('Falha ao buscar vagas.');
      const data = await res.json();
      const vagas = Array.isArray(data?.vagas) ? data.vagas : [];
      if (!vagas.length) {
        elements.tableBody.innerHTML = '<tr><td colspan="6">Nenhuma vaga encontrada.</td></tr>';
        return;
      }
      const rows = vagas.map((vaga) => {
        const departamentoNome = vaga?.departamentoRef?.nome ?? vaga.departamento ?? '';
        const setorNome = vaga?.setorRef?.nome ?? '';
        const descricao = truncate(vaga.descricao ?? '', 160);
        return `
          <tr class="vacancy-row" data-id="${vaga.id_vaga ?? ''}">
            <td data-label="ID">${vaga.id_vaga ?? '-'}</td>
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
      elements.tableBody.innerHTML = '<tr><td colspan="6">Erro ao carregar vagas.</td></tr>';
      mensagem('erro', 'N\u00e3o foi poss\u00edvel carregar as vagas.');
    }
  }

    function renderApplicants() {
    if (!elements.applicantsList) return;
    if (state.currentVagaId !== state.applicants.lastLoadedVagaId) return;
    const items = state.applicants.items || [];
    if (elements.applicantsLoader) elements.applicantsLoader.setAttribute('hidden', '');
    if (!items.length) {
      elements.applicantsList.innerHTML = '';
      if (elements.applicantsEmpty) elements.applicantsEmpty.removeAttribute('hidden');
      if (elements.applicantsSummary) elements.applicantsSummary.textContent = 'Nenhum funcionário se candidatou ainda.';
      return;
    }
    if (elements.applicantsEmpty) elements.applicantsEmpty.setAttribute('hidden', '');
    const aprovados = items.filter((item) => String(item.status).toLowerCase().includes('aprov')).length;
    if (elements.applicantsSummary) {
      const totalLabel = items.length + ' candidatura' + (items.length !== 1 ? 's' : '');
      const parts = [totalLabel];
      if (aprovados > 0) {
        parts.push(aprovados + ' aprovada' + (aprovados !== 1 ? 's' : ''));
      }
      elements.applicantsSummary.textContent = parts.join(' • ');
    }
    elements.applicantsList.innerHTML = items.map(createApplicantCard).join('');
  }

  function createApplicantCard(item) {
    const funcionario = item.funcionario || {};
    const nome = funcionario.nome || item.nome || 'Funcionário';
    const matriculaInfo = funcionario.matricula ? `Matrícula ${funcionario.matricula}` : '';
    const departamento = funcionario.departamento?.nome || '—';
    const cargo = funcionario.cargo?.nome || '—';
    const email = funcionario.email || item.email || '—';
    const telefone = funcionario.telefone || item.telefone || '—';
    const aplicadoEm = formatDateTime(item.criadoEm);
    const statusLabel = formatStatusLabel(item.status);
    const docs = getApplicantDocuments(item);
    const aceiteInfo = item.aceite_proposta && item.aceite_data
      ? `Confirmado em ${formatDateTime(item.aceite_data)}`
      : 'Aguardando confirmação';
    const isAprovado = String(item.status).toLowerCase().includes('aprov');
    const isReprovado = String(item.status).toLowerCase().includes('nao') || String(item.status).toLowerCase().includes('desconsider');

    const infoBlocks = [
      { label: 'Departamento', value: departamento },
      { label: 'Cargo', value: cargo },
      { label: 'E-mail', value: email },
      { label: 'Telefone', value: telefone },
      { label: 'Candidatou-se em', value: aplicadoEm }
    ];

    const infoMarkup = infoBlocks.map((block) => (
      `<div>
        <span>${block.label}</span>
        <strong>${block.value || '—'}</strong>
      </div>`
    )).join('');

    const docsMarkup = docs.length
      ? `<ul class="applicant-docs-list">
          ${docs.map((doc) => {
            const label = doc.label || doc.nome || 'Documento';
            const href = doc.downloadPath ? `${API_BASE_URL}${doc.downloadPath}` : null;
            return `<li>
              <span>${label}</span>
              ${href ? `<a href="${href}" target="_blank" rel="noopener">Baixar</a>` : ''}
            </li>`;
          }).join('')}
        </ul>`
      : '<p class="applicant-meta">Nenhum documento disponível.</p>';

    return `
      <article class="applicant-card" data-candidatura="${item.id}">
        <header class="applicant-card-header">
          <div>
            <h4 class="applicant-name">${nome}</h4>
            ${matriculaInfo ? `<span class="applicant-meta">${matriculaInfo}</span>` : ''}
          </div>
          <span class="applicant-status" data-status="${item.status || ''}">${statusLabel}</span>
        </header>
        <div class="applicant-details">
          <div class="applicant-info">
            ${infoMarkup}
          </div>
          <div class="applicant-docs">
            <h5>Documentos anexados</h5>
            ${docsMarkup}
          </div>
        </div>
        <div class="applicant-note">
          <label for="applicant-note-${item.id}">Observações para o funcionário</label>
          <textarea id="applicant-note-${item.id}" data-candidatura="${item.id}" placeholder="Compartilhe feedbacks, próximos passos ou orientações.">${item.observacao_recrutador ?? ''}</textarea>
          <button type="button" class="applicant-action-btn outline" data-action="save-note" data-id="${item.id}">Salvar observações</button>
        </div>
        <div class="applicant-actions">
          <div class="applicant-actions-row">
            <label class="applicant-switch">
              <input type="checkbox" data-action="toggle-aceite" data-id="${item.id}" ${item.aceite_proposta ? 'checked' : ''}>
              Funcionário alinhado com a proposta
            </label>
            <span class="applicant-meta">${aceiteInfo}</span>
          </div>
          <div class="applicant-buttons">
            <button type="button" class="applicant-action-btn danger" data-action="reject" data-id="${item.id}" ${isReprovado ? 'disabled' : ''}>${isReprovado ? 'Desconsiderado' : 'Desconsiderar'}</button>
            <button type="button" class="applicant-action-btn primary" data-action="accept" data-id="${item.id}" ${isAprovado ? 'disabled' : ''}>${isAprovado ? 'Selecionado' : 'Aceitar funcionário'}</button>
          </div>
        </div>
      </article>
    `;
  }

  async function loadApplicants(vagaId) {
    if (!elements.applicantsList || !vagaId) return;
    state.applicants.loading = true;
    state.applicants.lastLoadedVagaId = vagaId;
    if (elements.applicantsLoader) elements.applicantsLoader.removeAttribute('hidden');
    if (elements.applicantsEmpty) elements.applicantsEmpty.setAttribute('hidden', '');
    try {
      const res = await apiFetch(`/vagas/${vagaId}/candidaturas`);
      if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!res.ok) throw new Error('Falha ao carregar candidatos.');
      const data = await res.json();
      if (state.currentVagaId !== vagaId) return;
      state.currentVagaDetails = data?.vaga ?? state.currentVagaDetails;
      state.applicants.items = Array.isArray(data?.candidaturas) ? data.candidaturas : [];
      updateReopenButtonVisibility();
      renderApplicants();
    } catch (error) {
      console.error(error);
      if (elements.applicantsLoader) elements.applicantsLoader.setAttribute('hidden', '');
      if (elements.applicantsEmpty) {
        elements.applicantsEmpty.textContent = 'Erro ao carregar candidatos.';
        elements.applicantsEmpty.removeAttribute('hidden');
      }
      mensagem('erro', 'Não foi possível carregar os candidatos da vaga.');
    } finally {
      state.applicants.loading = false;
    }
  }
  function renderApplicants() {
    if (!elements.applicantsList) return;
    if (state.currentVagaId !== state.applicants.lastLoadedVagaId) return;
    const items = state.applicants.items || [];
    if (elements.applicantsLoader) elements.applicantsLoader.setAttribute('hidden', '');
    if (!items.length) {
      elements.applicantsList.innerHTML = '';
      if (elements.applicantsEmpty) elements.applicantsEmpty.removeAttribute('hidden');
      if (elements.applicantsSummary) elements.applicantsSummary.textContent = 'Nenhum funcionário se candidatou ainda.';
      return;
    }
    if (elements.applicantsEmpty) elements.applicantsEmpty.setAttribute('hidden', '');
    const aprovados = items.filter((item) => String(item.status).toLowerCase().includes('aprov')).length;
    if (elements.applicantsSummary) {
      const totalLabel = `${items.length} candidatura${items.length > 1 ? 's' : ''}`;
      const parts = [totalLabel];
      if (aprovados > 0) parts.push(`${aprovados} aprovada${aprovados > 1 ? 's' : ''}`);
      elements.applicantsSummary.textContent = parts.join(' • ');
    }
    elements.applicantsList.innerHTML = items.map(createApplicantCard).join('');
  }

  function createApplicantCard(item) {
    const funcionario = item.funcionario || {};
    const nome = funcionario.nome || item.nome || 'Funcionário';
    const matriculaInfo = funcionario.matricula ? `Matrícula ${funcionario.matricula}` : '';
    const departamento = funcionario.departamento?.nome || '—';
    const cargo = funcionario.cargo?.nome || '—';
    const email = funcionario.email || item.email || '—';
    const telefone = funcionario.telefone || item.telefone || '—';
    const aplicadoEm = formatDateTime(item.criadoEm);
    const statusLabel = formatStatusLabel(item.status);
    const docs = getApplicantDocuments(item);
    const aceiteInfo = item.aceite_proposta && item.aceite_data ? `Confirmado em ${formatDateTime(item.aceite_data)}` : 'Aguardando confirmação';
    const isAprovado = String(item.status).toLowerCase().includes('aprov');
    const isReprovado = String(item.status).toLowerCase().includes('nao') || String(item.status).toLowerCase().includes('desconsider');

    const infoBlocks = [
      { label: 'Departamento', value: departamento },
      { label: 'Cargo', value: cargo },
      { label: 'E-mail', value: email },
      { label: 'Telefone', value: telefone },
      { label: 'Candidatou-se em', value: aplicadoEm }
    ];

    const infoMarkup = infoBlocks.map((block) => (
      `<div>
        <span>${block.label}</span>
        <strong>${block.value || '—'}</strong>
      </div>`
    )).join('');

    const docsMarkup = docs.length
      ? `<ul class="applicant-docs-list">
          ${docs.map((doc) => {
            const label = doc.label || doc.nome || 'Documento';
            const href = doc.downloadPath ? `${API_BASE_URL}${doc.downloadPath}` : null;
            return `<li>
              <span>${label}</span>
              ${href ? `<a href="${href}" target="_blank" rel="noopener">Baixar</a>` : ''}
            </li>`;
          }).join('')}
        </ul>`
      : '<p class="applicant-meta">Nenhum documento disponível.</p>';

    return `
      <article class="applicant-card" data-candidatura="${item.id}">
        <header class="applicant-card-header">
          <div>
            <h4 class="applicant-name">${nome}</h4>
            ${matriculaInfo ? `<span class="applicant-meta">${matriculaInfo}</span>` : ''}
          </div>
          <span class="applicant-status" data-status="${item.status || ''}">${statusLabel}</span>
        </header>
        <div class="applicant-details">
          <div class="applicant-info">
            ${infoMarkup}
          </div>
          <div class="applicant-docs">
            <h5>Documentos anexados</h5>
            ${docsMarkup}
          </div>
        </div>
        <div class="applicant-note">
          <label for="applicant-note-${item.id}">Observações para o funcionário</label>
          <textarea id="applicant-note-${item.id}" data-candidatura="${item.id}" placeholder="Compartilhe feedbacks, próximos passos ou orientações.">${item.observacao_recrutador ?? ''}</textarea>
          <button type="button" class="applicant-action-btn outline" data-action="save-note" data-id="${item.id}">Salvar observações</button>
        </div>
        <div class="applicant-actions">
          <div class="applicant-actions-row">
            <label class="applicant-switch">
              <input type="checkbox" data-action="toggle-aceite" data-id="${item.id}" ${item.aceite_proposta ? 'checked' : ''}>
              Funcionário alinhado com a proposta
            </label>
            <span class="applicant-meta">${aceiteInfo}</span>
          </div>
          <div class="applicant-buttons">
            <button type="button" class="applicant-action-btn danger" data-action="reject" data-id="${item.id}" ${isReprovado ? 'disabled' : ''}>${isReprovado ? 'Desconsiderado' : 'Desconsiderar'}</button>
            <button type="button" class="applicant-action-btn primary" data-action="accept" data-id="${item.id}" ${isAprovado ? 'disabled' : ''}>${isAprovado ? 'Selecionado' : 'Aceitar funcionário'}</button>
          </div>
        </div>
      </article>
    `;
  }

  async function loadApplicants(vagaId) {
    if (!elements.applicantsList || !vagaId) return;
    state.applicants.loading = true;
    state.applicants.lastLoadedVagaId = vagaId;
    if (elements.applicantsLoader) elements.applicantsLoader.removeAttribute('hidden');
    if (elements.applicantsEmpty) elements.applicantsEmpty.setAttribute('hidden', '');
    try {
      const res = await apiFetch(`/vagas/${vagaId}/candidaturas`);
      if (await handleAuthError(res, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!res.ok) throw new Error('Falha ao carregar candidatos.');
      const data = await res.json();
      if (state.currentVagaId !== vagaId) return;
      state.currentVagaDetails = data?.vaga ?? state.currentVagaDetails;
      state.applicants.items = Array.isArray(data?.candidaturas) ? data.candidaturas : [];
      updateReopenButtonVisibility();
      renderApplicants();
    } catch (error) {
      console.error(error);
      if (elements.applicantsLoader) elements.applicantsLoader.setAttribute('hidden', '');
      if (elements.applicantsEmpty) {
        elements.applicantsEmpty.textContent = 'Erro ao carregar candidatos.';
        elements.applicantsEmpty.removeAttribute('hidden');
      }
      mensagem('erro', 'Não foi possível carregar os candidatos da vaga.');
    } finally {
      state.applicants.loading = false;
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
    resetApplicantsState();
    state.currentVagaId = vaga.id_vaga ?? null;
    state.currentVagaDetails = vaga;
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
    const situacaoLabel = vaga.situacao ? 'Aberta' : 'Concluída';
    setFieldValue('view-situacao', situacaoLabel);
    updateReopenButtonVisibility();
    loadApplicants(vaga.id_vaga);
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
    renderSkillSelect(elements.editTagsSelect, Array.isArray(vaga.tags) ? vaga.tags : []);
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

  async function saveApplicantObservation(id) {
    if (!state.currentVagaId || !id) return;
    const textarea = document.querySelector(`textarea[data-candidatura="${id}"]`);
    const button = document.querySelector(`button[data-action="save-note"][data-id="${id}"]`);
    const observacao = textarea?.value?.trim() || '';
    try {
      if (button) button.disabled = true;
      const response = await apiFetch(`/vagas/${state.currentVagaId}/candidaturas/${id}`, {
        method: 'PATCH',
        headers: { 'Content-type': 'application/json' },
        body: JSON.stringify({ observacao })
      });
      if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        mensagem('erro', data?.message || 'Falha ao salvar observações.');
        return;
      }
      mensagem('sucesso', 'Observações atualizadas.');
      await loadApplicants(state.currentVagaId);
    } catch (error) {
      console.error(error);
      mensagem('erro', 'Não foi possível salvar as observações.');
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function toggleApplicantAgreement(id, aceite) {
    if (!state.currentVagaId || !id) return;
    try {
      const response = await apiFetch(`/vagas/${state.currentVagaId}/candidaturas/${id}`, {
        method: 'PATCH',
        headers: { 'Content-type': 'application/json' },
        body: JSON.stringify({ aceite_proposta: aceite })
      });
      if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        mensagem('erro', data?.message || 'Falha ao registrar confirmação.');
        return;
      }
      await loadApplicants(state.currentVagaId);
    } catch (error) {
      console.error(error);
      mensagem('erro', 'Erro ao atualizar confirmação de proposta.');
    }
  }

  async function acceptApplicant(id) {
    if (!state.currentVagaId || !id) return;
    if (!confirm('Deseja aceitar este funcionário para a vaga? A vaga será concluída.')) return;
    try {
      const response = await apiFetch(`/vagas/${state.currentVagaId}/candidaturas/${id}/aceitar`, { method: 'POST' });
      if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        mensagem('erro', data?.message || 'Falha ao aceitar o funcionário.');
        return;
      }
      mensagem('sucesso', 'Funcionário vinculado à vaga.');
      await Promise.all([loadVagas(), loadApplicants(state.currentVagaId)]);
    } catch (error) {
      console.error(error);
      mensagem('erro', 'Erro ao aceitar o funcionário.');
    }
  }

  async function rejectApplicant(id) {
    if (!state.currentVagaId || !id) return;
    if (!confirm('Confirma desconsiderar este funcionário para a vaga?')) return;
    try {
      const response = await apiFetch(`/vagas/${state.currentVagaId}/candidaturas/${id}/desconsiderar`, { method: 'POST' });
      if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        mensagem('erro', data?.message || 'Falha ao desconsiderar o funcionário.');
        return;
      }
      mensagem('sucesso', 'Funcionário desconsiderado.');
      await loadApplicants(state.currentVagaId);
    } catch (error) {
      console.error(error);
      mensagem('erro', 'Erro ao desconsiderar o funcionário.');
    }
  }

  async function reopenCurrentVaga() {
    if (!state.currentVagaId || !elements.reopenVacancyBtn) return;
    if (!confirm('Deseja reabrir esta vaga e desvincular o funcionário selecionado?')) return;
    elements.reopenVacancyBtn.disabled = true;
    try {
      const response = await apiFetch(`/vagas/${state.currentVagaId}/reabrir`, { method: 'POST' });
      if (await handleAuthError(response, { fallbackMessage: PERMISSION_MESSAGE })) return;
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        mensagem('erro', data?.message || 'Falha ao reabrir a vaga.');
        return;
      }
      mensagem('sucesso', 'Vaga reaberta.');
      await Promise.all([loadVagas(), loadApplicants(state.currentVagaId)]);
    } catch (error) {
      console.error(error);
      mensagem('erro', 'Erro ao reabrir a vaga.');
    } finally {
      elements.reopenVacancyBtn.disabled = false;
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
      if (!el) {
        acc[field] = '';
        return acc;
      }
      if (el.multiple) {
        acc[field] = Array.from(el.selectedOptions || [])
          .map((option) => option.value.trim())
          .filter(Boolean);
      } else {
        acc[field] = (el.value ?? '').trim();
      }
      return acc;
    }, {});
  }

  function validateRequired(values, labels) {
    for (const [field, label] of Object.entries(labels)) {
      const value = values[field];
      const isEmpty =
        value === undefined ||
        value === null ||
        (typeof value === 'string' && !value.trim()) ||
        (Array.isArray(value) && value.length === 0);
      if (isEmpty) {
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
      tags: Array.isArray(values.tags)
        ? values.tags.map((tag) => tag.trim()).filter(Boolean)
        : (values.tags || '')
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
        renderSkillSelect(elements.formTagsSelect, []);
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

    function handleApplicantClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button || !button.dataset.id) return;
    const id = button.dataset.id;
    switch (button.dataset.action) {
      case 'save-note':
        saveApplicantObservation(id);
        break;
      case 'accept':
        acceptApplicant(id);
        break;
      case 'reject':
        rejectApplicant(id);
        break;
      default:
        break;
    }
  }

  function handleApplicantChange(event) {
    const target = event.target;
    if (!target?.dataset?.action || !target.dataset.id) return;
    if (target.dataset.action === 'toggle-aceite') {
      toggleApplicantAgreement(target.dataset.id, target.checked);
    }
  }

  function attachApplicantEvents() {
    if (elements.applicantsList) {
      elements.applicantsList.addEventListener('click', handleApplicantClick);
      elements.applicantsList.addEventListener('change', handleApplicantChange);
    }
    if (elements.viewTabs?.length) {
      elements.viewTabs.forEach((button) => {
        button.addEventListener('click', () => {
          const tab = button.dataset.viewTab || 'details';
          setViewTab(tab);
        });
      });
    }
    if (elements.reopenVacancyBtn) {
      elements.reopenVacancyBtn.addEventListener('click', reopenCurrentVaga);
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
  attachApplicantEvents();
  attachFormEvents();
  resetFormSelects();
  await loadReferenceData();
  await loadVagas();
});
