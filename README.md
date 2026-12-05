# Organizador de playlists

Instala Node.js 22 LTS. Desde la carpeta del proyecto ejecuta:

```sh
npm install
npm run dev
```

Abre http://127.0.0.1:5173. La playlist de ejemplo funciona sin iniciar sesión. Prueba quitar Artista del primer criterio para ver cómo cambia el orden por álbum. Para usar tus listas, pulsa Conectar con Spotify y autoriza la lectura. La aplicación registrada debe tener la URI http://127.0.0.1:5173/callback. Esta versión muestra una vista previa y solo solicita permisos de lectura. Si Spotify devuelve 403, revisa el acceso de la cuenta en el panel de la app.

Para comprobar la compilación ejecuta `npm run build`.
