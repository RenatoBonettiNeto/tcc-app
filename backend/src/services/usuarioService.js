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

  async alterUser({ id_usuario, nomeusuario, emailusuario, senhausuario}) {
    const usuario = await Usuarios.findByPk(id_usuario);

    if (!usuario){
      const err = new Error('Usuario não encontrado');
      err.status = 404;
      throw err;
    }

    if (nomeusuario || emailusuario) {
      const existeUsuario = await Usuarios.findOne({
        where: {
        [Op.or]: [
          nomeusuario ? {nomeusuario} : null,
          emailusuario ? { emailusuario} : null
        ],
        id_usuario: { [Op.ne]: id_usuario }
        }
      });

      if (existeUsuario) {
        const err = new Error('Nome de usuário ou e-mail já estão em uso.');
        err.status = 409;
        throw err;
      }
    }

    if (nomeusuario) usuario.nomeusuario = nomeusuario;
    if (emailusuario) usuario.emailusuario = emailusuario;
    if (senhausuario) {
      const hashSenha = await bcrypt.hash(senhausuario, 10);
      usuario.senhausuario = hashSenha;
    }

    await usuario.save();

    return {
      mensagem: 'Usuário atualizado com sucesso.',
      usuario: {
        id: usuario.id_usuario,
        nomeusuario: usuario.nomeusuario,
        emailusuario: usuario.emailusuario
      }
    };
  }
};