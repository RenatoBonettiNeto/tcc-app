const { syncDatabase } = require('./src/config/database');
const userRoutes = require('./src/routes/userRoute');
const fileRoutes = require('./src/routes/fileRoute');
const vacancyRoutes = require('./src/routes/vacancyRoute');
const applicationRoutes = require('./src/routes/applicationRoute');
const employeeRoutes = require('./src/routes/employeeRoute');
const departmentRoutes = require('./src/routes/departmentRoute');
const roleRoutes = require('./src/routes/roleRoute');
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
  origin: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim())
    : ['http://localhost:3000'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  credentials: true
}));

app.use('/api/usuarios', userRoutes);
app.use('/api/arquivos', fileRoutes);
app.use('/api/vagas', vacancyRoutes);
app.use('/api/candidaturas', applicationRoutes);
app.use('/api/funcionarios', employeeRoutes);
app.use('/api/departamentos', departmentRoutes);
app.use('/api/cargos', roleRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/skills', skillRoutes);

syncDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Servidor backend rodando em http://localhost:${PORT}`);
  });
}).catch((error) => {
  console.log('Erro ao iniciar o servidor:', error);
});

