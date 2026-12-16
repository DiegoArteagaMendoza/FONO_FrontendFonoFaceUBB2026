import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { TextosService } from '@core/services/textos/textos';
import { ChatbotService } from '@core/services/chatbot/chatbot';
import { AdministracionService, UsuarioItem } from '@core/services/administracion/administracion';
import { ChatbotConversacionComponent } from '@core/components/chatbot-conversacion/chatbot-conversacion';
import { extraerMensajeError } from '@core/utils/errores-api.util';
import {
  ChatbotArbolGestion,
  ChatbotAutorizado,
  ChatbotOpcionGestion,
  ChatbotOpcionPlana
} from '@core/services/chatbot/interface/chatbot.interface';
import {
  CHATBOT_DIRECCION_BAJAR,
  CHATBOT_DIRECCION_SUBIR,
  CHATBOT_PADRE_RAIZ
} from '@core/services/chatbot/constants/chatbot.const';

@Component({
  selector: 'app-admin-chatbot',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ChatbotConversacionComponent],
  templateUrl: './chatbot.html',
  styleUrls: ['./chatbot.scss']
})
export class AdminChatbotComponent implements OnInit {
  public t = inject(TextosService).t;
  public textosService = inject(TextosService);
  private chatbotService = inject(ChatbotService);
  private adminService = inject(AdministracionService);
  private fb = inject(FormBuilder);

  readonly SUBIR = CHATBOT_DIRECCION_SUBIR;
  readonly BAJAR = CHATBOT_DIRECCION_BAJAR;
  readonly RAIZ = CHATBOT_PADRE_RAIZ;

  cargando = signal(true);
  sinPermiso = signal(false);
  errorCarga = signal('');
  arbol = signal<ChatbotArbolGestion | null>(null);
  expandidos = signal<Set<string>>(new Set());
  mensaje = signal('');
  error = signal('');
  guardandoConfig = signal(false);

  // Modal crear/editar
  modalAbierto = signal(false);
  editando = signal<ChatbotOpcionGestion | null>(null);
  guardandoOpcion = signal(false);
  errorModal = signal('');
  opcionesPadre = signal<ChatbotOpcionPlana[]>([]);

  // Autorizados (solo SuperAdmin)
  permisos = this.chatbotService.permisos;
  autorizados = signal<ChatbotAutorizado[]>([]);
  candidatos = signal<UsuarioItem[]>([]);
  rutAutorizar = signal('');

