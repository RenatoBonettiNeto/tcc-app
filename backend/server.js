const { syncDatabase } = require('./config/database')
const express = require('express');
const path = require('path');
const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, '../public')));


app.get('/', (req, res) => {
    res.redirect('pages/homepage.html');
});

syncDatabase().then(() => {
 app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);

 });
}).catch((error) => {
    console.log('Erro ao iniciar o servidor:', error)
});