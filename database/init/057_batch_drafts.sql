-- Draft lifecycle. Apply transactionally with the reviewed runtime grants.
CREATE TABLE temo.borradores_lote (
 id_usuario uuid NOT NULL REFERENCES temo.usuarios,
 id_turno uuid NOT NULL REFERENCES temo.turnos,
 id_solicitud uuid NOT NULL,
 version_sesion int NOT NULL,
 revision uuid NOT NULL,
 contenido bytea CHECK(octet_length(contenido) BETWEEN 29 AND 262172),
 creado timestamptz NOT NULL DEFAULT statement_timestamp(),
 actualizado timestamptz NOT NULL DEFAULT statement_timestamp(),
 vence timestamptz NOT NULL DEFAULT statement_timestamp()+interval '2 hours',
 PRIMARY KEY(id_usuario,id_solicitud)
);
CREATE UNIQUE INDEX borrador_activo_turno ON temo.borradores_lote(id_usuario,id_turno) WHERE contenido IS NOT NULL;
CREATE INDEX borrador_vence ON temo.borradores_lote(vence);
REVOKE ALL ON temo.borradores_lote FROM PUBLIC;
CREATE FUNCTION temo.descartar_borradores_lote() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog AS $$
BEGIN
 IF TG_TABLE_NAME='usuarios' THEN
  DELETE FROM temo.borradores_lote WHERE id_usuario=NEW.id_usuario;
 ELSE
  DELETE FROM temo.borradores_lote WHERE id_usuario=NEW.id_usuario AND id_solicitud=NEW.id_solicitud;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION temo.descartar_borradores_lote() FROM PUBLIC;
CREATE TRIGGER borrar_lote_confirmado AFTER INSERT ON temo.solicitudes_financieras
 FOR EACH ROW WHEN (NEW.operacion='CREAR_TRANSACCIONES') EXECUTE FUNCTION temo.descartar_borradores_lote();
CREATE TRIGGER borrar_lotes_revocados AFTER UPDATE OF version_sesion ON temo.usuarios
 FOR EACH ROW WHEN (OLD.version_sesion IS DISTINCT FROM NEW.version_sesion) EXECUTE FUNCTION temo.descartar_borradores_lote();
