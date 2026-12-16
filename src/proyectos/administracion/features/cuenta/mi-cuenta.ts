import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TextosService } from '@core/services/textos/textos';
import { AdministracionService } from '@core/services/administracion/administracion';
import { CuentaService } from '@core/services/cuenta/cuenta';
import { SolicitudPassword } from '@core/services/cuenta/interface/cuenta.interface';
import { EstadoSolicitudPassword } from '@core/services/cuenta/enums/cuenta.enum';
import { extraerMensajeError } from '@core/utils/errores-api.util';

/**
 * Mi cuenta: Admin y SuperAdmin cambian su contraseña aquí. El rol Usuario
 * no puede: envía una solicitud que resuelve un Admin o SuperAdmin.
 */
@Component({
  selector: 'app-mi-cuenta',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './mi-cuenta.html'
})
export class MiCuentaComponent implements OnInit {
  public t = inject(TextosService).t;
  private adminService = inject(AdministracionService);
  private cuentaService = inject(CuentaService);
  private fb = inject(FormBuilder);

  readonly PENDIENTE = EstadoSolicitudPassword.Pendiente;

  usuario = this.adminService.usuarioActual;
  esAdministrador = computed(() => !!this.usuario()?.is_staff);
  nombreRol = computed(() => {
    const rol = this.adminService.obtenerRolDeUsuario(this.usuario());
    const textos = this.t().mi_cuenta;
    return rol === 'superadmin' ? textos.rol_superadmin : rol === 'admin' ? textos.rol_admin : textos.rol_usuario;
  });

  solicitudes = signal<SolicitudPassword[]>([]);
  tienePendiente = computed(() => this.solicitudes().some(s => s.estado === EstadoSolicitudPassword.Pendiente));
  enviando = signal(false);
  mensaje = signal('');
  error = signal('');

  form = this.fb.nonNullable.group({
    password_actual: ['', Validators.required],
    password_nueva: ['', [Validators.required, Validators.minLength(8)]],
    password_repetir: ['', Validators.required],
    motivo: ['']
  });

  ngOnInit(): void {
    if (!this.usuario()) this.adminService.cargarPerfil();
    this.cargarSolicitudes();
  }

  private cargarSolicitudes(): void {
    this.cuentaService.misSolicitudes().subscribe({
      next: (lista) => this.solicitudes.set(lista),
      error: () => this.solicitudes.set([])
    });
  }

  /** Validación local con mensajes claros; la regla final la aplica el backend. */
  private validar(): string | null {
    const v = this.form.getRawValue();
    const textos = this.t().mi_cuenta;
    if (!v.password_actual || !v.password_nueva || !v.password_repetir) return textos.error_obligatorio;
    if (v.password_nueva.length < 8) return textos.error_largo;
    if (v.password_nueva !== v.password_repetir) return textos.error_no_coinciden;
    if (v.password_nueva === v.password_actual) return textos.error_igual;
    return null;
  }

  enviar(): void {
    this.mensaje.set('');
    const problema = this.validar();
    if (problema) {
      this.error.set(problema);
      return;
    }
    this.error.set('');
    const v = this.form.getRawValue();
    this.enviando.set(true);

    if (this.esAdministrador()) {
      this.cuentaService.cambiarPassword({ password_actual: v.password_actual, password_nueva: v.password_nueva }).subscribe({
        next: () => this.exito(this.t().mi_cuenta.exito_cambio),
        error: (err) => this.fallo(err)
      });
    } else {
      this.cuentaService.solicitar({ password_actual: v.password_actual, password_nueva: v.password_nueva, motivo: v.motivo }).subscribe({
        next: () => {
          this.exito(this.t().mi_cuenta.exito_solicitud);
          this.cargarSolicitudes();
        },
        error: (err) => this.fallo(err)
      });
    }
  }

  private exito(texto: string): void {
    this.enviando.set(false);
    this.form.reset();
    this.mensaje.set(texto);
  }

  private fallo(err: unknown): void {
    this.enviando.set(false);
    this.error.set(extraerMensajeError(err, this.t().mi_cuenta.error_servidor));
  }
}