  configForm = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.maxLength(80)]],
    mensaje_bienvenida: [''],
    mensaje_sin_respuesta: [''],
    activo: [true]
  });

  opcionForm = this.fb.nonNullable.group({
    padre: [CHATBOT_PADRE_RAIZ as string],
    pregunta: ['', [Validators.required, Validators.maxLength(200)]],
    respuesta: [''],
    enlace: [''],
    texto_enlace: ['']
  });

  vistaPrevia = computed(() => {
    const arbol = this.arbol();
    return arbol ? this.chatbotService.aPublico(arbol) : null;
  });

  resumen = computed(() => {
    const arbol = this.arbol();
    const conteo = arbol ? this.chatbotService.contar(arbol.opciones) : { total: 0, activas: 0 };
    return this.textosService.reemplazarVariables(this.t().gestion_chatbot.resumen, {
      activas: String(conteo.activas), total: String(conteo.total)
    });
  });

  ayudaArbol = computed(() => {
    const limites = this.arbol()?.limites;
    return this.textosService.reemplazarVariables(this.t().gestion_chatbot.ayuda_arbol, {
      niveles: String(limites?.profundidad_maxima ?? ''), opciones: String(limites?.opciones_maximas_por_nivel ?? '')
    });
  });

  constructor() {
    // Los permisos llegan aparte: en cuanto se sabe que es SuperAdmin se carga la sección de autorizados.
    effect(() => {
      if (this.permisos().puede_autorizar) this.cargarAutorizados();
    });
  }

  ngOnInit(): void {
    this.chatbotService.cargarPermisos();
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.chatbotService.getArbolGestion().subscribe({
      next: (arbol) => {
        this.aplicarArbol(arbol);
        this.configForm.reset({
          titulo: arbol.configuracion.titulo,
          mensaje_bienvenida: arbol.configuracion.mensaje_bienvenida,
          mensaje_sin_respuesta: arbol.configuracion.mensaje_sin_respuesta,
          activo: arbol.configuracion.activo
        });
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        if (err.status === 403) this.sinPermiso.set(true);
        else this.errorCarga.set(this.t().gestion_chatbot.error_carga);
      }
    });
  }

  private aplicarArbol(arbol: ChatbotArbolGestion): void {
    this.arbol.set(arbol);
  }

  private avisar(texto: string): void {
    this.error.set('');
    this.mensaje.set(texto);
  }

  private fallar(err: unknown): void {
    this.mensaje.set('');
    this.error.set(extraerMensajeError(err, this.t().gestion_chatbot.error_guardar));
  }

  // ---- Configuración --------------------------------------------------
  guardarConfiguracion(): void {
    if (this.configForm.invalid) {
      this.configForm.markAllAsTouched();
      return;
    }
    this.guardandoConfig.set(true);
    this.chatbotService.guardarConfiguracion(this.configForm.getRawValue()).subscribe({
      next: (configuracion) => {
        this.guardandoConfig.set(false);
        const arbol = this.arbol();
        if (arbol) this.arbol.set({ ...arbol, configuracion });
        this.avisar(this.t().gestion_chatbot.config_guardada);
      },
      error: (err) => {
        this.guardandoConfig.set(false);
        this.fallar(err);
      }
    });
  }

  // ---- Árbol -----------------------------------------------------------
  estaExpandido(codigo: string): boolean {
    return this.expandidos().has(codigo);
  }

  alternar(codigo: string): void {
    this.expandidos.update(actual => {
      const nuevo = new Set(actual);
      if (nuevo.has(codigo)) nuevo.delete(codigo); else nuevo.add(codigo);
      return nuevo;
    });
  }

  abrirCrear(padre: ChatbotOpcionGestion | null): void {
    const arbol = this.arbol();
    if (!arbol) return;
    this.editando.set(null);
    this.errorModal.set('');
    this.opcionesPadre.set(this.chatbotService.aplanarParaSelector(arbol.opciones, arbol.limites.profundidad_maxima));
    this.opcionForm.reset({ padre: padre?.codigo ?? CHATBOT_PADRE_RAIZ, pregunta: '', respuesta: '', enlace: '', texto_enlace: '' });
    if (padre) this.expandidos.update(s => new Set(s).add(padre.codigo));
    this.modalAbierto.set(true);
  }

  abrirEditar(opcion: ChatbotOpcionGestion): void {
    const arbol = this.arbol();
    if (!arbol) return;
    this.editando.set(opcion);
    this.errorModal.set('');
    this.opcionesPadre.set(
      this.chatbotService.aplanarParaSelector(arbol.opciones, arbol.limites.profundidad_maxima, opcion.codigo)
    );
    this.opcionForm.reset({
      padre: this.chatbotService.buscarPadre(arbol.opciones, opcion.codigo) ?? CHATBOT_PADRE_RAIZ,
      pregunta: opcion.pregunta,
      respuesta: opcion.respuesta,
      enlace: opcion.enlace,
      texto_enlace: opcion.texto_enlace
    });
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
  }

  guardarOpcion(): void {
    if (this.opcionForm.invalid) {
      this.opcionForm.markAllAsTouched();
      this.errorModal.set(this.t().gestion_chatbot.pregunta_obligatoria);
      return;
    }
    const valores = this.opcionForm.getRawValue();
    const datos = { ...valores, padre: valores.padre || null };
    const editando = this.editando();
    const peticion = editando
      ? this.chatbotService.editarOpcion(editando.codigo, datos)
      : this.chatbotService.crearOpcion(datos);

    this.guardandoOpcion.set(true);
    peticion.subscribe({
      next: () => {
        this.guardandoOpcion.set(false);
        this.modalAbierto.set(false);
        this.avisar(this.t().gestion_chatbot.guardada);
        this.recargarArbol();
      },
      error: (err) => {
        this.guardandoOpcion.set(false);
        this.errorModal.set(extraerMensajeError(err, this.t().gestion_chatbot.error_guardar));
      }
    });
  }

  mover(opcion: ChatbotOpcionGestion, direccion: string): void {
    this.chatbotService.moverOpcion(opcion.codigo, direccion).subscribe({
      next: (arbol) => this.aplicarArbol(arbol),
      error: (err) => this.fallar(err)
    });
  }

  cambiarEstado(opcion: ChatbotOpcionGestion): void {
    if (opcion.estado) {
      if (!confirm(this.t().gestion_chatbot.confirmar_desactivar)) return;
      this.chatbotService.desactivarOpcion(opcion.codigo).subscribe({
        next: (r) => { this.avisar(r.mensaje); this.recargarArbol(); },
        error: (err) => this.fallar(err)
      });
    } else {
      this.chatbotService.editarOpcion(opcion.codigo, { estado: true }).subscribe({
        next: () => { this.avisar(this.t().gestion_chatbot.guardada); this.recargarArbol(); },
        error: (err) => this.fallar(err)
      });
    }
  }

  eliminar(opcion: ChatbotOpcionGestion): void {
    if (!confirm(this.t().gestion_chatbot.confirmar_eliminar)) return;
    this.chatbotService.eliminarOpcionDefinitivo(opcion.codigo).subscribe({
      next: (r) => { this.avisar(r.mensaje); this.recargarArbol(); },
      error: (err) => this.fallar(err)
    });
  }

  editadoPor(opcion: ChatbotOpcionGestion): string {
    return opcion.actualizado_por_nombre
      ? this.textosService.reemplazarVariables(this.t().gestion_chatbot.actualizado_por, { nombre: opcion.actualizado_por_nombre })
      : '';
  }

  private recargarArbol(): void {
    this.chatbotService.getArbolGestion().subscribe({
      next: (arbol) => this.aplicarArbol(arbol),
      error: (err) => this.fallar(err)
    });
  }

  // ---- Autorizados (SuperAdmin) ---------------------------------------
  private cargarAutorizados(): void {
    this.chatbotService.getAutorizados().subscribe({
      next: (lista) => {
        this.autorizados.set(lista);
        this.adminService.getUsuarios().subscribe({
          next: (usuarios) => {
            const yaAutorizados = new Set(lista.map(a => a.rut));
            this.candidatos.set(usuarios.filter(u => u.estado && !u.is_staff && !u.is_superuser && !yaAutorizados.has(u.rut)));
          }
        });
      },
      error: () => this.autorizados.set([])
    });
  }

  elegirCandidato(evento: Event): void {
    this.rutAutorizar.set((evento.target as HTMLSelectElement).value);
  }

  autorizar(): void {
    const rut = this.rutAutorizar();
    if (!rut) return;
    this.chatbotService.autorizar(rut).subscribe({
      next: () => {
        this.rutAutorizar.set('');
        this.avisar(this.t().gestion_chatbot.autorizado_ok);
        this.cargarAutorizados();
      },
      error: (err) => this.fallar(err)
    });
  }

  revocar(autorizado: ChatbotAutorizado): void {
    if (!confirm(this.t().gestion_chatbot.confirmar_revocar)) return;
    this.chatbotService.revocar(autorizado.rut).subscribe({
      next: (r) => { this.avisar(r.mensaje); this.cargarAutorizados(); },
      error: (err) => this.fallar(err)
    });
  }
}
