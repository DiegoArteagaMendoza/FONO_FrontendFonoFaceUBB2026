import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TextosService } from '@core/services/textos/textos';
import { CuentaService } from '@core/services/cuenta/cuenta';
import { extraerMensajeError } from '@core/utils/errores-api.util';

/**
 * "¿Olvidaste tu contraseña?" del login del panel. La persona elige su nueva
 * contraseña y queda como solicitud para un Admin o SuperAdmin. La respuesta
 * es siempre la misma, exista o no el correo (no revela qué cuentas existen).
 */
@Component({
  selector: 'app-recuperar-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterModule],
  templateUrl: './recuperar.html',
  styleUrls: ['../login/login.scss']
})
export class RecuperarPasswordComponent {
  public t = inject(TextosService).t;
  private cuentaService = inject(CuentaService);
  private fb = inject(FormBuilder);

  enviando = signal(false);
  enviado = signal('');
  error = signal('');

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password_nueva: ['', [Validators.required, Validators.minLength(8)]],
    password_repetir: ['', Validators.required],
    motivo: ['']
  });

  enviar(): void {
    const v = this.form.getRawValue();
    const textos = this.t().recuperar_password;
    if (this.form.controls.email.invalid) return this.error.set(textos.error_email);
    if (v.password_nueva.length < 8) return this.error.set(textos.error_largo);
    if (v.password_nueva !== v.password_repetir) return this.error.set(textos.error_no_coinciden);

    this.error.set('');
    this.enviando.set(true);
    this.cuentaService.solicitarOlvido({ email: v.email, password_nueva: v.password_nueva, motivo: v.motivo }).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.form.reset();
        this.enviado.set(r.mensaje);
      },
      error: (err) => {
        this.enviando.set(false);
        this.error.set(extraerMensajeError(err, textos.error_servidor));
      }
    });
  }
}
