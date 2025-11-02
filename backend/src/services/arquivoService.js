const fs = require('fs/promises');
const { Arquivos, Usuarios, Candidaturas, Vaga, db } = require('../config/database');
const {
  DOCUMENT_TYPE_CONFIG,
  MAX_FILES_PER_USER,
  sanitizeTipo,
  DEFAULT_STATUS
} = require('../constants/documentos');

async function ensureCountLimit(userId) {
  const total = await Arquivos.count({ where: { id_usuario: userId } });
  return total;
}

const CANDIDATURA_VINCULO_INCLUDE = [
  {
    model: Candidaturas,
    as: 'candidaturasCurriculo',
    attributes: ['id_candidatura', 'id_vaga'],
    include: [{ model: Vaga, as: 'vaga', attributes: ['id_vaga', 'titulo'] }]
  },
  {
    model: Candidaturas,
    as: 'candidaturasAnexo',
    attributes: ['id_candidatura', 'id_vaga'],
    include: [{ model: Vaga, as: 'vaga', attributes: ['id_vaga', 'titulo'] }],
    through: { attributes: [] }
  }
];

function buildVinculosFromPlain(plain) {
  if (!plain) return [];
  const vinculos = [];

  const add = (cand, tipoVinculo) => {
    if (!cand) return;
    const vaga = cand.vaga || {};
    const vagaId = cand.id_vaga || vaga.id_vaga;
    if (!vagaId) return;
    vinculos.push({
      candidaturaId: cand.id_candidatura,
      vagaId,
      vagaTitulo: vaga.titulo || null,
      tipoVinculo
    });
  };

  (plain.candidaturasCurriculo || []).forEach((cand) => add(cand, 'curriculo'));
  (plain.candidaturasAnexo || []).forEach((cand) => add(cand, 'anexo'));

  return vinculos;
}

const PRINCIPAL_ALLOWED_TYPES = Object.entries(DOCUMENT_TYPE_CONFIG)
  .filter(([, cfg]) => cfg.allowPrincipal)
  .map(([key]) => key);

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
      order: [['criadoEm', 'DESC']],
      include: CANDIDATURA_VINCULO_INCLUDE,
      distinct: true
    });
  },

  async getByIdOwned(id_arquivo, userId, options = {}) {
    return Arquivos.findOne({
      where: { id_arquivo, id_usuario: userId },
      ...options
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
    const arquivo = await this.getByIdOwned(id_arquivo, userId, { include: CANDIDATURA_VINCULO_INCLUDE });
    if (!arquivo) return null;

    const vinculos = buildVinculosFromPlain(arquivo.get({ plain: true }));
    if (vinculos.length) {
      const err = new Error('Documento vinculado a candidaturas.');
      err.status = 409;
      err.vinculos = vinculos;
      throw err;
    }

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
    if (!PRINCIPAL_ALLOWED_TYPES.includes(arquivo.tipo)) {
      const err = new Error('Este tipo de documento nao permite marcar como principal.');
      err.status = 400;
      throw err;
    }

    await db.transaction(async (transaction) => {
      await Arquivos.update(
        { is_principal: false, atualizadoEm: new Date() },
        { where: { id_usuario: userId, tipo: arquivo.tipo }, transaction }
      );

      await Arquivos.update(
        { is_principal: true, atualizadoEm: new Date() },
        { where: { id_arquivo }, transaction }
      );

      if (arquivo.tipo === 'curriculo') {
        await Usuarios.update(
          { curriculo_principal_id: id_arquivo, atualizadoEm: new Date() },
          { where: { id_usuario: userId }, transaction }
        );
      }
    });

    return this.getByIdOwned(id_arquivo, userId);
  },

  buildVinculosFromPlain
};
