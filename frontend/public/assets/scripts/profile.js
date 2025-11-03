import { apiFetch } from './api/apiFetch.js';
import { mensagem, handleAuthError } from './padrao.js';

const MAX_FILES_PER_USER = 20;
const VIEWABLE_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg']);
const TIPO_LABEL = {
  curriculo: 'Curriculo',
  certificado: 'Certificado',
  diploma: 'Diploma ou historico',
  comprovante_curso: 'Comprovante de curso online',
  portfolio: 'Portfolio',
  carta_apresentacao: 'Carta de apresentacao',
  comprovante_idioma: 'Comprovante de idioma',
  certificacao_tecnica: 'Certificacao tecnica',
  laudo_pcd: 'Laudo PCD',
  documento_legal: 'Documento legal',
  outro: 'Outro'
};

const PRINCIPAL_ALLOWED_TYPES = new Set(['curriculo', 'certificado', 'diploma', 'comprovante_curso']);

const PERMISSION_MESSAGE = 'Você não tem permissão para acessar este recurso.';
const FUNCIONARIO_PENDING_MESSAGE = 'Detalhes disponíveis após o recrutador vincular seu usuário a um funcionário.';

let documentos = [];
let usuario = null;

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '-';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDateOnly(value) {
  if (!value) return 'Não informado';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Não informado';
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function formatVinculosList(vinculos = []) {
  if (!Array.isArray(vinculos) || !vinculos.length) return '';
  return vinculos
    .map((v) => {
      const titulo = v.vagaTitulo || 'Sem titulo';
      const vagaId = v.vagaId ? `#${v.vagaId}` : '-';
      return `${vagaId} - ${titulo}`;
    })
    .join(', ');
}

function buildVinculosAlertMessage(vinculos = []) {
  const lista = formatVinculosList(vinculos);
  if (!lista) return '';
  return `Este documento esta vinculado as seguintes vagas: ${lista}. Desista da candidatura correspondente para concluir a exclusao.`;
}

function updateDocumentCount() {
  const count = document.getElementById('document-count');
  if (count) {
    count.textContent = `${documentos.length} de ${MAX_FILES_PER_USER} arquivos`; 
  }
}

function setElementText(id, value) {
  const element = document.getElementById(id);
  if (element) {
    element.textContent = value;
  }
}

function fillEmployeeDetails(funcionario) {
  const body = document.getElementById('employee-details-body');
  const empty = document.getElementById('employee-details-empty');
  if (!body || !empty) return;

  if (!funcionario) {
    body.setAttribute('hidden', '');
    empty.removeAttribute('hidden');
    return;
  }

  empty.setAttribute('hidden', '');
  body.removeAttribute('hidden');

  setElementText('employee-detail-matricula', funcionario.matricula || 'Não informado');
  setElementText('employee-detail-status', funcionario.status || 'Não informado');
  setElementText('employee-detail-admissao', formatDateOnly(funcionario.dataAdmissao));
  setElementText('employee-detail-departamento', funcionario.departamento?.nome || 'Não informado');
  setElementText('employee-detail-cargo', funcionario.cargo?.nome || 'Não informado');
  setElementText('employee-detail-modelo', funcionario.modeloTrabalho || 'Não informado');
  setElementText('employee-detail-email', funcionario.emailCorporativo || 'Não informado');
  setElementText('employee-detail-telefone', funcionario.telefone || 'Não informado');

  const gestorNome = funcionario.gestor?.nomeCompleto || null;
  const gestorMatricula = funcionario.gestor?.matricula || null;
  let gestorTexto = 'Não informado';
  if (gestorNome || gestorMatricula) {
    gestorTexto = gestorNome || gestorMatricula || 'Não informado';
    if (gestorNome && gestorMatricula) {
      gestorTexto = `${gestorNome} (${gestorMatricula})`;
    }
  }
  setElementText('employee-detail-gestor', gestorTexto);
}

function updateDetailsButtonState() {
  const detailsButton = document.getElementById('contact-details-button');
  if (!detailsButton) return;
  const hasFuncionario = Boolean(usuario?.funcionario);
  detailsButton.dataset.state = hasFuncionario ? 'vinculado' : 'pendente';
  if (hasFuncionario) {
    detailsButton.removeAttribute('title');
  } else {
    detailsButton.title = FUNCIONARIO_PENDING_MESSAGE;
  }
}

function refreshFuncionarioDetailsUI() {
  updateDetailsButtonState();
  fillEmployeeDetails(usuario?.funcionario || null);
}

function initFuncionarioModal() {
  const modal = document.getElementById('employee-details-modal');
  const openBtn = document.getElementById('contact-details-button');
  const closeBtn = document.getElementById('employee-details-close');
  const backdrop = modal?.querySelector('.modal-backdrop');

  if (!modal || !openBtn || !closeBtn) return;

  const closeModal = () => {
    modal.setAttribute('hidden', '');
    document.removeEventListener('keydown', handleEscape);
    openBtn.focus();
  };

  const handleEscape = (event) => {
    if (event.key === 'Escape') {
      closeModal();
    }
  };

  const openModalHandler = () => {
    if (!usuario?.funcionario) {
      mensagem('alerta', FUNCIONARIO_PENDING_MESSAGE);
      return;
    }
    fillEmployeeDetails(usuario.funcionario);
    modal.removeAttribute('hidden');
    document.addEventListener('keydown', handleEscape);
    closeBtn.focus();
  };

  openBtn.addEventListener('click', openModalHandler);
  closeBtn.addEventListener('click', closeModal);

  if (backdrop) {
    backdrop.addEventListener('click', closeModal);
  }

  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      closeModal();
    }
  });

  updateDetailsButtonState();
}

