const funcionarioService = require('../services/funcionarioService');
const { sendProblem } = require('../utils/problemDetails');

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

  async options(req, res) {
    try {
      const opcoes = await funcionarioService.listarOpcoes();
      res.json(opcoes);
    } catch (error) {
      handleError(res, error, 'Falha ao carregar opções.');
    }
  }
};

