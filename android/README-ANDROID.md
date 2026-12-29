# Royer Voz para Android Studio

## Abrir y ejecutar
1. Descarga el repositorio desde la rama `azure-speech-rebuild`.
2. En Android Studio, abre la carpeta `android`.
3. Espera la sincronización de Gradle.
4. Sustituye la URL de ejemplo en `app/src/main/assets/www/config.js` por la URL HTTPS de Azure Function App.
5. Ejecuta en un emulador o teléfono Android con Internet.

## Requisitos
- Android Studio compatible con Android Gradle Plugin 8.7.3.
- JDK 17 y Android SDK 35.

## Azure
El APK no incluye la clave de Azure. Consume los endpoints HTTPS `/api/voices` y `/api/speech`.
En Azure Functions, permite el origen `https://appassets.androidplatform.net` en CORS. Para web y Android, configura los orígenes permitidos explícitamente en el backend.

## Generar APK
En Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
La salida habitual es `app/build/outputs/apk/debug/app-debug.apk`.

## Estado
El proyecto Android Studio y la interfaz empaquetada están preparados. Para funcionar con voces reales necesita la URL del backend Azure desplegado y la validación en dispositivo físico.