function renderDocumentList() {
  const tbody = document.getElementById('documents-table');
  const emptyState = document.getElementById('empty-state');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!documentos.length) {
    if (emptyState) emptyState.hidden = false;
    updateDocumentCount();
    return;
  }
  if (emptyState) emptyState.hidden = true;

  documentos.forEach((doc) => {
    const tr = document.createElement('tr');

    const nameTd = document.createElement('td');
    const nameContainer = document.createElement('div');
    nameContainer.classList.add('name-cell');
    const nameSpan = document.createElement('span');
    nameSpan.textContent = doc.nome_original;
    nameContainer.appendChild(nameSpan);
    if (doc.is_principal) {
      const badge = document.createElement('span');
      badge.className = 'badge-principal';
      badge.textContent = 'Principal';
      nameContainer.appendChild(badge);
    }
    const vinculosBadgeTitle = formatVinculosList(doc.vinculos);
    if (vinculosBadgeTitle) {
      const vincBadge = document.createElement('span');
      vincBadge.className = 'badge-linked';
      vincBadge.textContent = 'Vinculado';
      vincBadge.title = vinculosBadgeTitle;
      nameContainer.appendChild(vincBadge);
    }
    nameTd.appendChild(nameContainer);
    tr.appendChild(nameTd);

    const tipoTd = document.createElement('td');
    tipoTd.textContent = TIPO_LABEL[doc.tipo] || doc.tipo;
    tr.appendChild(tipoTd);

    const tamanhoTd = document.createElement('td');
    tamanhoTd.textContent = formatBytes(doc.tamanho_bytes);
    tr.appendChild(tamanhoTd);

    const dataTd = document.createElement('td');
    dataTd.textContent = formatDate(doc.criadoEm);
    tr.appendChild(dataTd);

    const statusTd = document.createElement('td');
    statusTd.textContent = doc.status || 'Enviado';
    tr.appendChild(statusTd);

    const actionTd = document.createElement('td');
    const actionList = document.createElement('div');
    actionList.className = 'action-list';

    const viewBtn = document.createElement('button');
    viewBtn.className = 'action-button';
    viewBtn.type = 'button';
    viewBtn.textContent = 'Ver';
    viewBtn.setAttribute('aria-label', `Visualizar ${doc.nome_original}`);
    viewBtn.addEventListener('click', () => {
      window.open(doc.downloadUrl, '_blank', 'noopener');
    });
    actionList.appendChild(viewBtn);

    const downloadBtn = document.createElement('button');
    downloadBtn.className = 'action-button';
    downloadBtn.type = 'button';
    downloadBtn.textContent = 'Baixar';
    downloadBtn.setAttribute('aria-label', `Baixar ${doc.nome_original}`);
    downloadBtn.addEventListener('click', () => {
      const link = document.createElement('a');
      link.href = doc.downloadUrl;
      link.download = doc.nome_original;
      document.body.appendChild(link);
      link.click();
      link.remove();
    });
    actionList.appendChild(downloadBtn);

    const renameBtn = document.createElement('button');
    renameBtn.className = 'action-button';
    renameBtn.type = 'button';
    renameBtn.textContent = 'Renomear';
    renameBtn.setAttribute('aria-label', `Renomear ${doc.nome_original}`);
    renameBtn.addEventListener('click', () => handleRename(doc));
    actionList.appendChild(renameBtn);

    if (PRINCIPAL_ALLOWED_TYPES.has(doc.tipo) && !doc.is_principal) {
      const principalBtn = document.createElement('button');
      principalBtn.className = 'action-button';
      principalBtn.type = 'button';
      principalBtn.textContent = 'Definir principal';
      principalBtn.addEventListener('click', () => handleSetPrincipal(doc));
      actionList.appendChild(principalBtn);
    }

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'action-button is-danger';
    deleteBtn.type = 'button';
    deleteBtn.textContent = 'Excluir';
    deleteBtn.setAttribute('aria-label', `Excluir ${doc.nome_original}`);
    deleteBtn.addEventListener('click', () => handleDelete(doc));
    actionList.appendChild(deleteBtn);

    actionTd.appendChild(actionList);
    tr.appendChild(actionTd);

    tbody.appendChild(tr);
  });

  updateDocumentCount();
}

