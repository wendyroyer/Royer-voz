# Royer Voz 1.0 · Cloudflare Workers + Azure AI Speech

Royer Voz convierte texto en audio mediante voces neuronales de Azure AI Speech. El backend se ejecuta en Cloudflare Workers; la clave de Azure se guarda como secreto en Cloudflare y nunca se incluye en GitHub, JavaScript del navegador ni APK.

## Arquitectura
- Frontend: Vite, PWA adaptable a Android.
- Backend: Cloudflare Workers (rama `cloudflare-workers`).
- Motor de voz: Azure AI Speech REST API.
- Salidas: MP3 y WAV.
- Voces: catálogo oficial de Azure filtrado para español.
- Ajustes: velocidad, tono y volumen.
- Historial: últimos cinco textos/metadatos guardados localmente en el navegador.
- Android: proyecto Android Studio en `android/`, con WebViewAssetLoader.

## Recurso Azure existente
El proyecto utiliza el recurso Azure AI Speech existente:
- Región: `eastus`.
- Nombre conocido: `videoia-speech`.
- La clave debe guardarse como secreto `SPEECH_KEY` en Cloudflare. No se debe subir a GitHub ni compartir por chat.

## Despliegue del backend
Sigue los pasos detallados en [cloudflare/README.md](cloudflare/README.md).

Resumen:
1. Conecta el repositorio `wendyroyer/royer-voz` a Cloudflare Workers.
2. Selecciona la rama `cloudflare-workers`.
3. Usa `wrangler.toml`, cuyo nombre de Worker es `royervoz-api-2026-wr`.
4. Configura el secreto `SPEECH_KEY`, la variable `SPEECH_REGION=eastus` y `ALLOWED_ORIGINS`.
5. Despliega y prueba la ruta `/health`.
6. Copia la URL HTTPS real del Worker en `config.js` y `android/app/src/main/assets/www/config.js`.

## API
- `GET /api/voices`: consulta el catálogo de voces de Azure.
- `POST /api/speech`: genera audio MP3 o WAV.
- `GET /health`: comprueba que el Worker está activo.

El Worker limita el texto a 5,000 caracteres y configura un rate limiter aproximado de 10 generaciones por minuto por dirección IP. CORS debe limitarse a los orígenes reales de la aplicación.

## Desarrollo local
- Frontend: `npm install` y `npm run dev`.
- Backend Cloudflare: usar Wrangler con `npx wrangler dev` desde la raíz. Las variables y secretos locales deben configurarse en un archivo local ignorado por Git.
- No subas archivos locales de configuración ni secretos.

## Costos y límites
Cloudflare Workers Free incluye límites de uso (actualmente 100,000 solicitudes por día y 10 ms de CPU por invocación). Azure Speech mantiene sus propios precios, cuotas y límites de uso. Consulta ambos paneles antes de distribuir la aplicación ampliamente.

## Seguridad
- Nunca guardes `SPEECH_KEY` en archivos del repositorio, frontend ni APK.
- CORS no sustituye autenticación.
- El rate limiter configurado es aproximado y local por ubicación; no es un límite estricto mundial.
- Antes de una distribución pública amplia, conviene añadir autenticación de usuarios y controles de consumo.

## Estado real
El backend Cloudflare está preparado en la rama `cloudflare-workers`, pero aún no está desplegado ni conectado a credenciales reales. La aplicación no se considera operativa hasta desplegar el Worker, configurar los secretos, actualizar la URL en Android y probar generación real de audio.
