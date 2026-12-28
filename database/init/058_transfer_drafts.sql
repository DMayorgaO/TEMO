ALTER TABLE temo.borradores_lote ADD COLUMN clase text NOT NULL DEFAULT 'LOTE'
 CHECK (clase IN ('LOTE','TRANSFERENCIA'));
DROP INDEX temo.borrador_activo_turno;
CREATE UNIQUE INDEX borrador_activo_turno ON temo.borradores_lote(id_usuario,id_turno,clase) WHERE contenido IS NOT NULL;
CREATE TRIGGER borrar_transferencia_confirmada AFTER INSERT ON temo.solicitudes_financieras
 FOR EACH ROW WHEN (NEW.operacion='CREAR_TRANSFERENCIA') EXECUTE FUNCTION temo.descartar_borradores_lote();
