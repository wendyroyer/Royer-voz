# Royer Voz

Aplicación web progresiva de texto a voz, diseñada primero para probarse en Android y luego integrarse en AppCreator24.

## Funciones incluidas en esta primera base

- Interfaz adaptable a teléfonos.
- Catálogo de voces en español mediante Piper TTS.
- Descarga de un paquete de voz y generación de audio en el navegador.
- Reproductor, descarga WAV y opción de compartir cuando Android/WebView la admita.
- Caché de la estructura básica de la aplicación.

## Tecnología

- Vite para compilar la aplicación.
- `@jtsage/piper-tts-web` para síntesis Piper en navegador.
- ONNX Runtime Web para inferencia WASM.
- Almacenamiento de modelos del paquete TTS en el almacenamiento privado del navegador (OPFS, según soporte).

## Desarrollo

```bash
npm install
npm run dev
npm run build
```

## Publicación de prueba

El flujo de GitHub Actions de `.github/workflows/deploy.yml` compila y publica en GitHub Pages al recibir cambios en `main`. En GitHub, abre **Settings → Pages** y selecciona **GitHub Actions** como fuente de publicación.

## Validaciones pendientes antes de usarla en AppCreator24

1. Confirmar que el catálogo ofrece voces españolas compatibles y revisar sus licencias.
2. Ejecutar una descarga real y verificar que el modelo queda disponible tras cerrar y abrir el navegador.
3. Probar generación WAV, descarga y compartir en Samsung Android y en el WebView de AppCreator24.
4. Verificar el funcionamiento sin internet después de descargar los recursos requeridos.

**Importante:** el código inicial ya está en el repositorio, pero todavía no se ha ejecutado una compilación ni una prueba en el teléfono. No se considera lista hasta completar esas pruebas. La disponibilidad de una voz dominicana específica no está confirmada.
