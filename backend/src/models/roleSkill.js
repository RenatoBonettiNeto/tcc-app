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
    skill_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    nivel_minimo: {
      type: DataTypes.INTEGER,
      allowNull: true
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
        fields: ['cargo_id', 'skill_id']
      }
    ]
  });

  return CargoSkill;
};
