const skillService = require('../services/skillService');

function handleError(res, error, defaultDetail) {
  const status = error?.status && Number.isInteger(error.status) ? error.status : 500;
  const detail = error?.message || defaultDetail;
  res.status(status).json({ detail });
}

module.exports = {
  async list(req, res) {
    try {
      const { q } = req.query || {};
      const items = await skillService.listAll({ search: q });
      res.json({ items });
    } catch (error) {
      handleError(res, error, 'Falha ao listar skills.');
    }
  }
};
