const vagaService = require('../services/vagaService');

module.exports = {
  async list(req, res) {
    try {
      const vagas = await vagaService.listAtivas();
      return res.status(200).json({ vagas });
    } catch (err) {
      console.error('Erro ao listar vagas:', err);
      return res.status(500).json({ message: 'Erro interno ao listar vagas.' });
    }
  },
  async register(req, res) {
    try {
      const created = await vagaService.register(req.body);
      return res.status(201).json({
        mensagem: 'Vaga criada com sucesso.',
        vaga: created,
      });
    } catch (err) {
      console.error('Erro ao criar vaga:', err);
      if (err.status) {
        return res.status(err.status).json({ message: err.message });
      }
      return res.status(500).json({ message: 'Erro interno ao criar vaga.' });
    }
  },
};
