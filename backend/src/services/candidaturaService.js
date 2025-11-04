const { Op } = require('sequelize');
const {
  Candidaturas,
  Usuarios,
  Funcionarios,
  Departamentos,
  Cargos,
  Arquivos,
  Vaga,
  CandidaturaArquivos,
  db
} = require('../config/database');
const { DOCUMENT_TYPE_CONFIG, DOCUMENT_STATUS } = require('../constants/documentos');

const STATUS_FLUXO = ['recebido', 'em_triagem', 'entrevista', 'aprovado', 'nao_selecionado'];

const PRINCIPAL_DOCUMENT_TYPES = Object.entries(DOCUMENT_TYPE_CONFIG)
  .filter(([, cfg]) => cfg.allowPrincipal)
  .map(([key]) => key);

const DOCUMENTO_ATTRIBUTES = ['id_arquivo', 'nome_original', 'tipo', 'mime_type', 'tamanho_bytes', 'criadoEm'];

const CANDIDATURA_INCLUDE = [
  {
    model: Usuarios,
    attributes: ['id_usuario', 'nome', 'email', 'telefone', 'tipo'],
    include: [
      {
        model: Funcionarios,
        as: 'funcionario',
        attributes: [
          'id_funcionario',
          'nome_completo',
          'matricula',
          'email_corporativo',
          'telefone',
          'departamento_id',
          'cargo_id',
          'status'
        ],
        include: [
          { model: Departamentos, as: 'departamento', attributes: ['id_departamento', 'nome', 'sigla'] },
          { model: Cargos, as: 'cargo', attributes: ['id_cargo', 'nome'] }
        ]
      },
      {
        model: Arquivos,
        as: 'arquivos',
        attributes: DOCUMENTO_ATTRIBUTES
      }
    ]
  },
  {
    model: Arquivos,
    as: 'curriculo',
    attributes: ['id_arquivo', 'nome_original', 'mime_type', 'tamanho_bytes', 'tipo']
  },
  {
    model: Arquivos,
    as: 'documentosAnexados',
    attributes: DOCUMENTO_ATTRIBUTES,
    through: { attributes: [] }
  }
];

function buildDownloadPath(vagaId, candidaturaId, arquivoId) {
  return `/vagas/${vagaId}/candidaturas/${candidaturaId}/documentos/${arquivoId}/download`;
}

function mapFuncionario(funcionario) {
  if (!funcionario) return null;
  const departamento = funcionario.departamento
    ? {
        id: funcionario.departamento.id_departamento,
        nome: funcionario.departamento.nome,
        sigla: funcionario.departamento.sigla
      }
    : null;
  const cargo = funcionario.cargo
    ? {
        id: funcionario.cargo.id_cargo,
        nome: funcionario.cargo.nome
      }
    : null;
  return {
    id: funcionario.id_funcionario,
    nome: funcionario.nome_completo,
    matricula: funcionario.matricula,
    email: funcionario.email_corporativo,
    telefone: funcionario.telefone,
    status: funcionario.status,
    departamento,
    cargo
  };
}

function mapDocumentos(documentos, candidatura) {
  if (!Array.isArray(documentos) || !documentos.length) return [];
  return documentos.map((arquivo) => ({
    id: arquivo.id_arquivo,
    nome: arquivo.nome_original,
    tipo: arquivo.tipo,
    mime_type: arquivo.mime_type,
    tamanho_bytes: arquivo.tamanho_bytes,
    criadoEm: arquivo.criadoEm,
    downloadPath: buildDownloadPath(candidatura.id_vaga, candidatura.id_candidatura, arquivo.id_arquivo)
  }));
}

