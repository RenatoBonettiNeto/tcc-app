import { apiFetch } from './api/apiFetch.js';
import { mensagem } from './padrao.js';

async function carregarArquivos() {
  try {
    const resp = await apiFetch('/arquivos/me', { method: 'GET' });
    if (resp.status === 401) {
      window.location.href = 'login.html';
      return;
    }
    const itens = await resp.json();
    const ul = document.getElementById('arquivos-lista');
    ul.innerHTML = '';
    itens.forEach(a => {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.textContent = `${a.nome_original} (${Math.round(a.tamanho_bytes/1024)} KB)`;
      link.href = `${location.origin.replace(':3000', ':8000')}/api/arquivos/${a.id}/download`;
      link.target = '_blank';
      li.appendChild(link);
      ul.appendChild(li);
    });
  } catch (err) {
    console.error(err);
    mensagem('erro', 'Falha ao carregar arquivos.');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('upload-form');
  const input = document.getElementById('curriculo');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!input.files || input.files.length === 0) {
      mensagem('alerta', 'Selecione um arquivo.');
      return;
    }
    const file = input.files[0];
    const formData = new FormData();
    formData.append('arquivo', file);
    formData.append('tipo', 'curriculo');

    try {
      const resp = await apiFetch('/arquivos/upload', {
        method: 'POST',
        body: formData
      });
      const data = await resp.json();
      if (!resp.ok) {
        mensagem('erro', data?.error || 'Falha no upload.');
        return;
      }
      mensagem('sucesso', 'Arquivo enviado com sucesso.');
      input.value = '';
      carregarArquivos();
    } catch (err) {
      console.error(err);
      mensagem('erro', 'Erro ao enviar arquivo.');
    }
  });

  carregarArquivos();
});