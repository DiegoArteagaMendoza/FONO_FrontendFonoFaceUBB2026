import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { API_ENDPOINTS } from '../../constants/api.constants';
import { EstadoSolicitudPassword } from './enums/cuenta.enum';
import {
  CambiarPasswordEntrada,
  MensajeRespuesta,
  ResolverSolicitudEntrada,
  SolicitudOlvidoEntrada,
  SolicitudPassword,
  SolicitudPasswordEntrada
} from './interface/cuenta.interface';

/**
 * Contraseñas de las cuentas del panel:
 * - Admin y SuperAdmin cambian la suya (cambiarPassword).
 * - El rol Usuario la solicita (solicitar) o, sin sesión, desde el login (solicitarOlvido).
 * - Admin y SuperAdmin resuelven las solicitudes (listar / resolver).
 */
@Injectable({ providedIn: 'root' })
export class CuentaService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  /** Solicitudes pendientes, para el contador del menú de Admin/SuperAdmin. */
  public pendientes = signal(0);

  private headers(): { headers: HttpHeaders } {
    return { headers: new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` }) };
  }

  cambiarPassword(datos: CambiarPasswordEntrada): Observable<MensajeRespuesta> {
    return this.http.put<MensajeRespuesta>(`${this.apiUrl}${API_ENDPOINTS.cuenta.cambiarPassword}`, datos, this.headers());
  }

  solicitar(datos: SolicitudPasswordEntrada): Observable<SolicitudPassword> {
    return this.http.post<SolicitudPassword>(`${this.apiUrl}${API_ENDPOINTS.cuenta.solicitudCrear}`, datos, this.headers());
  }

  /** Público: sin token. La respuesta es siempre la misma, exista o no la cuenta. */
  solicitarOlvido(datos: SolicitudOlvidoEntrada): Observable<MensajeRespuesta> {
    return this.http.post<MensajeRespuesta>(`${this.apiUrl}${API_ENDPOINTS.cuenta.solicitudOlvido}`, datos);
  }

  misSolicitudes(): Observable<SolicitudPassword[]> {
    return this.http.get<SolicitudPassword[]>(`${this.apiUrl}${API_ENDPOINTS.cuenta.solicitudesMias}`, this.headers());
  }

  listar(estado?: EstadoSolicitudPassword): Observable<SolicitudPassword[]> {
    const filtro = estado ? `?estado=${estado}` : '';
    return this.http.get<SolicitudPassword[]>(`${this.apiUrl}${API_ENDPOINTS.cuenta.solicitudesListar}${filtro}`, this.headers());
  }

  resolver(codigo: string, datos: ResolverSolicitudEntrada): Observable<SolicitudPassword> {
    return this.http.patch<SolicitudPassword>(`${this.apiUrl}${API_ENDPOINTS.cuenta.solicitudResolver(codigo)}`, datos, this.headers())
      .pipe(tap(() => this.actualizarPendientes()));
  }

  actualizarPendientes(): void {
    if (!localStorage.getItem('access_token')) return;
    this.listar(EstadoSolicitudPassword.Pendiente).subscribe({
      next: (lista) => this.pendientes.set(lista.length),
      error: () => this.pendientes.set(0)
    });
  }
}
