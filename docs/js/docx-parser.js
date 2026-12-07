// 100% Offline Pure-Browser .docx, .txt, .lrc, .srt Parser
// Now supports ALL New Gaokao High School English Question Types:
// 1. reading (阅读理解 A/B/C/D 篇)
// 2. seven_five (七选五 — 嵌空 + A–G 候选句池)
// 3. cloze (完形填空 — 15 空原文嵌空 + 四选一题卡)
// 4. grammar (语法填空 — 10 空有/无提示词解析)
// 5. auto_full (整卷自动识别分节)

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

const isChineseLine = (line) => {
  const zhCount = (line.match(/[\u4e00-\u9fa5]/g) || []).length;
  const enCount = (line.match(/[A-Za-z]/g) || []).length;
  return zhCount >= 4 && zhCount > enCount * 0.45;
};

/**
 * Parse a single Gaokao section by explicit type:
 * 'reading' | 'seven_five' | 'cloze' | 'grammar'
 */
export function parseExamSection(rawText, sectionType = 'reading', tabName = '') {
  const clean = rawText.replace(/\r\n/g, '\n').trim();
  const typeLabels = {
    reading: { defaultTab: '阅读理解', tag: '阅读理解 · 语境精讲' },
    seven_five: { defaultTab: '七选五', tag: '七选五 · 句际逻辑' },
    cloze: { defaultTab: '完形填空', tag: '完形填空 · 嵌空精讲' },
    grammar: { defaultTab: '语法填空', tag: '语法填空 · 考点精讲' }
  };
  const meta = typeLabels[sectionType] || typeLabels.reading;
  const finalTab = tabName || meta.defaultTab;

  if (sectionType === 'seven_five') return parseSevenChooseFive(clean, finalTab, meta.tag);
  if (sectionType === 'cloze') return parseClozeSection(clean, finalTab, meta.tag);
  if (sectionType === 'grammar') return parseGrammarSection(clean, finalTab, meta.tag);
  return parseReadingSection(clean, finalTab, meta.tag);
}

/**
 * Auto-split a multi-section exam paper OR wrap a single section into a Paper object.
 */
export function parseRawExamText(rawText, title = '教师导入试卷', sectionType = 'auto') {
  const clean = rawText.replace(/\r\n/g, '\n').trim();
  let sections = [];

  if (sectionType === 'auto') {
    const blocks = splitFullPaperBlocks(clean);
    if (blocks.length > 1) {
      sections = blocks.map(b => parseExamSection(b.body, b.type, b.tabName));
    } else {
      const detected = detectSingleSectionType(clean);
      sections = [parseExamSection(clean, detected, '')];
    }
  } else {
    sections = [parseExamSection(clean, sectionType, '')];
  }

  const stats = [];
  for (const s of sections) {
    for (const q of (s.questions || [])) {
      stats.push({ num: q.num, section: s.tabName, accuracy: 75, tag: (q.tags && q.tags[0]) || s.tabName });
    }
  }

  return {
    id: 'paper-' + Date.now(),
    title,
    subtitle: `教师导入讲评课件 · 共 ${sections.length} 个题型板块 · 支持融合语境翻译与手写笔批注`,
    book: sections.length > 1 ? '全卷综合' : (sections[0]?.tabName || '自定义'),
    sections,
    stats
  };
}

function detectSingleSectionType(text) {
  // Check for A..G candidate list -> seven_five
  if (/^E\s*[\.、\)]/m.test(text) && /^G\s*[\.、\)]/m.test(text)) return 'seven_five';
  // Check for grammar hints like ___56___ (develop) or (56) ... (fill)
  if (/(?:_{2,}|\(\s*\d{1,2}\s*\))\s*[\(（][a-zA-Z\s]+[\)）]/.test(text) && !/^A\s*[\.、\)]/m.test(text)) return 'grammar';
  // Check for cloze pattern: numbered blanks in passage + compact 4-option lines (41. A. xxx B. xxx C. xxx D. xxx)
  if (/(?:_{2,}\s*\d{1,2}\s*_{2,}|\(\s*\d{1,2}\s*\)|\[\s*\d{1,2}\s*\])/.test(text) && /\bA[\.、\)]\s*\S+\s+B[\.、\)]\s*\S+/.test(text)) return 'cloze';
  return 'reading';
}

