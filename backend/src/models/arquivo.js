const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const Arquivo = sequelize.define('arquivo', {
    id_arquivo: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    id_usuario: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    nome_original: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    nome_armazenado: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    caminho: {
      type: DataTypes.STRING(1024),
      allowNull: false,
    },
    mime_type: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    tamanho_bytes: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    tipo: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'curriculo',
    },
    criadoEm: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    }
  }, {
    tableName: 'arquivos',
    schema: 'public',
    timestamps: false,
  });

  return Arquivo;
};