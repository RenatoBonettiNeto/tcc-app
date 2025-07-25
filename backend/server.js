const { syncDatabase } = require('./src/config/database')
// const usuarioRoute = require('./src/routes/routesUsuarios');
const express = require('express');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, './.env') });
const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, '../public')));
app.use(express.json());

// app.use('/api/usuarios', usuarioRoute);


app.get('/', (req, res) => {
    res.redirect('pages/login.html');
});

syncDatabase().then(() => {
 app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);

 });
}).catch((error) => {
    console.log('Erro ao iniciar o servidor:', error)
});