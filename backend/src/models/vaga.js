const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
const Vaga = sequelize.define('vaga', {
    id_vaga: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    titulo: {
        type: DataTypes.STRING,
        allowNull: false
    },
    descricao: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    departamento: {
        type: DataTypes.STRING,
        allowNull: false
    },
    requisitos: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    diferenciais: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    local: {
        type: DataTypes.STRING,
        allowNull: true
    },
    cargahoraria: {
        type: DataTypes.STRING,
        allowNull: true
    },
    nivel: {
        type: DataTypes.STRING,
        allowNull: true
    },
    prazocandidatura: {
        type: DataTypes.DATE,
        allowNull: true
    },
    nivel: {
        type: DataTypes.STRING,
        allowNull: true
    },
    gestorresponsavel: {
      type: DataTypes.STRING,
      allowNull: true
    },
    tags: {
      type: DataTypes.JSON,
      allowNull: true
    },
    situacao: {
        type: DataTypes.BOOLEAN,
        toDefaultValue:true
    },
    criadoEm: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    atualizadoEm: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },

}, {
    tableName: 'vagas',
    schema: 'public',
    timestamps: false,
});

  return Vaga;
};