-- Recuperación de PIN: guarda el identificador del último restablecimiento aplicado.
ALTER TABLE app_auth ADD COLUMN reset_id text;
