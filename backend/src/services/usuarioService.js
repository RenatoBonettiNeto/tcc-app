const bcrypt = require('bcrypt');
const { Usuarios, db } = require('../config/database');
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
    const result = await pool.query(
      'SELECT * FROM usuarios WHERE nomeusuario = $1 OR emailusuario = $1',
      [login]
    );

    if (result.rows.length === 0) {
      const err = new Error('Usuário não encontrado.');
      err.status = 401;
      throw err;
    }

    const usuario = result.rows[0];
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
