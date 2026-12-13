// Writes the sample PDFs to demo/files: node demo/make-pdfs.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { notes, papers } from './content.mjs';

function wrap(text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const line = lines.at(-1);
    if (line && `${line} ${word}`.length > width) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines;
}

/** A small text-only PDF: each page is a list of [text, size] lines. */
function pdf(pages) {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const kids = [];
  for (const lines of pages) {
    let y = 790;
    const stream = lines.map(([text, size]) => {
      y -= size * 1.5;
      return `BT /F1 ${size} Tf 56 ${Math.round(y)} Td (${text.replace(/[\\()]/g, '\\$&')}) Tj ET`;
    }).join('\n');
    const page = objects.length + 1;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${page + 1} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(`${page} 0 R`);
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;

  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  return `${out}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
}

const folder = new URL('./files/', import.meta.url);
await mkdir(folder, { recursive: true });
await writeFile(new URL(notes.file, folder), pdf(notes.pages.map(([heading, ...paragraphs]) => [
  [heading, 16],
  ...paragraphs.flatMap((p) => [[' ', 8], ...wrap(p, 82).map((l) => [l, 11])]),
])));
for (const paper of papers) {
  await writeFile(new URL(paper.file, folder), pdf([[
    [paper.heading, 12],
    ['Answer all questions. Marks are shown in brackets.', 10],
    ...paper.questions.flatMap(([q, marks], i) => [[' ', 10], ...wrap(`Q${i + 1}. ${q} [${marks} marks]`, 82).map((l) => [l, 11])]),
  ]]));
}
console.log('Wrote 3 sample PDFs to demo/files');
