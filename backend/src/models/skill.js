module.exports = (sequelize, DataTypes) => {
  const Skill = sequelize.define('skill', {
    id_skill: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    nome: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true
    },
    descricao: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('Ativo', 'Inativo'),
      allowNull: false,
      defaultValue: 'Ativo'
    }
  }, {
    tableName: 'skills',
    schema: 'public',
    timestamps: false
  });

  return Skill;
};
