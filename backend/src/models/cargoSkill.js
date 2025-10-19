module.exports = (sequelize, DataTypes) => {
  const CargoSkill = sequelize.define('cargo_skill', {
    id_cargo_skill: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    cargo_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    skill: {
      type: DataTypes.STRING(150),
      allowNull: false
    },
    nivel_requerido: {
      type: DataTypes.STRING(30),
      allowNull: true
    },
    peso: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0,
        max: 100
      }
    },
    obrigatorio: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    observacao: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    tableName: 'cargo_skills',
    schema: 'public',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        unique: true,
        fields: ['cargo_id', 'skill']
      }
    ]
  });

  return CargoSkill;
};
