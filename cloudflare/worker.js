const MAX_TEXT_LENGTH = 5000;

const OUTPUTS = {
  mp3: "audio-24khz-48kbitrate-mono-mp3",
  wav: "riff-24khz-16bit-mono-pcm"
};

function allowedOrigins(env) {
  const configured = (env.ALLOWED_ORIGINS || "https://appassets.androidplatform.net")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (!configured.includes("https://appassets.androidplatform.net")) {
    configured.push("https://appassets.androidplatform.net");
  }
  return configured;
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  const headers = {
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Accept",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
  if (origin && allowedOrigins(env).includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function json(data, status, request, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(request, env),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  })[character]);
}

function getSpeechConfig(env) {
  const key = env.SPEECH_KEY;
  const region = env.SPEECH_REGION;
  if (!key || !region) {
    throw new Error("El servidor todavía no tiene configuradas las credenciales de Azure Speech.");
  }
  if (!/^[a-z0-9]+$/i.test(region)) {
    throw new Error("La región de Azure Speech no tiene un formato válido.");
  }
  return { key, region };
}

function checkOrigin(request, env) {
  const origin = request.headers.get("Origin");
  return !origin || allowedOrigins(env).includes(origin);
}

async function handleVoices(request, env) {
  try {
    const { key, region } = getSpeechConfig(env);
    const response = await fetch(
      `https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`,
      { headers: { "Ocp-Apim-Subscription-Key": key } }
    );

    if (!response.ok) {
      return json({
        error: `Azure rechazó la consulta del catálogo (HTTP ${response.status}). Revisa la región y la clave.`
      }, 502, request, env);
    }

    return json({ voices: await response.json() }, 200, request, env);
  } catch (error) {
    return json({ error: error.message || "No se pudo consultar el catálogo de Azure Speech." }, 500, request, env);
  }
}

async function handleSpeech(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "La solicitud no contiene un JSON válido." }, 400, request, env);
  }

  const text = String(body.text || "").trim();
  const voice = String(body.voice || "");
  const rate = Math.min(125, Math.max(75, Number(body.rate) || 100));
  const pitch = Math.min(10, Math.max(-10, Number(body.pitch) || 0));
  const volume = Math.min(100, Math.max(50, Number(body.volume) || 100));
  const format = body.format === "wav" ? "wav" : "mp3";

  if (!text) return json({ error: "Escribe el texto que deseas convertir." }, 400, request, env);
  if (text.length > MAX_TEXT_LENGTH) {
    return json({ error: "El texto supera el límite de 5,000 caracteres." }, 400, request, env);
  }
  if (!/^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]+Neural$/.test(voice)) {
    return json({ error: "La voz seleccionada no tiene un identificador válido." }, 400, request, env);
  }

  try {
    const { key, region } = getSpeechConfig(env);
    const ratePercent = (rate - 100) + "%";
    const pitchSemitones = (pitch >= 0 ? "+" : "") + pitch + "st";
    const ssml = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="' +
      voice.slice(0, 5) + '"><voice name="' + voice + '"><prosody rate="' + ratePercent +
      '" pitch="' + pitchSemitones + '" volume="' + volume + '">' +
      escapeXml(text) + "</prosody></voice></speak>";

    const response = await fetch(
      `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
      {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": key,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": OUTPUTS[format],
          "User-Agent": "RoyerVoz"
        },
        body: ssml
      }
    );

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 500);
      return json({
        error: `Azure Speech devolvió HTTP ${response.status}. ${detail}`
      }, 502, request, env);
    }

    return new Response(response.body, {
      status: 200,
      headers: {
        ...corsHeaders(request, env),
        "Content-Type": format === "wav" ? "audio/wav" : "audio/mpeg",
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="royer-voz.${format}"`
      }
    });
  } catch (error) {
    return json({ error: error.message || "No se pudo generar el audio." }, 500, request, env);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/health" && request.method === "GET") {
      return new Response("Royer Voz API is running.", {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
      });
    }

    if (!["/api/voices", "/api/speech"].includes(path)) {
      return json({ error: "Ruta no encontrada." }, 404, request, env);
    }

    if (!checkOrigin(request, env)) {
      return json({ error: "Origen no autorizado." }, 403, request, env);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    if (path === "/api/voices" && request.method === "GET") {
      return handleVoices(request, env);
    }

    if (path === "/api/speech" && request.method === "POST") {
      if (!env.SPEECH_RATE_LIMITER) {
        return json({ error: "El límite de uso del servidor todavía no está configurado." }, 503, request, env);
      }

      const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
      const { success } = await env.SPEECH_RATE_LIMITER.limit({ key: clientIp });
      if (!success) {
        return json({ error: "Has alcanzado el límite temporal de conversiones. Espera un minuto e inténtalo de nuevo." }, 429, request, env);
      }

      return handleSpeech(request, env);
    }

    return json({ error: "Método no permitido." }, 405, request, env);
  }
};
