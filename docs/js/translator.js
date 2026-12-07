// Authoritative Dual-Mode Translation Engine + Gaokao Secondary Meaning & Complex Sentence Analyzer
// Mode 1: offline  -> 100% offline courseware & local Gaokao knowledge engine
// Mode 2: free_api -> Authoritative MyMemory (Translated.net EU CAT corpus) + Free Dictionary API (Oxford/Wiktionary)
// Mode 3: llm_byok -> Official LLM APIs (DashScope Qwen / DeepSeek / Zhipu GLM / Gemini) for true whole-passage contextual translation

import { GAOKAO_SECONDARY_MEANINGS } from './data.js';

export const TRANSLATION_MODES = {
  offline: {
    id: 'offline',
    name: '全本地离线课件模式',
    badge: '零网络依赖',
    desc: '完全不联网，读取内置/上传的双语课件，并运行本地高考熟词生义与长难句结构分析。'
  },
  free_api: {
    id: 'free_api',
    name: '免费权威在线端口（免 Key）',
    badge: 'MyMemory + 牛津词典 API',
    desc: '接入欧盟官方支持的 MyMemory 权威专业译库与开源牛津/维基英英词典接口，免注册即可翻译新文章，并自动叠加高考熟词生义语境校注。'
  },
  llm_byok: {
    id: 'llm_byok',
    name: '权威大模型深度语境翻译（选配 Key）',
    badge: '通义千问 / DeepSeek / 智谱 / Gemini',
    desc: '通读整篇上下文后按高考英语教学标准输出“信达雅”融合语境翻译与长难句解析。Key 仅存本地浏览器。'
  }
};

export const LLM_PRESETS = {
  qwen: {
    label: '阿里云 · 通义千问 (DashScope)',
    endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    model: 'qwen-plus'
  },
  deepseek: {
    label: 'DeepSeek 官方接口',
    endpoint: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat'
  },
  glm: {
    label: '智谱 AI (GLM-4)',
    endpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    model: 'glm-4-flash'
  }
};

/**
 * Translate a paragraph or whole passage contextually according to the selected mode.
 */
export async function translateParagraphs(paragraphs, settings, onProgress) {
  const mode = settings.translationMode || 'free_api';

  if (mode === 'offline') {
    return paragraphs.map(p => ({
      ...p,
      zh: p.zh || '【离线模式提示】该段暂无内置译文。可点击「编辑译文」手动填入，或在右上角「翻译/设置」中切换至「免费权威在线端口」或「大模型语境翻译」。'
    }));
  }

  if (mode === 'llm_byok') {
    if (!settings.llmApiKey) {
      throw new Error('请先在右上角「翻译/设置」中填入官方 API Key，或切换为「免费权威在线端口」。');
    }
    return await translateWithLLMContext(paragraphs, settings, onProgress);
  }

  // Mode 2: Authoritative free API (MyMemory EU CAT corpus, CORS-friendly)
  const results = [];
  for (let i = 0; i < paragraphs.length; i++) {
    const p = paragraphs[i];
    if (onProgress) onProgress(i + 1, paragraphs.length);
    if (!p.en || !p.en.trim()) {
      results.push(p);
      continue;
    }
    const translated = await translateChunkMyMemory(p.en);
    results.push({ ...p, zh: translated });
  }
  return results;
}

