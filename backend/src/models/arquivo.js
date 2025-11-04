const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const Arquivo = sequelize.define('arquivo', {
    id_arquivo: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    id_usuario: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    nome_original: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    nome_armazenado: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    caminho: {
      type: DataTypes.STRING(1024),
      allowNull: false
    },
    mime_type: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    tamanho_bytes: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    tipo: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'curriculo'
    },
    descricao: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    skills: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: []
    },
    status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: 'enviado'
    },
    observacao_recrutador: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    avaliado_por: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    avaliado_em: {
      type: DataTypes.DATE,
      allowNull: true
    },
    is_principal: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    criadoEm: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    atualizadoEm: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  }, {
    tableName: 'arquivos',
    schema: 'public',
    timestamps: false
  });

  return Arquivo;
};
