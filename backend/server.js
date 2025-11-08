const { syncDatabase } = require('./src/config/database');
const usuarioRoutes = require('./src/routes/usuarioRoute');
const arquivoRoutes = require('./src/routes/arquivoRoute');
const vagaRoutes = require('./src/routes/vagaRoute');
const candidaturaRoutes = require('./src/routes/candidaturaRoute');
const funcionarioRoutes = require('./src/routes/funcionarioRoute');
const departamentoRoutes = require('./src/routes/departamentoRoute');
const cargoRoutes = require('./src/routes/cargoRoute');
const dashboardRoutes = require('./src/routes/dashboardRoute');
const skillRoutes = require('./src/routes/skillRoute');
const express = require('express');
const cookieParser = require('cookie-parser');

const path = require('path');
const app = express();
const cors = require('cors');
app.use(cookieParser());
const PORT = 8000;

app.use(express.json());

app.use(cors({
  origin: ['http://localhost:3000', 'http://192.168.10.5:3000'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  credentials: true
}));

app.use('/api/usuarios', usuarioRoutes);
app.use('/api/arquivos', arquivoRoutes);
app.use('/api/vagas', vagaRoutes);
app.use('/api/candidaturas', candidaturaRoutes);
app.use('/api/funcionarios', funcionarioRoutes);
app.use('/api/departamentos', departamentoRoutes);
app.use('/api/cargos', cargoRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/skills', skillRoutes);

syncDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Servidor backend rodando em http://localhost:${PORT}`);
  });
}).catch((error) => {
  console.log('Erro ao iniciar o servidor:', error);
});

