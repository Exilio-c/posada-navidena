# Invitación de Navidad (boceto)

Página web de invitación pensada primero para el celular. Arriba hay un árbol de Navidad animado (como el video de referencia) y abajo los datos del evento.

## Cómo personalizarla

Todo se cambia en **`js/config.js`**: nombres, fecha, lugar, vestimenta, notas, número de WhatsApp y música opcional. No hace falta tocar nada más.

## Enlaces para cada invitado

Agrega esto al final del enlace de la página:

```
?invitado=Familia%20Pérez&pases=4
```

La invitación mostrará "Para Familia Pérez" y "Hemos reservado 4 lugares para ti". El botón de WhatsApp también incluye su nombre.

## Verla en tu computadora

Abre `index.html` con doble clic, o en la carpeta del proyecto ejecuta:

```
python -m http.server 8000
```

y entra a http://localhost:8000

## Estructura

- `index.html`: el contenido de la página
- `css/styles.css`: colores, letras y diseño
- `js/config.js`: **tus datos**
- `js/tree.js`: el árbol animado
- `js/main.js`: cuenta regresiva, botones y enlaces
