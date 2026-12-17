/* ============================================================
   PERSONALIZA TU INVITACIÓN AQUÍ
   Cambia solo lo que está entre comillas. Guarda y recarga la página.
   ============================================================ */
window.INVITACION = {
  // Texto grande en cursiva que aparece sobre el árbol
  tituloAnimacion: 'Feliz Navidad',
  año: '2026',

  // Quién invita y a qué
  anfitriones: 'Familia García López',
  evento: 'Posada Navideña',
  mensaje:
    'Este año queremos compartir la noche más bonita del año con las personas que más queremos. Nos encantaría que nos acompañes.',

  // Fecha y hora. Formato: AAAA-MM-DDTHH:MM (24 horas)
  fecha: '2026-12-19T20:00',
  duracionHoras: 5, // para "Agregar a mi calendario"

  // Lugar
  lugar: {
    nombre: 'Casa de la Familia García',
    direccion: 'Av. Ejemplo 123, Col. Centro, Ciudad',
    // Pega aquí el enlace de Google Maps. Si lo dejas vacío, se busca la dirección.
    mapa: '',
  },

  // Detalles
  vestimenta: 'Formal, con un toque de azul, blanco o dorado',
  notas: [
    'Habrá intercambio de regalos (monto sugerido: $300)',
    'Llega con tiempo para el brindis de las 9:00 p. m.',
  ],

  // Confirmación por WhatsApp: código de país + número, sin espacios ni signos
  whatsapp: '5215512345678',
  confirmarAntes: 'hoy 17 de diciembre por la noche',

  // Música opcional: pon el nombre de un archivo .mp3 de esta carpeta, por ejemplo 'musica.mp3'
  musica: '',
};

/* ENLACES PERSONALIZADOS PARA CADA INVITADO
   Agrega al final del enlace:  ?invitado=Ana&pases=2
   Ejemplo:  https://tu-pagina.com/?invitado=Familia%20Pérez&pases=4
   Así la invitación saluda por su nombre y dice cuántos lugares tiene. */