function splitFullPaperBlocks(text) {
  const lines = text.split('\n');
  const markerRx = /^(?:【|\[)?\s*(阅读(?:理解)?\s*[A-D]\s*篇?|Passage\s*[A-D]|七选五|阅读第二节|完形填空|Cloze|语法填空|Grammar\s*Filling)\s*(?:】|\])?/i;
  const blocks = [];
  let cur = null;

  for (const line of lines) {
    const trimmed = line.trim();
    const m = trimmed.match(markerRx);
    if (m && trimmed.length < 48) {
      if (cur && cur.lines.join('\n').trim()) blocks.push(cur);
      const label = m[1].trim();
      let type = 'reading';
      if (/七选五|第二节/i.test(label)) type = 'seven_five';
      else if (/完形|Cloze/i.test(label)) type = 'cloze';
      else if (/语法填空|Grammar/i.test(label)) type = 'grammar';
      cur = { tabName: label, type, lines: [] };
    } else if (cur) {
      cur.lines.push(line);
    } else {
      cur = { tabName: '阅读理解', type: 'reading', lines: [line] };
    }
  }
  if (cur && cur.lines.join('\n').trim()) blocks.push(cur);
  return blocks.map(b => ({ tabName: b.tabName, type: b.type, body: b.lines.join('\n').trim() }));
}

function parseReadingSection(rawText, tabName, typeTag) {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  const paragraphs = [];
  const questions = [];
  let mode = 'passage';
  let currentQ = null;
  let pIdx = 0;

  const qStartRx = /^(\d{1,2})\s*[\.、\)]\s+(.+)/;
  const optLineRx = /^([A-D])\s*[\.、\)]\s*(.+)/;
  const ansLineRx = /^(?:答案|Answer|Key)\s*[:：]\s*([A-D])/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const qm = line.match(qStartRx);
    if (qm && (line.includes('?') || line.includes('？') || line.includes('____') || (lines[i + 1] && optLineRx.test(lines[i + 1])))) {
      mode = 'questions';
      if (currentQ) questions.push(currentQ);
      currentQ = {
        id: `q-${Date.now()}-${questions.length + 1}`,
        num: Number(qm[1]) || (questions.length + 1),
        stem: qm[2].trim(),
        tags: ['阅读理解'],
        difficulty: '中',
        options: [],
        answer: '',
        evidenceText: '',
        analysis: '',
        pitfall: ''
      };
      continue;
    }

    if (mode === 'questions' && currentQ) {
      // Support multiple options on one line: A. xxx  B. xxx  C. xxx  D. xxx
      const inlineOpts = extractInlineOptions(line);
      if (inlineOpts.length >= 2) {
        currentQ.options.push(...inlineOpts);
        continue;
      }
      const om = line.match(optLineRx);
      if (om) {
        currentQ.options.push({ label: om[1], text: om[2].trim() });
        continue;
      }
      const am = line.match(ansLineRx);
      if (am) {
        currentQ.answer = am[1].toUpperCase();
        continue;
      }
      if (/^(?:解析|Analysis)\s*[:：]/i.test(line)) {
        currentQ.analysis = line.replace(/^(?:解析|Analysis)\s*[:：]\s*/i, '');
        continue;
      }
      if (/^(?:出处|Evidence)\s*[:：]/i.test(line)) {
        currentQ.evidenceText = line.replace(/^(?:出处|Evidence)\s*[:：]\s*/i, '');
        continue;
      }
      if (/^(?:易错|Pitfall)\s*[:：]/i.test(line)) {
        currentQ.pitfall = line.replace(/^(?:易错|Pitfall)\s*[:：]\s*/i, '');
        continue;
      }
    }

    if (isChineseLine(line) && paragraphs.length > 0 && !paragraphs[paragraphs.length - 1].zh) {
      paragraphs[paragraphs.length - 1].zh = line;
    } else {
      pIdx++;
      paragraphs.push({ id: `p-${Date.now()}-${pIdx}`, en: line, zh: '' });
    }
  }
  if (currentQ) questions.push(currentQ);

  return {
    id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sectionType: 'reading',
    tabName,
    title: `${tabName}（${questions.length} 小题）`,
    typeTag,
    paragraphs,
    tables: [],
    questions
  };
}

