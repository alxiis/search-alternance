/**
 * Lecture du texte d'un CV en PDF, entièrement dans le navigateur (pdf.js). Rien n'est envoyé.
 * La bibliothèque n'est chargée qu'à la première extraction.
 */
export async function extractPdfText(blob: Blob): Promise<string> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise
  try {
    const pages: string[] = []
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const content = await page.getTextContent()
      let text = ''
      for (const item of content.items) {
        if (!('str' in item)) continue
        text += item.str
        text += item.hasEOL ? '\n' : item.str && !item.str.endsWith(' ') ? ' ' : ''
      }
      pages.push(text)
    }
    return pages
      .join('\n\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  } finally {
    void doc.destroy()
  }
}
