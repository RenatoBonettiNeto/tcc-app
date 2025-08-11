const arquivoService = require('../services/arquivoService');

module.exports = {
  async uploadCurriculo(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Arquivo é obrigatório.' });
      }
      const userId = req.user.id;
      const tipo = (req.body?.tipo || 'curriculo').toLowerCase();
      const registro = await arquivoService.upload({ userId, file: req.file, tipo });
      res.status(201).json({
        mensagem: 'Arquivo enviado com sucesso.',
        arquivo: {
          id: registro.id_arquivo,
          nome_original: registro.nome_original,
          mime_type: registro.mime_type,
          tamanho_bytes: registro.tamanho_bytes,
          tipo: registro.tipo,
          criadoEm: registro.criadoEm
        },
        downloadUrl: `${req.protocol}://${req.get('host')}/api/arquivos/${registro.id_arquivo}/download`
      });
    } catch (err) {
      console.error('Erro upload:', err);
      res.status(400).json({ error: err.message || 'Falha no upload.' });
    }
  },

  async listMine(req, res) {
    try {
      const userId = req.user.id;
      const itens = await arquivoService.listByUser(userId);
      res.json(itens.map(a => ({
        id: a.id_arquivo,
        nome_original: a.nome_original,
        mime_type: a.mime_type,
        tamanho_bytes: a.tamanho_bytes,
        tipo: a.tipo,
        criadoEm: a.criadoEm
      })));
    } catch (err) {
      console.error('Erro listagem:', err);
      res.status(500).json({ error: 'Falha ao listar arquivos.' });
    }
  },

  async download(req, res) {
    try {
      const userId = req.user.id;
      const id = Number(req.params.id);
      const item = await arquivoService.getByIdOwned(id, userId);
      if (!item) return res.status(404).json({ error: 'Arquivo não encontrado.' });
      return res.download(item.caminho, item.nome_original);
    } catch (err) {
      console.error('Erro download:', err);
      res.status(500).json({ error: 'Falha ao baixar arquivo.' });
    }
  }
};