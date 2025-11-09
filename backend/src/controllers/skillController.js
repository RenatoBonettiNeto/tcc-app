const skillService = require('../services/skillService');

function handleError(res, error, defaultDetail) {
  const status = error?.status && Number.isInteger(error.status) ? error.status : 500;
  const detail = error?.message || defaultDetail;
  res.status(status).json({ detail });
}

module.exports = {
  async list(req, res) {
    try {
      const resultado = await skillService.listSkills({
        q: req.query.q,
        search: req.query.search,
        status: req.query.status,
        page: req.query.page,
        per_page: req.query.per_page || req.query.pageSize
      });
      res.json(resultado);
    } catch (error) {
      handleError(res, error, 'Falha ao listar skills.');
    }
  },

  async show(req, res) {
    try {
      const skill = await skillService.getSkillById(req.params.id);
      if (!skill) {
        return res.status(404).json({ detail: 'Skill não encontrada.' });
      }
      res.json({ data: skill });
    } catch (error) {
      handleError(res, error, 'Falha ao buscar skill.');
    }
  },

  async create(req, res) {
    try {
      const skill = await skillService.criarSkill(req.body);
      res.status(201).json({ data: skill });
    } catch (error) {
      handleError(res, error, 'Falha ao criar skill.');
    }
  },

  async update(req, res) {
    try {
      const skill = await skillService.atualizarSkill(req.params.id, req.body);
      res.json({ data: skill });
    } catch (error) {
      handleError(res, error, 'Falha ao atualizar skill.');
    }
  },

  async archive(req, res) {
    try {
      const skill = await skillService.inativarSkill(req.params.id);
      res.json({ data: skill });
    } catch (error) {
      handleError(res, error, 'Falha ao inativar skill.');
    }
  },

  async restore(req, res) {
    try {
      const skill = await skillService.restaurarSkill(req.params.id);
      res.json({ data: skill });
    } catch (error) {
      handleError(res, error, 'Falha ao reativar skill.');
    }
  },

  async remove(req, res) {
    try {
      await skillService.excluirSkill(req.params.id);
      res.status(204).send();
    } catch (error) {
      handleError(res, error, 'Falha ao excluir skill.');
    }
  }
};
