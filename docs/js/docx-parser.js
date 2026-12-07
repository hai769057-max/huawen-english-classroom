// 100% Offline Pure-Browser .docx, .txt, .lrc, .srt Parser
// Zero external CDN dependencies — works completely offline in school classrooms.

/**
 * Extract plain paragraphs and simple tables from a .docx File/ArrayBuffer
 * using native Web DecompressionStream('deflate-raw').
 */
export async function parseDocxFile(file) {
  const buf = await file.arrayBuffer();
  const xmlText = await extractZipEntryText(new Uint8Array(buf), 'word/document.xml');
  if (!xmlText) {
    throw new Error('未能从 .docx 中读取 word/document.xml，请确认文件未加密且为标准 Word 文档。');
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const body = doc.getElementsByTagNameNS('*', 'body')[0] || doc.documentElement;
  const paragraphs = [];
  const tables = [];

  for (const child of Array.from(body.childNodes)) {
    const local = child.localName;
    if (local === 'p') {
      const text = extractParagraphText(child).trim();
      if (text) paragraphs.push(text);
    } else if (local === 'tbl') {
      const rows = [];
      const trs = child.getElementsByTagNameNS('*', 'tr');
      for (const tr of Array.from(trs)) {
        const cells = [];
        const tcs = tr.getElementsByTagNameNS('*', 'tc');
        for (const tc of Array.from(tcs)) {
          const cellLines = [];
          const ps = tc.getElementsByTagNameNS('*', 'p');
          for (const p of Array.from(ps)) {
            const t = extractParagraphText(p).trim();
            if (t) cellLines.push(t);
          }
          cells.push(cellLines.join('\n'));
        }
        if (cells.some(Boolean)) rows.push(cells);
      }
      if (rows.length > 0) {
        tables.push(rows);
        paragraphs.push('[表格]\n' + rows.map(r => r.join(' | ')).join('\n'));
      }
    }
  }
  return { rawText: paragraphs.join('\n\n'), paragraphs, tables };
}

function extractParagraphText(pNode) {
  const texts = pNode.getElementsByTagNameNS('*', 't');
  let out = '';
  for (const t of Array.from(texts)) {
    out += t.textContent || '';
  }
  return out;
}

async function extractZipEntryText(bytes, targetName) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return null;

  const cdCount = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');

  for (let i = 0; i < cdCount; i++) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const name = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (name === targetName) {
      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const compressed = bytes.subarray(dataStart, dataStart + compSize);

      if (method === 0) {
        return decoder.decode(compressed);
      } else if (method === 8) {
        if (typeof DecompressionStream === 'undefined') {
          throw new Error('当前浏览器不支持原生解压 .docx，请升级 Chrome/Edge 或改为粘贴文本 / 上传 .txt。');
        }
        const ds = new DecompressionStream('deflate-raw');
        const stream = new Blob([compressed]).stream().pipeThrough(ds);
        const ab = await new Response(stream).arrayBuffer();
        return decoder.decode(new Uint8Array(ab));
      }
    }
  }
  return null;
}

/**
 * Smartly split an uploaded exam paper text into passage paragraphs + optional multiple-choice questions.
 * Also supports bilingual interleaved lines (English line followed by Chinese line).
 */
