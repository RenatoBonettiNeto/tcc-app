const fs = require('fs/promises');
const { Arquivos, Usuarios, db } = require('../config/database');
const {
  MAX_FILES_PER_USER,
  sanitizeTipo,
  DEFAULT_STATUS
} = require('../constants/documentos');

async function ensureCountLimit(userId) {
  const total = await Arquivos.count({ where: { id_usuario: userId } });
  return total;
}

module.exports = {
  async upload({ userId, file, tipo }) {
    const registro = await Arquivos.create({
      id_usuario: userId,
      nome_original: file.originalname,
      nome_armazenado: file.filename,
      caminho: file.path,
      mime_type: file.mimetype,
      tamanho_bytes: file.size,
      tipo: sanitizeTipo(tipo),
      status: DEFAULT_STATUS,
      is_principal: false,
      criadoEm: new Date(),
      atualizadoEm: new Date()
    });
    return registro;
  },

  async countByUser(userId) {
    return ensureCountLimit(userId);
  },

  async listByUser(userId) {
    return Arquivos.findAll({
      where: { id_usuario: userId },
      order: [['criadoEm', 'DESC']]
    });
  },

  async getByIdOwned(id_arquivo, userId) {
    return Arquivos.findOne({
      where: { id_arquivo, id_usuario: userId }
    });
  },

  async findByName({ userId, nome_original, tipo }) {
    return Arquivos.findOne({
      where: {
        id_usuario: userId,
        nome_original,
        tipo: sanitizeTipo(tipo)
      }
    });
  },

  async rename({ id_arquivo, userId, novoNome }) {
    const arquivo = await this.getByIdOwned(id_arquivo, userId);
    if (!arquivo) return null;
    arquivo.nome_original = novoNome;
    arquivo.atualizadoEm = new Date();
    await arquivo.save();
    return arquivo;
  },

  async remove({ id_arquivo, userId }) {
    const arquivo = await this.getByIdOwned(id_arquivo, userId);
    if (!arquivo) return null;

    await fs.unlink(arquivo.caminho).catch(() => {});

    await db.transaction(async (transaction) => {
      if (arquivo.is_principal) {
        await Usuarios.update(
          { curriculo_principal_id: null, atualizadoEm: new Date() },
          { where: { id_usuario: userId }, transaction }
        );
      }
      await Arquivos.destroy({ where: { id_arquivo }, transaction });
    });

    return arquivo;
  },

  async setPrincipal({ id_arquivo, userId }) {
    const arquivo = await this.getByIdOwned(id_arquivo, userId);
    if (!arquivo) return null;
    if (arquivo.tipo !== 'curriculo') {
      const err = new Error('Somente curriculos podem ser definidos como principal.');
      err.status = 400;
      throw err;
    }

    await db.transaction(async (transaction) => {
      await Arquivos.update(
        { is_principal: false, atualizadoEm: new Date() },
        { where: { id_usuario: userId, tipo: 'curriculo' }, transaction }
      );

      await Arquivos.update(
        { is_principal: true, atualizadoEm: new Date() },
        { where: { id_arquivo }, transaction }
      );

      await Usuarios.update(
        { curriculo_principal_id: id_arquivo, atualizadoEm: new Date() },
        { where: { id_usuario: userId }, transaction }
      );
    });

    return this.getByIdOwned(id_arquivo, userId);
  }
};
