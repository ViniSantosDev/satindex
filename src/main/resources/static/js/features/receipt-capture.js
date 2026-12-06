import { $ } from '../shared/ui.js';
import { openCamera, stopStream, captureFrame, cameraErrorMessage } from '../services/camera-service.js';

export function bindCapture({ status, onScan }) {
  const video = $('cameraVideo');
  let stream, image, previewUrl, generation = 0, busy = false;
  function closeCamera() {
    generation++;
    stopStream(stream); stream = undefined;
    video.srcObject = null;
    $('cameraPanel').hidden = true;
    $('takePhoto').disabled = true;
    $('openCamera').disabled = busy;
  }
  function clear() {
    closeCamera();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = undefined; image = undefined;
    $('photoPreview').removeAttribute('src');
    $('photoPanel').hidden = true;
    $('receiptPhoto').value = '';
    $('scanReceipt').disabled = true;
  }
  function preview(blob) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    image = blob; previewUrl = URL.createObjectURL(blob);
    $('photoPreview').src = previewUrl;
    $('photoPanel').hidden = false;
    $('scanReceipt').disabled = busy;
    status('Confira a foto. Clique em Ler foto para iniciar o OCR.');
  }
  async function start() {
    if (busy) return;
    closeCamera();
    const request = generation;
    $('cameraPanel').hidden = false;
    $('openCamera').disabled = true;
    $('scanReceipt').disabled = true;
    status('Solicitando acesso à câmera…');
    try {
      const next = await openCamera();
      if (request !== generation) { stopStream(next); return; }
      stream = next; video.muted = true; video.playsInline = true; video.srcObject = stream;
      await video.play();
      if (request !== generation) return;
      $('takePhoto').disabled = false;
      status('Enquadre a nota e capture a foto.');
    } catch (error) {
      if (request !== generation) return;
      closeCamera();
      $('scanReceipt').disabled = !image;
      console.warn('Falha na câmera:', error);
      status(cameraErrorMessage(error));
    }
  }
  $('openCamera').onclick = start;
  $('retakePhoto').onclick = start;
  $('cancelCamera').onclick = () => { closeCamera(); $('scanReceipt').disabled = !image; status('Captura cancelada.'); };
  $('discardPhoto').onclick = () => { clear(); status('Foto descartada.'); };
  $('takePhoto').onclick = async () => {
    if (!stream) return;
    const request = generation;
    $('takePhoto').disabled = true;
    try {
      const blob = await captureFrame(video);
      if (request !== generation) return;
      closeCamera(); $('receiptPhoto').value = ''; preview(blob);
    } catch (error) {
      if (request === generation) { $('takePhoto').disabled = false; status(error.message); }
    }
  };
  $('receiptPhoto').onchange = event => {
    const file = event.target.files[0];
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
      event.target.value = ''; status('Use JPEG, PNG ou WebP de até 12 MB.'); return;
    }
    closeCamera(); preview(file);
  };
  $('scanReceipt').onclick = async () => {
    if (!image || busy) return;
    busy = true; closeCamera();
    for (const id of ['scanReceipt','receiptPhoto','retakePhoto','discardPhoto']) $(id).disabled = true;
    try { await onScan(image); }
    finally {
      busy = false;
      for (const id of ['openCamera','receiptPhoto','retakePhoto','discardPhoto']) $(id).disabled = false;
      $('scanReceipt').disabled = !image;
    }
  };
  globalThis.addEventListener('pagehide', clear);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !$('cameraPanel').hidden) { closeCamera(); $('scanReceipt').disabled = !image || busy; }
  });
  return { clear };
}
