const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const Usuario = sequelize.define('usuario', {
    id_usuario: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    nome: {
      type: DataTypes.STRING(50),
      allowNull: false
    },
    nomecompleto: {
      type: DataTypes.STRING(150),
      allowNull: true
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    senha: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    telefone: {
      type: DataTypes.STRING(20),
      allowNull: true
    },
    tipo: {
      type: DataTypes.CHAR(1),
      allowNull: false,
      validate: {
        isIn: [['C', 'R']]
      }
    },
    situacao: {
      type: DataTypes.CHAR(1),
      allowNull: false,
      validate: {
        isIn: [['S', 'N']]
      }
    },
    curriculo_principal_id: {
      type: DataTypes.INTEGER,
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
    tableName: 'usuarios',
    schema: 'public',
    timestamps: false
  });

  return Usuario;
};
