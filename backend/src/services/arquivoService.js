const fs = require('fs/promises');
const { Arquivos, Usuarios, Candidaturas, Vaga, Funcionarios, db } = require('../config/database');
const {
  DOCUMENT_TYPE_CONFIG,
  MAX_FILES_PER_USER,
  sanitizeTipo,
  DEFAULT_STATUS,
  DOCUMENT_STATUS
} = require('../constants/documentos');
const { normalizeSkills, normalizeSkillLevel } = require('../utils/validators');

const MAX_SKILLS_PER_DOCUMENT = 20;
const DEFAULT_SKILL_LEVEL = 1;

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

function sanitizeDescription(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 2000);
}

function sanitizeSkillLevel(value) {
  const level = normalizeSkillLevel(value);
  return level !== null ? level : DEFAULT_SKILL_LEVEL;
}

function sanitizeSkillObject(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const normalized = normalizeSkills([raw]);
    return normalized.length ? sanitizeSkillObject(normalized[0]) : null;
  }
  if (typeof raw === 'object') {
    const nome = typeof raw.nome === 'string' ? raw.nome.trim() : '';
    if (!nome) return null;
    return {
      nome,
      nivel: sanitizeSkillLevel(raw.nivel)
    };
  }
  return null;
}

function sanitizeSkillsList(input) {
  const normalized = normalizeSkills(input);
  if (!Array.isArray(normalized) || !normalized.length) return [];

  const result = [];
  const seen = new Set();

  normalized.forEach((item) => {
    const skill = sanitizeSkillObject(item);
    if (!skill) return;
    const key = skill.nome.toLowerCase();
    if (seen.has(key)) return;
    result.push(skill);
    seen.add(key);
  });

  if (result.length > MAX_SKILLS_PER_DOCUMENT) {
    return result.slice(0, MAX_SKILLS_PER_DOCUMENT);
  }

  return result;
}

function mergeSkills(baseList = [], extraList = []) {
  const merged = [];
  const seen = new Set();

  const addSkill = (raw) => {
    const skill = sanitizeSkillObject(raw);
    if (!skill) return;
    const key = skill.nome.toLowerCase();
    if (seen.has(key)) return;
    merged.push(skill);
    seen.add(key);
  };

  (Array.isArray(baseList) ? baseList : []).forEach(addSkill);
  (Array.isArray(extraList) ? extraList : []).forEach(addSkill);

  return merged;
}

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
  async upload({ userId, file, tipo, descricao, skills }) {
    const registro = await Arquivos.create({
      id_usuario: userId,
      nome_original: file.originalname,
      nome_armazenado: file.filename,
      caminho: file.path,
      mime_type: file.mimetype,
      tamanho_bytes: file.size,
      tipo: sanitizeTipo(tipo),
      descricao: sanitizeDescription(descricao),
      skills: sanitizeSkillsList(skills),
      status: DEFAULT_STATUS,
      observacao_recrutador: null,
      avaliado_por: null,
      avaliado_em: null,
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

  async updateMetadata({ id_arquivo, userId, descricao, skills }) {
    const arquivo = await this.getByIdOwned(id_arquivo, userId, { include: CANDIDATURA_VINCULO_INCLUDE });
    if (!arquivo) return null;

    const vinculos = buildVinculosFromPlain(arquivo.get({ plain: true }));
    if (vinculos.length) {
      const err = new Error('Documento vinculado a vagas. Não é possível alterar as informações.');
      err.status = 409;
      err.vinculos = vinculos;
      throw err;
    }

    arquivo.descricao = sanitizeDescription(descricao);
    arquivo.skills = sanitizeSkillsList(skills);
    arquivo.status = DEFAULT_STATUS;
    arquivo.observacao_recrutador = null;
    arquivo.avaliado_por = null;
    arquivo.avaliado_em = null;
    arquivo.atualizadoEm = new Date();
    await arquivo.save();
    return arquivo;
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

  async listByFuncionario(funcionarioId) {
    const funcionario = await Funcionarios.findByPk(funcionarioId, {
      include: [{ model: Usuarios, as: 'usuario', attributes: ['id_usuario', 'nome', 'email'] }]
    });

    if (!funcionario) {
      const err = new Error('Funcionário não encontrado.');
      err.status = 404;
      throw err;
    }

    if (!funcionario.user_id) {
      const err = new Error('Funcionário não possui usuário vinculado.');
      err.status = 400;
      throw err;
    }

    const documentos = await Arquivos.findAll({
      where: { id_usuario: funcionario.user_id },
      order: [['criadoEm', 'DESC']],
      include: CANDIDATURA_VINCULO_INCLUDE,
      distinct: true
    });

    return { funcionario, documentos };
  },

  async reviewDocument({ arquivoId, funcionarioId, status, observacao, avaliadorId }) {
    if (![DOCUMENT_STATUS.APROVADO, DOCUMENT_STATUS.REPROVADO].includes(status)) {
      const err = new Error('Status inválido para revisão.');
      err.status = 400;
      throw err;
    }

    return db.transaction(async (transaction) => {
      const funcionario = await Funcionarios.findByPk(funcionarioId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!funcionario) {
        const err = new Error('Funcionário não encontrado.');
        err.status = 404;
        throw err;
      }

      if (!funcionario.user_id) {
        const err = new Error('Funcionário não possui usuário vinculado.');
        err.status = 400;
        throw err;
      }

      const arquivo = await Arquivos.findOne({
        where: { id_arquivo: arquivoId, id_usuario: funcionario.user_id },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!arquivo) {
        const err = new Error('Documento não encontrado para o colaborador informado.');
        err.status = 404;
        throw err;
      }

      const agora = new Date();
      arquivo.status = status;
      arquivo.observacao_recrutador = observacao;
      arquivo.avaliado_por = avaliadorId;
      arquivo.avaliado_em = agora;
      arquivo.atualizadoEm = agora;
      await arquivo.save({ transaction });

      if (status === DOCUMENT_STATUS.APROVADO) {
        const docSkills = sanitizeSkillsList(arquivo.skills);
        if (docSkills.length) {
          const atuais = Array.isArray(funcionario.skills_principais) ? [...funcionario.skills_principais] : [];
          const combinadas = mergeSkills(atuais, docSkills);
          funcionario.skills_principais = combinadas;
          funcionario.updated_at = agora;
          await funcionario.save({ transaction });
        }
      }

      return arquivo;
    });
  },

  buildVinculosFromPlain
};
