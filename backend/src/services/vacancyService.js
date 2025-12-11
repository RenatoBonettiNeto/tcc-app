const { Op } = require('sequelize');
const {
  Vaga,
  Candidaturas,
  Departamentos,
  Cargos,
  Funcionarios,
  db
} = require('../config/database');

const BASE_ATTRIBUTES = [
  'id_vaga',
  'titulo',
  'descricao',
  'departamento',
  'departamento_id',
  'setor_id',
  'funcionario_selecionado_id',
  'requisitos',
  'diferenciais',
  'local',
  'cargahoraria',
  'nivel',
  'prazocandidatura',
  'gestorresponsavel',
  'tags',
  'situacao',
  'criadoEm',
  'atualizadoEm'
];

const INCLUDE_RELATIONS = [
  {
    model: Departamentos,
    as: 'departamentoRef',
    attributes: ['id_departamento', 'nome', 'sigla', 'status']
  },
  {
    model: Cargos,
    as: 'setorRef',
    attributes: ['id_cargo', 'nome', 'status', 'departamento_id']
  },
  {
    model: Funcionarios,
    as: 'funcionarioSelecionado',
    attributes: [
      'id_funcionario',
      'nome_completo',
      'matricula',
      'email_corporativo',
      'telefone',
      'status',
      'departamento_id',
      'cargo_id'
    ]
  }
];

function toPlain(record) {
  return record ? record.get({ plain: true }) : null;
}

function normalizeTags(tags) {
  if (!tags) return null;
  if (Array.isArray(tags)) return tags;
  return null;
}

