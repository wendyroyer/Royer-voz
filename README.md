# Royer Voz 1.0 · Azure AI Speech

Royer Voz convierte texto en audio mediante voces neuronales de Azure AI Speech. La clave de Azure se utiliza exclusivamente en el backend; nunca se incluye en el JavaScript del navegador.

## Arquitectura
- Frontend: Vite, PWA adaptable a Android.
- Backend: Azure Functions (Node.js 20+, modelo de programación v4).
- Motor: Azure AI Speech REST API.
- Salidas: MP3 y WAV.
- Voces: catálogo oficial de Azure filtrado para español.
- Ajustes: velocidad, tono y volumen.
- Historial: últimos cinco textos/metadatos guardados localmente en el navegador.

## Requisitos
- Node.js 20 o superior.
- Azure Functions Core Tools v4.
- Un recurso Azure AI Speech activo.
- Clave y región del recurso Speech.

## Desarrollo local
1. Ejecuta `npm install`.
2. Copia `local.settings.sample.json` como `local.settings.json`.
3. Coloca la clave real en `SPEECH_KEY` y confirma `SPEECH_REGION`.
4. Terminal 1: `npm run api` (Azure Functions en localhost:7071).
5. Terminal 2: `npm run dev` (Vite en localhost:5173).
6. Abre la dirección local que muestra Vite.

No subas `local.settings.json` ni claves a GitHub. Está excluido mediante .gitignore.

## Despliegue
- Compila el frontend con `npm run build` y publica el contenido de `dist/` en un hosting HTTPS.
- Publica el proyecto como Azure Function App para Node.js 20.
- En **Function App → Settings → Environment variables**, configura:
  - `SPEECH_KEY`: clave del recurso Speech.
  - `SPEECH_REGION`: región real del recurso, por ejemplo `eastus` si corresponde.
  - `ALLOWED_ORIGINS`: lista de orígenes permitidos separados por comas (por ejemplo, el dominio web y `https://appassets.androidplatform.net`).
- Configura un proxy HTTPS para que el frontend pueda acceder a las rutas `/api/voices` y `/api/speech` de Azure Functions, o ajusta el destino de API antes de publicar.
- Activa HTTPS y restringe CORS al dominio real.

## Seguridad y límites
- No hay clave de Azure en el frontend.
- El endpoint limita cada texto a 5,000 caracteres y valida el identificador de voz.
- Esta versión inicial usa endpoints anónimos para facilitar las pruebas. Antes de abrirla al público, configura autenticación, cuotas y protección contra abuso.
- El historial local guarda fragmentos de texto y metadatos, no audios ni credenciales.

## Estado real
La integración de frontend y backend está preparada en esta rama. Todavía falta configurar las credenciales de Azure, compilar, desplegar y probar contra el recurso real. No se considera operativa hasta completar esas pruebas.
