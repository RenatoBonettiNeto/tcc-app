const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const { Sequelize } = require('sequelize');
const UsuarioModel = require('../models/user');
const ArquivoModel = require('../models/file');
const VagaModel = require('../models/vacancy');
const CandidaturaModel = require('../models/application');
const DepartamentoModel = require('../models/department');
const CargoModel = require('../models/role');
const SkillModel = require('../models/skill');
const CargoSkillModel = require('../models/roleSkill');
const FuncionarioModel = require('../models/employee');
const CandidaturaArquivoModel = require('../models/applicationFile');

console.log({
  DB_HOST: process.env.DB_HOST,
  DB_PORT: process.env.DB_PORT,
  DB_NAME: process.env.DB_NAME,
  DB_USER: process.env.DB_USER,
  DB_PASSWORD: process.env.DB_PASSWORD
});

const db = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'postgres',
    dialectOptions: {
      ssl: false
    },
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  }
);

const Usuarios = UsuarioModel(db, Sequelize);
const Arquivos = ArquivoModel(db, Sequelize);
const Vaga = VagaModel(db, Sequelize);
const Candidaturas = CandidaturaModel(db, Sequelize);
const Departamentos = DepartamentoModel(db, Sequelize);
const Cargos = CargoModel(db, Sequelize);
const Skills = SkillModel(db, Sequelize);
const CargoSkills = CargoSkillModel(db, Sequelize);
const Funcionarios = FuncionarioModel(db, Sequelize);
const CandidaturaArquivos = CandidaturaArquivoModel(db, Sequelize);

Arquivos.belongsTo(Usuarios, { foreignKey: 'id_usuario' });
Usuarios.hasMany(Arquivos, { foreignKey: 'id_usuario' });
Usuarios.belongsTo(Arquivos, { foreignKey: 'curriculo_principal_id', as: 'curriculoPrincipal' });

Candidaturas.belongsTo(Usuarios, { foreignKey: 'id_usuario' });
Usuarios.hasMany(Candidaturas, { foreignKey: 'id_usuario' });

Candidaturas.belongsTo(Vaga, { foreignKey: 'id_vaga', as: 'vaga' });
Vaga.hasMany(Candidaturas, { foreignKey: 'id_vaga', as: 'candidaturas' });

Candidaturas.belongsTo(Arquivos, { foreignKey: 'id_arquivo_curriculo', as: 'curriculo' });

Arquivos.hasMany(Candidaturas, { foreignKey: 'id_arquivo_curriculo', as: 'candidaturasCurriculo' });

Candidaturas.belongsToMany(Arquivos, {
  through: CandidaturaArquivos,
  as: 'documentosAnexados',
  foreignKey: 'id_candidatura',
  otherKey: 'id_arquivo',
  onDelete: 'CASCADE'
});
Arquivos.belongsToMany(Candidaturas, {
  through: CandidaturaArquivos,
  as: 'candidaturasAnexo',
  foreignKey: 'id_arquivo',
  otherKey: 'id_candidatura',
  onDelete: 'CASCADE'
});

Vaga.belongsTo(Departamentos, { foreignKey: 'departamento_id', as: 'departamentoRef' });
Vaga.belongsTo(Cargos, { foreignKey: 'setor_id', as: 'setorRef' });
Vaga.belongsTo(Funcionarios, { foreignKey: 'funcionario_selecionado_id', as: 'funcionarioSelecionado' });
Departamentos.hasMany(Vaga, { foreignKey: 'departamento_id', as: 'vagasDepartamento' });
Cargos.hasMany(Vaga, { foreignKey: 'setor_id', as: 'vagasSetor' });
Funcionarios.hasMany(Vaga, { foreignKey: 'funcionario_selecionado_id', as: 'vagasSelecionadas' });

Departamentos.belongsTo(Departamentos, { foreignKey: 'parent_departamento_id', as: 'departamentoPai' });
Departamentos.hasMany(Departamentos, { foreignKey: 'parent_departamento_id', as: 'subdepartamentos' });
Departamentos.hasMany(Cargos, { foreignKey: 'departamento_id', as: 'cargos' });
Departamentos.hasMany(Funcionarios, { foreignKey: 'departamento_id', as: 'funcionarios' });
Departamentos.belongsTo(Funcionarios, { foreignKey: 'gestor_id', as: 'gestor' });

Cargos.belongsTo(Departamentos, { foreignKey: 'departamento_id', as: 'departamento' });
Cargos.hasMany(Funcionarios, { foreignKey: 'cargo_id', as: 'funcionarios' });
Cargos.hasMany(CargoSkills, { foreignKey: 'cargo_id', as: 'skills' });

CargoSkills.belongsTo(Cargos, { foreignKey: 'cargo_id', as: 'cargo' });
CargoSkills.belongsTo(Skills, { foreignKey: 'skill_id', as: 'catalogo' });
Skills.hasMany(CargoSkills, { foreignKey: 'skill_id', as: 'cargosComSkill' });

Funcionarios.belongsTo(Departamentos, { foreignKey: 'departamento_id', as: 'departamento' });
Funcionarios.belongsTo(Cargos, { foreignKey: 'cargo_id', as: 'cargo' });
Funcionarios.belongsTo(Funcionarios, { foreignKey: 'gestor_id', as: 'gestor' });
Funcionarios.hasMany(Funcionarios, { foreignKey: 'gestor_id', as: 'subordinados' });
Funcionarios.belongsTo(Usuarios, { foreignKey: 'user_id', as: 'usuario' });
Usuarios.hasOne(Funcionarios, { foreignKey: 'user_id', as: 'funcionario' });
Funcionarios.hasMany(Departamentos, { foreignKey: 'gestor_id', as: 'departamentosGerenciados' });

const syncDatabase = async () => {
  try {
    await db.authenticate();
    await db.sync({ alter: true });
    console.log('Banco de dados sincronizado com sucesso!');
  } catch (error) {
    console.error('Erro ao sincronizar o banco de dados:', error);
  }
};

module.exports = {
  Usuarios,
  Arquivos,
  Vaga,
  Candidaturas,
  Departamentos,
  Cargos,
  CargoSkills,
  Skills,
  Funcionarios,
  CandidaturaArquivos,
  syncDatabase,
  db
};
