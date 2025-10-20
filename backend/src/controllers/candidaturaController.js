const candidaturaService = require('../services/candidaturaService');

module.exports = {
  async aplicar(req, res) {
    try {
      const idUsuario = req.user.id;
      const {
        vagaId,
        curriculoId,
        nome,
        email,
        telefone,
        mensagem,
        consentimentoLGPD
      } = req.body || {};

      if (!vagaId) {
        return res.status(400).json({ error: 'Vaga obrigatoria.' });
      }
      if (!nome || !email || !telefone) {
        return res.status(400).json({ error: 'Preencha nome, e-mail e telefone.' });
      }

      const candidatura = await candidaturaService.aplicar({
        idUsuario,
        idVaga: vagaId,
        idArquivoCurriculo: curriculoId,
        nome,
        email,
        telefone,
        mensagem,
        consentimento: consentimentoLGPD === true || consentimentoLGPD === 'true'
      });

      return res.status(201).json({
        mensagem: 'Candidatura enviada com sucesso.',
        candidatura: {
          id: candidatura.id_candidatura,
          status: candidatura.status,
          criadoEm: candidatura.criadoEm
        }
      });
    } catch (err) {
      console.error('Erro ao aplicar candidatura:', err);
      res.status(err.status || 500).json({ error: err.message || 'Falha ao enviar candidatura.' });
    }
  },

  async listarMinhas(req, res) {
    try {
      const idUsuario = req.user.id;
      const candidaturas = await candidaturaService.listarPorUsuario(idUsuario);
      const resposta = candidaturas.map(c => ({
        id: c.id_candidatura,
        vagaId: c.id_vaga,
        status: c.status,
        criadoEm: c.criadoEm,
        atualizadoEm: c.atualizadoEm
      }));
      res.json({ candidaturas: resposta });
    } catch (err) {
      console.error('Erro ao listar candidaturas:', err);
      res.status(500).json({ error: 'Falha ao listar candidaturas.' });
    }
  },

  async cancelar(req, res) {
    try {
      const idUsuario = req.user.id;
      const { id } = req.params;
      await candidaturaService.cancelar({ idUsuario, idCandidatura: id });
      res.status(204).send();
    } catch (err) {
      console.error('Erro ao cancelar candidatura:', err);
      res.status(err.status || 500).json({ error: err.message || 'Falha ao cancelar candidatura.' });
    }
  }
};
