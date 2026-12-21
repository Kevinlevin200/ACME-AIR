# ✈️ ACME AIR

Maquetación móvil de una aerolínea ficticia, en HTML, CSS y JavaScript puro (sin dependencias).

## Cómo probarlo
Abre la carpeta en VSCode, inicia **Live Server** y usa el modo móvil del navegador (F12 → vista de dispositivo). En pantallas de 768 px o más se muestra un aviso de "solo móvil".

## Estructura
```
index.html        Inicio de sesión
register.html     Crear cuenta
recover.html      Recuperar contraseña
dashboard.html    Menú principal
buscar.html       Búsqueda de vuelos
disponibles.html  Resultados y selección
checkin.html      Check-in
mis-vuelos.html   Pases de abordar guardados
css/style.css     Todos los estilos
js/app.js         Lógica compartida (una sección por página)
img/logo.png      Logo
```

## Flujo
Crear cuenta → Ingresar → Buscar vuelos → Elegir vuelo → Check-in → Mis vuelos.
Las cuentas y los vuelos se guardan en `localStorage` del navegador (no hay servidor):
- Hay que registrarse para ingresar; el login valida correo y contraseña.
- La contraseña no se guarda en texto plano, solo un hash con sal (PBKDF2). Si la página no se abre por HTTPS o `localhost`, se usa un respaldo más débil.
- Cada cuenta ve únicamente sus propios vuelos.
- "Recuperar contraseña" es una simulación: sin servidor de correo no puede enviar nada.
- Los datos viven solo en ese navegador y dispositivo.

## Autor
Kevin Santiago Rivero Rueda
