const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { pool } = require('../config/database');


const router = express.Router();

router.post('/register', async (req, res) => {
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
            `INSERT INTO usuarios (nomeusuario, emailusuario, senhausuario, tpusuario, usuarioativo)
                VALUES ($1, $2, $3, 'R', 'S')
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

router.post('/login', async (req, res) => {
    try{
        const {login, senhausuario} = req.body;
        if (!login || !senhausuario){
            return res.status(400).json({error: 'Todos os campos são obrigatórios!'});
        }
        const result = await pool.query(
            'SELECT * FROM usuarios WHERE nomeusuario = $1 OR emailusuario = $1',
            [login]
        );
        if (result.rows.length === 0){
            return res.status(401).json({ error: 'Usuario não encontrado.'})
        }

        const usuario = result.rows[0];
        const senhaCorreta = await bcrypt.compare(senhausuario, usuario.senhausuario);
    
        if (!senhaCorreta) {
            return res.status(401).json({ error: 'Usuário ou senha inválidos.' });
        }

        const token = jwt.sign(
            { id: usuario.id_usuario, nome: usuario.nomeusuario, email: usuario.emailusuario},
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        res.cookie('token', token, { httpOnly: true, secure: false }); 
        res.json({ usuario }); 

        } catch (error) {
        console.error('Erro ao fazer login:', error);
        res.status(500).json({ error: 'Erro interno do servidor.' });
    }
});

module.exports = router;