function formatCandidaturaResponse(candidatura) {
  const plain = candidatura.get({ plain: true });
  const usuario = plain.usuario || {};
  const funcionario = mapFuncionario(usuario.funcionario);
  const documentos = mapDocumentos(plain.documentosAnexados, plain);

  return {
    id: plain.id_candidatura,
    vagaId: plain.id_vaga,
    status: plain.status,
    criadoEm: plain.criadoEm,
    atualizadoEm: plain.atualizadoEm,
    observacao_recrutador: plain.observacao_recrutador,
    aceite_proposta: plain.aceite_proposta,
    aceite_data: plain.aceite_data,
    nome: plain.nome,
    email: plain.email,
    telefone: plain.telefone,
    usuario: {
      id: usuario.id_usuario,
      nome: usuario.nome,
      email: usuario.email,
      telefone: usuario.telefone
    },
    funcionario,
    curriculo: plain.curriculo
      ? {
          id: plain.curriculo.id_arquivo,
          nome: plain.curriculo.nome_original,
          mime_type: plain.curriculo.mime_type,
          tamanho_bytes: plain.curriculo.tamanho_bytes,
          downloadPath: buildDownloadPath(plain.id_vaga, plain.id_candidatura, plain.curriculo.id_arquivo)
        }
      : null,
    documentos
  };
}

async function validarDocumentoPrincipal({ userId, documentoId, transaction }) {
  const arquivo = await Arquivos.findOne({
    where: {
      id_arquivo: documentoId,
      id_usuario: userId,
      tipo: { [Op.in]: PRINCIPAL_DOCUMENT_TYPES },
      status: DOCUMENT_STATUS.APROVADO
    },
    transaction
  });
  return arquivo;
}

async function ensureVaga(vagaId, transaction) {
  const vaga = await Vaga.findByPk(vagaId, {
    transaction,
    attributes: ['id_vaga', 'titulo', 'situacao', 'funcionario_selecionado_id'],
    include: [
      {
        model: Funcionarios,
        as: 'funcionarioSelecionado',
        attributes: ['id_funcionario', 'nome_completo', 'matricula', 'email_corporativo', 'status']
      }
    ]
  });
  if (!vaga) {
    const err = new Error('Vaga não encontrada.');
    err.status = 404;
    throw err;
  }
  return vaga;
}

async function ensureCandidatura({ vagaId, candidaturaId, transaction }) {
  const findOptions = {
    where: { id_candidatura: candidaturaId, id_vaga: vagaId },
    include: CANDIDATURA_INCLUDE,
    transaction
  };

  if (transaction) {
    findOptions.lock = { level: transaction.LOCK.UPDATE, of: Candidaturas };
  }

  const candidatura = await Candidaturas.findOne(findOptions);

  if (!candidatura) {
    const err = new Error('Candidatura não encontrada.');
    err.status = 404;
    throw err;
  }
  return candidatura;
}

