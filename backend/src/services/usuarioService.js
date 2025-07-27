const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Usuarios } = require('../config/database');
const { Op } = require('sequelize');

module.exports = {
  async register({ nomeusuario, emailusuario, senhausuario }) {
    const existeUsuario = await Usuarios.findOne({
      where: {
        [Op.or]: [
          { nomeusuario },
          { emailusuario }
        ]
      }
    });

    if (existeUsuario) {
      const err = new Error('Nome de usuário ou e-mail já cadastrado.');
      err.status = 409;
      throw err;
    }

    const hashSenhaUsuario = await bcrypt.hash(senhausuario, 10);

    const usuario = await Usuarios.create({
      nomeusuario,
      emailusuario,
      senhausuario: hashSenhaUsuario,
      tpusuario: 'R',
      usuarioativo: 'S'
    });

    return usuario;
  },

  async login({ login, senhausuario }) {
    const usuario = await Usuarios.findOne({
      where: {
        [Op.or]: [
          { nomeusuario: login },
          { emailusuario: login }
        ]
      }
    });

    if (!usuario) {
      const err = new Error('Usuário não encontrado.');
      err.status = 401;
      throw err;
    }

    const senhaCorreta = await bcrypt.compare(senhausuario, usuario.senhausuario);

    if (!senhaCorreta) {
      const err = new Error('Usuário ou senha inválidos.');
      err.status = 401;
      throw err;
    }

    const token = jwt.sign(
      { id: usuario.id_usuario, nome: usuario.nomeusuario, email: usuario.emailusuario },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    return { usuario, token };
  },
};
