const { sendProblem } = require('../utils/problemDetails');
const { Usuarios } = require('../config/database');

module.exports = async function requireRecruiter(req, res, next) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return sendProblem(res, {
        status: 401,
        title: 'Não autenticado',
        detail: 'Sessão inválida. Faça login novamente.'
      });
    }

    const usuario = await Usuarios.findByPk(userId);
    if (!usuario || usuario.tipo !== 'R') {
      return sendProblem(res, {
        status: 403,
        title: 'Acesso negado',
        detail: 'Permissões insuficientes para acessar este recurso.'
      });
    }

    return next();
  } catch (error) {
    console.error('Erro ao validar permissão de recrutador:', error);
    return sendProblem(res, {
      status: 500,
      title: 'Erro interno do servidor',
      detail: 'Não foi possível validar as permissões do usuário.'
    });
  }
};
