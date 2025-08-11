const { Arquivos } = require('../config/database');

module.exports = {
  async upload({ userId, file, tipo }) {
    const registro = await Arquivos.create({
      id_usuario: userId,
      nome_original: file.originalname,
      nome_armazenado: file.filename,
      caminho: file.path,
      mime_type: file.mimetype,
      tamanho_bytes: file.size,
      tipo: tipo || 'curriculo',
    });
    return registro;
  },

  async listByUser(userId) {
    const items = await Arquivos.findAll({
      where: { id_usuario: userId },
      order: [['criadoEm', 'DESC']]
    });
    return items;
  },

  async getByIdOwned(id_arquivo, userId) {
    const item = await Arquivos.findOne({
      where: { id_arquivo, id_usuario: userId }
    });
    return item;
  }
};