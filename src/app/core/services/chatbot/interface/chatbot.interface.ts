/** Una opción del árbol tal como la recibe el portal cliente. */
export interface ChatbotOpcion {
  codigo: string;
  pregunta: string;
  respuesta: string;
  enlace: string;
  texto_enlace: string;
  opciones: ChatbotOpcion[];
}

/** Respuesta de GET /chatbot/arbol/ (público). */
export interface ChatbotArbolPublico {
  activo: boolean;
  titulo: string;
  mensaje_bienvenida?: string;
  mensaje_sin_respuesta?: string;
  opciones: ChatbotOpcion[];
}

/** Una opción vista desde el panel: incluye las inactivas, orden y auditoría. */
export interface ChatbotOpcionGestion extends ChatbotOpcion {
  orden: number;
  estado: boolean;
  fecha_creacion: string;
  fecha_actualizacion: string;
  actualizado_por_nombre: string | null;
  opciones: ChatbotOpcionGestion[];
}

export interface ChatbotConfiguracion {
  titulo: string;
  mensaje_bienvenida: string;
  mensaje_sin_respuesta: string;
  activo: boolean;
  fecha_actualizacion?: string;
  actualizado_por_nombre?: string | null;
}

export interface ChatbotLimites {
  profundidad_maxima: number;
  opciones_maximas_por_nivel: number;
}

/** Respuesta de GET /chatbot/gestion/arbol/. */
export interface ChatbotArbolGestion {
  configuracion: ChatbotConfiguracion;
  limites: ChatbotLimites;
  opciones: ChatbotOpcionGestion[];
}

/** Cuerpo para crear o editar una opción. 'padre' es el código de la opción de origen (null = raíz). */
export interface ChatbotOpcionEntrada {
  padre?: string | null;
  pregunta?: string;
  respuesta?: string;
  enlace?: string;
  texto_enlace?: string;
  estado?: boolean;
}

export interface ChatbotPermisos {
  puede_gestionar: boolean;
  puede_autorizar: boolean;
}

export interface ChatbotAutorizado {
  nombre: string;
  rut: string;
  email: string;
  fecha_otorgamiento: string;
  otorgado_por_nombre: string | null;
}

/** Un mensaje de la conversación del widget. */
export interface ChatbotMensaje {
  autor: 'bot' | 'persona';
  texto: string;
  enlace?: string;
  texto_enlace?: string;
}

/** Una opción aplanada para el selector "Cuelga de" del panel. */
export interface ChatbotOpcionPlana {
  codigo: string;
  etiqueta: string;
  nivel: number;
}
