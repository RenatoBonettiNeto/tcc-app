const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const Candidatura = sequelize.define('candidatura', {
    id_candidatura: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    id_vaga: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    id_usuario: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    id_arquivo_curriculo: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    nome: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    telefone: {
      type: DataTypes.STRING(20),
      allowNull: false
    },
    status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: 'recebido'
    },
    consentimento_lgpd: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    consentimento_data: {
      type: DataTypes.DATE,
      allowNull: true
    },
    mensagem: {
      type: DataTypes.STRING(500),
      allowNull: true
    },
    observacao_recrutador: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    aceite_proposta: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    aceite_data: {
      type: DataTypes.DATE,
      allowNull: true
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
    tableName: 'candidaturas',
    schema: 'public',
    timestamps: false
  });

  return Candidatura;
};
