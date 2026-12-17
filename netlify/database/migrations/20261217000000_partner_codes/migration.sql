-- Código corto de cada socio (en el mismo orden que partner_names), para etiquetar quién hizo cada movimiento.
ALTER TABLE settings ADD COLUMN partner_codes text[] NOT NULL DEFAULT ARRAY['2JTO','2JPE'];