function parseDate(value) {
  if (!value) return null;
  const dt = new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

async function getDepartamentoAtivo(id, transaction) {
  const parsed = Number(id);
  if (!parsed) {
    const error = new Error('Departamento Ǹ obrigat��rio.');
    error.status = 400;
    throw error;
  }
  const departamento = await Departamentos.findByPk(parsed, { transaction });
  if (!departamento || departamento.status !== 'Ativo') {
    const error = new Error('Departamento informado Ǹ invǭlido ou estǭ inativo.');
    error.status = 400;
    throw error;
  }
  return departamento;
}

async function getSetorAtivo(id, departamentoId, transaction) {
  const parsed = Number(id);
  if (!parsed) {
    const error = new Error('Setor Ǹ obrigat��rio.');
    error.status = 400;
    throw error;
  }
  const setor = await Cargos.findByPk(parsed, { transaction });
  if (!setor || setor.status !== 'Ativo') {
    const error = new Error('Setor informado Ǹ invǭlido ou estǭ inativo.');
    error.status = 400;
    throw error;
  }
  if (departamentoId && Number(setor.departamento_id) !== Number(departamentoId)) {
    const error = new Error('Setor selecionado nǜo pertence ao departamento informado.');
    error.status = 400;
    throw error;
  }
  return setor;
}

module.exports = {
  async list({ includeClosed = false } = {}) {
    const where = includeClosed ? {} : { situacao: true };
    const registros = await Vaga.findAll({
      where,
      order: [['criadoEm', 'DESC']],
      attributes: BASE_ATTRIBUTES,
      include: INCLUDE_RELATIONS
    });
    return registros.map(toPlain);
  },

  async register(data) {
    const {
      titulo,
      descricao,
      requisitos,
      diferenciais,
      local,
      cargahoraria,
      nivel,
      prazocandidatura,
      gestorresponsavel,
      tags,
      situacao,
      departamento_id,
      setor_id
    } = data;

    return db.transaction(async (transaction) => {
      const departamento = await getDepartamentoAtivo(departamento_id, transaction);
      const setor = await getSetorAtivo(setor_id, departamento.id_departamento, transaction);

      const exists = await Vaga.findOne({
        where: {
          titulo: { [Op.iLike]: titulo },
          departamento_id: departamento.id_departamento,
          situacao: true
        },
        transaction
      });
      if (exists) {
        const err = new Error('Jǭ existe uma vaga ativa com este t��tulo neste departamento.');
        err.status = 409;
        throw err;
      }

      const registro = await Vaga.create({
        titulo,
        descricao,
        departamento: departamento.nome,
        departamento_id: departamento.id_departamento,
        setor_id: setor.id_cargo,
        requisitos: requisitos || null,
        diferenciais: diferenciais || null,
        local: local || null,
        cargahoraria: cargahoraria || null,
        nivel: nivel || null,
        prazocandidatura: parseDate(prazocandidatura),
        gestorresponsavel: gestorresponsavel || null,
        tags: normalizeTags(tags),
        situacao: typeof situacao === 'boolean' ? situacao : true
      }, { transaction });

      await registro.reload({ transaction, attributes: BASE_ATTRIBUTES, include: INCLUDE_RELATIONS });
      return toPlain(registro);
    });
  },

  async getById(id) {
    const registro = await Vaga.findByPk(id, {
      attributes: BASE_ATTRIBUTES,
      include: INCLUDE_RELATIONS
    });
    return toPlain(registro);
  },

  async update(id, data) {
    return db.transaction(async (transaction) => {
      const registro = await Vaga.findByPk(id, { transaction });
      if (!registro) {
        const err = new Error('Vaga nǜo encontrada.');
        err.status = 404;
        throw err;
      }

      const departamento = await getDepartamentoAtivo(
        data.departamento_id ?? registro.departamento_id,
        transaction
      );
      const setor = await getSetorAtivo(
        data.setor_id ?? registro.setor_id,
        departamento.id_departamento,
        transaction
      );

      const payload = {};
      const camposLivres = [
        'titulo',
        'descricao',
        'requisitos',
        'diferenciais',
        'local',
        'cargahoraria',
        'nivel',
        'prazocandidatura',
        'gestorresponsavel',
        'tags',
        'situacao'
      ];

      camposLivres.forEach((campo) => {
        if (Object.prototype.hasOwnProperty.call(data, campo)) {
          payload[campo] = data[campo];
        }
      });

      payload.departamento_id = departamento.id_departamento;
      payload.departamento = departamento.nome;
      payload.setor_id = setor.id_cargo;

      if (Object.prototype.hasOwnProperty.call(payload, 'prazocandidatura')) {
        payload.prazocandidatura = parseDate(payload.prazocandidatura);
      }
      if (Object.prototype.hasOwnProperty.call(payload, 'tags')) {
        payload.tags = normalizeTags(payload.tags);
      }
      if (Object.prototype.hasOwnProperty.call(payload, 'situacao')) {
        payload.situacao = !!payload.situacao;
      }

      await registro.update(payload, { transaction });
      await registro.reload({ transaction, attributes: BASE_ATTRIBUTES, include: INCLUDE_RELATIONS });
      return toPlain(registro);
    });
  },

  async remove(id) {
    const registro = await Vaga.findByPk(id);
    if (!registro) {
      const err = new Error('Vaga nǜo encontrada.');
      err.status = 404;
      throw err;
    }
    await registro.destroy();
    return true;
  },

  async reopen(id) {
    return db.transaction(async (transaction) => {
      const registro = await Vaga.findByPk(id, { transaction });
      if (!registro) {
        const err = new Error('Vaga n�o encontrada.');
        err.status = 404;
        throw err;
      }

      await registro.update(
        {
          situacao: true,
          funcionario_selecionado_id: null
        },
        { transaction }
      );

      await Candidaturas.update(
        {
          status: 'em_triagem',
          aceite_proposta: false,
          aceite_data: null,
          atualizadoEm: new Date()
        },
        {
          where: { id_vaga: id, status: 'aprovado' },
          transaction
        }
      );

      await registro.reload({ transaction, attributes: BASE_ATTRIBUTES, include: INCLUDE_RELATIONS });
      return toPlain(registro);
    });
  },

  async conclude(id, { atualizarFuncionario } = {}) {
    return db.transaction(async (transaction) => {
      const vaga = await Vaga.findByPk(id, { transaction, include: INCLUDE_RELATIONS });
      if (!vaga) {
        const err = new Error('Vaga não encontrada.');
        err.status = 404;
        throw err;
      }

      await vaga.update({ situacao: false }, { transaction });

      if (atualizarFuncionario && vaga.funcionario_selecionado_id) {
        const funcionario = await Funcionarios.findByPk(vaga.funcionario_selecionado_id, { transaction });
        if (funcionario) {
          const departamento = await getDepartamentoAtivo(vaga.departamento_id, transaction);
          const setor = await getSetorAtivo(vaga.setor_id, departamento.id_departamento, transaction);

          const historico = Array.isArray(funcionario.historico_mobilidade) ? [...funcionario.historico_mobilidade] : [];
          if (!historico.length) {
            historico.push({
              departamento_id: funcionario.departamento_id,
              cargo_id: funcionario.cargo_id,
              data_inicio: funcionario.data_admissao,
              origem: 'admissao'
            });
          }
          historico.push({
            departamento_id: departamento.id_departamento,
            cargo_id: setor.id_cargo,
            data_inicio: new Date().toISOString(),
            origem: 'conclusao_vaga',
            vaga_id: vaga.id_vaga
          });

          await funcionario.update(
            {
              departamento_id: departamento.id_departamento,
              cargo_id: setor.id_cargo,
              historico_mobilidade: historico
            },
            { transaction }
          );
        }
      }

      await vaga.reload({ transaction, attributes: BASE_ATTRIBUTES, include: INCLUDE_RELATIONS });
      return toPlain(vaga);
    });
  }
};
