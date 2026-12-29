import { app } from '@azure/functions';

const MAX_TEXT_LENGTH = 5000;
const OUTPUTS = {
  mp3: 'audio-24khz-48kbitrate-mono-mp3',
  wav: 'riff-24khz-16bit-mono-pcm'
};
function corsHeaders(request) {
  const allowed = (process.env.ALLOWED_ORIGINS || process.env.ALLOWED_ORIGIN || '')
    .split(',').map(value => value.trim()).filter(Boolean);
  const origin = request.headers.get('origin');
  return {
    ...(origin && allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' } : {}),
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Accept'
  };
}
function json(data, status = 200, request) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders(request), 'Content-Type': 'application/json; charset=utf-8' } });
}
function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, ch => ({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&apos;','"':'&quot;'}[ch]));
}
function getConfig() {
  const key = process.env.SPEECH_KEY;
  const region = process.env.SPEECH_REGION;
  if (!key || !region) throw new Error('Falta configurar SPEECH_KEY o SPEECH_REGION en Azure Functions.');
  return { key, region };
}
app.http('voices', {
  methods: ['GET','OPTIONS'],
  authLevel: 'anonymous',
  route: 'voices',
  handler: async (request) => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) });
    try {
      const { key, region } = getConfig();
      const response = await fetch('https://' + region + '.tts.speech.microsoft.com/cognitiveservices/voices/list', {
        headers: { 'Ocp-Apim-Subscription-Key': key }
      });
      if (!response.ok) return json({ error: 'Azure rechazó la consulta del catálogo (HTTP ' + response.status + '). Revisa región y clave.' }, 502, request);
      const voices = await response.json();
      return json({ voices }, 200, request);
    } catch (error) {
      return json({ error: error.message || 'No se pudo consultar Azure Speech.' }, 500, request);
    }
  }
});
app.http('speech', {
  methods: ['POST','OPTIONS'],
  authLevel: 'anonymous',
  route: 'speech',
  handler: async (request) => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) });
    try {
      const body = await request.json();
      const text = String(body.text || '').trim();
      const voice = String(body.voice || '');
      const rate = Math.min(125, Math.max(75, Number(body.rate) || 100));
      const pitch = Math.min(10, Math.max(-10, Number(body.pitch) || 0));
      const volume = Math.min(100, Math.max(50, Number(body.volume) || 100));
      const format = body.format === 'wav' ? 'wav' : 'mp3';
      if (!text) return json({ error: 'Escribe el texto que deseas convertir.' }, 400, request);
      if (text.length > MAX_TEXT_LENGTH) return json({ error: 'El texto supera el límite de 5,000 caracteres.' }, 400, request);
      if (!/^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]+Neural$/.test(voice)) return json({ error: 'La voz seleccionada no tiene un identificador válido.' }, 400, request);
      const { key, region } = getConfig();
      const ratePct = (rate - 100) + '%';
      const pitchSt = (pitch >= 0 ? '+' : '') + pitch + 'st';
      const ssml = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="' + voice.slice(0,5) + '"><voice name="' + voice + '"><prosody rate="' + ratePct + '" pitch="' + pitchSt + '" volume="' + volume + '">' + escapeXml(text) + '</prosody></voice></speak>';
      const response = await fetch('https://' + region + '.tts.speech.microsoft.com/cognitiveservices/v1', {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': key,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': OUTPUTS[format],
          'User-Agent': 'RoyerVoz'
        },
        body: ssml
      });
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 500);
        return json({ error: 'Azure Speech devolvió HTTP ' + response.status + '. ' + detail }, 502, request);
      }
      return new Response(await response.arrayBuffer(), {
        status: 200,
        headers: {
          ...corsHeaders(request),
          'Content-Type': format === 'wav' ? 'audio/wav' : 'audio/mpeg',
          'Cache-Control': 'no-store',
          'Content-Disposition': 'attachment; filename="royer-voz.' + format + '"'
        }
      });
    } catch (error) {
      return json({ error: error.message || 'No se pudo generar el audio.' }, 500, request);
    }
  }
});
