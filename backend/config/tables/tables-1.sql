-- Tabela de usuarios
CREATE TABLE IF NOT EXISTS public.usuarios
(
    nomeusuario character varying(50) COLLATE pg_catalog."default" NOT NULL,
    emailusuario character varying(255) COLLATE pg_catalog."default" NOT NULL,
    senhausuario character varying(255) COLLATE pg_catalog."default" NOT NULL,
    "criadoEm" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_usuario SERIAL PRIMARY KEY
)

TABLESPACE pg_default;