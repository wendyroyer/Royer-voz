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
let voiceCatalog = {};
let storedVoices = [];
let currentBlob = null;
let currentUrl = null;

function status(message, type = '') {
  statusEl.textContent = message;
  statusEl.className = 'status ' + type;
}
function selectedVoice() { return voiceSelect.value; }
function voiceLabel(id, data) {
  if (typeof data === 'string') return data;
  return data?.name || data?.displayName || data?.label || id.replaceAll('_',' ').replaceAll('-',' ');
}
function isSpanish(id) { return /^(es|es_)/i.test(id) || /spanish|español/i.test(voiceLabel(id, voiceCatalog[id])); }
function refreshModelState() {
  const id = selectedVoice();
  const ready = storedVoices.includes(id);
  $('model-title').textContent = ready ? 'Voz descargada' : 'Motor de voz';
  $('model-status').textContent = ready ? 'Este paquete está guardado en el dispositivo.' : 'Descarga esta voz una vez con internet para usarla después sin conexión.';
  downloadButton.textContent = ready ? 'Voz lista' : 'Descargar voz';
  downloadButton.disabled = !id || ready;
  generateButton.disabled = !id || !ready || !textInput.value.trim();
}
async function loadVoices() {
  try {
    status('Consultando el catálogo de voces…');
    voiceCatalog = await tts.voices();
    storedVoices = await tts.stored();
    const ids = Object.keys(voiceCatalog || {});
    const spanish = ids.filter(isSpanish);
    const options = spanish.length ? spanish : ids;
    voiceSelect.innerHTML = '';
    if (!options.length) throw new Error('El catálogo no devolvió voces. Comprueba tu conexión e inténtalo de nuevo.');
    for (const id of options) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = voiceLabel(id, voiceCatalog[id]);
      voiceSelect.append(option);
    }
    voiceSelect.disabled = false;
    if (!spanish.length) status('No se detectaron voces españolas en el catálogo. Se muestran las voces disponibles.', 'error');
    else status('Voces disponibles. Selecciona una y descarga su paquete.', 'success');
    refreshModelState();
  } catch (error) {
    status('No se pudo cargar el catálogo: ' + error.message, 'error');
    $('model-status').textContent = 'No se pudo consultar el catálogo de voces.';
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
    await tts.download(id, (progress) => {
      if (progress?.total) {
        const percent = Math.max(0, Math.min(100, progress.loaded / progress.total * 100));
        progressBar.style.width = percent.toFixed(1) + '%';
        status('Descargando voz: ' + Math.round(percent) + '%');
      }
    });
    storedVoices = await tts.stored();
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
    const wav = await tts.predict({ text, voiceId: id, speed: Number($('speed-select').value) });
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
    if (navigator.canShare?.({ files: [file] }) && navigator.share) await navigator.share({ files: [file], title: 'Audio creado con Royer Voz' });
    else status('Tu navegador no permite compartir el archivo directamente. Primero pulsa “Guardar audio WAV”.', 'error');
  } catch (error) {
    if (error.name !== 'AbortError') status('No se pudo compartir: ' + error.message, 'error');
  }
});
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
loadVoices();
