-- Tabela de usuarios
CREATE TABLE IF NOT EXISTS public.usuarios
(
    id_usuario SERIAL PRIMARY KEY,
    nomeusuario character varying(50) COLLATE pg_catalog."default" NOT NULL,
    emailusuario character varying(255) COLLATE pg_catalog."default" NOT NULL,
    senhausuario character varying(255) COLLATE pg_catalog."default" NOT NULL,
    tpusuario CHAR(1) NOT NULL CHECK (tpusuario IN ('C', 'R')), -- Candidato, Recrutador
    usuarioativo CHAR(1) NOT NULL CHECK (usuarioativo IN ('S', 'N')),
    "criadoEm" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
)

TABLESPACE pg_default;