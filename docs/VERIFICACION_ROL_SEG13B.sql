-- SEG-13B. Ejecutar tras 060 con el rol efectivo de la API.
-- Solo metadatos. Requiere cinco disparadores y cuatro permisos de tabla.
WITH expected(name, relation, kind) AS (
  VALUES ('borrar_lote_confirmado', 'temo.solicitudes_financieras', 5),
         ('borrar_transferencia_confirmada', 'temo.solicitudes_financieras', 5),
         ('borrar_edicion_confirmada', 'temo.solicitudes_financieras', 5),
         ('borrar_liquidacion_confirmada', 'temo.solicitudes_financieras', 5),
         ('borrar_lotes_revocados', 'temo.usuarios', 17)
)
SELECT has_schema_privilege('temo', 'USAGE') AND
       NOT row_security_active('temo.borradores_lote'::regclass) AND
       (SELECT bool_and(has_table_privilege('temo.borradores_lote', privilege))
          FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) AS p(privilege)) AS permissions_ok,
       current_setting('session_replication_role') = 'origin' AND count(*) = 5 AS triggers_ok
FROM expected e
JOIN pg_catalog.pg_trigger t ON t.tgname = e.name AND t.tgrelid = e.relation::regclass
JOIN pg_catalog.pg_proc f ON f.oid = t.tgfoid
WHERE t.tgenabled IN ('O','A') AND NOT t.tgisinternal AND t.tgtype = e.kind
  AND t.tgqual IS NOT NULL AND NOT f.prosecdef
  AND f.oid = 'temo.descartar_borradores_lote()'::regprocedure;
