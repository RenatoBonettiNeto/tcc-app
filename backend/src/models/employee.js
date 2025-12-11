module.exports = (sequelize, DataTypes) => {
  const Funcionario = sequelize.define('funcionario', {
    id_funcionario: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    matricula: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true
    },
    nome_completo: {
      type: DataTypes.STRING(180),
      allowNull: false
    },
    cpf: {
      type: DataTypes.STRING(14),
      allowNull: false,
      unique: true
    },
    email_corporativo: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
      validate: {
        isEmail: {
          msg: 'E-mail corporativo inválido.'
        }
      }
    },
    email_pessoal: {
      type: DataTypes.STRING(150),
      allowNull: true,
      validate: {
        isEmail: {
          msg: 'E-mail pessoal inválido.'
        }
      }
    },
    telefone: {
      type: DataTypes.STRING(20),
      allowNull: true
    },
    genero: {
      type: DataTypes.STRING(30),
      allowNull: true
    },
    data_nascimento: {
      type: DataTypes.DATEONLY,
      allowNull: true
    },
    departamento_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    cargo_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    data_admissao: {
      type: DataTypes.DATEONLY,
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM('Ativo', 'Afastado', 'Desativado'),
      allowNull: false,
      defaultValue: 'Ativo'
    },
    gestor_id: {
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
    nivel_carreira: {
      type: DataTypes.STRING(80),
      allowNull: true
    },
    skills_principais: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: []
    },
    interesses_departamentos: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: []
    },
    interesses_departamentos_observacao: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    interesse_desenvolvimento: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    interesse_mudanca_departamento: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    motivacao_trabalho: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    melhoria_empresa: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    satisfacao_crescimento: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    sugestao_melhoria_setor: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    sugestao_projeto: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    formulario_engajamento_preenchido: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    areas_interesse: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    pretensao_movimentacao: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    cidade: {
      type: DataTypes.STRING(120),
      allowNull: true
    },
    uf: {
      type: DataTypes.STRING(2),
      allowNull: true
    },
    pais: {
      type: DataTypes.STRING(80),
      allowNull: true
    },
    observacoes: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    historico_mobilidade: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: []
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      unique: true
    }
  }, {
    tableName: 'funcionarios',
    schema: 'public',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    paranoid: true,
    deletedAt: 'deleted_at',
    indexes: [
      { fields: ['cpf'] },
      { fields: ['email_corporativo'] },
      { fields: ['departamento_id'] },
      { fields: ['cargo_id'] },
      { fields: ['status'] },
      { fields: ['modelo_trabalho'] }
    ]
  });

  return Funcionario;
};
