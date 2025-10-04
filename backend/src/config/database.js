const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const { Sequelize } = require('sequelize');
const UsuarioModel = require('../models/usuario');
const ArquivoModel = require('../models/arquivo');
const VagaModel = require('../models/vaga');
const CandidaturaModel = require('../models/candidatura');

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

Arquivos.belongsTo(Usuarios, { foreignKey: 'id_usuario' });
Usuarios.hasMany(Arquivos, { foreignKey: 'id_usuario' });
Usuarios.belongsTo(Arquivos, { foreignKey: 'curriculo_principal_id', as: 'curriculoPrincipal' });

Candidaturas.belongsTo(Usuarios, { foreignKey: 'id_usuario' });
Usuarios.hasMany(Candidaturas, { foreignKey: 'id_usuario' });

Candidaturas.belongsTo(Vaga, { foreignKey: 'id_vaga' });
Vaga.hasMany(Candidaturas, { foreignKey: 'id_vaga' });

Candidaturas.belongsTo(Arquivos, { foreignKey: 'id_arquivo_curriculo', as: 'curriculo' });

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
  syncDatabase,
  db
};
