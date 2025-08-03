

const { syncDatabase } = require('./src/config/database')
const usuarioRoutes = require('./src/routes/usuarioRoute');
const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '/.env') });
const app = express();
app.use(cookieParser()); 
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, '../public')));
app.use(express.json());

app.use('/api/usuarios', usuarioRoutes);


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