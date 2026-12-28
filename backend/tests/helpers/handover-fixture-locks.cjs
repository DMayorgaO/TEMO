module.exports=async function lockHandoverFixture(c){
  // This long outer rollback fixture later exercises handover table locks.
  // Acquire their order before touching rows to avoid autovacuum lock upgrades.
  await c.query(`lock table temo.turnos,temo.arqueos,temo.arqueos_denominaciones,
   temo.saldos_turno_cuentas,temo.transacciones,temo.transacciones_montos,temo.transferencias,
   temo.movimientos_cuentas,temo.movimientos_efectivo,temo.abonos_pendientes,temo.pagos_pendientes,
   temo.tipos_cambio,temo.traspasos_turno,temo.usuarios,temo.roles,temo.usuarios_sucursales,
   temo.cajas,temo.sucursales,temo.cuentas_bancarias,temo.cuentas_sucursales in share row exclusive mode`);
};
