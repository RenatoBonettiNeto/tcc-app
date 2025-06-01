const express = require('express');
const bcrypt = require('bcrypt');
const { pool } = require('../database');


const router = express.Router();

router.post('/', async (req, res) => {
    try {
        const { nomeusuario, emailusuario, senhausuario } = req.body;
        if (!nomeusuario || !emailusuario || !senhausuario) {
            return res.status(400).json({error: 'Todos os campos são obrigatórios!'})
        }

        const validaUsuario = await pool.query(
            'SELECT 1 FROM usuarios WHERE nomeusuario = $1 OR emailusuario = $2',
            [nomeusuario, emailusuario]
        );
        if (validaUsuario.rows.length > 0) {
            return res.status(409).json({ error: 'Nome de usuário ou e-mail já cadastrado.' });
        }

        const hashSenhaUsuario = await bcrypt.hash(senhausuario, 10);

        const result = await pool.query(
            `INSERT INTO usuarios (nomeusuario, emailusuario, senhausuario)
                VALUES ($1, $2, $3)
                    RETURNING *`,
                    [nomeusuario, emailusuario, hashSenhaUsuario]
        );
     
        const usuario = result.rows[0]

        res.status(201).json(usuario);
    } catch (error) {
        console.error ('Erro ao cadastrar usuario:', error);
        res.status(500).json({ error: "Erro interno do servidor."});
    }

});

module.exports = router;