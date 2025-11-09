const applicationService = require('../services/applicationService');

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
        consentimentoLGPD,
        documentosIds
      } = req.body || {};

      if (!vagaId) {
        return res.status(400).json({ error: 'Vaga obrigatoria.' });
      }
      if (!nome || !email || !telefone) {
        return res.status(400).json({ error: 'Preencha nome, e-mail e telefone.' });
      }

      const candidatura = await applicationService.aplicar({
        idUsuario,
        idVaga: vagaId,
        idArquivoCurriculo: curriculoId,
        nome,
        email,
        telefone,
        mensagem,
        consentimento: consentimentoLGPD === true || consentimentoLGPD === 'true',
        documentosIds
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
      const candidaturas = await applicationService.listarPorUsuario(idUsuario);
      const resposta = candidaturas.map((c) => ({
        id: c.id_candidatura,
        vagaId: c.id_vaga,
        status: c.status,
        criadoEm: c.criadoEm,
        atualizadoEm: c.atualizadoEm,
        observacao_recrutador: c.observacao_recrutador,
        aceite_proposta: c.aceite_proposta,
        aceite_data: c.aceite_data,
        curriculo: c.curriculo || null,
        documentos: c.documentos || []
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
      await applicationService.cancelar({ idUsuario, idCandidatura: id });
      res.status(204).send();
    } catch (err) {
      console.error('Erro ao cancelar candidatura:', err);
      res.status(err.status || 500).json({ error: err.message || 'Falha ao cancelar candidatura.' });
    }
  },

  async listarPorVaga(req, res) {
    try {
      const { id } = req.params;
      const resultado = await applicationService.listarPorVaga(id);
      res.json(resultado);
    } catch (err) {
      console.error('Erro ao listar candidatos da vaga:', err);
      res.status(err.status || 500).json({ message: err.message || 'Falha ao buscar candidatos.' });
    }
  },

  async atualizarCandidatura(req, res) {
    try {
      const { id, candidaturaId } = req.params;
      const { observacao, aceite_proposta } = req.body || {};
      const candidatura = await applicationService.atualizarCandidatura({
        vagaId: id,
        candidaturaId,
        observacao,
        aceiteProposta: typeof aceite_proposta === 'boolean' ? aceite_proposta : undefined
      });
      res.json({ candidatura });
    } catch (err) {
      console.error('Erro ao atualizar candidatura:', err);
      res.status(err.status || 500).json({ message: err.message || 'Falha ao atualizar candidatura.' });
    }
  },

  async desconsiderar(req, res) {
    try {
      const { id, candidaturaId } = req.params;
      const candidatura = await applicationService.desconsiderarCandidato({ vagaId: id, candidaturaId });
      res.json({ mensagem: 'Candidato desconsiderado.', candidatura });
    } catch (err) {
      console.error('Erro ao desconsiderar candidato:', err);
      res.status(err.status || 500).json({ message: err.message || 'Falha ao desconsiderar candidato.' });
    }
  },

  async aceitar(req, res) {
    try {
      const { id, candidaturaId } = req.params;
      const candidatura = await applicationService.aceitarCandidato({ vagaId: id, candidaturaId });
      res.json({ mensagem: 'Funcionário vinculado à vaga.', candidatura });
    } catch (err) {
      console.error('Erro ao aceitar candidato:', err);
      res.status(err.status || 500).json({ message: err.message || 'Falha ao aceitar candidato.' });
    }
  },

  async downloadDocumento(req, res) {
    try {
      const { id, candidaturaId, arquivoId } = req.params;
      const arquivo = await applicationService.downloadDocumento({
        vagaId: id,
        candidaturaId,
        arquivoId
      });
      return res.download(arquivo.caminho, arquivo.nome_original);
    } catch (err) {
      console.error('Erro ao baixar documento de candidatura:', err);
      res.status(err.status || 500).json({ message: err.message || 'Falha ao baixar documento.' });
    }
  }
};
