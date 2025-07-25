const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const Usuario = sequelize.define('usuario', {
    id_usuario: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    nomeusuario: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    emailusuario: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    senhausuario: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    tpusuario: {
      type: DataTypes.CHAR(1),
      allowNull: false,
      validate: {
        isIn: [['C', 'R']], // Candidato, Recrutador
      },
    },
    usuarioativo: {
      type: DataTypes.CHAR(1),
      allowNull: false,
      validate: {
        isIn: [['S', 'N']],
      },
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
    tableName: 'usuarios',
    schema: 'public',
    timestamps: false,
  });

  return Usuario;
};