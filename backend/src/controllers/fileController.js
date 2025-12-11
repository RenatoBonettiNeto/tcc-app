const fs = require('fs/promises');
const path = require('path');
const fileService = require('../services/fileService');
const {
  MAX_FILES_PER_USER,
  sanitizeTipo
} = require('../constants/documents');
const { sanitizeSkillsCollection } = require('../utils/validators');

async function safeRemoveUploadedFile(file) {
  if (file?.path) {
    await fs.unlink(file.path).catch(() => {});
  }
}

function buildDownloadUrl(req, id) {
  return `${req.protocol}://${req.get('host')}/api/arquivos/${id}/download`;
}

module.exports = {
  async uploadCurriculo(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Arquivo obrigatorio.' });
      }

      const userId = req.user.id;
      const tipo = sanitizeTipo(req.body?.tipo);
      const originalName = req.file.originalname || '';
      const descricao = typeof req.body?.descricao === 'string' ? req.body.descricao : null;
      const skillsPayload = req.body?.skills;

      if (originalName.length > 255) {
        await safeRemoveUploadedFile(req.file);
        return res.status(400).json({ error: 'Nome de arquivo muito longo.' });
      }

      const total = await fileService.countByUser(userId);
      if (total >= MAX_FILES_PER_USER) {
        await safeRemoveUploadedFile(req.file);
        return res.status(400).json({ error: 'Limite de arquivos atingido (20).' });
      }

      const duplicado = await fileService.findByName({
        userId,
        nome_original: originalName,
        tipo
      });
      if (duplicado) {
        await safeRemoveUploadedFile(req.file);
        return res.status(409).json({ error: 'Arquivo com mesmo nome ja enviado para este tipo.' });
      }

      const registro = await fileService.upload({
        userId,
        file: req.file,
        tipo,
        descricao,
        skills: skillsPayload
      });
      return res.status(201).json({
        mensagem: 'Arquivo enviado com sucesso.',
        arquivo: {
          id: registro.id_arquivo,
          nome_original: registro.nome_original,
          mime_type: registro.mime_type,
          tamanho_bytes: registro.tamanho_bytes,
          tipo: registro.tipo,
          descricao: registro.descricao,
          skills: sanitizeSkillsCollection(registro.skills),
          status: registro.status,
          observacao_recrutador: registro.observacao_recrutador,
          avaliado_por: registro.avaliado_por,
          avaliado_em: registro.avaliado_em,
          is_principal: registro.is_principal,
          criadoEm: registro.criadoEm
        },
        downloadUrl: buildDownloadUrl(req, registro.id_arquivo)
      });
    } catch (err) {
      console.error('Erro upload:', err);
      if (req.file) {
        await safeRemoveUploadedFile(req.file);
      }
      const status = err.status || 400;
      res.status(status).json({ error: err.message || 'Falha no upload.' });
    }
  },

  async listMine(req, res) {
    try {
      const userId = req.user.id;
      const itens = await fileService.listByUser(userId);
      const payload = itens.map((arquivo) => {
        const plain = arquivo.get({ plain: true });
        const vinculos = fileService.buildVinculosFromPlain(plain);
        return {
          id: plain.id_arquivo,
          nome_original: plain.nome_original,
          mime_type: plain.mime_type,
          tamanho_bytes: plain.tamanho_bytes,
          tipo: plain.tipo,
          descricao: plain.descricao || null,
          skills: sanitizeSkillsCollection(plain.skills),
          status: plain.status,
          observacaoRecrutador: plain.observacao_recrutador || null,
          avaliadoPor: plain.avaliado_por || null,
          avaliadoEm: plain.avaliado_em || null,
          is_principal: plain.is_principal,
          criadoEm: plain.criadoEm,
          downloadUrl: buildDownloadUrl(req, plain.id_arquivo),
          vinculos
        };
      });
      res.json(payload);
    } catch (err) {
      console.error('Erro listagem:', err);
      res.status(500).json({ error: 'Falha ao listar arquivos.' });
    }
  },

  async updateMetadata(req, res) {
    try {
      const userId = req.user.id;
      const id = Number(req.params.id);
      const { descricao = null, skills = [] } = req.body || {};
      const atualizado = await fileService.updateMetadata({
        id_arquivo: id,
        userId,
        descricao,
        skills
      });
      if (!atualizado) {
        return res.status(404).json({ error: 'Arquivo nao encontrado.' });
      }
      return res.json({
        mensagem: 'Informacoes atualizadas com sucesso.',
        arquivo: {
          id: atualizado.id_arquivo,
          descricao: atualizado.descricao,
          skills: sanitizeSkillsCollection(atualizado.skills),
          status: atualizado.status
        }
      });
    } catch (err) {
      console.error('Erro ao atualizar metadados do arquivo:', err);
      if (err.status === 409 && err.vinculos) {
        return res.status(409).json({
          error: err.message || 'Documento vinculado a candidaturas.',
          vinculos: err.vinculos
        });
      }
      res.status(err.status || 500).json({ error: err.message || 'Falha ao atualizar dados do documento.' });
    }
  },

  async download(req, res) {
    try {
      const userId = req.user.id;
      const id = Number(req.params.id);
      const item = await fileService.getByIdOwned(id, userId);
      if (!item) return res.status(404).json({ error: 'Arquivo nao encontrado.' });
      const inline = String(req.query?.inline || '').toLowerCase() === '1' || String(req.query?.inline || '').toLowerCase() === 'true';
      const resolvedPath = path.resolve(item.caminho);
      if (inline) {
        res.setHeader('Content-Type', item.mime_type || 'application/octet-stream');
        res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(item.nome_original)}"`);
        return res.sendFile(resolvedPath);
      }
      return res.download(resolvedPath, item.nome_original);
    } catch (err) {
      console.error('Erro download:', err);
      res.status(500).json({ error: 'Falha ao baixar arquivo.' });
    }
  },

  async definirPrincipal(req, res) {
    try {
      const userId = req.user.id;
      const id = Number(req.params.id);
      const atualizado = await fileService.setPrincipal({ id_arquivo: id, userId });
      if (!atualizado) {
        return res.status(404).json({ error: 'Arquivo nao encontrado.' });
      }
      return res.json({
        mensagem: 'Documento marcado como principal.',
        arquivo: {
          id: atualizado.id_arquivo,
          is_principal: atualizado.is_principal
        }
      });
    } catch (err) {
      console.error('Erro definir principal:', err);
      res.status(err.status || 500).json({ error: err.message || 'Falha ao definir principal.' });
    }
  },

  async renomear(req, res) {
    try {
      const userId = req.user.id;
      const id = Number(req.params.id);
      const { nome } = req.body || {};

      if (!nome || typeof nome !== 'string') {
        return res.status(400).json({ error: 'Novo nome obrigatorio.' });
      }

      if (nome.length > 255) {
        return res.status(400).json({ error: 'Nome muito longo. Limite de 255 caracteres.' });
      }

      const arquivoAtual = await fileService.getByIdOwned(id, userId);
      if (!arquivoAtual) {
        return res.status(404).json({ error: 'Arquivo nao encontrado.' });
      }

      const duplicado = await fileService.findByName({
        userId,
        nome_original: nome,
        tipo: arquivoAtual.tipo
      });
      if (duplicado && duplicado.id_arquivo !== id) {
        return res.status(409).json({ error: 'Ja existe arquivo com este nome para o mesmo tipo.' });
      }

      const atualizado = await fileService.rename({ id_arquivo: id, userId, novoNome: nome });
      return res.json({
        mensagem: 'Arquivo renomeado com sucesso.',
        arquivo: {
          id: atualizado.id_arquivo,
          nome_original: atualizado.nome_original
        }
      });
    } catch (err) {
      console.error('Erro renomear:', err);
      res.status(500).json({ error: 'Falha ao renomear arquivo.' });
    }
  },

  async remover(req, res) {
    try {
      const userId = req.user.id;
      const id = Number(req.params.id);
      const removido = await fileService.remove({ id_arquivo: id, userId });
      if (!removido) {
        return res.status(404).json({ error: 'Arquivo nao encontrado.' });
      }
      return res.status(204).send();
    } catch (err) {
      console.error('Erro remover:', err);
      if (err.status === 409 && err.vinculos) {
        return res.status(409).json({
          error: err.message || 'Documento vinculado a candidaturas.',
          vinculos: err.vinculos
        });
      }
      res.status(500).json({ error: 'Falha ao excluir arquivo.' });
    }
  }
};