async function translateChunkMyMemory(text) {
  // Split long paragraphs at ~420 char sentence boundaries for high accuracy
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
  const chunks = [];
  let buf = '';
  for (const s of sentences) {
    if ((buf + s).length > 420 && buf) {
      chunks.push(buf.trim());
      buf = s;
    } else {
      buf += s;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());

  const out = [];
  for (const chunk of chunks) {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=en|zh-CN`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`权威翻译接口暂时响应异常 (HTTP ${resp.status})，可切换为离线模式或稍后重试。`);
    const data = await resp.json();
    if (data && data.responseData && data.responseData.translatedText) {
      out.push(data.responseData.translatedText);
    } else {
      out.push(chunk);
    }
  }
  return out.join('');
}

async function translateWithLLMContext(paragraphs, settings, onProgress) {
  const preset = LLM_PRESETS[settings.llmProvider || 'qwen'] || LLM_PRESETS.qwen;
  const endpoint = (settings.llmEndpoint || preset.endpoint).trim();
  const model = (settings.llmModel || preset.model).trim();
  if (onProgress) onProgress(1, 1);

  const numbered = paragraphs.map((p, idx) => `[P${idx + 1}] ${p.en}`).join('\n\n');
  const systemPrompt = `你是中国重点高中英语特级教师。请结合整篇文章的上下文语境，将每一段英文翻译成自然、准确、符合高考英语阅读教学标准的中文（注意处理一词多义、熟词生义与长难句语序，不要生硬直译）。严格返回 JSON 数组，格式为 [{"index":1,"zh":"..."}, ...]，不要输出其他多余说明。`;

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${settings.llmApiKey.trim()}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.25,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: numbered }
      ]
    })
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`大模型翻译接口返回错误 (${resp.status})：${errText.slice(0, 140)}`);
  }

  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content || '';
  const jsonMatch = content.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    throw new Error('大模型返回格式非标准 JSON，请重试或切换模型。');
  }
  const parsed = JSON.parse(jsonMatch[0]);
  return paragraphs.map((p, idx) => {
    const found = parsed.find(x => Number(x.index) === idx + 1);
    return { ...p, zh: found ? found.zh : p.zh };
  });
}

/**
 * Authoritative single-word lookup via Free Dictionary API + local Gaokao Secondary Meaning DB
 */
export async function lookupAuthoritativeWord(rawWord, mode = 'free_api') {
  const clean = rawWord.toLowerCase().replace(/[^a-z'-]/g, '');
  if (!clean) return null;

  const secondary = findSecondaryMeaning(clean);
  const result = {
    word: clean,
    phonetic: '',
    audioUrl: '',
    definitions: [],
    secondaryMeaning: secondary,
    links: {
      cambridge: `https://dictionary.cambridge.org/dictionary/english-chinese-simplified/${encodeURIComponent(clean)}`,
      oxford: `https://www.oxfordlearnersdictionaries.com/definition/english/${encodeURIComponent(clean)}`,
      youdao: `https://dict.youdao.com/result?word=${encodeURIComponent(clean)}&lang=en`
    }
  };

  if (mode === 'offline') {
    return result;
  }

  try {
    const resp = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`);
    if (resp.ok) {
      const json = await resp.json();
      const entry = json[0];
      if (entry) {
        result.phonetic = entry.phonetic || (entry.phonetics?.find(p => p.text)?.text) || '';
        result.audioUrl = (entry.phonetics?.find(p => p.audio)?.audio) || '';
        for (const m of (entry.meanings || []).slice(0, 3)) {
          for (const d of (m.definitions || []).slice(0, 2)) {
            result.definitions.push({
              pos: m.partOfSpeech,
              en: d.definition,
              example: d.example || ''
            });
          }
        }
      }
    }
  } catch {
    // Graceful fallback to local secondary meaning + authoritative links
  }
  return result;
}

/**
 * Scan English text and detect Gaokao high-frequency secondary meanings (熟词生义)
 */
export function findSecondaryMeaningsInText(text) {
  const found = [];
  const seen = new Set();
  const tokens = (text || '').match(/\b[A-Za-z]+\b/g) || [];
  for (const tok of tokens) {
    const match = findSecondaryMeaning(tok);
    if (match && !seen.has(match.word)) {
      seen.add(match.word);
      found.push(match);
    }
  }
  return found;
}

export function findSecondaryMeaning(token) {
  const lower = (token || '').toLowerCase();
  if (!lower) return null;
  for (const item of GAOKAO_SECONDARY_MEANINGS) {
    if (lower === item.word) return item;
    if (item.forms && item.forms.includes(lower)) return item;
  }
  return null;
}

/**
 * Rule-based pedagogical Gaokao Complex Sentence Analyzer (长难句结构拆解)
 * Works 100% offline on ANY uploaded passage!
 */
export function analyzeComplexSentences(paragraphs) {
  const results = [];
  for (const p of paragraphs) {
    if (!p.en) continue;
    const sentences = p.en.match(/[^.!?]+[.!?]/g) || [p.en];
    for (const rawS of sentences) {
      const s = rawS.trim();
      const wordCount = s.split(/\s+/).length;
      if (wordCount < 14) continue; // Focus on real long/complex sentences

      const features = [];
      let annotated = escapeHtml(s);

      // 1. Emphatic structure: It is/was ... that/who
      if (/\bIt\s+(is|was)\b[\s\S]{3,55}\b(that|who)\b/i.test(s)) {
        features.push({ type: '强调句', color: 'purple', tip: 'It is/was + 被强调部分 + that/who' });
      }
      // 2. Attributive clause markers
      if (/\b(which|who|whom|whose|where|when)\b/i.test(s) || /,\s*which\b/i.test(s)) {
        features.push({ type: '定语从句', color: 'blue', tip: '修饰先行词，翻译时可前置作定语或拆分为独立分句' });
        annotated = annotated.replace(/\b(which|who|whom|whose|where|when)\b/gi, '<span class="clause-tag clause-attr">$1</span>');
      }
      // 3. Adverbial clause markers
      if (/\b(although|though|while|whereas|unless|provided|whenever|as\s+long\s+as|even\s+if|even\s+though|so\s+that|in\s+order\s+that)\b/i.test(s)) {
        features.push({ type: '状语从句', color: 'teal', tip: '表达让步/对比/条件/目的，注意逻辑转折与重音落点' });
        annotated = annotated.replace(/\b(although|though|while|whereas|unless|provided|whenever|even\s+if|even\s+though|so\s+that)\b/gi, '<span class="clause-tag clause-adv">$1</span>');
      }
      // 4. Non-finite verb phrases (V-ing / V-ed after comma or at start)
      if (/^(Having|Being|[A-Z][a-z]+ing|[A-Z][a-z]+ed)\b/.test(s) || /,\s*(serving|offering|leading|making|resulting|allowing|combining|featuring|packed|designed|inspired|located|known)\b/i.test(s)) {
        features.push({ type: '非谓语作状语/定语', color: 'amber', tip: 'V-ing 表主动/伴随，V-ed 表被动/完成，紧抓其逻辑主语' });
        annotated = annotated.replace(/(,\s*|\b)(serving|offering|leading|making|resulting|allowing|combining|featuring|packed|designed|inspired|located|known|returning|studying|balancing)\b/gi, '$1<span class="clause-tag clause-nonfinite">$2</span>');
      }
      // 5. Parallelism / contrast structures
      if (/\b(not\s+only|rather\s+than|instead\s+of|as\s+well\s+as|far\s+more\s+than)\b/i.test(s)) {
        features.push({ type: '逻辑对比/递进', color: 'rose', tip: '高考阅读高频设题点，注意比较对象与情感倾向' });
        annotated = annotated.replace(/\b(not\s+only|but\s+also|rather\s+than|instead\s+of|as\s+well\s+as|far\s+more\s+than)\b/gi, '<span class="clause-tag clause-logic">$1</span>');
      }

      if (features.length > 0 || wordCount >= 22) {
        if (features.length === 0) {
          features.push({ type: '高频长句', color: 'blue', tip: '先找谓语动词划出主谓宾主干，再依次理顺介词短语修饰' });
        }
        results.push({
          sentence: s,
          annotated,
          wordCount,
          features,
          paraZh: p.zh || ''
        });
      }
    }
  }
  return results;
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}


// ==================== Blank-Paper Auto Analysis & Evidence Sentence Locator ====================

const STOP_WORDS = new Set([
  'the','a','an','is','are','was','were','be','been','being','have','has','had','do','does','did',
  'will','would','shall','should','can','could','may','might','must','to','of','in','for','on',
  'with','at','by','from','as','into','about','like','through','after','over','between','out',
  'against','during','without','before','under','around','among','and','but','or','nor','so','yet',
  'what','which','who','whom','whose','where','when','why','how','that','this','these','those',
  'it','its','they','them','their','he','him','his','she','her','we','us','our','you','your',
  'according','passage','text','author','writer','following','best','most','probably','mainly',
  'true','false','correct','mentioned','paragraph','para','underlined','word','sentence','means'
]);

function extractTokens(text) {
  return (String(text || '').toLowerCase().match(/[a-z]{3,}|\d+/g) || [])
    .filter(w => !STOP_WORDS.has(w))
    .map(w => w.replace(/(ing|ed|es|s)$/, ''));
}

function splitParagraphSentences(en) {
  const raw = String(en || '').match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  return raw.map(s => s.trim()).filter(s => s.length > 8);
}

/**
 * Smartly analyze a blank (or partially filled) exam section:
 * - In 'llm_byok' mode with API key: generates teacher-grade answers, verbatim evidence quotes,
 *   exam-point tags, detailed analysis, and distractor pitfall breakdowns.
 * - In 'offline' or 'free_api' mode (zero key needed): uses built-in NLP evidence sentence locator,
 *   Gaokao question-type classifier, option-evidence overlap scoring, and grammar rule analyzer.
 */
export async function autoAnalyzeExamSection(sec, settings, onProgress) {
  if (!sec || !sec.paragraphs?.length) {
    throw new Error('当前板块没有可分析的英文原文。');
  }
  const mode = settings?.translationMode || 'free_api';
  if (mode === 'llm_byok' && settings?.llmApiKey) {
    return await analyzeSectionWithLLM(sec, settings, onProgress);
  }
  return analyzeSectionLocally(sec, onProgress);
}

function analyzeSectionLocally(sec, onProgress) {
  if (onProgress) onProgress('正在使用内置本地引擎定位原文证据句并生成解析...');
  const paras = sec.paragraphs || [];
  const qs = sec.questions || [];
  const secType = sec.sectionType || 'reading';

  // Reset old auto-generated highlights while preserving manual ones
  paras.forEach(p => {
    p.highlights = (p.highlights || []).filter(h => h.manual);
  });

  // Build sentence index across all paragraphs
  const allSentences = [];
  paras.forEach((p, pIdx) => {
    splitParagraphSentences(p.en).forEach(sent => {
      allSentences.push({
        para: p,
        paraIndex: pIdx + 1,
        text: sent,
        lower: sent.toLowerCase(),
        tokens: new Set(extractTokens(sent))
      });
    });
  });

  let locatedCount = 0;

  for (const q of qs) {
    if (secType === 'grammar') {
      analyzeGrammarQuestionLocally(q, paras);
      locatedCount++;
      continue;
    }

    if (secType === 'cloze') {
      const targetPara = paras.find(p => new RegExp(`(?:___|[(（\\[])${q.num}(?:___|[])）\\]])`).test(p.en));
      if (targetPara) {
        q.evidenceText = `文中第 ${q.num} 空所在语境句`;
        locatedCount++;
      }
      if (!q.analysis) {
        const optWords = (q.options || []).map(o => `${o.label}. ${o.text}`).join(' / ');
        q.analysis = `【本地语境分析】先通读第 ${q.num} 空所在完整句及前后句情感基调（褒/贬/转折），再比对四个选项（${optWords || 'A-D'}）的词义辨析、固定搭配与上下文原词/同义复现。`;
      }
      if (!q.pitfall) q.pitfall = '注意区分形近词与熟词生义，切忌脱离后文线索只看半句话选词。';
      continue;
    }

    if (secType === 'seven_five') {
      q.evidenceText = `文中第 ${q.num} 空前后衔接句`;
      if (!q.analysis) {
        q.analysis = `【本地逻辑分析】观察第 ${q.num} 空前句尾与后句首的核心名词、代词（it/they/this/such）及逻辑连词（however/instead/therefore），到右侧 A–G 候选池中匹配指代一致且逻辑顺畅的句子。`;
      }
      locatedCount++;
      continue;
    }

    // Reading Comprehension: locate exact best evidence sentence!
    const stem = q.stem || '';
    const stemLower = stem.toLowerCase();
    const stemTokens = extractTokens(stem);
    const quotedMatch = stem.match(/["“'‘]([A-Za-z\s'-]{2,30})["”'’]/);
    const quotedPhrase = quotedMatch ? quotedMatch[1].trim().toLowerCase() : '';

    // Check explicit paragraph reference (e.g., "Paragraph 2", "Para. 3", "last paragraph", "first paragraph")
    let targetParaNum = null;
    const pNumMatch = stemLower.match(/(?:paragraph|para\.?)\s*(\d+)/);
    if (pNumMatch) targetParaNum = Number(pNumMatch[1]);
    else if (/\bfirst\s+paragraph\b/.test(stemLower)) targetParaNum = 1;
    else if (/\bsecond\s+paragraph\b/.test(stemLower)) targetParaNum = 2;
    else if (/\bthird\s+paragraph\b/.test(stemLower)) targetParaNum = 3;
    else if (/\blast\s+paragraph\b/.test(stemLower)) targetParaNum = paras.length;

    // Classify Gaokao question type
    const qType = classifyReadingQuestionType(stemLower);
    q.tags = [qType.tag, ...(targetParaNum ? [`定位第 ${targetParaNum} 段`] : [])];
    if (!q.difficulty) q.difficulty = qType.diff;

    // Collect option tokens (prefer known answer if already set, else all options)
    const activeOpt = q.answer ? (q.options || []).find(o => o.label === q.answer) : null;
    const optTokens = activeOpt
      ? extractTokens(activeOpt.text)
      : (q.options || []).flatMap(o => extractTokens(o.text));

    // Score each sentence in the passage
    let best = null;
    let bestScore = -1;
    let matchedWords = [];

    for (const s of allSentences) {
      let score = 0;
      const hits = [];

      if (targetParaNum && s.paraIndex === targetParaNum) score += 8;
      if (quotedPhrase && s.lower.includes(quotedPhrase)) {
        score += 18;
        hits.push(quotedPhrase);
      }

      for (const tok of stemTokens) {
        if (s.tokens.has(tok) || s.lower.includes(tok)) {
          score += 3.5;
          if (!hits.includes(tok)) hits.push(tok);
        }
      }
      for (const tok of optTokens) {
        if (s.tokens.has(tok)) {
          score += activeOpt ? 2.5 : 0.9;
          if (!hits.includes(tok)) hits.push(tok);
        }
      }

      // Main idea questions bias slightly toward first/last paragraph topic sentences
      if (qType.id === 'main_idea' && (s.paraIndex === 1 || s.paraIndex === paras.length)) {
        score += 2.5;
      }

      if (score > bestScore) {
        bestScore = score;
        best = s;
        matchedWords = hits.slice(0, 6);
      }
    }

    if (best) {
      q.evidenceText = best.text;
      // Add highlight if not already manually bound for this question
      const hasManual = best.para.highlights.some(h => h.qId === q.id);
      if (!hasManual) {
        best.para.highlights.push({ text: best.text, qId: q.id, manual: false });
      }
      locatedCount++;

      // If blank paper has NO answer yet, rank options against evidence sentence & paragraph as a helpful reference
      let suggestedNote = '';
      if (!q.answer && q.options && q.options.length) {
        const paraTokens = new Set(extractTokens(best.para.en));
        let topOpt = null;
        let topOptScore = -1;
        for (const opt of q.options) {
          const toks = extractTokens(opt.text);
          let sc = 0;
          for (const t of toks) {
            if (best.tokens.has(t)) sc += 3;
            else if (paraTokens.has(t)) sc += 1;
          }
          if (sc > topOptScore) { topOptScore = sc; topOpt = opt; }
        }
        if (topOpt && topOptScore > 0) {
          q.answer = topOpt.label;
          suggestedNote = `（本地关键词重合度优先推荐 ${topOpt.label} 项，老师可直接点击任意选项修正）`;
        }
      }

      const kwStr = matchedWords.length ? `核心匹配词：${matchedWords.join(' / ')}。` : '';
      q.analysis = `【${qType.tag} · 第 ${best.paraIndex} 段定位】${kwStr}${qType.strategy}${suggestedNote}`;
      if (!q.pitfall) q.pitfall = qType.pitfall;
    }
  }

  return {
    locatedCount,
    engine: '内置本地智能定位引擎（如需全自动特级教师深度逐项解析，可在右上角「🌐 设置」选配大模型 Key）'
  };
}

function classifyReadingQuestionType(stemLower) {
  if (/main idea|best title|mainly about|mainly talk|purpose of the|what is the passage/.test(stemLower)) {
    return {
      id: 'main_idea',
      tag: '主旨大意 / 标题归纳',
      diff: '中',
      strategy: '解题紧抓首段引出主题与末段总结升华句，排除“以偏概全”的局部细节选项。',
      pitfall: '高频干扰：以偏概全（只概括了某一段细节）或范围过大（无中生有）。'
    };
  }
  if (/underlined|probably mean|closest in meaning|refer to/.test(stemLower)) {
    return {
      id: 'vocab_guess',
      tag: '词义猜测 / 指代理解',
      diff: '中',
      strategy: '锁定目标词所在句及前后句的同义解释、定语从句、举例或转折逻辑（but/however）反推语境义。',
      pitfall: '切忌望文生义或只按常见初中学过的词义盲选，务必代入语境验证逻辑是否通顺。'
    };
  }
  if (/infer|imply|conclude|learn from|attitude|tone|describe/.test(stemLower)) {
    return {
      id: 'inference',
      tag: '推理判断 / 观点态度',
      diff: '难',
      strategy: '基于定位句中的事实与情感倾向词进行合理同义转述，答案往往是原文信息的概括升华而非照搬字面。',
      pitfall: '警惕“过度推断”和“原文照抄但偷换条件”的强干扰项。'
    };
  }
  return {
    id: 'detail',
    tag: '细节理解 · 原文定位',
    diff: '易',
    strategy: '已自动标黄题干核心词对应的原文证据句，讲评时引导学生比对定位句与正确选项的同义替换表达。',
    pitfall: '典型设陷：张冠李戴（把甲的特征安在乙头上）、正反颠倒（忽略否定词/except）或无中生有。'
  };
}

function analyzeGrammarQuestionLocally(q, paras) {
  const num = q.num;
  const rx = new RegExp(`([^.!?]{0,60})(?:___|[(（\\[])${num}(?:___|[])）\\]])([^.!?]{0,60})`);
  let before = '';
  let after = '';
  let contextSentence = '';
  for (const p of paras) {
    const m = p.en.match(rx);
    if (m) {
      before = m[1].trim();
      after = m[2].trim();
      contextSentence = (m[0] || '').trim();
      break;
    }
  }
  q.evidenceText = contextSentence || `文中第 ${num} 空语境`;

  if (q.hasHint) {
    const hint = (q.hint || '').toLowerCase();
    let guess = '';
    let rule = '有提示词题：先判句子是否缺谓语（时态/语态/主谓一致），不缺则考虑非谓语（doing/done/to do）或词性转换。';
    if (/\b(by|in|on|of|for|without|after|before|from|at)\s*$/i.test(before)) {
      rule = '介词后紧跟动词提示词，通常填动名词 V-ing 形式作介词宾语。';
      guess = hint.endsWith('e') && !hint.endsWith('ee') ? hint.slice(0, -1) + 'ing' : hint + 'ing';
    } else if (/\bto\s*$/i.test(before)) {
      rule = '不定式符号 to 后接动词原形，或介词 to 后接 V-ing/名词，结合固定搭配判断。';
    } else if (/\b(a|an|the|my|his|her|their|our|its)\s*$/i.test(before)) {
      rule = '冠词/物主代词后常需将提示词转换为名词或形容词修饰后续名词。';
    } else if (/\b(very|more|most|quite|extremely|so)\s*$/i.test(before)) {
      rule = '程度副词或比较级标志词后，常考查形容词/副词原级、比较级或最高级。';
    }
    if (!q.answer && guess) q.answer = guess;
    q.analysis = `【有提示词 · (${q.hint})】${rule}`;
  } else {
    let rule = '无提示词题：仅填 1 个虚词（冠词 a/an/the、介词、并列连词、代词或从句引导词 that/which/who/where/when）。';
    if (/,\s*$/.test(before)) {
      rule = '逗号后引导非限制性定语从句指代前文或事物时，高频填 which（指人填 who/whose）。';
      if (!q.answer) q.answer = 'which';
    } else if (/^\s*(is|are|was|were|has|have|had|helps?|makes?|shows?|means?)\b/i.test(after)) {
      rule = '空后直接接谓语动词且前有先行词，优先考虑关系代词 which / that / who 在定语从句中作主语。';
    }
    q.analysis = `【无提示词 · 纯空格】${rule}`;
  }
}

async function analyzeSectionWithLLM(sec, settings, onProgress) {
  const preset = LLM_PRESETS[settings.llmProvider || 'qwen'] || LLM_PRESETS.qwen;
  const endpoint = (settings.llmEndpoint || preset.endpoint).trim();
  const model = (settings.llmModel || preset.model).trim();
  if (onProgress) onProgress(`正在调用 ${model} 深度生成空白卷标准答案、解析与原文出处...`);

  const passageText = (sec.paragraphs || []).map((p, i) => `[P${i + 1}] ${p.en}`).join('\n\n');
  const qPayload = (sec.questions || []).map(q => ({
    num: q.num,
    stem: q.stem,
    hint: q.hint || '',
    options: q.options || []
  }));

  const systemPrompt = `你是中国重点高中英语特级教师。请根据给出的英文文章和试题（可能是完全空白无答案的试卷），为每一道题生成精准权威的高考讲评数据。
