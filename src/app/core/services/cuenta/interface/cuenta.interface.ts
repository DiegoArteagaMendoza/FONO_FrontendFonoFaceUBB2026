import { AccionSolicitudPassword, EstadoSolicitudPassword } from '../enums/cuenta.enum';

/** Solicitud de cambio de contraseña tal como la entrega el backend (sin ids ni hashes). */
export interface SolicitudPassword {
  codigo: string;
  usuario_nombre: string;
  usuario_email: string;
  usuario_rut: string;
  motivo: string;
  origen: 'PANEL' | 'LOGIN';
  origen_display: string;
  estado: EstadoSolicitudPassword;
  estado_display: string;
  fecha_solicitud: string;
  resuelta_por_nombre: string | null;
  fecha_resolucion: string | null;
  observacion: string;
}

export interface CambiarPasswordEntrada {
  password_actual: string;
  password_nueva: string;
}

export interface SolicitudPasswordEntrada {
  password_actual: string;
  password_nueva: string;
  motivo: string;
}

export interface SolicitudOlvidoEntrada {
  email: string;
  password_nueva: string;
  motivo: string;
}

export interface ResolverSolicitudEntrada {
  accion: AccionSolicitudPassword;
  observacion: string;
}

export interface MensajeRespuesta {
  mensaje: string;
}
