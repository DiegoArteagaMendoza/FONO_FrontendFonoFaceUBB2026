import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { API_ENDPOINTS } from '../../constants/api.constants';
import {
  ChatbotArbolGestion,
  ChatbotArbolPublico,
  ChatbotAutorizado,
  ChatbotConfiguracion,
  ChatbotOpcion,
  ChatbotOpcionEntrada,
  ChatbotOpcionGestion,
  ChatbotOpcionPlana,
  ChatbotPermisos
} from './interface/chatbot.interface';
import { MensajeRespuesta } from '../cuenta/interface/cuenta.interface';

/**
 * Chatbot del portal (backend FonoApp, app FonoAppChatbot).
 * - Portal cliente: getArbolPublico() trae el árbol activo completo de una vez.
 * - Panel: gestión de opciones, configuración y usuarios autorizados.
 */
@Injectable({ providedIn: 'root' })
export class ChatbotService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  /** Permisos de la sesión del panel; el sidebar los usa para mostrar la sección. */
  public permisos = signal<ChatbotPermisos>({ puede_gestionar: false, puede_autorizar: false });

  private headers(): { headers: HttpHeaders } {
    return { headers: new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` }) };
  }

  // ---- Portal cliente -------------------------------------------------
  getArbolPublico(): Observable<ChatbotArbolPublico> {
    return this.http.get<ChatbotArbolPublico>(`${this.apiUrl}${API_ENDPOINTS.chatbot.arbol}`);
  }

  // ---- Panel -----------------------------------------------------------
  cargarPermisos(): void {
    if (!localStorage.getItem('access_token')) return;
    this.http.get<ChatbotPermisos>(`${this.apiUrl}${API_ENDPOINTS.chatbot.permisos}`, this.headers()).subscribe({
      next: (permisos) => this.permisos.set(permisos),
      error: () => this.permisos.set({ puede_gestionar: false, puede_autorizar: false })
    });
  }

  getArbolGestion(): Observable<ChatbotArbolGestion> {
    return this.http.get<ChatbotArbolGestion>(`${this.apiUrl}${API_ENDPOINTS.chatbot.arbolGestion}`, this.headers());
  }

  crearOpcion(datos: ChatbotOpcionEntrada): Observable<ChatbotOpcionGestion> {
    return this.http.post<ChatbotOpcionGestion>(`${this.apiUrl}${API_ENDPOINTS.chatbot.nodoCrear}`, datos, this.headers());
  }

  editarOpcion(codigo: string, datos: ChatbotOpcionEntrada): Observable<ChatbotOpcionGestion> {
    return this.http.patch<ChatbotOpcionGestion>(`${this.apiUrl}${API_ENDPOINTS.chatbot.nodoEditar(codigo)}`, datos, this.headers());
  }

  moverOpcion(codigo: string, direccion: string): Observable<ChatbotArbolGestion> {
    return this.http.patch<ChatbotArbolGestion>(
      `${this.apiUrl}${API_ENDPOINTS.chatbot.nodoMover(codigo)}`, { direccion }, this.headers()
    );
  }

  desactivarOpcion(codigo: string): Observable<MensajeRespuesta> {
    return this.http.delete<MensajeRespuesta>(`${this.apiUrl}${API_ENDPOINTS.chatbot.nodoEliminar(codigo)}`, this.headers());
  }

  eliminarOpcionDefinitivo(codigo: string): Observable<MensajeRespuesta> {
    return this.http.delete<MensajeRespuesta>(`${this.apiUrl}${API_ENDPOINTS.chatbot.nodoEliminarDefinitivo(codigo)}`, this.headers());
  }

  guardarConfiguracion(datos: Partial<ChatbotConfiguracion>): Observable<ChatbotConfiguracion> {
    return this.http.patch<ChatbotConfiguracion>(`${this.apiUrl}${API_ENDPOINTS.chatbot.configuracion}`, datos, this.headers());
  }

  getAutorizados(): Observable<ChatbotAutorizado[]> {
    return this.http.get<ChatbotAutorizado[]>(`${this.apiUrl}${API_ENDPOINTS.chatbot.autorizados}`, this.headers());
  }

  autorizar(rut: string): Observable<ChatbotAutorizado> {
    return this.http.post<ChatbotAutorizado>(`${this.apiUrl}${API_ENDPOINTS.chatbot.autorizadoAgregar}`, { rut }, this.headers());
  }

  revocar(rut: string): Observable<MensajeRespuesta> {
    return this.http.delete<MensajeRespuesta>(`${this.apiUrl}${API_ENDPOINTS.chatbot.autorizadoQuitar(rut)}`, this.headers());
  }

  // ---- Utilidades sobre el árbol (lógica fuera de los componentes) -----

  /**
   * Lista plana "Cuelga de" para el formulario: todas las opciones salvo la
   * que se edita y su rama (moverla ahí crearía un ciclo), con sangría por
   * nivel y sin las que ya están en la profundidad máxima.
   */
  aplanarParaSelector(
    opciones: ChatbotOpcionGestion[], profundidadMaxima: number, excluir: string | null = null, nivel = 1
  ): ChatbotOpcionPlana[] {
    const resultado: ChatbotOpcionPlana[] = [];
    for (const opcion of opciones) {
      if (opcion.codigo === excluir) continue;
      if (nivel < profundidadMaxima) {
        resultado.push({ codigo: opcion.codigo, etiqueta: `${'— '.repeat(nivel - 1)}${opcion.pregunta}`, nivel });
      }
      resultado.push(...this.aplanarParaSelector(opcion.opciones, profundidadMaxima, excluir, nivel + 1));
    }
    return resultado;
  }

  /** Código de la opción padre de 'codigo' en el árbol (null si es raíz o no se encuentra). */
  buscarPadre(opciones: ChatbotOpcionGestion[], codigo: string, padre: string | null = null): string | null | undefined {
    for (const opcion of opciones) {
      if (opcion.codigo === codigo) return padre;
      const encontrado = this.buscarPadre(opcion.opciones, codigo, opcion.codigo);
      if (encontrado !== undefined) return encontrado;
    }
    return undefined;
  }

  /**
   * Lo que vería el portal con el árbol de gestión actual: solo ramas activas
   * y los textos de la configuración. Alimenta la vista previa del panel.
   */
  aPublico(arbol: ChatbotArbolGestion): ChatbotArbolPublico {
    const filtrar = (opciones: ChatbotOpcionGestion[]): ChatbotOpcion[] =>
      opciones.filter(o => o.estado).map(o => ({
        codigo: o.codigo, pregunta: o.pregunta, respuesta: o.respuesta,
        enlace: o.enlace, texto_enlace: o.texto_enlace, opciones: filtrar(o.opciones)
      }));
    return {
      activo: arbol.configuracion.activo,
      titulo: arbol.configuracion.titulo,
      mensaje_bienvenida: arbol.configuracion.mensaje_bienvenida,
      mensaje_sin_respuesta: arbol.configuracion.mensaje_sin_respuesta,
      opciones: filtrar(arbol.opciones)
    };
  }

  /** Total de opciones del árbol (activas e inactivas) para el resumen del panel. */
  contar(opciones: ChatbotOpcionGestion[]): { total: number; activas: number } {
    return opciones.reduce((acc, o) => {
      const hijos = this.contar(o.opciones);
      return { total: acc.total + 1 + hijos.total, activas: acc.activas + (o.estado ? 1 : 0) + hijos.activas };
    }, { total: 0, activas: 0 });
  }
}
