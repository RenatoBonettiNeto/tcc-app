const vagaService = require('../services/vagaService');

module.exports = {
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