function parseSevenChooseFive(rawText, tabName, typeTag) {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  const paragraphs = [];
  const candidatePool = []; // A..G sentences
  const answerMap = {};
  let pIdx = 0;

  const optRx = /^([A-G])\s*[\.、\)]\s*(.+)/;
  const answerBlockRx = /^(?:答案|Answers?|Keys?)\s*[:：]\s*(.+)/i;

  for (const line of lines) {
    const am = line.match(answerBlockRx);
    if (am) {
      const pairs = am[1].match(/(\d{1,2})\s*[\.、:\-]?\s*([A-G])/gi);
      if (pairs) {
        pairs.forEach(pair => {
          const m = pair.match(/(\d{1,2})\s*[\.、:\-]?\s*([A-G])/i);
          if (m) answerMap[Number(m[1])] = m[2].toUpperCase();
        });
      } else {
        const letters = am[1].match(/[A-G]/gi) || [];
        letters.forEach((l, idx) => { answerMap[36 + idx] = l.toUpperCase(); });
      }
      continue;
    }

    const om = line.match(optRx);
    if (om) {
      candidatePool.push({ label: om[1].toUpperCase(), text: om[2].trim(), zh: '' });
      continue;
    }

    if (isChineseLine(line)) {
      if (candidatePool.length > 0 && !candidatePool[candidatePool.length - 1].zh) {
        candidatePool[candidatePool.length - 1].zh = line;
      } else if (paragraphs.length > 0 && !paragraphs[paragraphs.length - 1].zh) {
        paragraphs[paragraphs.length - 1].zh = line;
      }
      continue;
    }

    pIdx++;
    paragraphs.push({ id: `sf-p-${pIdx}`, en: line, zh: '' });
  }

  // Detect numbered blanks in paragraphs (e.g. ___36___, (36), [36], 36.)
  const gapNums = [];
  const gapRx = /(?:_{2,}\s*(\d{1,2})\s*_{2,}|\(\s*(\d{1,2})\s*\)|\[\s*(\d{1,2})\s*\]|(?<=^|\s)___(\d{1,2})___)/g;
  for (const p of paragraphs) {
    let m;
    while ((m = gapRx.exec(p.en)) !== null) {
      const n = Number(m[1] || m[2] || m[3] || m[4]);
      if (n && !gapNums.includes(n)) gapNums.push(n);
    }
  }
  if (gapNums.length === 0) {
    // Fallback: create 5 default slots 36..40
    [36, 37, 38, 39, 40].forEach(n => gapNums.push(n));
  }

  const questions = gapNums.map((num, idx) => ({
    id: `sf-q-${num}-${idx}`,
    num,
    stem: `第 ${num} 空 · 选择最恰当的句子填入原文`,
    tags: ['七选五', '逻辑衔接'],
    difficulty: '中',
    options: [],
    answer: answerMap[num] || '',
    evidenceText: '',
    analysis: '点击开启顶部「🔗 逻辑线索高亮」，核对空前空后的代词指代、转折连词与高频复现词。',
    pitfall: ''
  }));

  return {
    id: `sec-sf-${Date.now()}`,
    sectionType: 'seven_five',
    tabName,
    title: `${tabName}（共 ${gapNums.length} 空 · ${candidatePool.length} 个候选句）`,
    typeTag,
    paragraphs,
    candidatePool,
    tables: [],
    questions
  };
}

function parseClozeSection(rawText, tabName, typeTag) {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  const paragraphs = [];
  const questions = [];
  const answerMap = {};
  let pIdx = 0;

  const qLineRx = /^(\d{1,2})\s*[\.、\)]\s*(.+)/;
  const ansBlockRx = /^(?:答案|Answers?|Keys?)\s*[:：]\s*(.+)/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const am = line.match(ansBlockRx);
    if (am) {
      const pairs = am[1].match(/(\d{1,2})\s*[\.、:\-]?\s*([A-D])/gi);
      if (pairs) {
        pairs.forEach(pair => {
          const m = pair.match(/(\d{1,2})\s*[\.、:\-]?\s*([A-D])/i);
          if (m) answerMap[Number(m[1])] = m[2].toUpperCase();
        });
      }
      continue;
    }

    const qm = line.match(qLineRx);
    if (qm) {
      const inlineOpts = extractInlineOptions(qm[2]);
      if (inlineOpts.length >= 2) {
        questions.push({
          id: `clz-q-${qm[1]}-${questions.length}`,
          num: Number(qm[1]),
          stem: `第 ${qm[1]} 空`,
          tags: ['完形填空', '语境复现'],
          difficulty: '中',
          options: inlineOpts,
          answer: '',
          analysis: '',
          pitfall: ''
        });
        continue;
      }
    }

    // Check if standalone A/B/C/D options belonging to previous question
    const standaloneOpts = extractInlineOptions(line);
    if (standaloneOpts.length >= 1 && questions.length > 0 && questions[questions.length - 1].options.length < 4) {
      questions[questions.length - 1].options.push(...standaloneOpts);
      continue;
    }

    if (isChineseLine(line) && paragraphs.length > 0 && !paragraphs[paragraphs.length - 1].zh) {
      paragraphs[paragraphs.length - 1].zh = line;
    } else {
      pIdx++;
      paragraphs.push({ id: `clz-p-${pIdx}`, en: line, zh: '' });
    }
  }

  for (const q of questions) {
    if (answerMap[q.num]) q.answer = answerMap[q.num];
  }

  return {
    id: `sec-clz-${Date.now()}`,
    sectionType: 'cloze',
    tabName,
    title: `${tabName}（共 ${questions.length} 空 · 原文嵌空交互）`,
    typeTag,
    paragraphs,
    tables: [],
    questions
  };
}

