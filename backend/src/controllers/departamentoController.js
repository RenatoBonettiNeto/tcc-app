const departamentoService = require('../services/departamentoService');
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
      const departamento = await departamentoService.criarDepartamento(req.body, req.user);
      res.status(201).json({ data: departamento });
    } catch (error) {
      handleError(res, error, 'Falha ao criar departamento.');
    }
  },

  async list(req, res) {
    try {
      const includeDeleted = req.user?.tipo === 'R' ? req.query.includeDeleted : false;
      const resultado = await departamentoService.listarDepartamentos({
        page: req.query.page,
        perPage: req.query.per_page || req.query.pageSize,
        q: req.query.q,
        status: req.query.status,
        includeDeleted,
        tree: req.query.tree
      });
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao listar departamentos.');
    }
  },

  async show(req, res) {
    try {
      const includeDeleted = req.user?.tipo === 'R' ? req.query.includeDeleted : false;
      const departamento = await departamentoService.getDepartamentoDetalhado(req.params.id, null, {
        includeDeleted
      });
      if (!departamento) {
        return sendProblem(res, {
          status: 404,
          title: 'Registro não encontrado',
          detail: 'Departamento não encontrado.'
        });
      }
      res.json({ data: departamento });
    } catch (error) {
      handleError(res, error, 'Falha ao buscar departamento.');
    }
  },

  async update(req, res) {
    try {
      const departamento = await departamentoService.atualizarDepartamento(req.params.id, req.body);
      res.json({ data: departamento });
    } catch (error) {
      handleError(res, error, 'Falha ao atualizar departamento.');
    }
  },

  async remove(req, res) {
    try {
      const resultado = await departamentoService.removerDepartamento(req.params.id);
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao excluir departamento.');
    }
  },

  async destroy(req, res) {
    try {
      const resultado = await departamentoService.excluirDepartamento(req.params.id);
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao excluir departamento.');
    }
  },

  async restore(req, res) {
    try {
      const departamento = await departamentoService.restaurarDepartamento(req.params.id);
      res.json({ data: departamento });
    } catch (error) {
      handleError(res, error, 'Falha ao restaurar departamento.');
    }
  }
};
