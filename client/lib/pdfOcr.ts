export async function extractTextFromPdfClient(
  file: File,
  onProgress?: (message: string) => void
): Promise<string> {
  const pdfjsLib = await import("pdfjs-dist");
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

  onProgress?.("Extracting text structure from PDF pages...");

  const totalPages = Math.min(pdf.numPages || 1, 6);
  const extractedPages: string[] = [];

  // Pass 1: Extract embedded text preserving row/column layout
  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const rowMap = new Map<number, Array<{ x: number; str: string }>>();

    for (const rawItem of content.items) {
      if (!("str" in rawItem) || typeof rawItem.str !== "string" || !rawItem.str.trim()) {
        continue;
      }
      const transform = Array.isArray(rawItem.transform) ? rawItem.transform : [1, 0, 0, 1, 0, 0];
      const x = Number(transform[4] || 0);
      const yBucket = Math.round(Number(transform[5] || 0) / 4) * 4;
      const list = rowMap.get(yBucket) || [];
      list.push({ x, str: rawItem.str.trim() });
      rowMap.set(yBucket, list);
    }

    const sortedYs = Array.from(rowMap.keys()).sort((a, b) => b - a);
    const lines = sortedYs.map((y) => {
      const items = (rowMap.get(y) || []).sort((a, b) => a.x - b.x);
      return items.map((i) => i.str).join(" ");
    });
    if (lines.length > 0) {
      extractedPages.push(lines.join("\n"));
    }
  }

  const embeddedText = extractedPages.join("\n\n").trim();
  if (embeddedText.length >= 40) {
    return embeddedText;
  }

  // Pass 2: Image/Scanned PDF -> Visual OCR via Tesseract.js
  onProgress?.("Scanned or image-based PDF detected — running browser OCR...");
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");

  try {
    const ocrPages: string[] = [];
    const ocrPageLimit = Math.min(pdf.numPages || 1, 3);

    for (let pageNum = 1; pageNum <= ocrPageLimit; pageNum++) {
      onProgress?.(`Reading page ${pageNum} of ${ocrPageLimit} with visual OCR...`);
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 2.0 });

      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const context = canvas.getContext("2d");
      if (!context) continue;

      await page.render({ canvasContext: context, viewport, canvas }).promise;
      const result = await worker.recognize(canvas);
      if (result?.data?.text) {
        ocrPages.push(result.data.text);
      }
    }

    return ocrPages.join("\n\n").trim();
  } finally {
    await worker.terminate();
  }
}
