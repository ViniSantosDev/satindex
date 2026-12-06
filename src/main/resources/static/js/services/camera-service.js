export function stopStream(stream) {
  stream?.getTracks().forEach(track => track.stop());
}

export async function openCamera(mediaDevices = globalThis.navigator?.mediaDevices) {
  if (!mediaDevices?.getUserMedia) throw new Error('Câmera indisponível. Use HTTPS ou localhost.');
  try {
    return await mediaDevices.getUserMedia({ audio: false, video: {
      facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }
    }});
  } catch (error) {
    if (!['OverconstrainedError', 'ConstraintNotSatisfiedError', 'NotFoundError'].includes(error.name)) throw error;
    return mediaDevices.getUserMedia({ audio: false, video: true });
  }
}

export function cameraErrorMessage(error, secure = globalThis.isSecureContext) {
  if (secure === false) return 'Endereço HTTP inseguro. Abra http://localhost:8080 no computador ou use HTTPS.';
  const messages = {
    NotAllowedError: 'Permissão negada. Libere a câmera nas permissões do site e do sistema operacional.',
    NotFoundError: 'Nenhuma webcam encontrada. Conecte ou habilite a câmera.',
    NotReadableError: 'Não foi possível iniciar a webcam. Feche outros aplicativos que a utilizam e confira as permissões do sistema.',
    OverconstrainedError: 'A webcam não suporta a configuração de vídeo solicitada.',
    SecurityError: 'O navegador ou uma política de segurança bloqueou a câmera.',
    AbortError: 'A inicialização da câmera foi interrompida. Tente novamente.'
  };
  return `${messages[error.name] || error.message || 'Falha ao abrir a câmera.'} (${error.name || 'Error'})`;
}

export async function captureFrame(video, createCanvas = () => document.createElement('canvas')) {
  if (!video.videoWidth || !video.videoHeight) throw new Error('Aguarde a imagem da câmera.');
  const canvas = createCanvas();
  const scale = Math.min(1, 2400 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Falha na captura.')), 'image/jpeg', 0.92));
}