async function carregarDocumentos() {
  try {
    const resp = await apiFetch('/arquivos/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!resp.ok) {
      mensagem('erro', 'Falha ao carregar documentos.');
      return;
    }
    documentos = await resp.json();
    renderDocumentList();
  } catch (err) {
    console.error('Erro ao carregar documentos:', err);
    mensagem('erro', 'Falha ao carregar documentos.');
  }
}

async function carregarUsuario() {
  try {
    const resp = await apiFetch('/usuarios/me');
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (!resp.ok) return;
    const data = await resp.json();
    usuario = data.usuario;
    refreshFuncionarioDetailsUI();
    const usernameInput = document.getElementById('contact-username');
    const fullNameInput = document.getElementById('contact-name');
    const emailInput = document.getElementById('contact-email');
    const phoneInput = document.getElementById('contact-phone');
    if (usernameInput) usernameInput.value = usuario?.nome || '';
    if (fullNameInput) fullNameInput.value = usuario?.nomeCompleto || '';
    if (emailInput) emailInput.value = usuario?.email || '';
    if (phoneInput) phoneInput.value = usuario?.telefone || '';
  } catch (err) {
    console.error('Erro ao carregar usuario:', err);
  }
}

async function handleRename(doc) {
  const current = doc.nome_original || '';
  const dotIndex = current.lastIndexOf('.');
  const base = dotIndex > 0 ? current.substring(0, dotIndex) : current;
  const ext = dotIndex > 0 ? current.substring(dotIndex) : '';
  const novoNomeBase = window.prompt('Informe o novo nome do arquivo', base);
  if (novoNomeBase === null) return;
  const trimmed = novoNomeBase.trim();
  if (!trimmed) {
    mensagem('alerta', 'Informe um nome valido.');
    return;
  }
  const finalName = trimmed.toLowerCase().endsWith(ext.toLowerCase()) ? trimmed : `${trimmed}${ext}`;

  try {
    const resp = await apiFetch(`/arquivos/${doc.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: finalName })
    });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      mensagem('erro', data?.error || 'Falha ao renomear.');
      return;
    }
    mensagem('sucesso', 'Arquivo renomeado.');
    await carregarDocumentos();
  } catch (err) {
    console.error('Erro ao renomear:', err);
    mensagem('erro', 'Falha ao renomear arquivo.');
  }
}

async function handleSetPrincipal(doc) {
  try {
    const resp = await apiFetch(`/arquivos/${doc.id}/principal`, { method: 'PATCH' });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      mensagem('erro', data?.error || 'Nao foi possivel definir como principal.');
      return;
    }
    mensagem('sucesso', 'Documento marcado como principal.');
    await Promise.all([carregarDocumentos(), carregarUsuario()]);
  } catch (err) {
    console.error('Erro ao definir principal:', err);
    mensagem('erro', 'Falha ao definir documento principal.');
  }
}

async function handleDelete(doc) {
  if (Array.isArray(doc.vinculos) && doc.vinculos.length) {
    const mensagemVinculo = buildVinculosAlertMessage(doc.vinculos);
    mensagem('alerta', mensagemVinculo);
    return;
  }
  const confirmar = window.confirm(`Excluir o arquivo "${doc.nome_original}"? Esta acao nao pode ser desfeita.`);
  if (!confirmar) return;
  try {
    const resp = await apiFetch(`/arquivos/${doc.id}`, { method: 'DELETE' });
    if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
    if (resp.status === 204) {
      mensagem('sucesso', 'Arquivo removido.');
      await carregarDocumentos();
      await carregarUsuario();
      return;
    }
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 409 && Array.isArray(data?.vinculos) && data.vinculos.length) {
      mensagem('alerta', buildVinculosAlertMessage(data.vinculos));
      return;
    }
    mensagem('erro', data?.error || 'Falha ao excluir arquivo.');
  } catch (err) {
    console.error('Erro ao remover arquivo:', err);
    mensagem('erro', 'Falha ao excluir arquivo.');
  }
}

async function uploadArquivo(file, tipo) {
  const formData = new FormData();
  formData.append('arquivo', file);
  formData.append('tipo', tipo);
  const resp = await apiFetch('/arquivos/upload', {
    method: 'POST',
    body: formData
  });
  if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) {
    throw new Error(PERMISSION_MESSAGE);
  }
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.error || 'Erro no upload.');
  }
  return data;
}

async function processFiles(files, tipo) {
  if (!files.length) return;
  const dropzone = document.getElementById('dropzone');
  dropzone?.classList.add('is-loading');
  try {
    for (const file of files) {
      await uploadArquivo(file, tipo);
    }
    mensagem('sucesso', files.length > 1 ? 'Arquivos enviados.' : 'Arquivo enviado.');
    await carregarDocumentos();
    await carregarUsuario();
  } catch (err) {
    console.error('Erro no upload:', err);
    mensagem('erro', err.message || 'Falha ao enviar arquivo.');
  } finally {
    dropzone?.classList.remove('is-loading');
    const input = document.getElementById('file-input');
    if (input) input.value = '';
  }
}

function initUploadArea() {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-input');
  const selectFilesButton = document.getElementById('select-files');
  const documentType = document.getElementById('document-type');

  if (!dropzone || !fileInput || !selectFilesButton || !documentType) return;

  const getSelectedType = () => documentType.value || 'curriculo';

  selectFilesButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    fileInput.click();
  });
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      fileInput.click();
    }
  });

  dropzone.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });
  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('is-dragover');
  });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
    const files = Array.from(e.dataTransfer.files || []);
    if (!files.length) return;
    processFiles(files, getSelectedType());
  });

  fileInput.addEventListener('change', () => {
    const files = Array.from(fileInput.files || []);
    if (!files.length) return;
    processFiles(files, getSelectedType());
  });
}

function initContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const nome = form.nome?.value?.trim();
    const nomeCompleto = form.nomeCompleto?.value?.trim();
    const email = form.email?.value?.trim();
    const telefone = form.telefone?.value?.trim();

    if (!nome || !nomeCompleto || !email) {
      mensagem('alerta', 'Informe nome de usuario, nome completo e e-mail.');
      return;
    }

    try {
      if (submitBtn) submitBtn.disabled = true;
      const resp = await apiFetch('/usuarios/alteruser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, nomeCompleto, email, telefone })
      });
      if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        mensagem('erro', data?.error || 'Falha ao salvar dados.');
        return;
      }
      mensagem('sucesso', 'Dados salvos.');
      await carregarUsuario();
    } catch (err) {
      console.error('Erro ao salvar contato:', err);
      mensagem('erro', 'Falha ao salvar dados.');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

function initPasswordModal() {
  const modal = document.getElementById('password-modal');
  const openBtn = document.getElementById('change-password-button');
  const cancelBtn = document.getElementById('password-cancel');
  const form = document.getElementById('password-form');
  const backdrop = modal?.querySelector('.modal-backdrop');

  if (!modal || !openBtn || !cancelBtn || !form) return;

  const closeModal = () => {
    modal.setAttribute('hidden', '');
    form.reset();
    document.removeEventListener('keydown', handleEscape);
  };

  const openModal = () => {
    modal.removeAttribute('hidden');
    document.addEventListener('keydown', handleEscape);
    const currentPasswordInput = document.getElementById('current-password');
    currentPasswordInput?.focus();
  };

  const handleEscape = (event) => {
    if (event.key === 'Escape') {
      closeModal();
    }
  };

  openBtn.addEventListener('click', () => {
    openModal();
  });

  cancelBtn.addEventListener('click', () => {
    closeModal();
  });

  if (backdrop) {
    backdrop.addEventListener('click', () => closeModal());
  }

  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      closeModal();
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const senhaAtual = form.senhaAtual?.value?.trim();
    const novaSenha = form.novaSenha?.value?.trim();
    const confirmarSenha = form.confirmarSenha?.value?.trim();

    if (!senhaAtual) {
      mensagem('alerta', 'Informe a senha atual.');
      return;
    }

    if (!novaSenha) {
      mensagem('alerta', 'Informe a nova senha.');
      return;
    }

    if (novaSenha.length < 8) {
      mensagem('alerta', 'A nova senha deve ter pelo menos 8 caracteres!');
      return;
    }

    if (!confirmarSenha) {
      mensagem('alerta', 'Confirme a nova senha.');
      return;
    }

    if (novaSenha !== confirmarSenha) {
      mensagem('alerta', 'As novas senhas nao coincidem!');
      return;
    }

    try {
      if (submitBtn) submitBtn.disabled = true;
      const resp = await apiFetch('/usuarios/alterar-senha', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senhaAtual, novaSenha })
      });
      if (await handleAuthError(resp, { fallbackMessage: PERMISSION_MESSAGE })) return;
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        mensagem('erro', data?.error || 'Falha ao alterar senha.');
        return;
      }
      mensagem('sucesso', data?.mensagem || 'Senha alterada com sucesso.');
      closeModal();
    } catch (err) {
      console.error('Erro ao alterar senha:', err);
      mensagem('erro', 'Falha ao alterar senha.');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  initUploadArea();
  initContactForm();
  initFuncionarioModal();
  initPasswordModal();
  await Promise.all([carregarUsuario(), carregarDocumentos()]);
  updateDocumentCount();
});
