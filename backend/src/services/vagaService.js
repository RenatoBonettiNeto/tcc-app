const { Vaga } = require('../config/database');
const { Op } = require('sequelize');

module.exports = {
  async listAtivas() {
    const registros = await Vaga.findAll({
      where: { situacao: true },
      order: [['criadoEm', 'DESC']],
      attributes: [
        'id_vaga',
        'titulo',
        'descricao',
        'departamento',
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
        'atualizadoEm',
      ],
    });
    return registros;
  },
  async register(data) {
    const {
      titulo,
      descricao,
      departamento,
      requisitos,
      diferenciais,
      local,
      cargahoraria,
      nivel,
      prazocandidatura,
      gestorresponsavel,
      tags,
      situacao,
    } = data;

    const exists = await Vaga.findOne({
      where: {
        titulo: { [Op.iLike]: titulo },
        departamento: { [Op.iLike]: departamento },
        situacao: true,
      },
    });
    if (exists) {
      const err = new Error('Já existe uma vaga ativa com este título neste departamento.');
      err.status = 409;
      throw err;
    }

    let prazo = null;
    if (prazocandidatura) {
      const dt = new Date(prazocandidatura);
      prazo = isNaN(dt.getTime()) ? null : dt;
    }

    const registro = await Vaga.create({
      titulo,
      descricao,
      departamento,
      requisitos: requisitos || null,
      diferenciais: diferenciais || null,
      local: local || null,
      cargahoraria: cargahoraria || null,
      nivel: nivel || null,
      prazocandidatura: prazo,
      gestorresponsavel: gestorresponsavel || null,
      tags: Array.isArray(tags) ? tags : null,
      situacao: typeof situacao === 'boolean' ? situacao : true,
    });

    return registro;
  },
  async getById(id) {
    const registro = await Vaga.findByPk(id);
    return registro;
  },
  async update(id, data) {
    const registro = await Vaga.findByPk(id);
    if (!registro) {
      const err = new Error('Vaga não encontrada.');
      err.status = 404;
      throw err;
    }

    const atualizaveis = [
      'titulo','descricao','departamento','requisitos','diferenciais','local',
      'cargahoraria','nivel','prazocandidatura','gestorresponsavel','tags','situacao'
    ];

    const payload = {};
    for (const k of atualizaveis) {
      if (k in data) payload[k] = data[k];
    }

    if (payload.prazocandidatura) {
      const dt = new Date(payload.prazocandidatura);
      payload.prazocandidatura = isNaN(dt.getTime()) ? null : dt;
    }
    if (payload.tags && !Array.isArray(payload.tags)) {
      payload.tags = null;
    }
    if (typeof payload.situacao !== 'undefined') {
      payload.situacao = !!payload.situacao;
    }

    await registro.update(payload);
    return registro;
  },
  async remove(id) {
    const registro = await Vaga.findByPk(id);
    if (!registro) {
      const err = new Error('Vaga não encontrada.');
      err.status = 404;
      throw err;
    }
    await registro.destroy();
    return true;
  },
};
