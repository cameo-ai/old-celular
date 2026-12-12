# Spotify en SmartPanel Light

La pantalla de Spotify es un mando de la app oficial instalada en el mismo Android. Muestra canción y artista, permite reproducir o pausar y, si Spotify lo permite, ir a la canción anterior o siguiente. No reproduce audio por su cuenta. El calendario y el álbum local no se modifican. No hay acceso a notificaciones ni se pide la contraseña o el Client Secret.

## Primera conexión

1. Instala Spotify en el mismo teléfono e inicia sesión en la app oficial.
2. En el [panel de Spotify para desarrolladores](https://developer.spotify.com/dashboard), registra una aplicación personal para Android. Para el alta personal, Spotify pide que el titular tenga Premium.
3. Registra estos datos tal como aparecen (véase [Spotify App Remote](https://developer.spotify.com/personal/documentation/android/tutorials/getting-started) y [huellas de Android](https://developer.spotify.com/personal/documentation/android/tutorials/application-fingerprints)):
   - Paquete: `org.smartpanel.light`.
   - URI de redirección: `smartpanel-light://spotify/callback`.
   - Huella SHA-1 del certificado de la APK concreta. No uses la huella de otra compilación.
4. En Light, abre **Spotify**, pega el **Client ID** de 32 caracteres y pulsa **Conectar Spotify**. Confirma el permiso en Spotify. Light no guarda contraseñas ni tokens de usuario.

Para compilar: `bash android-light/fetch-spotify.sh` y luego `bash android/gradlew -p android-light :app:assembleDebug`. La APK de prueba puede tener una firma distinta a la versión instalada; no desinstales Light si tienes datos de calendario sin respaldo.
