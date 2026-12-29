# Despliegue de Royer Voz en Cloudflare Workers

Esta rama usa Cloudflare Workers como backend y Azure AI Speech como motor de voz. La clave de Azure nunca se guarda en GitHub ni en la aplicación Android.

## Requisitos

- Cuenta Cloudflare con Workers Free habilitado.
- Repositorio GitHub `wendyroyer/royer-voz`.
- Recurso Azure AI Speech activo en la región `eastus`.

## Conectar GitHub

1. En Cloudflare, abre **Workers & Pages**.
2. Pulsa **Create application** y elige **Connect to Git** (GitHub).
3. Autoriza la aplicación de Cloudflare para acceder únicamente al repositorio `wendyroyer/royer-voz`.
4. Selecciona la rama `cloudflare-workers`.
5. El proyecto debe reconocer `wrangler.toml`. El nombre del Worker es `royervoz-api-2026-wr` y el punto de entrada es `cloudflare/worker.js`.
6. Guarda y despliega. Si solicita comandos de compilación, este Worker no necesita un paso de build; Wrangler usa el archivo de configuración.

## Configurar secretos y variables

En el Worker, abre **Settings → Variables and Secrets** (el nombre puede variar).

Añade:
- Secret `SPEECH_KEY`: pega la clave del recurso Azure Speech. No la compartas por chat ni la guardes en GitHub.
- Variable de texto `SPEECH_REGION`: `eastus`.
- Variable de texto `ALLOWED_ORIGINS`: `https://appassets.androidplatform.net` y, cuando se publique la interfaz web, su origen HTTPS exacto separado por coma.

El archivo `wrangler.toml` ya define un límite aproximado de 10 solicitudes de generación por minuto y por dirección IP. Es una protección básica, no un límite estricto mundial.

Después de guardar los secretos y variables, vuelve a desplegar la versión.

## Comprobar el servidor

La dirección pública tendrá esta forma:

`https://royervoz-api-2026-wr.<subdominio-de-cloudflare>.workers.dev`

Abre `/health`. Debe responder:
`Royer Voz API is running.`

Luego configura la URL base real, sin añadir `/api`, en:
- `config.js` (web)
- `android/app/src/main/assets/www/config.js` (Android)

La API expone:
- `GET /api/voices`
- `POST /api/speech`

## Límites y costos

Workers Free incluye hasta 100,000 solicitudes por día y 10 ms de CPU por invocación, sujeto a las condiciones vigentes de Cloudflare. Las llamadas de red a Azure no consumen CPU mientras el Worker espera la respuesta, pero Azure Speech mantiene sus propios límites y precios. Verifica ambos paneles de uso.

## Seguridad

- Nunca guardes `SPEECH_KEY` en archivos del repositorio, JavaScript del frontend ni APK.
- No publiques la URL de un Worker con secretos expuestos.
- El control CORS no sustituye autenticación.
- El rate limiter configurado es aproximado y local por ubicación de Cloudflare. Antes de distribuir ampliamente la aplicación, conviene añadir autenticación por usuario y control de consumo.