export function parseRawExamText(rawText, title = '自定义上传试卷') {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n').map(l => l.trim()).filter(Boolean);
  const paragraphs = [];
  const questions = [];

  let mode = 'passage';
  let currentQ = null;
  let paraIndex = 0;

  const isQuestionStart = (line) => /^(\d{1,2})\s*[\.、\)]\s+(.+)/.exec(line);
  const isOptionLine = (line) => /^([A-D])\s*[\.、\)]\s*(.+)/.exec(line);
  const isAnswerLine = (line) => /^(答案|Answer|Key)\s*[:：]\s*([A-D])/i.exec(line);
  const isChineseLine = (line) => {
    const zhCount = (line.match(/[\u4e00-\u9fa5]/g) || []).length;
    const enCount = (line.match(/[A-Za-z]/g) || []).length;
    return zhCount >= 4 && zhCount > enCount * 0.4;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const qMatch = isQuestionStart(line);
    if (qMatch && (line.includes('?') || line.includes('____') || (lines[i + 1] && isOptionLine(lines[i + 1])))) {
      mode = 'questions';
      if (currentQ) questions.push(currentQ);
      currentQ = {
        id: `custom-q-${questions.length + 1}`,
        num: Number(qMatch[1]) || (questions.length + 1),
        stem: qMatch[2].trim(),
        tags: ['上传试题'],
        difficulty: '中',
        options: [],
        answer: '',
        evidenceText: '',
        analysis: '可点击顶部「智能语境翻译与解析」或手动编辑本题解析与出处。',
        pitfall: '可点击本题右侧「编辑」补充易错干扰项分析。'
      };
      continue;
    }

    if (mode === 'questions' && currentQ) {
      const optMatch = isOptionLine(line);
      if (optMatch) {
        currentQ.options.push({ label: optMatch[1], text: optMatch[2].trim() });
        continue;
      }
      const ansMatch = isAnswerLine(line);
      if (ansMatch) {
        currentQ.answer = ansMatch[2].toUpperCase();
        continue;
      }
      if (/^(解析|Analysis)\s*[:：]/i.test(line)) {
        currentQ.analysis = line.replace(/^(解析|Analysis)\s*[:：]\s*/i, '');
        continue;
      }
    }

    // Passage paragraph (attach immediately following Chinese line as pre-built translation!)
    if (isChineseLine(line) && paragraphs.length > 0 && !paragraphs[paragraphs.length - 1].zh) {
      paragraphs[paragraphs.length - 1].zh = line;
    } else {
      paraIndex++;
      paragraphs.push({
        id: `p-${paraIndex}`,
        en: line,
        zh: ''
      });
    }
  }

  if (currentQ) questions.push(currentQ);

  return {
    id: 'paper-custom-' + Date.now(),
    title,
    subtitle: '教师上传自定义讲评课件 · 支持融合语境翻译与课堂荧光笔批注',
    book: '自定义上传',
    sections: [
      {
        id: 'sec-custom-1',
        tabName: '上传阅读篇',
        title,
        typeTag: '自定义导入',
        paragraphs,
        tables: [],
        questions
      }
    ],
    stats: questions.map(q => ({ num: q.num, section: '上传阅读篇', accuracy: 72, tag: '待录入' }))
  };
}

/**
 * Parse listening transcript (.lrc, .srt, or plain text sentences)
 */
export function parseListeningTranscript(rawText) {
  const clean = rawText.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];

  // 1. Check SRT format
  if (/\d{2}:\d{2}:\d{2}[,\.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,\.]\d{3}/.test(clean)) {
    const blocks = clean.split(/\n\s*\n/);
    const out = [];
    for (const block of blocks) {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
      const timeLineIdx = lines.findIndex(l => l.includes('-->'));
      if (timeLineIdx === -1) continue;
      const m = lines[timeLineIdx].match(/(\d{2}):(\d{2}):(\d{2})[,\.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,\.](\d{3})/);
      if (!m) continue;
      const start = +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000;
      const end = +m[5] * 3600 + +m[6] * 60 + +m[7] + +m[8] / 1000;
      const textLines = lines.slice(timeLineIdx + 1);
      const en = textLines[0] || '';
      const zh = textLines[1] || '';
      if (en) out.push({ id: `s-${out.length + 1}`, start: round2(start), end: round2(end), en, zh });
    }
    if (out.length) return out;
  }

  // 2. Check LRC format [mm:ss.xx]
  const lrcLines = clean.split('\n').map(l => l.trim()).filter(l => /^\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/.test(l));
  if (lrcLines.length >= 2) {
    const parsed = lrcLines.map((line, idx) => {
      const m = line.match(/^\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\]\s*(.+)$/);
      const start = +m[1] * 60 + parseFloat(m[2]);
      const parts = m[3].split(/\s*\|\s*/);
      return { id: `s-${idx + 1}`, start: round2(start), end: 0, en: parts[0], zh: parts[1] || '' };
    });
    for (let i = 0; i < parsed.length; i++) {
      parsed[i].end = i < parsed.length - 1 ? parsed[i + 1].start : round2(parsed[i].start + 6);
    }
    return parsed;
  }

  // 3. Plain text: split by newline or sentence punctuation; pair English + Chinese lines if interleaved
  const rawLines = clean.split('\n').map(l => l.trim()).filter(Boolean);
  const sentences = [];
  const isZh = (s) => (s.match(/[\u4e00-\u9fa5]/g) || []).length > (s.match(/[A-Za-z]/g) || []).length * 0.4;

  for (const line of rawLines) {
    if (isZh(line) && sentences.length > 0 && !sentences[sentences.length - 1].zh) {
      sentences[sentences.length - 1].zh = line;
    } else {
      // If a long paragraph has multiple English sentences, split gently at sentence boundaries
      const parts = line.length > 140
        ? line.split(/(?<=[.!?])\s+(?=[A-Z"'])/).filter(Boolean)
        : [line];
      for (const p of parts) {
        sentences.push({
          id: `s-${sentences.length + 1}`,
          start: null,
          end: null,
          en: p.trim(),
          zh: ''
        });
      }
    }
  }
  return sentences;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}
