import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { TextosService } from '@core/services/textos/textos';
import { CuentaService } from '@core/services/cuenta/cuenta';
import { SolicitudPassword } from '@core/services/cuenta/interface/cuenta.interface';
import { AccionSolicitudPassword, EstadoSolicitudPassword } from '@core/services/cuenta/enums/cuenta.enum';
import { extraerMensajeError } from '@core/utils/errores-api.util';

/** Bandeja de solicitudes de cambio de contraseña (Admin y SuperAdmin). */
@Component({
  selector: 'app-solicitudes-password',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './solicitudes-password.html'
})
export class SolicitudesPasswordComponent implements OnInit {
  public textosService = inject(TextosService);
  public t = this.textosService.t;
  private cuentaService = inject(CuentaService);

  readonly PENDIENTE = EstadoSolicitudPassword.Pendiente;
  readonly APROBAR = AccionSolicitudPassword.Aprobar;
  readonly RECHAZAR = AccionSolicitudPassword.Rechazar;

  solicitudes = signal<SolicitudPassword[]>([]);
  soloPendientes = signal(true);
  cargando = signal(true);
  sinPermiso = signal(false);
  mensaje = signal('');
  error = signal('');

  // Modal de confirmación
  seleccionada = signal<SolicitudPassword | null>(null);
  accion = signal<AccionSolicitudPassword>(AccionSolicitudPassword.Aprobar);
  observacion = signal('');
  enviando = signal(false);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.cuentaService.listar(this.soloPendientes() ? EstadoSolicitudPassword.Pendiente : undefined).subscribe({
      next: (lista) => {
        this.solicitudes.set(lista);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        if (err.status === 403) this.sinPermiso.set(true);
        else this.error.set(this.t().solicitudes_password.error_carga);
      }
    });
  }

  filtrar(soloPendientes: boolean): void {
    this.soloPendientes.set(soloPendientes);
    this.cargar();
  }

  abrir(solicitud: SolicitudPassword, accion: AccionSolicitudPassword): void {
    this.seleccionada.set(solicitud);
    this.accion.set(accion);
    this.observacion.set('');
  }

  cerrar(): void {
    this.seleccionada.set(null);
  }

  escribirObservacion(evento: Event): void {
    this.observacion.set((evento.target as HTMLTextAreaElement).value);
  }

  textoConfirmacion(): string {
    const s = this.seleccionada();
    if (!s) return '';
    const plantilla = this.accion() === AccionSolicitudPassword.Aprobar
      ? this.t().solicitudes_password.texto_aprobar
      : this.t().solicitudes_password.texto_rechazar;
    return this.textosService.reemplazarVariables(plantilla, { nombre: s.usuario_nombre, email: s.usuario_email });
  }

  resueltaPor(s: SolicitudPassword): string {
    if (!s.resuelta_por_nombre) return s.estado_display;
    return this.textosService.reemplazarVariables(this.t().solicitudes_password.resuelta_por, {
      estado: s.estado_display, nombre: s.resuelta_por_nombre
    });
  }

  confirmar(): void {
    const s = this.seleccionada();
    if (!s) return;
    this.enviando.set(true);
    this.cuentaService.resolver(s.codigo, { accion: this.accion(), observacion: this.observacion() }).subscribe({
      next: () => {
        this.enviando.set(false);
        this.seleccionada.set(null);
        this.error.set('');
        this.mensaje.set(this.accion() === AccionSolicitudPassword.Aprobar
          ? this.t().solicitudes_password.exito_aprobar
          : this.t().solicitudes_password.exito_rechazar);
        this.cargar();
      },
      error: (err) => {
        this.enviando.set(false);
        this.error.set(extraerMensajeError(err, this.t().solicitudes_password.error_carga));
        this.seleccionada.set(null);
      }
    });
  }
}
