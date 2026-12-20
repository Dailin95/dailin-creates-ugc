// Transcripción en el propio dispositivo (Whisper). El audio nunca sale de tu iPad/iPhone;
// solo se descarga el modelo la primera vez y el navegador lo guarda.
/* eslint-disable @typescript-eslint/no-explicit-any */
let asr: any = null;

self.onmessage = async (e: MessageEvent) => {
  const { audio, language } = e.data as { audio: Float32Array; language: string };
  const post = (m: unknown) => (self as unknown as Worker).postMessage(m);
  try {
    const tf: any = await import('@huggingface/transformers');
    tf.env.allowLocalModels = false;
    if (!asr) {
      asr = await tf.pipeline('automatic-speech-recognition', 'Xenova/whisper-base', {
        progress_callback: (p: any) => post({ type: 'progress', p })
      });
    }
    post({ type: 'working' });
    const out = await asr(audio, {
      language,
      task: 'transcribe',
      return_timestamps: true,
      chunk_length_s: 30,
      stride_length_s: 5
    });
    post({ type: 'done', out });
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
