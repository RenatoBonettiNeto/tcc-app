const { Candidaturas, Usuarios, Vaga, Arquivos } = require('../config/database');

const STATUS_FLUXO = ['recebido', 'em_triagem', 'entrevista', 'aprovado', 'nao_selecionado'];

async function validarCurriculo({ userId, curriculoId }) {
  const arquivo = await Arquivos.findOne({
    where: {
      id_arquivo: curriculoId,
      id_usuario: userId,
      tipo: 'curriculo'
    }
  });
  return arquivo;
}

module.exports = {
  STATUS_FLUXO,

  async aplicar({ idUsuario, idVaga, idArquivoCurriculo, nome, email, telefone, consentimento, mensagem }) {
    if (!consentimento) {
      const err = new Error('Consentimento LGPD obrigatorio.');
      err.status = 400;
      throw err;
    }

    const usuario = await Usuarios.findByPk(idUsuario);
    if (!usuario) {
      const err = new Error('Usuario nao encontrado.');
      err.status = 404;
      throw err;
    }

    const vaga = await Vaga.findByPk(idVaga);
    if (!vaga || vaga.situacao !== true) {
      const err = new Error('Vaga nao encontrada ou inativa.');
      err.status = 404;
      throw err;
    }

    const curriculoId = idArquivoCurriculo || usuario.curriculo_principal_id;
    if (!curriculoId) {
      const err = new Error('Curriculo principal nao definido.');
      err.status = 400;
      throw err;
    }

    const curriculo = await validarCurriculo({ userId: idUsuario, curriculoId });
    if (!curriculo) {
      const err = new Error('Curriculo informado nao encontrado.');
      err.status = 404;
      throw err;
    }

    const existente = await Candidaturas.findOne({
      where: {
        id_usuario: idUsuario,
        id_vaga: idVaga
      }
    });

    if (existente) {
      const err = new Error('Candidatura ja enviada para esta vaga.');
      err.status = 409;
      throw err;
    }

    const agora = new Date();
    const candidatura = await Candidaturas.create({
      id_vaga: idVaga,
      id_usuario: idUsuario,
      id_arquivo_curriculo: curriculo.id_arquivo,
      nome,
      email,
      telefone,
      status: 'recebido',
      consentimento_lgpd: true,
      consentimento_data: agora,
      mensagem: mensagem || null,
      criadoEm: agora,
      atualizadoEm: agora
    });

    return candidatura;
  },

  async listarPorUsuario(idUsuario) {
    return Candidaturas.findAll({
      where: { id_usuario: idUsuario },
      order: [['criadoEm', 'DESC']]
    });
  },

  async cancelar({ idUsuario, idCandidatura }) {
    const candidatura = await Candidaturas.findOne({
      where: {
        id_candidatura: idCandidatura,
        id_usuario: idUsuario
      }
    });

    if (!candidatura) {
      const err = new Error('Candidatura não encontrada.');
      err.status = 404;
      throw err;
    }

    await candidatura.destroy();
    return true;
  }
};
