// Saca el texto de un PDF en el dispositivo: el contrato no se manda a ningún servicio.
export async function pdfText(file: File): Promise<string> {
  const [lib, worker] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);
  lib.GlobalWorkerOptions.workerSrc = worker.default;
  const job = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await job.promise;
    const out: string[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, 80); n++) {
      const items = (await (await doc.getPage(n)).getTextContent()).items;
      let page = '';
      let y: number | null = null;
      for (const i of items) {
        if (!('str' in i)) continue;
        const at = i.transform[5] as number;
        const gap = y === null ? 0 : Math.abs(at - y);
        // Un salto grande es otro párrafo; uno normal es el mismo renglón que sigue.
        if (gap > (i.height || 10) * 1.9) page += '\n';
        else if (gap > 2 && !/\s$/.test(page)) page += ' ';
        page += i.str;
        y = at;
      }
      out.push(page);
    }
    return out.join('\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  } finally {
    void job.destroy();
  }
}
