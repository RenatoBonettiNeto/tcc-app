const funcionarioService = require('../services/funcionarioService');
const arquivoService = require('../services/arquivoService');
const { DOCUMENT_STATUS } = require('../constants/documentos');
const { sendProblem } = require('../utils/problemDetails');
const { sanitizeSkillsCollection } = require('../utils/validators');

function handleError(res, error, defaultDetail) {
  const status = error.status || 500;
  const detail = error.message || defaultDetail;
  return sendProblem(res, {
    status,
    title: status >= 500 ? 'Erro interno do servidor' : 'Requisição inválida',
    detail,
    errors: error.errors
  });
}

module.exports = {
  async create(req, res) {
    try {
      const funcionario = await funcionarioService.criarFuncionario(req.body, req.user);
      res.status(201).json({ data: funcionario });
    } catch (error) {
      handleError(res, error, 'Falha ao cadastrar funcionário.');
    }
  },

  async list(req, res) {
    try {
      const resultado = await funcionarioService.listarFuncionarios({
        page: req.query.page,
        perPage: req.query.per_page,
        q: req.query.q,
        status: req.query.status,
        departamento_id: req.query.departamento_id,
        cargo_id: req.query.cargo_id,
        modelo_trabalho: req.query.modelo_trabalho
      });
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao listar funcionários.');
    }
  },

  async show(req, res) {
    try {
      const funcionario = await funcionarioService.getFuncionarioById(req.params.id);
      if (!funcionario) {
        return sendProblem(res, {
          status: 404,
          title: 'Registro não encontrado',
          detail: 'Funcionário não encontrado.'
        });
      }
      res.json({ data: funcionario });
    } catch (error) {
      handleError(res, error, 'Falha ao buscar funcionário.');
    }
  },

  async update(req, res) {
    try {
      const funcionario = await funcionarioService.atualizarFuncionario(req.params.id, req.body);
      res.json({ data: funcionario });
    } catch (error) {
      handleError(res, error, 'Falha ao atualizar funcionário.');
    }
  },

  async remove(req, res) {
    try {
      const resultado = await funcionarioService.removerFuncionario(req.params.id);
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao excluir funcionário.');
    }
  },

  async restore(req, res) {
    try {
      const funcionario = await funcionarioService.restaurarFuncionario(req.params.id);
      res.json({ data: funcionario });
    } catch (error) {
      handleError(res, error, 'Falha ao restaurar funcionário.');
    }
  },


  async listAvailableUsers(req, res) {
    try {
      const resultado = await funcionarioService.listarUsuariosColaboradoresDisponiveis({
        page: req.query.page,
        perPage: req.query.per_page,
        q: req.query.q,
        incluirInativos: req.query.incluirInativos
      });
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao listar usuarios disponiveis.');
    }
  },

  async listLinkedUsers(req, res) {
    try {
      const resultado = await funcionarioService.listarUsuariosColaboradoresVinculados({
        page: req.query.page,
        perPage: req.query.per_page,
        q: req.query.q,
        incluirInativos: req.query.incluirInativos
      });
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao listar usuarios vinculados.');
    }
  },

  async listDocuments(req, res) {
    try {
      const funcionarioId = Number(req.params.id);
      const { funcionario, documentos } = await arquivoService.listByFuncionario(funcionarioId);
      const baseDownloadUrl = `${req.protocol}://${req.get('host')}/api/funcionarios/${funcionarioId}/documentos`;
      const payload = documentos.map((documento) => {
        const plain = documento.get({ plain: true });
        const vinculos = arquivoService.buildVinculosFromPlain(plain);
        return {
          id: plain.id_arquivo,
          nome_original: plain.nome_original,
          tipo: plain.tipo,
          mime_type: plain.mime_type,
          tamanho_bytes: plain.tamanho_bytes,
          descricao: plain.descricao || null,
          skills: sanitizeSkillsCollection(plain.skills),
          status: plain.status,
          observacaoRecrutador: plain.observacao_recrutador || null,
          avaliadoPor: plain.avaliado_por || null,
          avaliadoEm: plain.avaliado_em || null,
          criadoEm: plain.criadoEm,
          vinculos,
          downloadUrl: `${baseDownloadUrl}/${plain.id_arquivo}/download`
        };
      });

      res.json({
        funcionario: {
          id: funcionario.id_funcionario,
          nome: funcionario.nome_completo,
          matricula: funcionario.matricula,
          userId: funcionario.user_id
        },
        documentos: payload
      });
    } catch (error) {
      handleError(res, error, 'Falha ao listar documentos do funcionário.');
    }
  },

  async downloadDocument(req, res) {
    try {
      const funcionarioId = Number(req.params.id);
      const documentoId = Number(req.params.documentoId);
      const { documentos } = await arquivoService.listByFuncionario(funcionarioId);
      const documento = documentos.find((doc) => Number(doc.id_arquivo) === Number(documentoId));
      if (!documento) {
        return sendProblem(res, {
          status: 404,
          title: 'Registro não encontrado',
          detail: 'Documento não encontrado para este funcionário.'
        });
      }
      return res.download(documento.caminho, documento.nome_original);
    } catch (error) {
      console.error('Erro ao baixar documento do funcionário:', error);
      return sendProblem(res, {
        status: error.status || 500,
        title: error.status && error.status < 500 ? 'Requisição inválida' : 'Erro interno do servidor',
        detail: error.message || 'Falha ao baixar documento.'
      });
    }
  },

  async updateDocument(req, res) {
    const funcionarioId = Number(req.params.id);
    const documentoId = Number(req.params.documentoId);
    if (!Number.isInteger(funcionarioId) || funcionarioId <= 0) {
      return sendProblem(res, {
        status: 400,
        title: 'Requisição inválida',
        detail: 'Funcionário inválido.'
      });
    }

    if (!Number.isInteger(documentoId) || documentoId <= 0) {
      return sendProblem(res, {
        status: 400,
        title: 'Requisição inválida',
        detail: 'Documento inválido.'
      });
    }

    const { descricao = null, skills = [] } = req.body || {};

    try {
      const atualizado = await arquivoService.updateForFuncionario({
        funcionarioId,
        arquivoId: documentoId,
        descricao,
        skills
      });

      return res.json({
        mensagem: 'Documento atualizado com sucesso.',
        arquivo: {
          id: atualizado.id_arquivo,
          descricao: atualizado.descricao,
          skills: sanitizeSkillsCollection(atualizado.skills),
          status: atualizado.status
        }
      });
    } catch (error) {
      return handleError(res, error, 'Falha ao atualizar documento do funcionário.');
    }
  },

  async reviewDocument(req, res) {
    const funcionarioId = Number(req.params.id);
    const documentoId = Number(req.params.documentoId);
    const { status, observacao } = req.body || {};

    if (!Number.isInteger(funcionarioId) || funcionarioId <= 0) {
      return sendProblem(res, {
        status: 400,
        title: 'Requisição inválida',
        detail: 'Funcionário inválido.'
      });
    }

    if (!Number.isInteger(documentoId) || documentoId <= 0) {
      return sendProblem(res, {
        status: 400,
        title: 'Requisição inválida',
        detail: 'Documento inválido.'
      });
    }

    const normalizedStatus = typeof status === 'string' ? status.toLowerCase().trim() : '';
    if (![DOCUMENT_STATUS.APROVADO, DOCUMENT_STATUS.REPROVADO].includes(normalizedStatus)) {
      return sendProblem(res, {
        status: 400,
        title: 'Requisição inválida',
        detail: 'Status informado é inválido.'
      });
    }

    const observacaoTexto = typeof observacao === 'string' ? observacao.trim() : '';
    if (!observacaoTexto) {
      return sendProblem(res, {
        status: 400,
        title: 'Requisição inválida',
        detail: 'Informe uma observação para a revisão.'
      });
    }

    const observacaoFormatada = observacaoTexto.slice(0, 2000);

    try {
      const resultado = await arquivoService.reviewDocument({
        arquivoId: documentoId,
        funcionarioId,
        status: normalizedStatus,
        observacao: observacaoFormatada,
        avaliadorId: req.user.id
      });

      res.json({
        mensagem: 'Revisão registrada com sucesso.',
        arquivo: {
          id: resultado.id_arquivo,
          status: resultado.status,
          observacaoRecrutador: resultado.observacao_recrutador,
          avaliadoPor: resultado.avaliado_por,
          avaliadoEm: resultado.avaliado_em
        }
      });
    } catch (error) {
      handleError(res, error, 'Falha ao revisar documento.');
    }
  },

  async options(req, res) {
    try {
      const opcoes = await funcionarioService.listarOpcoes();
      res.json(opcoes);
    } catch (error) {
      handleError(res, error, 'Falha ao carregar opções.');
    }
  }
};