function parseGrammarSection(rawText, tabName, typeTag) {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  const paragraphs = [];
  const answerMap = {};
  const analysisMap = {};
  let pIdx = 0;

  const ansLineRx = /^(?:答案|Answers?|Keys?)\s*[:：]\s*(.+)/i;
  const numAnsLineRx = /^(\d{1,2})\s*[\.、:\)]\s*([A-Za-z'\-\/\s]+)(?:[—\-:：]\s*(.+))?$/;

  for (const line of lines) {
    const am = line.match(ansLineRx);
    if (am) {
      const pairs = am[1].match(/(\d{1,2})\s*[\.、:\)]\s*([A-Za-z'\-\/]+)/g);
      if (pairs) {
        pairs.forEach(p => {
          const m = p.match(/(\d{1,2})\s*[\.、:\)]\s*([A-Za-z'\-\/]+)/);
          if (m) answerMap[Number(m[1])] = m[2].trim();
        });
      }
      continue;
    }

    const nm = line.match(numAnsLineRx);
    if (nm && line.length < 90 && !line.includes('___')) {
      answerMap[Number(nm[1])] = nm[2].trim();
      if (nm[3]) analysisMap[Number(nm[1])] = nm[3].trim();
      continue;
    }

    if (isChineseLine(line) && paragraphs.length > 0 && !paragraphs[paragraphs.length - 1].zh) {
      paragraphs[paragraphs.length - 1].zh = line;
    } else {
      pIdx++;
      paragraphs.push({ id: `gr-p-${pIdx}`, en: line, zh: '' });
    }
  }

  // Extract inline blanks: ___56___ (develop) or (56) (develop) or ___56___
  const questions = [];
  const blankRx = /(?:_{2,}\s*(\d{1,2})\s*_{2,}|\(\s*(\d{1,2})\s*\)|\[\s*(\d{1,2})\s*\])(?:\s*[\(（]([A-Za-z\s'\-]+)[\)）])?/g;
  const seen = new Set();

  for (const p of paragraphs) {
    let m;
    while ((m = blankRx.exec(p.en)) !== null) {
      const num = Number(m[1] || m[2] || m[3]);
      if (!num || seen.has(num)) continue;
      seen.add(num);
      const hint = (m[4] || '').trim();
      questions.push({
        id: `gr-q-${num}`,
        num,
        hint,
        hasHint: Boolean(hint),
        stem: hint ? `第 ${num} 空 · 有提示词 (${hint})` : `第 ${num} 空 · 无提示词（冠/介/连/代词）`,
        tags: hint ? ['有提示词', '词形/谓语/非谓语'] : ['无提示词', '虚词/从句引导词'],
        difficulty: '中',
        options: [],
        answer: answerMap[num] || '',
        analysis: analysisMap[num] || (hint ? '判断本空作谓语（时态/语态/主谓一致）、非谓语还是词性转换。' : '分析句子成分，判断缺少冠词、介词、并列连词还是从句引导词。'),
        pitfall: ''
      });
    }
  }

  return {
    id: `sec-gr-${Date.now()}`,
    sectionType: 'grammar',
    tabName,
    title: `${tabName}（共 ${questions.length} 空 · 逐空揭晓考点）`,
    typeTag,
    paragraphs,
    tables: [],
    questions
  };
}

function extractInlineOptions(line) {
  const opts = [];
  const rx = /([A-D])\s*[\.、\)]\s*([^A-D]+?)(?=\s+[A-D]\s*[\.、\)]|$)/g;
  let m;
  while ((m = rx.exec(line)) !== null) {
    opts.push({ label: m[1].toUpperCase(), text: m[2].trim() });
  }
  return opts;
}

export function parseListeningTranscript(rawText) {
  const clean = rawText.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];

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

  const rawLines = clean.split('\n').map(l => l.trim()).filter(Boolean);
  const sentences = [];
  for (const line of rawLines) {
    if (isChineseLine(line) && sentences.length > 0 && !sentences[sentences.length - 1].zh) {
      sentences[sentences.length - 1].zh = line;
    } else {
      const parts = line.length > 140
        ? line.split(/(?<=[.!?])\s+(?=[A-Z"'])/).filter(Boolean)
        : [line];
      for (const p of parts) {
        sentences.push({ id: `s-${sentences.length + 1}`, start: null, end: null, en: p.trim(), zh: '' });
      }
    }
  }
  return sentences;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}
