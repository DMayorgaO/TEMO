ALTER TABLE temo.borradores_lote DROP CONSTRAINT borradores_lote_clase_check,
 ADD CONSTRAINT borradores_lote_clase_check CHECK
 (clase IN ('LOTE','TRANSFERENCIA') OR clase ~ '^(EDIT|PAY):[a-f0-9]{64}$');
CREATE TRIGGER borrar_liquidacion_confirmada AFTER INSERT ON temo.solicitudes_financieras
 FOR EACH ROW WHEN (NEW.operacion IN ('LIQUIDAR_PENDIENTE','LIQUIDAR_PENDIENTES'))
 EXECUTE FUNCTION temo.descartar_borradores_lote();
