import * as tts from '@jtsage/piper-tts-web';

const $ = (id) => document.getElementById(id);
const textInput = $('text-input');
const voiceSelect = $('voice-select');
const downloadButton = $('download-model');
const generateButton = $('generate');
const statusEl = $('status');
const progressWrap = $('progress-wrap');
const progressBar = $('progress-bar');
const audioPlayer = $('audio-player');
const audioPanel = $('audio-panel');

let voiceCatalog = [];
let voiceById = new Map();
let storedVoices = [];
let currentBlob = null;
let currentUrl = null;

function status(message, type = '') {
  statusEl.textContent = message;
  statusEl.className = 'status ' + type;
}

const fileReader = new tts.CachedFileReader({
  progress: (progress) => {
    if (progress?.total) {
      const percent = Math.max(0, Math.min(100, progress.loaded / progress.total * 100));
      progressBar.style.width = percent.toFixed(1) + '%';
      status('Descargando voz: ' + Math.round(percent) + '%');
    }
  }
});

async function readStoredVoices() {
  try {
    const stored = await fileReader.list();
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function selectedVoice() {
  return voiceSelect.value;
}

function voiceLabel(voice) {
  const language = voice.language?.name_english || voice.language?.name_native || 'Español';
  const region = voice.language?.country_english || voice.language?.region || '';
  return [voice.name || voice.key, language, region, voice.quality].filter(Boolean).join(' · ');
}

function isSpanish(voice) {
  const code = String(voice.language?.code || voice.key || '').toLowerCase();
  const name = String(voice.language?.name_english || voice.language?.name_native || '').toLowerCase();
  return code.startsWith('es') || name.includes('spanish') || name.includes('español');
}

function refreshModelState() {
  const id = selectedVoice();
  const ready = storedVoices.includes(id);
  $('model-title').textContent = ready ? 'Voz descargada' : 'Motor de voz';
  $('model-status').textContent = ready
    ? 'Este paquete está guardado en el dispositivo.'
    : 'Descarga esta voz una vez con internet para usarla después sin conexión.';
  downloadButton.textContent = ready ? 'Voz lista' : 'Descargar voz';
  downloadButton.disabled = !id || ready;
  generateButton.disabled = !id || !ready || !textInput.value.trim();
}

async function loadVoices() {
  try {
    status('Cargando voces españolas disponibles…');

    // Catálogo local: evita depender de una consulta remota que puede quedar esperando.
    voiceCatalog = [
      { key: 'es_ES-carlfm-x_low', name: 'carlfm', language: { code: 'es_ES', name_english: 'Spanish', name_native: 'Español', country_english: 'España' }, quality: 'x_low' },
      { key: 'es_ES-davefx-medium', name: 'davefx', language: { code: 'es_ES', name_english: 'Spanish', name_native: 'Español', country_english: 'España' }, quality: 'medium' },
      { key: 'es_ES-mls_10246-low', name: 'mls_10246', language: { code: 'es_ES', name_english: 'Spanish', name_native: 'Español', country_english: 'España' }, quality: 'low' },
      { key: 'es_ES-mls_9972-low', name: 'mls_9972', language: { code: 'es_ES', name_english: 'Spanish', name_native: 'Español', country_english: 'España' }, quality: 'low' },
      { key: 'es_ES-sharvard-medium', name: 'sharvard', language: { code: 'es_ES', name_english: 'Spanish', name_native: 'Español', country_english: 'España' }, quality: 'medium' },
      { key: 'es_MX-ald-medium', name: 'ald', language: { code: 'es_MX', name_english: 'Spanish', name_native: 'Español', country_english: 'México' }, quality: 'medium' },
      { key: 'es_MX-claude-high', name: 'claude', language: { code: 'es_MX', name_english: 'Spanish', name_native: 'Español', country_english: 'México' }, quality: 'high' }
    ];

    storedVoices = await readStoredVoices();

    voiceById = new Map(voiceCatalog.map(voice => [voice.key, voice]));
    voiceSelect.innerHTML = '';

    for (const voice of voiceCatalog) {
      const option = document.createElement('option');
      option.value = voice.key;
      option.textContent = voiceLabel(voice);
      voiceSelect.append(option);
    }

    voiceSelect.disabled = false;
    status('Hay ' + voiceCatalog.length + ' voces españolas disponibles. Selecciona una para descargarla.', 'success');
    refreshModelState();
  } catch (error) {
    status('No se pudieron preparar las voces: ' + error.message, 'error');
    $('model-status').textContent = 'No se pudo preparar el catálogo de voces.';
  }
}
voiceSelect.addEventListener('change', refreshModelState);
textInput.addEventListener('input', () => {
  $('char-count').textContent = textInput.value.length + ' / 5000';
  refreshModelState();
});

$('clear-text').addEventListener('click', () => {
  textInput.value = '';
  $('char-count').textContent = '0 / 5000';
  refreshModelState();
  textInput.focus();
});

downloadButton.addEventListener('click', async () => {
  const id = selectedVoice();
  if (!id) return;
  downloadButton.disabled = true;
  progressWrap.hidden = false;
  progressBar.style.width = '0%';
  status('Descargando el paquete de voz. Mantén esta pantalla abierta…');
  try {
    // Esta versión de la biblioteca expone CachedFileReader, no tts.download/stored.
    // Cargar ambos archivos fuerza la descarga y el guardado en el almacenamiento local.
    await fileReader.loadVoice(id, true);
    await fileReader.loadVoice(id);
    storedVoices = await readStoredVoices();
    if (!storedVoices.includes(id)) {
      throw new Error('El navegador descargó la voz, pero no pudo confirmarla en el almacenamiento local.');
    }
    progressBar.style.width = '100%';
    status('Voz descargada y guardada. Ya puedes generar audio.', 'success');
    refreshModelState();
  } catch (error) {
    status('Falló la descarga: ' + error.message, 'error');
    downloadButton.disabled = false;
  }
});

generateButton.addEventListener('click', async () => {
  const text = textInput.value.trim();
  const id = selectedVoice();
  if (!text || !id) return;
  generateButton.disabled = true;
  status('Generando audio en este dispositivo…');
  try {
    const wav = await tts.predict({ text, voiceId: id });
    currentBlob = wav instanceof Blob ? wav : new Blob([wav], { type: 'audio/wav' });
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(currentBlob);
    audioPlayer.src = currentUrl;
    audioPanel.hidden = false;
    status('Audio generado correctamente. Puedes escucharlo o guardarlo.', 'success');
  } catch (error) {
    status('No se pudo generar el audio: ' + error.message, 'error');
  } finally {
    refreshModelState();
  }
});

$('save-audio').addEventListener('click', () => {
  if (!currentBlob) return;
  const link = document.createElement('a');
  link.href = currentUrl;
  link.download = 'royer-voz-' + new Date().toISOString().slice(0,10) + '.wav';
  document.body.append(link);
  link.click();
  link.remove();
});

$('share-audio').addEventListener('click', async () => {
  if (!currentBlob) return;
  const file = new File([currentBlob], 'royer-voz.wav', { type: 'audio/wav' });
  try {
    if (navigator.canShare?.({ files: [file] }) && navigator.share) {
      await navigator.share({ files: [file], title: 'Audio creado con Royer Voz' });
    } else {
      status('Tu navegador no permite compartir el archivo directamente. Primero pulsa “Guardar audio WAV”.', 'error');
    }
  } catch (error) {
    if (error.name !== 'AbortError') status('No se pudo compartir: ' + error.message, 'error');
  }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

loadVoices();
