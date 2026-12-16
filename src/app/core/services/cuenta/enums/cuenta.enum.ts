/** Estados de una solicitud de cambio de contraseña (FonoApp_Solicitud_Password.Estado). */
export enum EstadoSolicitudPassword {
  Pendiente = 'PENDIENTE',
  Aprobada = 'APROBADA',
  Rechazada = 'RECHAZADA',
  Anulada = 'ANULADA'
}

/** Acción del administrador sobre una solicitud. */
export enum AccionSolicitudPassword {
  Aprobar = 'aprobar',
  Rechazar = 'rechazar'
}
