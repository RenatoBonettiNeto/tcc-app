require('dotenv').config({path: './config/.env'});

const { Pool } = require('pg');

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST, 
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

const query = (text, params) => pool.query(text,params);
const fs = require('fs');
const path = require('path');

const syncDatabase = async() => {
    try {
        const sql = fs.readFileSync(
            path.join(__dirname, './tables/tables-1.sql'),
            'utf8'
        );
        await pool.query(sql);
        console.log('Banco de dados sincronizado com sucesso!');
    } catch (error) {
        console.log('Erro ao sincronizar o banco de dados:', error);
    }
};

module.exports = {
    query,
    pool,
    syncDatabase,
}