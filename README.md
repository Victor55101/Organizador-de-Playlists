# Organizador de playlists

Instala Node.js 22 LTS. Desde la carpeta del proyecto ejecuta:

```sh
npm install
npm run dev
```

Abre http://127.0.0.1:5173. La playlist de ejemplo funciona sin iniciar sesión. Prueba quitar Artista del primer criterio para ver cómo cambia el orden por álbum. Para usar tus listas, pulsa Conectar con Spotify y autoriza los permisos de lectura y edición. La aplicación registrada debe tener la URI http://127.0.0.1:5173/callback. Desde la vista previa puedes aplicar el orden a la original o crear una playlist privada con las canciones ordenadas. Si conectaste una versión anterior, pulsa Reconectar para actualizar los permisos. Si Spotify devuelve 403, revisa el acceso de la cuenta en el panel de la app.

Para comprobar la compilación ejecuta `npm run build`.

## Actualizar desde Antigravity

Clona este repositorio una vez y abre la carpeta clonada como proyecto. Ejecuta `git pull --ff-only` en esa carpeta para recibir cambios. Repite `npm install` cuando cambien las dependencias.
