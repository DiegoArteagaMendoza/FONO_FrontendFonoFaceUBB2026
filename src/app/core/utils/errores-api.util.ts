import { HttpErrorResponse } from '@angular/common/http';

/**
 * Convierte un error de la API de FonoApp en un texto para mostrar.
 * El backend responde {error: "..."}, {detail: "..."} (DRF) o
 * {campo: ["msg", ...]} (validación de serializer).
 */
export function extraerMensajeError(err: unknown, porDefecto: string): string {
  if (!(err instanceof HttpErrorResponse)) return porDefecto;
  if (err.status === 0) return porDefecto;
  const cuerpo = err.error;
  if (!cuerpo || typeof cuerpo !== 'object') return porDefecto;
  if (typeof cuerpo.error === 'string') return cuerpo.error;
  if (typeof cuerpo.detail === 'string') return cuerpo.detail;
  const mensajes: string[] = [];
  for (const valor of Object.values(cuerpo)) {
    if (Array.isArray(valor)) mensajes.push(...valor.filter(v => typeof v === 'string'));
    else if (typeof valor === 'string') mensajes.push(valor);
  }
  return mensajes.length ? mensajes.join(' ') : porDefecto;
}

/** Mensaje del backend para un campo concreto ({campo: ["msg"]}), o null. */
export function errorDeCampo(err: unknown, campo: string): string | null {
  if (!(err instanceof HttpErrorResponse) || !err.error || typeof err.error !== 'object') return null;
  const valor = err.error[campo];
  if (Array.isArray(valor)) return valor.join(' ');
  return typeof valor === 'string' ? valor : null;
}
