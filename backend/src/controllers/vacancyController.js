const vacancyService = require('../services/vacancyService');

module.exports = {
  async list(req, res) {
    try {
      const includeClosed = req.user?.tipo === 'R';
      const vagas = await vacancyService.list({ includeClosed });
      return res.status(200).json({ vagas });
    } catch (err) {
      console.error('Erro ao listar vagas:', err);
      return res.status(500).json({ message: 'Erro interno ao listar vagas.' });
    }
  },
  async show(req, res) {
    try {
      const { id } = req.params;
      const vaga = await vacancyService.getById(id);
      if (!vaga) return res.status(404).json({ message: 'Vaga não encontrada.' });
      return res.status(200).json({ vaga });
    } catch (err) {
      console.error('Erro ao obter vaga:', err);
      return res.status(500).json({ message: 'Erro interno ao obter vaga.' });
    }
  },
  async register(req, res) {
    try {
      const created = await vacancyService.register(req.body);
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
  async update(req, res) {
    try {
      const { id } = req.params;
      const updated = await vacancyService.update(id, req.body);
      return res.status(200).json({ mensagem: 'Vaga atualizada com sucesso.', vaga: updated });
    } catch (err) {
      console.error('Erro ao atualizar vaga:', err);
      if (err.status) return res.status(err.status).json({ message: err.message });
      return res.status(500).json({ message: 'Erro interno ao atualizar vaga.' });
    }
  },
  async remove(req, res) {
    try {
      const { id } = req.params;
      await vacancyService.remove(id);
      return res.status(204).send();
    } catch (err) {
      console.error('Erro ao remover vaga:', err);
      if (err.status) return res.status(err.status).json({ message: err.message });
      return res.status(500).json({ message: 'Erro interno ao remover vaga.' });
    }
  },

  async reopen(req, res) {
    try {
      const { id } = req.params;
      const vaga = await vacancyService.reopen(id);
      return res.status(200).json({ mensagem: 'Vaga reaberta com sucesso.', vaga });
    } catch (err) {
      console.error('Erro ao reabrir vaga:', err);
      if (err.status) return res.status(err.status).json({ message: err.message });
      return res.status(500).json({ message: 'Erro interno ao reabrir vaga.' });
    }
  },

  async conclude(req, res) {
    try {
      const { id } = req.params;
      const { atualizar_funcionario } = req.body || {};
      const vaga = await vacancyService.conclude(id, { atualizarFuncionario: Boolean(atualizar_funcionario) });
      return res.status(200).json({ mensagem: 'Vaga concluída.', vaga });
    } catch (err) {
      console.error('Erro ao concluir vaga:', err);
      if (err.status) return res.status(err.status).json({ message: err.message });
      return res.status(500).json({ message: 'Erro interno ao concluir vaga.' });
    }
  },
};
