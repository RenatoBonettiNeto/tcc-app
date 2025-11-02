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

  const [vagasDisponiveis, vagasCandidatadas, totalFuncionarios] = await Promise.all([
    Vaga.count({ where: { situacao: true } }),
    Candidaturas.count({ where: { id_usuario: userId } }),
    Funcionarios.count()
  ]);

  return {
    vagasDisponiveis,
    vagasCandidatadas,
    totalFuncionarios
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
