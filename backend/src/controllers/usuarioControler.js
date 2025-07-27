const usuariouService = require('../services/usuarioService');

module.exports = {
  async register(req, res) {
    try {
      console.log('Body recebido:', req.body);
      const usuario = await usuarioService.register(req.body);
      res.status(201).json(usuario);
    } catch (error) {
      console.error('Erro ao cadastrar usuário:', error);
      res.status(error.status || 500).json({ 
        error: error.message || 'Erro interno do servidor.',
      });
    }
  },

  async login(req, res) {
    try {
      const { usuario, token } = await usuariouService.login(req.body);
      res.cookie('token', token, { httpOnly: true, secure: false });
      res.json({ usuario });
    } catch (error) {
      console.error('Erro ao fazer login:', error);
      res.status(error.status || 500).json({ error: error.message || 'Erro interno do servidor.' });
    }
  },
};