module.exports = {
  STATUS_FLUXO,

  async aplicar({
    idUsuario,
    idVaga,
    idArquivoCurriculo,
    nome,
    email,
    telefone,
    consentimento,
    mensagem,
    documentosIds
  }) {
    if (!consentimento) {
      const err = new Error('Consentimento LGPD obrigatorio.');
      err.status = 400;
      throw err;
    }

    return db.transaction(async (transaction) => {
      const usuario = await Usuarios.findByPk(idUsuario, { transaction });
      if (!usuario) {
        const err = new Error('Usuario nao encontrado.');
        err.status = 404;
        throw err;
      }

      const vaga = await Vaga.findByPk(idVaga, { transaction });
      if (!vaga || vaga.situacao !== true) {
        const err = new Error('Vaga nao encontrada ou inativa.');
        err.status = 404;
        throw err;
      }

      const documentoPrincipalId = idArquivoCurriculo || usuario.curriculo_principal_id;
      if (!documentoPrincipalId) {
        const err = new Error('Documento principal nao definido.');
        err.status = 400;
        throw err;
      }

      const documentoPrincipal = await validarDocumentoPrincipal({
        userId: idUsuario,
        documentoId: documentoPrincipalId,
        transaction
      });
      if (!documentoPrincipal) {
        const err = new Error('Documento principal informado nao encontrado.');
        err.status = 404;
        throw err;
      }

      const existente = await Candidaturas.findOne({
        where: {
          id_usuario: idUsuario,
          id_vaga: idVaga
        },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (existente) {
        const err = new Error('Candidatura ja enviada para esta vaga.');
        err.status = 409;
        throw err;
      }

      const agora = new Date();
      const candidatura = await Candidaturas.create(
        {
          id_vaga: idVaga,
          id_usuario: idUsuario,
          id_arquivo_curriculo: documentoPrincipal.id_arquivo,
          nome,
          email,
          telefone,
          status: 'recebido',
          consentimento_lgpd: true,
          consentimento_data: agora,
          mensagem: mensagem || null,
          criadoEm: agora,
          atualizadoEm: agora
        },
        { transaction }
      );

      const rawDocumentos = Array.isArray(documentosIds) ? documentosIds : [];
      const documentosFiltrados = [...new Set(rawDocumentos.map((doc) => Number(doc)).filter(Number.isInteger))].filter(
        (docId) => docId > 0 && docId !== documentoPrincipal.id_arquivo
      );

      if (documentosFiltrados.length) {
        const documentosValidos = await Arquivos.findAll({
          where: {
            id_arquivo: documentosFiltrados,
            id_usuario: idUsuario,
            status: DOCUMENT_STATUS.APROVADO
          },
          attributes: ['id_arquivo'],
          transaction
        });

        const idsValidos = documentosValidos.map((doc) => doc.id_arquivo);
        if (idsValidos.length !== documentosFiltrados.length) {
          const aprovadosSet = new Set(idsValidos);
          const invalidos = documentosFiltrados.filter((docId) => !aprovadosSet.has(docId));
          const err = new Error('Apenas documentos aprovados podem ser anexados à candidatura.');
          err.status = 400;
          err.documentosInvalidos = invalidos;
          throw err;
        }

        if (idsValidos.length) {
          await candidatura.setDocumentosAnexados(idsValidos, { transaction });
        }
      }

      return candidatura;
    });
  },

  async listarPorUsuario(idUsuario) {
    const candidaturas = await Candidaturas.findAll({
      where: { id_usuario: idUsuario },
      order: [['criadoEm', 'DESC']],
      include: [
        {
          model: Arquivos,
          as: 'documentosAnexados',
          attributes: DOCUMENTO_ATTRIBUTES,
          through: { attributes: [] }
        },
        {
          model: Arquivos,
          as: 'curriculo',
          attributes: ['id_arquivo', 'nome_original', 'mime_type', 'tamanho_bytes']
        }
      ]
    });

    return candidaturas.map((cand) => {
      const plain = cand.get({ plain: true });
      const documentos = mapDocumentos(plain.documentosAnexados, plain);
      delete plain.documentosAnexados;
      const curriculo = plain.curriculo
        ? {
            id: plain.curriculo.id_arquivo,
            nome: plain.curriculo.nome_original,
            tipo: plain.curriculo.tipo,
            mime_type: plain.curriculo.mime_type,
            tamanho_bytes: plain.curriculo.tamanho_bytes
          }
        : null;
      delete plain.curriculo;
      return { ...plain, curriculo, documentos };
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
  },

  async listarPorVaga(vagaId) {
    const vaga = await ensureVaga(vagaId);
    const candidaturas = await Candidaturas.findAll({
      where: { id_vaga: vagaId },
      order: [['criadoEm', 'DESC']],
      include: CANDIDATURA_INCLUDE
    });

    return {
      vaga: vaga.get({ plain: true }),
      candidaturas: candidaturas.map(formatCandidaturaResponse)
    };
  },

  async atualizarCandidatura({ vagaId, candidaturaId, observacao, aceiteProposta }) {
    return db.transaction(async (transaction) => {
      const candidatura = await ensureCandidatura({ vagaId, candidaturaId, transaction });
      const updates = {};

      if (typeof observacao !== 'undefined') {
        updates.observacao_recrutador = observacao ? observacao.trim() : null;
      }
      if (typeof aceiteProposta === 'boolean') {
        updates.aceite_proposta = aceiteProposta;
        updates.aceite_data = aceiteProposta ? new Date() : null;
      }

      if (!Object.keys(updates).length) {
        return formatCandidaturaResponse(candidatura);
      }

      updates.atualizadoEm = new Date();
      await candidatura.update(updates, { transaction });
      await candidatura.reload({ transaction, include: CANDIDATURA_INCLUDE });
      return formatCandidaturaResponse(candidatura);
    });
  },

  async desconsiderarCandidato({ vagaId, candidaturaId }) {
    return db.transaction(async (transaction) => {
      const candidatura = await ensureCandidatura({ vagaId, candidaturaId, transaction });
      const usuario = candidatura.usuario;
      const funcionario = usuario?.funcionario;

      await candidatura.update(
        {
          status: 'nao_selecionado',
          aceite_proposta: false,
          aceite_data: null,
          atualizadoEm: new Date()
        },
        { transaction }
      );

      const vaga = await ensureVaga(vagaId, transaction);
      if (funcionario && vaga.funcionario_selecionado_id === funcionario.id_funcionario) {
        await vaga.update(
          {
            funcionario_selecionado_id: null,
            situacao: true
          },
          { transaction }
        );
      }

      await candidatura.reload({ transaction, include: CANDIDATURA_INCLUDE });
      return formatCandidaturaResponse(candidatura);
    });
  },

  async aceitarCandidato({ vagaId, candidaturaId }) {
    return db.transaction(async (transaction) => {
      const vaga = await ensureVaga(vagaId, transaction);
      if (!vaga.situacao && vaga.funcionario_selecionado_id) {
        const err = new Error('Vaga já concluída. Reabra antes de aceitar outro candidato.');
        err.status = 400;
        throw err;
      }

      const candidatura = await ensureCandidatura({ vagaId, candidaturaId, transaction });
      const funcionario = candidatura.usuario?.funcionario;
      if (!funcionario) {
        const err = new Error('Dados do funcionário não encontrados para esta candidatura.');
        err.status = 400;
        throw err;
      }

      await candidatura.update(
        {
          status: 'aprovado',
          aceite_proposta: true,
          aceite_data: new Date(),
          atualizadoEm: new Date()
        },
        { transaction }
      );

      await Candidaturas.update(
        {
          status: 'nao_selecionado',
          atualizadoEm: new Date()
        },
        {
          where: {
            id_vaga: vagaId,
            id_candidatura: { [Op.ne]: candidatura.id_candidatura }
          },
          transaction
        }
      );

      await vaga.update(
        {
          funcionario_selecionado_id: funcionario.id_funcionario,
          situacao: false
        },
        { transaction }
      );

      await candidatura.reload({ transaction, include: CANDIDATURA_INCLUDE });
      return formatCandidaturaResponse(candidatura);
    });
  },

  async downloadDocumento({ vagaId, candidaturaId, arquivoId }) {
    const candidatura = await Candidaturas.findOne({
      where: { id_candidatura: candidaturaId, id_vaga: vagaId }
    });
    if (!candidatura) {
      const err = new Error('Candidatura não encontrada.');
      err.status = 404;
      throw err;
    }

    const arquivo = await Arquivos.findOne({
      where: { id_arquivo: arquivoId, id_usuario: candidatura.id_usuario }
    });
    if (!arquivo) {
      const err = new Error('Documento não encontrado para esta candidatura.');
      err.status = 404;
      throw err;
    }

    if (arquivo.id_arquivo !== candidatura.id_arquivo_curriculo) {
      const vinculo = await CandidaturaArquivos.findOne({
        where: {
          id_candidatura: candidaturaId,
          id_arquivo: arquivoId
        }
      });
      if (!vinculo) {
        const err = new Error('Documento não vinculado a esta candidatura.');
        err.status = 404;
        throw err;
      }
    }

    return arquivo;
  }
};
