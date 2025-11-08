const cargoService = require('../services/cargoService');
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
      const cargo = await cargoService.criarCargo(req.body, req.user);
      res.status(201).json({ data: cargo });
    } catch (error) {
      handleError(res, error, 'Falha ao criar cargo.');
    }
  },

  async list(req, res) {
    try {
      const includeDeleted = req.user?.tipo === 'R' ? req.query.includeDeleted : false;
      const resultado = await cargoService.listarCargos({
        page: req.query.page,
        perPage: req.query.per_page || req.query.pageSize,
        q: req.query.q,
        status: req.query.status,
        departamento_id: req.query.departamento_id,
        modelo_trabalho: req.query.modelo_trabalho,
        includeDeleted
      });
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao listar cargos.');
    }
  },

  async show(req, res) {
    try {
      const includeDeleted = req.user?.tipo === 'R' ? req.query.includeDeleted : false;
      const cargo = await cargoService.getCargoById(req.params.id, null, {
        includeDeleted
      });
      if (!cargo) {
        return sendProblem(res, {
          status: 404,
          title: 'Registro não encontrado',
          detail: 'Cargo não encontrado.'
        });
      }
      res.json({ data: cargo });
    } catch (error) {
      handleError(res, error, 'Falha ao buscar cargo.');
    }
  },

  async update(req, res) {
    try {
      const cargo = await cargoService.atualizarCargo(req.params.id, req.body);
      res.json({ data: cargo });
    } catch (error) {
      handleError(res, error, 'Falha ao atualizar cargo.');
    }
  },

  async remove(req, res) {
    try {
      const resultado = await cargoService.removerCargo(req.params.id);
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao excluir cargo.');
    }
  },

  async destroy(req, res) {
    try {
      const resultado = await cargoService.excluirCargo(req.params.id);
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao excluir cargo.');
    }
  },

  async restore(req, res) {
    try {
      const cargo = await cargoService.restaurarCargo(req.params.id);
      res.json({ data: cargo });
    } catch (error) {
      handleError(res, error, 'Falha ao restaurar cargo.');
    }
  },

  async listSkills(req, res) {
    try {
      const resultado = await cargoService.listarSkills(req.params.cargoId);
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao listar competências do cargo.');
    }
  },

  async addSkill(req, res) {
    try {
      const skill = await cargoService.adicionarSkill(req.params.cargoId, req.body);
      res.status(201).json({ data: skill });
    } catch (error) {
      handleError(res, error, 'Falha ao adicionar competência ao cargo.');
    }
  },

  async updateSkill(req, res) {
    try {
      const skill = await cargoService.atualizarSkill(req.params.cargoId, req.params.skillId, req.body);
      res.json({ data: skill });
    } catch (error) {
      handleError(res, error, 'Falha ao atualizar competência do cargo.');
    }
  },

  async removeSkill(req, res) {
    try {
      const resultado = await cargoService.removerSkill(req.params.cargoId, req.params.skillId);
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao remover competência do cargo.');
    }
  }
};
