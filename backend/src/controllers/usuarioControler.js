const usuarioService = require('../services/usuarioService');
const funcionarioService = require('../services/funcionarioService');

module.exports = {
  async register(req, res) {
    try {
      const usuario = await usuarioService.register(req.body);
      const mensagemSucesso = usuario?.tipo === 'C'
        ? 'Usuario cadastrado, aguarde liberacao do recrutador.'
        : 'Usuario cadastrado com sucesso.';

      res.status(201).json({ usuario, mensagem: mensagemSucesso });
    } catch (error) {
      console.error('Erro ao cadastrar usuario:', error);
      if (error.status === 409) {
        return res.status(409).json({ message: error.message });
      }
      res.status(500).json({ message: 'Erro ao cadastrar usuario.' });
    }
  },

  async login(req, res) {
    try {
      const { login, senha, tipo } = req.body;
      const tipoNormalizado = (tipo || '').toUpperCase();
      if (!tipoNormalizado) {
        return res.status(400).json({ error: 'Tipo de usuario é obrigatório.' });
      }
      if (!['C', 'R'].includes(tipoNormalizado)) {
        return res.status(400).json({ error: 'Tipo de usuario invalido.' });
      }

      const { usuario, token } = await usuarioService.login({ login, senha, tipo: tipoNormalizado });
      res.cookie('token', token, { httpOnly: true, secure: false });
      res.json({ usuario });
    } catch (error) {
      console.error('Erro ao fazer login:', error);
      res.status(error.status || 500).json({ error: error.message || 'Erro interno do servidor.' });
    }
  },

  async alterUser(req, res) {
    try {
      const { nome, nomeCompleto, email, senha, telefone } = req.body;
      const id_usuario = req.user.id;

      const usuarioAtualizado = await usuarioService.alterUser({
        id_usuario,
        nome,
        nomeCompleto,
        email,
        senha,
        telefone
      });

      res.status(200).json(usuarioAtualizado);
    } catch (error) {
      console.error('Erro ao alterar usuario:', error);
      res.status(error.status || 500).json({
        error: error.message || 'Erro interno do servidor.'
      });
    }
  },

  async changePassword(req, res) {
    try {
      const { senhaAtual, novaSenha } = req.body;
      const id_usuario = req.user.id;

      if (!senhaAtual || !novaSenha) {
        return res.status(400).json({ error: 'Informe senha atual e nova senha.' });
      }

      const resultado = await usuarioService.changePassword({ id_usuario, senhaAtual, novaSenha });
      res.status(200).json(resultado);
    } catch (error) {
      console.error('Erro ao alterar senha:', error);
      res.status(error.status || 500).json({
        error: error.message || 'Erro interno do servidor.'
      });
    }
  },

  async me(req, res) {
    try {
      const id = req.user?.id;
      if (!id) {
        return res.status(401).json({ message: 'Nao autenticado.' });
      }
      const usuario = await usuarioService.getById(id);
      if (!usuario) {
        return res.status(404).json({ message: 'Usuario nao encontrado.' });
      }
      res.json({ usuario });
    } catch (error) {
      console.error('Erro ao buscar usuario logado:', error);
      res.status(500).json({ message: 'Erro ao buscar usuario logado.' });
    }
  },

  async logout(req, res) {
    res.clearCookie('token', { httpOnly: true, secure: false, sameSite: 'lax' });
    res.json({ mensagem: 'Logout realizado com sucesso.' });
  },

  async updateSituacao(req, res) {
    try {
      const { situacao } = req.body;
      const usuario = await usuarioService.updateSituacao(req.params.id, situacao);
      res.json({ usuario });
    } catch (error) {
      console.error('Erro ao atualizar situacao do usuario:', error);
      res.status(error.status || 500).json({
        error: error.message || 'Erro ao atualizar situacao do usuario.'
      });
    }
  },

  async updateEngagementForm(req, res) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Nao autenticado.' });
      }

      const body = req.body || {};
      const payload = {};
      const mapField = (source, target = source) => {
        if (Object.prototype.hasOwnProperty.call(body, source)) {
          payload[target] = body[source];
        }
      };

      mapField('interessesDepartamentos', 'interesses_departamentos');
      mapField('interessesDepartamentosObservacao', 'interesses_departamentos_observacao');
      mapField('interesseDesenvolvimento', 'interesse_desenvolvimento');
      mapField('interesseMudancaDepartamento', 'interesse_mudanca_departamento');
      mapField('motivacaoTrabalho', 'motivacao_trabalho');
      mapField('melhoriaEmpresa', 'melhoria_empresa');
      mapField('satisfacaoCrescimento', 'satisfacao_crescimento');
      mapField('sugestaoMelhoriaSetor', 'sugestao_melhoria_setor');
      mapField('sugestaoProjeto', 'sugestao_projeto');
      mapField('formularioEngajamentoPreenchido', 'formulario_engajamento_preenchido');

      const funcionario = await funcionarioService.atualizarFormularioEngajamentoPorUsuario(userId, payload);
      const usuario = await usuarioService.getById(userId);

      res.json({
        mensagem: 'Preferencias atualizadas com sucesso.',
        funcionario: usuario?.funcionario || null,
        usuario
      });
    } catch (error) {
      console.error('Erro ao atualizar formulario de engajamento:', error);
      res.status(error.status || 500).json({
        error: error.message || 'Erro ao atualizar formulario.'
      });
    }
  }
};
