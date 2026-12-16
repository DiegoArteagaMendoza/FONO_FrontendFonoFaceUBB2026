import { Component, OnInit, inject, signal } from '@angular/core';
import { TextosService } from '@core/services/textos/textos';
import { ChatbotService } from '@core/services/chatbot/chatbot';
import { ChatbotArbolPublico } from '@core/services/chatbot/interface/chatbot.interface';
import { ChatbotConversacionComponent } from '@core/components/chatbot-conversacion/chatbot-conversacion';

/**
 * Burbuja de ayuda en la esquina inferior derecha del portal cliente.
 * Si el chatbot está desactivado o no tiene preguntas, no se muestra.
 */
@Component({
  selector: 'app-chatbot-flotante',
  standalone: true,
  imports: [ChatbotConversacionComponent],
  templateUrl: './chatbot-flotante.html',
  styleUrls: ['./chatbot-flotante.scss']
})
export class ChatbotFlotanteComponent implements OnInit {
  public t = inject(TextosService).t;
  private chatbotService = inject(ChatbotService);

  arbol = signal<ChatbotArbolPublico | null>(null);
  abierto = signal(false);

  ngOnInit(): void {
    this.chatbotService.getArbolPublico().subscribe({
      next: (arbol) => this.arbol.set(arbol.activo && arbol.opciones.length ? arbol : null),
      error: () => this.arbol.set(null)
    });
  }

  alternar(): void {
    this.abierto.update(v => !v);
  }
}