严格返回 JSON 数组，每项格式如下（不要输出多余解释）：
[
  {
    "num": 1,
    "answer": "C",
    "evidenceText": "必须逐字复制自英文原文的完整证据句（用于系统自动高亮定位原文）",
    "tags": ["细节理解 · 同义转述", "核心同义替换"],
    "difficulty": "易",
    "analysis": "清晰的解题思路与依据分析",
    "pitfall": "拆解错误选项的设陷类型（张冠李戴/偷换概念/无中生有/拼凑干扰等）"
  }
]`;

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${settings.llmApiKey.trim()}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `【英文原文】\n${passageText}\n\n【试题列表】\n${JSON.stringify(qPayload, null, 2)}` }
      ]
    })
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`大模型解析接口错误 (${resp.status})：${errText.slice(0, 140)}`);
  }

  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content || '';
  const jsonMatch = content.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error('大模型返回格式非标准 JSON，请重试。');
  const items = JSON.parse(jsonMatch[0]);

  // Clear old auto highlights and apply verbatim evidence quotes!
  (sec.paragraphs || []).forEach(p => {
    p.highlights = (p.highlights || []).filter(h => h.manual);
  });

  let locatedCount = 0;
  for (const q of (sec.questions || [])) {
    const res = items.find(x => Number(x.num) === Number(q.num));
    if (!res) continue;
    if (res.answer) q.answer = String(res.answer).trim();
    if (res.tags && Array.isArray(res.tags)) q.tags = res.tags;
    if (res.difficulty) q.difficulty = res.difficulty;
    if (res.analysis) q.analysis = res.analysis;
    if (res.pitfall) q.pitfall = res.pitfall;
    if (res.evidenceText) {
      q.evidenceText = res.evidenceText.trim();
      const hitPara = (sec.paragraphs || []).find(p => p.en.includes(q.evidenceText));
      if (hitPara) {
        hitPara.highlights.push({ text: q.evidenceText, qId: q.id, manual: false });
        locatedCount++;
      }
    }
  }
  return { locatedCount, engine: `${model} 大模型深度解析引擎` };
}
