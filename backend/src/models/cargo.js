module.exports = (sequelize, DataTypes) => {
  const Cargo = sequelize.define('cargo', {
    id_cargo: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    nome: {
      type: DataTypes.STRING(150),
      allowNull: false
    },
    descricao: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    departamento_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    modelo_trabalho: {
      type: DataTypes.ENUM('Presencial', 'Hibrido', 'Remoto'),
      allowNull: true
    },
    jornada: {
      type: DataTypes.STRING(60),
      allowNull: true
    },
    regime_contratual: {
      type: DataTypes.ENUM('CLT', 'PJ', 'Estagio', 'Aprendiz'),
      allowNull: true
    },
    escolaridade_minima: {
      type: DataTypes.STRING(120),
      allowNull: true
    },
    tempo_experiencia_meses: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    requisitos_minimos: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    requisitos_desejaveis: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    objetivos: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('Ativo', 'Inativo'),
      allowNull: false,
      defaultValue: 'Ativo'
    },
    created_by_user_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  }, {
    tableName: 'cargos',
    schema: 'public',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    paranoid: true,
    deletedAt: 'deleted_at'
  });

  return Cargo;
};
