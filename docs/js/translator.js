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
  const systemPrompt = `你是中国重点高中英语特级教师（深圳市华文高级中学）。请结合整篇文章的上下文语境，将每一段英文翻译成自然、准确、符合高考英语阅读教学标准的中文（注意处理一词多义、熟词生义与长难句语序，不要生硬直译）。严格返回 JSON 数组，格式为 [{"index":1,"zh":"..."}, ...]，不要输出其他多余说明。`;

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
