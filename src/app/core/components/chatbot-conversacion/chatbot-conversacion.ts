import { Component, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TextosService } from '@core/services/textos/textos';
import { ChatbotArbolPublico, ChatbotMensaje, ChatbotOpcion } from '@core/services/chatbot/interface/chatbot.interface';
import { CHATBOT_RETRASO_RESPUESTA_MS } from '@core/services/chatbot/constants/chatbot.const';

/**
 * Conversación guiada por el árbol de decisiones del chatbot.
 * No pide nada al backend: recibe el árbol ya cargado. La usan el widget
 * flotante del portal cliente y la vista previa del panel de administración.
 */
@Component({
  selector: 'app-chatbot-conversacion',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './chatbot-conversacion.html',
  styleUrls: ['./chatbot-conversacion.scss']
})
export class ChatbotConversacionComponent {
  public t = inject(TextosService).t;

  arbol = input.required<ChatbotArbolPublico>();

  mensajes = signal<ChatbotMensaje[]>([]);
  opciones = signal<ChatbotOpcion[]>([]);
  escribiendo = signal(false);
  /** Niveles visitados, para el botón "Volver". */
  private pila: ChatbotOpcion[][] = [];

  private historial = viewChild<ElementRef<HTMLElement>>('historial');

  constructor() {
    // Cada vez que llega un árbol distinto (al abrir, o al editar en la vista previa) se reinicia.
    effect(() => {
      this.arbol();
      this.reiniciar();
    });
  }

  get puedeVolver(): boolean {
    return this.pila.length > 0;
  }

  reiniciar(): void {
    const arbol = this.arbol();
    this.pila = [];
    this.escribiendo.set(false);
    this.mensajes.set(arbol.mensaje_bienvenida ? [{ autor: 'bot', texto: arbol.mensaje_bienvenida }] : []);
    this.opciones.set(arbol.opciones);
    this.desplazarAlFinal();
  }

  elegir(opcion: ChatbotOpcion): void {
    if (this.escribiendo()) return;
    this.mensajes.update(m => [...m, { autor: 'persona', texto: opcion.pregunta }]);
    this.pila.push(this.opciones());
    this.opciones.set([]);
    this.escribiendo.set(true);
    this.desplazarAlFinal();

    setTimeout(() => {
      const nuevos: ChatbotMensaje[] = [];
      if (opcion.respuesta || opcion.enlace) {
        nuevos.push({ autor: 'bot', texto: opcion.respuesta, enlace: opcion.enlace, texto_enlace: opcion.texto_enlace });
      }
      if (!opcion.opciones.length && this.arbol().mensaje_sin_respuesta) {
        nuevos.push({ autor: 'bot', texto: this.arbol().mensaje_sin_respuesta! });
      }
      this.mensajes.update(m => [...m, ...nuevos]);
      this.opciones.set(opcion.opciones);
      this.escribiendo.set(false);
      this.desplazarAlFinal();
    }, CHATBOT_RETRASO_RESPUESTA_MS);
  }

  volver(): void {
    const anteriores = this.pila.pop();
    if (anteriores) {
      this.opciones.set(anteriores);
      this.desplazarAlFinal();
    }
  }

  esEnlaceInterno(enlace: string | undefined): boolean {
    return !!enlace && enlace.startsWith('/');
  }

  private desplazarAlFinal(): void {
    setTimeout(() => {
      const elemento = this.historial()?.nativeElement;
      if (elemento) elemento.scrollTop = elemento.scrollHeight;
    });
  }
}
