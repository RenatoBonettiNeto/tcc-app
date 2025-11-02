const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Usuarios, Funcionarios } = require('../config/database');
const { Op } = require('sequelize');

const TIPOS_VALIDOS = new Set(['C', 'R']);

function normalizarTipo(tipo) {
  const valor = (tipo || '').toString().trim().toUpperCase();
  return TIPOS_VALIDOS.has(valor) ? valor : null;
}

function buildUsuarioPayload(usuario) {
  return {
    id: usuario.id_usuario,
    nome: usuario.nome,
    nomeCompleto: usuario.nomecompleto,
    email: usuario.email,
    telefone: usuario.telefone,
    curriculo_principal_id: usuario.curriculo_principal_id,
    tipo: usuario.tipo
  };
}

module.exports = {
  async register({ nome, nomeCompleto, email, senha, tipo }) {
    const tipoNormalizado = normalizarTipo(tipo);
    if (!tipoNormalizado) {
      const err = new Error('Tipo de usuario invalido.');
      err.status = 400;
      throw err;
    }

    const existeUsuario = await Usuarios.findOne({
      where: {
        [Op.or]: [
          { nome },
          { email }
        ]
      }
    });

    if (existeUsuario) {
      const err = new Error('Nome de usuario ou e-mail ja cadastrado.');
      err.status = 409;
      throw err;
    }

    const hashSenhaUsuario = await bcrypt.hash(senha, 10);

    const usuario = await Usuarios.create({
      nome,
      nomecompleto: nomeCompleto || null,
      email,
      senha: hashSenhaUsuario,
      telefone: null,
      tipo: tipoNormalizado,
      situacao: 'S',
      criadoEm: new Date(),
      atualizadoEm: new Date()
    });

    return buildUsuarioPayload(usuario);
  },

  async login({ login, senha, tipo }) {
    const tipoNormalizado = normalizarTipo(tipo);
    if (!tipoNormalizado) {
      const err = new Error('Tipo de usuario invalido.');
      err.status = 400;
      throw err;
    }

    const includeFuncionario = tipoNormalizado === 'C'
      ? [{
        model: Funcionarios,
        as: 'funcionario',
        attributes: ['id_funcionario'],
        required: false
      }]
      : [];

    const usuario = await Usuarios.findOne({
      where: {
        tipo: tipoNormalizado,
        [Op.or]: [
          { nome: login },
          { email: login }
        ]
      },
      include: includeFuncionario
    });

    if (!usuario) {
      const err = new Error('Usuario nao encontrado.');
      err.status = 401;
      throw err;
    }

    const senhaCorreta = await bcrypt.compare(senha, usuario.senha);

    if (!senhaCorreta) {
      const err = new Error('Usuario ou senha invalidos.');
      err.status = 401;
      throw err;
    }

    if (tipoNormalizado === 'C' && !usuario.funcionario) {
      const err = new Error('Nao foi possivel realizar o login. Aguarde liberacao do recrutador.');
      err.status = 403;
      throw err;
    }

    const payload = buildUsuarioPayload(usuario);
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

    return { usuario: payload, token };
  },

  async alterUser({ id_usuario, nome, nomeCompleto, email, senha, telefone }) {
    const usuario = await Usuarios.findByPk(id_usuario);

    if (!usuario) {
      const err = new Error('Usuario nao encontrado.');
      err.status = 404;
      throw err;
    }

    const condicoesOr = [];
    if (nome) condicoesOr.push({ nome });
    if (email) condicoesOr.push({ email });

    if (condicoesOr.length > 0) {
      const existeUsuario = await Usuarios.findOne({
        where: {
          [Op.or]: condicoesOr,
          id_usuario: { [Op.ne]: id_usuario }
        }
      });

      if (existeUsuario) {
        const err = new Error('Nome de usuario ou e-mail ja estao em uso.');
        err.status = 409;
        throw err;
      }
    }

    if (nome) usuario.nome = nome;
    if (nomeCompleto !== undefined) usuario.nomecompleto = nomeCompleto;
    if (email) usuario.email = email;
    if (telefone !== undefined) usuario.telefone = telefone;
    if (senha) {
      const hashSenha = await bcrypt.hash(senha, 10);
      usuario.senha = hashSenha;
    }

    usuario.atualizadoEm = new Date();
    await usuario.save();

    return {
      mensagem: 'Usuario atualizado com sucesso.',
      usuario: buildUsuarioPayload(usuario)
    };
  },

  async changePassword({ id_usuario, senhaAtual, novaSenha }) {
    const usuario = await Usuarios.findByPk(id_usuario);

    if (!usuario) {
      const err = new Error('Usuario nao encontrado.');
      err.status = 404;
      throw err;
    }

    const senhaConfere = await bcrypt.compare(senhaAtual, usuario.senha);
    if (!senhaConfere) {
      const err = new Error('Senha atual incorreta.');
      err.status = 400;
      throw err;
    }

    const hashSenha = await bcrypt.hash(novaSenha, 10);
    usuario.senha = hashSenha;
    usuario.atualizadoEm = new Date();
    await usuario.save();

    return { mensagem: 'Senha alterada com sucesso.' };
  },

  async getById(id_usuario) {
    const usuario = await Usuarios.findByPk(id_usuario);
    return usuario ? buildUsuarioPayload(usuario) : null;
  },

  async updateSituacao(id_usuario, situacao) {
    const valor = (situacao || '').toString().trim().toUpperCase();
    if (!['S', 'N'].includes(valor)) {
      const err = new Error('Situacao invalida. Use S para ativo ou N para inativo.');
      err.status = 400;
      throw err;
    }

    const usuario = await Usuarios.findByPk(id_usuario);
    if (!usuario) {
      const err = new Error('Usuario nao encontrado.');
      err.status = 404;
      throw err;
    }

    usuario.situacao = valor;
    usuario.atualizadoEm = new Date();
    await usuario.save();

    return buildUsuarioPayload(usuario);
  }
};
