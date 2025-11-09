const { Op } = require('sequelize');
const {
  Vaga,
  Candidaturas,
  Funcionarios,
  Usuarios,
  Cargos,
  Departamentos
} = require('../config/database');

async function resumoColaborador({ userId }) {
  if (!userId) {
    const err = new Error('Usuario não identificado.');
    err.status = 400;
    throw err;
  }

  const funcionario = await Funcionarios.findOne({
    where: { user_id: userId },
    attributes: ['id_funcionario', 'interesses_departamentos']
  });

  const interessesDepartamentos = Array.isArray(funcionario?.interesses_departamentos)
    ? funcionario.interesses_departamentos
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0)
    : [];

  const cargosInteressePromise = interessesDepartamentos.length
    ? Vaga.count({
        where: {
          situacao: true,
          departamento_id: { [Op.in]: interessesDepartamentos }
        },
        distinct: true,
        col: 'setor_id'
      })
    : Promise.resolve(0);

  const [
    vagasDisponiveis,
    vagasCandidatadas,
    totalFuncionarios,
    cargosAtivos,
    departamentosAtivos,
    cargosInteresseComVagas
  ] = await Promise.all([
    Vaga.count({ where: { situacao: true } }),
    Candidaturas.count({ where: { id_usuario: userId } }),
    Funcionarios.count(),
    Cargos.count({ where: { status: 'Ativo' } }),
    Departamentos.count({ where: { status: 'Ativo' } }),
    cargosInteressePromise
  ]);

  return {
    vagasDisponiveis,
    vagasCandidatadas,
    totalFuncionarios,
    cargosAtivos,
    departamentosAtivos,
    cargosInteresseComVagas
  };
}

async function resumoRecrutador() {
  const [
    totalFuncionarios,
    vagasPublicadas,
    vagasComCandidaturas,
    vagasConcluidas,
    cargosAtivos,
    departamentosAtivos,
    usuariosPendentesVinculo
  ] = await Promise.all([
    Funcionarios.count(),
    Vaga.count(),
    Candidaturas.count({ distinct: true, col: 'id_vaga' }),
    Vaga.count({ where: { situacao: false } }),
    Cargos.count({ where: { status: 'Ativo' } }),
    Departamentos.count({ where: { status: 'Ativo' } }),
    Usuarios.count({
      where: {
        tipo: 'C',
        '$funcionario.id_funcionario$': { [Op.is]: null }
      },
      include: [
        {
          model: Funcionarios,
          as: 'funcionario',
          attributes: [],
          required: false
        }
      ],
      distinct: true
    })
  ]);

  return {
    totalFuncionarios,
    vagasPublicadas,
    vagasComCandidaturas,
    vagasConcluidas,
    cargosAtivos,
    departamentosAtivos,
    usuariosPendentesVinculo
  };
}

module.exports = {
  resumoColaborador,
  resumoRecrutador
};
