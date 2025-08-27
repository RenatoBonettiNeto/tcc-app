const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Usuarios } = require('../config/database');
const { Op } = require('sequelize');

module.exports = {
  async register({ nome, email, senha }) {
    const existeUsuario = await Usuarios.findOne({
      where: {
        [Op.or]: [
          { nome },
          { email }
        ]
      }
    });

    if (existeUsuario) {
      const err = new Error('Nome de usuário ou e-mail já cadastrado.');
      err.status = 409;
      throw err;
    }

    const hashSenhaUsuario = await bcrypt.hash(senha, 10);

    const usuario = await Usuarios.create({
      nome,
      email,
      senha: hashSenhaUsuario,
      tipo: 'R',
      situacao: 'S'
    });

    return usuario;
  },

  async login({ login, senha }) {
    const usuario = await Usuarios.findOne({
      where: {
        [Op.or]: [
          { nome: login },
          { email: login }
        ]
      }
    });

    if (!usuario) {
      const err = new Error('Usuário não encontrado.');
      err.status = 401;
      throw err;
    }

    const senhaCorreta = await bcrypt.compare(senha, usuario.senha);

    if (!senhaCorreta) {
      const err = new Error('Usuário ou senha inválidos.');
      err.status = 401;
      throw err;
    }

    const token = jwt.sign(
      { id: usuario.id_usuario, nome: usuario.nome, email: usuario.email },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    return { usuario, token };
  },

  async alterUser({ id_usuario, nomeu, email, senha}) {
    const usuario = await Usuarios.findByPk(id_usuario);

    if (!usuario){
      const err = new Error('Usuario não encontrado');
      err.status = 404;
      throw err;
    }

    if (nome || email) {
      const existeUsuario = await Usuarios.findOne({
        where: {
        [Op.or]: [
          nomeu ? {nome} : null,
          email ? { email} : null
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

    if (nome) usuario.nome = nome;
    if (email) usuario.email = email;
    if (senha) {
      const hashSenha = await bcrypt.hash(senha, 10);
      usuario.senha = hashSenha;
    }

    await usuario.save();

    return {
      mensagem: 'Usuário atualizado com sucesso.',
      usuario: {
        id: usuario.id_usuario,
        nome: usuario.nome,
        email: usuario.email
      }
    };
  }
};