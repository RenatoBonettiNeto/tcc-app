module.exports = (sequelize, DataTypes) => {
  const Departamento = sequelize.define('departamento', {
    id_departamento: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    nome: {
      type: DataTypes.STRING(120),
      allowNull: false
    },
    sigla: {
      type: DataTypes.STRING(20),
      allowNull: true
    },
    descricao: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    gestor_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    parent_departamento_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    email_setorial: {
      type: DataTypes.STRING(150),
      allowNull: true,
      validate: {
        isEmail: {
          msg: 'E-mail setorial inválido.'
        }
      }
    },
    localizacao: {
      type: DataTypes.STRING(180),
      allowNull: true
    },
    missao: {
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
    tableName: 'departamentos',
    schema: 'public',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    paranoid: true,
    deletedAt: 'deleted_at'
  });

  return Departamento;
};
