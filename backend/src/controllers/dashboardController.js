const dashboardService = require('../services/dashboardService');

module.exports = {
  async resumo(req, res) {
    try {
      const tipo = req.user?.tipo;
      const userId = req.user?.id;

      if (!tipo) {
        return res.status(400).json({ error: 'Tipo de usuario nao identificado.' });
      }

      const resumo =
        tipo === 'C'
          ? await dashboardService.resumoColaborador({ userId })
          : await dashboardService.resumoRecrutador();

      res.json({ resumo });
    } catch (error) {
      console.error('Erro ao carregar dashboard:', error);
      res.status(error.status || 500).json({ error: error.message || 'Falha ao carregar dashboard.' });
    }
  }
};
