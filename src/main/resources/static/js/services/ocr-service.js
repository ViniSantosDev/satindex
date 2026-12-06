let loading;
function loadEngine() {
  if (globalThis.Tesseract) return Promise.resolve(globalThis.Tesseract);
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/ocr/tesseract.min.js';
    script.onload = () => globalThis.Tesseract ? resolve(globalThis.Tesseract) : reject(new Error('OCR indisponível'));
    script.onerror = () => { script.remove(); reject(new Error('Falha ao carregar OCR')); };
    document.head.append(script);
  }).catch(error => { loading = undefined; throw error; });
  return loading;
}
export async function recognizeReceipt(image, status = () => {}) {
  status('Carregando OCR local…');
  const engine = await loadEngine();
  let worker;
  try {
    worker = await engine.createWorker('por', 1, {
      workerPath: '/ocr/worker.min.js', corePath: '/ocr', langPath: '/ocr', workerBlobURL: false,
      logger: message => status(`OCR: ${message.status} ${Math.round((message.progress || 0) * 100)}%`)
    });
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
}
