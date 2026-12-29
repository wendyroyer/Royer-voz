const API_BASE = (window.ROYER_API_BASE_URL || '').replace(/\\/$/, '');
const apiUrl = (path) => API_BASE + path;
const $ = (id) => document.getElementById(id);
const textInput = $('text-input');
const voiceSelect = $('voice-select');
const generateButton = $('generate');
const statusEl = $('status');
const audioPlayer = $('audio-player');
const audioPanel = $('audio-panel');
let voices = [];
let currentBlob = null;
let currentUrl = null;
let currentExtension = 'mp3';
let currentVoiceName = '';

function setStatus(message, kind = '') {
  statusEl.textContent = message;
  statusEl.className = 'status ' + kind;
}
function escapeText(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
function updateControls() {
  $('char-count').textContent = textInput.value.length + ' / 5000';
  generateButton.disabled = !textInput.value.trim() || !voiceSelect.value || textInput.value.length > 5000;
}
function updateSlider(id, suffix, divisor = 1) {
  const input = $(id);
  const render = () => $(id + '-value').textContent = (Number(input.value) / divisor) + suffix;
  input.addEventListener('input', render);
  render();
}
updateSlider('rate', '%');
updateSlider('pitch', ' st');
updateSlider('volume', '%');

async function loadVoices() {
  voiceSelect.disabled = true;
  $('voice-detail').textContent = 'Consultando el catálogo de voces de Azure…';
  setStatus('Cargando voces disponibles…');
  try {
    const response = await fetch(apiUrl('/api/voices'), { headers: { Accept: 'application/json' } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'No se pudo consultar el catálogo.');
    voices = (data.voices || []).filter(v => /^es[-_]/i.test(v.Locale || ''));
    if (!voices.length) throw new Error('Azure no devolvió voces en español para este recurso.');
    const preferred = ['es-DO-EmilioNeural','es-DO-RamonaNeural','es-MX-CecilioNeural','es-MX-GerardoNeural','es-MX-BeatrizNeural','es-MX-LucianoNeural'];
    voices.sort((a,b) => {
      const ai = preferred.indexOf(a.ShortName), bi = preferred.indexOf(b.ShortName);
      if (ai >= 0 || bi >= 0) return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
      return (a.Locale || '').localeCompare(b.Locale || '') || (a.Gender || '').localeCompare(b.Gender || '');
    });
    voiceSelect.innerHTML = '';
    for (const voice of voices) {
      const option = document.createElement('option');
      option.value = voice.ShortName;
      option.textContent = voice.DisplayName + ' · ' + voice.Locale + ' · ' + (voice.Gender === 'Female' ? 'Femenina' : voice.Gender === 'Male' ? 'Masculina' : voice.Gender);
      voiceSelect.append(option);
    }
    voiceSelect.disabled = false;
    updateVoiceDetail();
    setStatus(voices.length + ' voces en español disponibles. Elige la que prefieras.', 'success');
    updateControls();
  } catch (error) {
    $('voice-detail').textContent = 'No fue posible cargar el catálogo.';
    setStatus(error.message + ' Comprueba la configuración del servidor Azure.', 'error');
  }
}
function updateVoiceDetail() {
  const voice = voices.find(v => v.ShortName === voiceSelect.value);
  if (!voice) return;
  currentVoiceName = voice.DisplayName;
  const styles = Array.isArray(voice.StyleList) && voice.StyleList.length ? ' · Estilos: ' + voice.StyleList.slice(0,5).join(', ') : '';
  $('voice-detail').textContent = voice.Locale + ' · ' + (voice.Gender === 'Female' ? 'Voz femenina' : 'Voz masculina') + styles;
}
voiceSelect.addEventListener('change', updateVoiceDetail);
$('refresh-voices').addEventListener('click', loadVoices);
textInput.addEventListener('input', updateControls);
$('clear-text').addEventListener('click', () => { textInput.value = ''; updateControls(); textInput.focus(); });

function addHistory(text, voice, format) {
  const items = JSON.parse(localStorage.getItem('royer-voz-history') || '[]');
  items.unshift({ text: text.slice(0,100), voice, format, date: new Date().toLocaleString('es-DO') });
  localStorage.setItem('royer-voz-history', JSON.stringify(items.slice(0,5)));
  renderHistory();
}
function renderHistory() {
  const items = JSON.parse(localStorage.getItem('royer-voz-history') || '[]');
  $('history-panel').hidden = !items.length;
  $('history-list').innerHTML = items.map(item => '<li><span>' + escapeText(item.text) + '</span><small>' + escapeText(item.voice) + ' · ' + escapeText(item.format.toUpperCase()) + ' · ' + escapeText(item.date) + '</small></li>').join('');
}

generateButton.addEventListener('click', async () => {
  const text = textInput.value.trim();
  if (!text || !voiceSelect.value) return;
  generateButton.disabled = true;
  generateButton.innerHTML = '<span>◌</span> Generando…';
  setStatus('Azure está generando tu audio. Esto puede tardar unos segundos…');
  try {
    const format = $('format').value;
    const payload = {
      text,
      voice: voiceSelect.value,
      rate: Number($('rate').value),
      pitch: Number($('pitch').value),
      volume: Number($('volume').value),
      format
    };
    const response = await fetch(apiUrl('/api/speech'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'audio/*, application/json' },
      body: JSON.stringify(payload)
    });
    if (!response.ok) {
      let message = 'Azure no pudo generar el audio.';
      try { const data = await response.json(); message = data.error || message; } catch {}
      throw new Error(message);
    }
    currentBlob = await response.blob();
    currentExtension = format;
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(currentBlob);
    audioPlayer.src = currentUrl;
    audioPanel.hidden = false;
    $('audio-info').textContent = currentVoiceName + ' · ' + format.toUpperCase() + ' · ' + (currentBlob.size / 1024).toFixed(1) + ' KB';
    addHistory(text, currentVoiceName, format);
    setStatus('¡Audio generado! Puedes escucharlo, descargarlo o compartirlo.', 'success');
    audioPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (error) {
    setStatus(error.message, 'error');
  } finally {
    generateButton.innerHTML = '<span>♫</span> Generar audio';
    updateControls();
  }
});
$('save-audio').addEventListener('click', () => {
  if (!currentBlob || !currentUrl) return;
  const link = document.createElement('a');
  link.href = currentUrl;
  link.download = 'royer-voz-' + new Date().toISOString().slice(0,10) + '.' + currentExtension;
  document.body.append(link); link.click(); link.remove();
});
$('share-audio').addEventListener('click', async () => {
  if (!currentBlob) return;
  const mime = currentExtension === 'wav' ? 'audio/wav' : 'audio/mpeg';
  const file = new File([currentBlob], 'royer-voz.' + currentExtension, { type: mime });
  try {
    if (navigator.share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Audio creado con Royer Voz' });
    else setStatus('Este navegador no admite compartir archivos directamente. Descarga el audio primero.', 'error');
  } catch (error) { if (error.name !== 'AbortError') setStatus('No se pudo compartir: ' + error.message, 'error'); }
});
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
renderHistory();
loadVoices();
