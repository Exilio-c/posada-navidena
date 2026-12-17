/* ============================================================
   PERSONALIZA TU INVITACIÓN AQUÍ
   Cambia solo lo que está entre comillas. Guarda y recarga la página.
   ============================================================ */
window.INVITACION = {
  // Texto grande en cursiva que aparece sobre el árbol
  tituloAnimacion: 'Feliz Navidad',
  año: '2026',

  // Quién invita y a qué
  anfitriones: 'Familia de Lei',
  evento: 'Posada Navideña',
  mensaje:
    'Hay noches que se quedan a vivir en la memoria: las que huelen a ponche, suenan a risas y se iluminan con la gente que queremos. Este diciembre queremos crear una de esas noches contigo. Ven a compartir la mesa, los abrazos y la alegría de estar juntos.',

  // Fecha y hora. Formato: AAAA-MM-DDTHH:MM (24 horas)
  fecha: '2026-12-19T20:00',
  duracionHoras: 5, // para "Agregar a mi calendario"

  // Lugar
  lugar: {
    nombre: 'Salón de eventos',
    direccion: 'Calle Moctezuma 1451, Col. Lomas del Valle Sur, 60110 Uruapan, Michoacán',
    // Texto con el que Google Maps encuentra el lugar (para el mapa y el enlace).
    // Así ubica el pin sobre Calle Moctezuma; con "Lomas del Valle Sur" no lo encuentra.
    ubicacionMapa: 'Moctezuma 1451, Lomas del Valle, 60110 Uruapan, Mich.',
    // Si tienes el enlace exacto de Google Maps (Compartir > Copiar enlace), pégalo aquí.
    mapa: '',
  },

  // Detalles
  vestimenta: 'Libre: ven con lo que te haga sentir a gusto. Eso sí, trae algo abrigador, que la noche va a estar fría.',
  notas: [
    'Ven con toda la actitud del mundo y con mucha hambre: habrá cena para todos.',
  ],

  // Confirmación por WhatsApp: código de país + número, sin espacios ni signos
  whatsapp: '524521282933',
  confirmarAntes: 'hoy 17 de diciembre por la noche',

  // Música opcional: pon el nombre de un archivo .mp3 de esta carpeta, por ejemplo 'musica.mp3'
  musica: '',
  // O una canción de YouTube: el código que va después de "watch?v=" en el enlace del video.
  // Suena sola desde YouTube (o con el primer toque, si el celular la bloquea). No se copia ni se sube la canción.
  musicaYoutube: 'aAkMkVFwAoo',  // Mariah Carey · All I Want for Christmas Is You (video oficial)
};

/* ENLACES PERSONALIZADOS PARA CADA INVITADO
   Agrega al final del enlace:  ?invitado=Ana&pases=2
   Ejemplo:  https://tu-pagina.com/?invitado=Familia%20Pérez&pases=4
   Así la invitación saluda por su nombre y dice cuántos lugares tiene. */
