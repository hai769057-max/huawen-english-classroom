// Module 1: 早读 · 配图背单词 (Morning Reading & Visual Mnemonic Trainer)
// Faithful to Screenshot 1 with 5 teaching modes, live speech parameters,
// bespoke visual mnemonic cards, custom image upload, and dual textbook packs.

import { getMnemonicVisual, compressImageFile } from './mnemonics.js';
import { parseDocxFile } from './docx-parser.js';

export class VocabModule {
  constructor(rootEl, state, onSave) {
    this.root = rootEl;
    this.state = state;
    this.onSave = onSave;

    this.mode = 'read'; // 'read' | 'listen_write' | 'zh_dictate' | 'sheet' | 'manage'
    this.unitIdx = 0;
    this.wordIdx = 0;
    this.revealed = false;
    this.isPlaying = false;
    this.loopUnit = false;
    this.playToken = 0;
    this.timerId = null;

    this.cfg = Object.assign({
      wordRepeats: 2,
      wordGapSec: 1.0,
      sentenceRepeats: 1,
      afterSentenceSec: 1.5,
      volume: 1.0,
      slowMode: false,
      enFontSize: 88,
      zhFontSize: 32
    }, state.vocabConfig || {});
  }

  get currentUnit() {
    return this.state.vocabUnits[this.unitIdx] || this.state.vocabUnits[0];
  }

  get currentWord() {
    const words = this.currentUnit?.words || [];
    if (this.wordIdx >= words.length) this.wordIdx = 0;
    return words[this.wordIdx] || null;
  }

  render() {
    const unit = this.currentUnit;
    const word = this.currentWord;

    if (!unit) {
      this.root.innerHTML = `
        <div class="vocab-shell">
          <div class="vocab-header">
            <div class="vocab-title-group">
              <h2 class="vocab-brand">🌅 英语早读自动化神器 · 配图助记词库</h2>
              <p class="vocab-book-meta">${escapeHtml(this.state.schoolName)} · 已清空示例教材，直接导入你的真实单元词表即可开读</p>
            </div>
          </div>
          <div class="empty-hub">
            <div class="empty-hub-icon">📚</div>
            <h3>暂未导入早读词库，请上传或粘贴你的单词表</h3>
            <p class="muted">支持直接上传 <code>.docx</code> / <code>.txt</code> / <code>.csv</code> 词表，或在下方按行粘贴（每行一词，支持 <code>|</code> 或 <code>Tab</code> 分隔：<code>单词 | 音标 | 词性 | 中文释义 | 例句 | 例句翻译 | 助记口诀</code>，只写“单词 | 中文”也能立即使用）。</p>
            <div class="empty-vocab-box">
              <label class="file-pick-box">
                <input type="file" id="vocab-file-import" accept=".docx,.txt,.csv" hidden />
                <strong>📁 上传本地 Word (.docx) / 文本 (.txt) / CSV 词表</strong>
                <span>读取后自动填入下方预览框，确认即可生成早读课件</span>
              </label>
              <input type="text" id="new-unit-name" class="input-field" placeholder="单元名称，例如：高二英语 Unit 2 重点词汇" style="margin-bottom:10px" />
              <textarea id="bulk-words-input" class="textarea-field" rows="6" placeholder="直接粘贴词表，例如：&#10;integrity | /ɪnˈteɡrəti/ | n. | 正直诚实 | She showed great integrity. | 她展现出极大的正直。&#10;mature | /məˈtʃʊə(r)/ | adj. | 成熟的"></textarea>
              <div class="manage-btn-row" style="justify-content:center">
                <button class="btn-emerald btn-lg" id="btn-import-unit">✨ 生成早读词库并开始</button>
              </div>
            </div>
          </div>
        </div>
      `;
      this.bindEmptyVocabEvents();
      return;
    }

    const total = unit.words.length;
    const pct = total ? Math.round(((this.wordIdx + 1) / total) * 100) : 0;

    this.root.innerHTML = `
      <div class="vocab-shell">
        <!-- Sub-header matching Screenshot 1 -->
        <div class="vocab-header">
          <div class="vocab-title-group">
            <h2 class="vocab-brand">英语早读自动化神器 · 一个课件，搞定整个早读</h2>
            <p class="vocab-book-meta">${escapeHtml(unit.book)}</p>
          </div>
          <div class="vocab-header-right">
            <select id="vocab-unit-select" class="unit-pill-select" aria-label="切换教材单元">
              ${this.state.vocabUnits.map((u, idx) => `
                <option value="${idx}" ${idx === this.unitIdx ? 'selected' : ''}>[${escapeHtml(u.publisher)}] ${escapeHtml(u.unitTag)}</option>
              `).join('')}
            </select>
            <div class="vocab-progress-wrap">
              <span class="vocab-progress-text">${this.wordIdx + 1} / ${total}</span>
              <div class="vocab-progress-bar"><div class="vocab-progress-fill" style="width:${pct}%"></div></div>
            </div>
            <div class="shortcut-hint">空格 暂停/继续 · ← → 切换 · F 全屏</div>
          </div>
        </div>

        <!-- 5 Mode Tabs -->
        <div class="vocab-mode-tabs" role="tablist">
          ${this.renderModeTab('read', '1', '单词 + 例句跟读')}
          ${this.renderModeTab('listen_write', '2', '听音写单词')}
          ${this.renderModeTab('zh_dictate', '3', '看中文听写')}
          ${this.renderModeTab('sheet', '4', '一页列出（校对）')}
          ${this.renderModeTab('manage', '5', '换词 / 词库')}
        </div>

        <!-- Main Body -->
        ${this.mode === 'sheet' ? this.renderSheetView(unit) :
          this.mode === 'manage' ? this.renderManageView(unit) :
          this.renderStageView(unit, word)}
      </div>
    `;

    this.bindEvents();
  }

  renderModeTab(id, num, label) {
    const active = this.mode === id ? 'active' : '';
    return `<button class="vocab-mode-tab ${active}" data-vmode="${id}" role="tab">
      <span class="mode-num">${num}</span><span>${label}</span>
    </button>`;
  }

  renderStageView(unit, w) {
    if (!w) {
      return `<div class="empty-card">当前单元暂无单词，请切换到「5 换词 / 词库」添加词汇。</div>`;
    }
    const hideWord = (this.mode === 'listen_write' || this.mode === 'zh_dictate') && !this.revealed;
    const hideMeaning = (this.mode === 'listen_write') && !this.revealed;
    const hideSentenceWord = hideWord;
    const maskedSentence = hideSentenceWord
      ? w.sentence.replace(new RegExp(escapeRegex(w.word), 'ig'), '________')
      : highlightWordInSentence(w.sentence, w.word);

    return `
      <div class="vocab-stage-grid">
        <!-- Left Main Stage -->
        <div class="vocab-main-col">
          <div class="vocab-word-card">
            ${hideWord
              ? `<div class="vocab-masked-word" style="font-size:${Math.max(42, this.cfg.enFontSize - 24)}px">
                   ${this.mode === 'listen_write' ? '🔊 请听发音拼写单词' : '✍️ 请根据中文默写单词'}
                 </div>
                 <button class="btn-reveal" id="btn-reveal-word">👁 点击揭晓拼写与音标</button>`
              : `<div class="vocab-big-word" style="font-size:${this.cfg.enFontSize}px">${escapeHtml(w.word)}</div>
                 <div class="vocab-ipa">${escapeHtml(w.ipa || '')}</div>`
            }

            ${hideMeaning
              ? `<div class="vocab-meaning-masked">（释义已隐藏 · 揭晓后显示）</div>`
              : `<div class="vocab-meaning" style="font-size:${this.cfg.zhFontSize}px">${escapeHtml(w.meaning)}</div>`
            }
            <div class="vocab-meta-line">${escapeHtml(w.pos || '')} · ${escapeHtml(unit.unitTag)} · ${escapeHtml(w.page || '自编词条')}</div>
          </div>

          <div class="vocab-sentence-card">
            <div class="vocab-sentence-en">${maskedSentence}</div>
            <div class="vocab-sentence-zh">${escapeHtml(w.sentenceZh || '')}</div>
            <div class="vocab-sentence-badge">语境例句 · ${escapeHtml(w.page || unit.publisher)}</div>
          </div>

          <!-- Controls Bar matching Screenshot 1 -->
          <div class="vocab-controls-card">
            <div class="vocab-controls-left">
              <button class="btn-emerald" id="btn-vocab-start">${this.isPlaying ? '🔊 正在早读...' : '▶ 开始早读'}</button>
              <button class="btn-outline" id="btn-vocab-pause">⏸ 暂停</button>
              <button class="btn-outline" id="btn-vocab-prev">← 上一个</button>
              <button class="btn-outline" id="btn-vocab-next">下一个 →</button>
              <button class="btn-outline" id="btn-vocab-replay">↻ 重播</button>
              <button class="btn-outline ${this.loopUnit ? 'btn-toggle-on' : ''}" id="btn-vocab-loop">🔁 循环整单元</button>
            </div>
            <div class="vocab-controls-status">
              <span id="vocab-status-text">${this.isPlaying ? '朗读中' : '就绪'}</span>
              <span class="sound-pill">🔊 声音已开启</span>
            </div>
          </div>
        </div>

        <!-- Right Sidebar: 配图助记 + 朗读设置 -->
        <aside class="vocab-side-col">
          <div class="vocab-side-card mnemonic-card">
            <div class="side-card-head">
              <span class="side-card-title">🖼️ 配图助记</span>
              <label class="tiny-upload-btn" title="为当前单词上传自定义助记图片">
                换图
                <input type="file" id="vocab-img-upload" accept="image/*" hidden />
              </label>
            </div>
            <div class="mnemonic-visual-box">
              ${getMnemonicVisual(w)}
            </div>
            <div class="mnemonic-tip-box">
              <strong>词根 / 场景助记：</strong>${escapeHtml(w.mnemonic || '可点击「换图」上传图片，或在「换词/词库」补充助记口诀')}
            </div>
          </div>

          <div class="vocab-side-card settings-card">
            <div class="side-card-head">
              <span class="side-card-title">朗读设置（即时生效）</span>
            </div>
            <div class="setting-row">
              <label>单词遍数</label>
              <input type="number" min="1" max="5" step="1" id="cfg-wordRepeats" value="${this.cfg.wordRepeats}" />
            </div>
            <div class="setting-row">
              <label>遍间隔（秒）</label>
              <input type="number" min="0.3" max="5" step="0.2" id="cfg-wordGapSec" value="${this.cfg.wordGapSec}" />
            </div>
            <div class="setting-row">
              <label>例句遍数</label>
              <input type="number" min="0" max="3" step="1" id="cfg-sentenceRepeats" value="${this.cfg.sentenceRepeats}" />
            </div>
            <div class="setting-row">
              <label>句后停（秒）</label>
              <input type="number" min="0.5" max="8" step="0.5" id="cfg-afterSentenceSec" value="${this.cfg.afterSentenceSec}" />
            </div>
            <div class="setting-row">
              <label>音量</label>
              <input type="range" min="0.1" max="1" step="0.1" id="cfg-volume" value="${this.cfg.volume}" />
            </div>
            <div class="setting-row">
              <label>慢速范读</label>
              <label class="checkbox-inline"><input type="checkbox" id="cfg-slowMode" ${this.cfg.slowMode ? 'checked' : ''} /> 0.7×</label>
            </div>
            <div class="setting-row">
              <label>英文字号</label>
              <input type="number" min="48" max="140" step="4" id="cfg-enFontSize" value="${this.cfg.enFontSize}" />
            </div>
            <div class="setting-row">
              <label>中文字号</label>
              <input type="number" min="20" max="60" step="2" id="cfg-zhFontSize" value="${this.cfg.zhFontSize}" />
            </div>
          </div>
        </aside>
      </div>
    `;
  }

  renderSheetView(unit) {
    return `
      <div class="sheet-card">
        <div class="sheet-head">
          <div>
            <h3>${escapeHtml(unit.unitTag)} · 一页全览校对单（共 ${unit.words.length} 词）</h3>
            <p class="muted">点击任意词条可单独发音，也可直接打印发放作为早读听写校对单</p>
          </div>
          <div class="sheet-actions">
            <button class="btn-outline" id="btn-sheet-hide-en">切换遮挡英文（自测）</button>
            <button class="btn-emerald" onclick="window.print()">🖨 打印 / 导出 PDF</button>
          </div>
        </div>
        <div class="sheet-grid" id="vocab-sheet-grid">
          ${unit.words.map((w, i) => `
            <div class="sheet-item" data-speak-idx="${i}">
              <span class="sheet-num">${i + 1}</span>
              <div class="sheet-main">
                <div class="sheet-en-row">
                  <strong class="sheet-en">${escapeHtml(w.word)}</strong>
                  <span class="sheet-ipa">${escapeHtml(w.ipa || '')}</span>
                  <span class="sheet-pos">${escapeHtml(w.pos || '')}</span>
                </div>
                <div class="sheet-zh">${escapeHtml(w.meaning)}</div>
                <div class="sheet-tip">${escapeHtml(w.mnemonic || '')}</div>
              </div>
              <button class="sheet-play-btn" data-speak-idx="${i}" title="朗读此词">🔊</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderManageView(unit) {
    return `
      <div class="manage-grid">
        <div class="manage-card">
          <h3>➕ 快速批量导入自编词库</h3>
          <p class="muted">每行一个词，支持用 <code>|</code> 分隔：<code>单词 | 音标 | 词性 | 中文释义 | 例句 | 例句翻译 | 助记口诀</code>（后几项可省略）</p>
          <input type="text" id="new-unit-name" class="input-field" placeholder="新单元标题，例如：高二第十五周拓展词汇" />
          <textarea id="bulk-words-input" class="textarea-field" rows="8" placeholder="resilience | /rɪˈzɪliəns/ | n. | 韧性，恢复力 | True resilience shines in difficult moments. | 真正的韧性在艰难时刻闪耀。 | re(回)+sil(跳)→跌倒弹起→韧性&#10;cherish | /ˈtʃerɪʃ/ | v. | 珍惜，珍爱 | Cherish every morning reading session. | 珍惜每一次早读时光。 | 谐音“拆瑞士手表要珍惜”"></textarea>
          <div class="manage-btn-row">
            <button class="btn-emerald" id="btn-import-unit">生成新单元并开始早读</button>
            <button class="btn-outline" id="btn-append-unit">追加到当前单元</button>
          </div>
        </div>

        <div class="manage-card">
          <h3>📋 当前单元词汇列表（${unit.words.length} 词）</h3>
          <p class="muted">可单独删除词条或为指定词条上传助记图片</p>
          <div class="manage-word-list">
            ${unit.words.map((w, idx) => `
              <div class="manage-word-row">
                <span class="mw-idx">${idx + 1}.</span>
                <strong class="mw-word">${escapeHtml(w.word)}</strong>
                <span class="mw-zh">${escapeHtml(w.meaning)}</span>
                <div class="mw-ops">
                  <button class="tiny-btn" data-jump-word="${idx}">定位</button>
                  <button class="tiny-btn tiny-danger" data-del-word="${idx}">删</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  bindEmptyVocabEvents() {
    this.root.querySelector('#vocab-file-import')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const text = f.name.toLowerCase().endsWith('.docx') ? (await parseDocxFile(f)).rawText : await f.text();
        this.root.querySelector('#bulk-words-input').value = text;
        const nameInp = this.root.querySelector('#new-unit-name');
        if (nameInp && !nameInp.value) nameInp.value = f.name.replace(/\.[^.]+$/, '');
      } catch (err) {
        alert('词表读取失败：' + err.message);
      }
    });
    this.root.querySelector('#btn-import-unit')?.addEventListener('click', () => this.importBulkWords(true));
  }

  bindEvents() {
    const unitSel = this.root.querySelector('#vocab-unit-select');
    if (unitSel) {
      unitSel.addEventListener('change', (e) => {
        this.stopReading();
        this.unitIdx = Number(e.target.value);
        this.wordIdx = 0;
        this.revealed = false;
        this.render();
      });
    }

    this.root.querySelectorAll('[data-vmode]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.stopReading();
        this.mode = btn.dataset.vmode;
        this.revealed = false;
        this.render();
      });
    });

    const revealBtn = this.root.querySelector('#btn-reveal-word');
    if (revealBtn) {
      revealBtn.addEventListener('click', () => {
        this.revealed = true;
        this.render();
      });
    }

    const startBtn = this.root.querySelector('#btn-vocab-start');
    if (startBtn) startBtn.addEventListener('click', () => this.startReading());

    const pauseBtn = this.root.querySelector('#btn-vocab-pause');
    if (pauseBtn) pauseBtn.addEventListener('click', () => this.stopReading());

    const prevBtn = this.root.querySelector('#btn-vocab-prev');
    if (prevBtn) prevBtn.addEventListener('click', () => this.stepWord(-1));

    const nextBtn = this.root.querySelector('#btn-vocab-next');
    if (nextBtn) nextBtn.addEventListener('click', () => this.stepWord(1));

    const replayBtn = this.root.querySelector('#btn-vocab-replay');
    if (replayBtn) replayBtn.addEventListener('click', () => this.speakCurrentOnce());

    const loopBtn = this.root.querySelector('#btn-vocab-loop');
    if (loopBtn) {
      loopBtn.addEventListener('click', () => {
        this.loopUnit = !this.loopUnit;
        this.render();
      });
    }

    // Custom mnemonic image upload
    const imgInput = this.root.querySelector('#vocab-img-upload');
    if (imgInput) {
      imgInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file || !this.currentWord) return;
        try {
          const dataUrl = await compressImageFile(file, 460);
          this.currentWord.customImage = dataUrl;
          this.onSave();
          this.render();
        } catch (err) {
          alert('图片读取失败：' + err.message);
        }
      });
    }

    // Real-time settings bindings
    const bindCfg = (id, key, parseFn) => {
      const el = this.root.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('input', () => {
        this.cfg[key] = parseFn(el);
        this.state.vocabConfig = this.cfg;
        this.onSave();
        if (key === 'enFontSize' || key === 'zhFontSize') {
          const bigW = this.root.querySelector('.vocab-big-word');
          const bigM = this.root.querySelector('.vocab-meaning');
          if (bigW) bigW.style.fontSize = this.cfg.enFontSize + 'px';
          if (bigM) bigM.style.fontSize = this.cfg.zhFontSize + 'px';
        }
      });
    };
    bindCfg('cfg-wordRepeats', 'wordRepeats', el => Math.max(1, Number(el.value) || 1));
    bindCfg('cfg-wordGapSec', 'wordGapSec', el => Math.max(0.2, Number(el.value) || 1));
    bindCfg('cfg-sentenceRepeats', 'sentenceRepeats', el => Math.max(0, Number(el.value) || 0));
    bindCfg('cfg-afterSentenceSec', 'afterSentenceSec', el => Math.max(0.3, Number(el.value) || 1.5));
    bindCfg('cfg-volume', 'volume', el => Number(el.value));
    bindCfg('cfg-slowMode', 'slowMode', el => el.checked);
    bindCfg('cfg-enFontSize', 'enFontSize', el => Number(el.value) || 88);
    bindCfg('cfg-zhFontSize', 'zhFontSize', el => Number(el.value) || 32);

    // Sheet view bindings
    const hideEnBtn = this.root.querySelector('#btn-sheet-hide-en');
    if (hideEnBtn) {
      hideEnBtn.addEventListener('click', () => {
        const grid = this.root.querySelector('#vocab-sheet-grid');
        grid.classList.toggle('mask-en');
      });
    }
    this.root.querySelectorAll('[data-speak-idx]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(el.dataset.speakIdx);
        const w = this.currentUnit?.words[idx];
        if (w) this.speakText(w.word);
      });
    });

    // Manage view bindings
    const importBtn = this.root.querySelector('#btn-import-unit');
    if (importBtn) {
      importBtn.addEventListener('click', () => this.importBulkWords(true));
    }
    const appendBtn = this.root.querySelector('#btn-append-unit');
    if (appendBtn) {
      appendBtn.addEventListener('click', () => this.importBulkWords(false));
    }
    this.root.querySelectorAll('[data-jump-word]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.wordIdx = Number(btn.dataset.jumpWord);
        this.mode = 'read';
        this.render();
      });
    });
    this.root.querySelectorAll('[data-del-word]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.delWord);
        this.currentUnit.words.splice(idx, 1);
        this.onSave();
        this.render();
      });
    });
  }

  importBulkWords(asNewUnit) {
    const raw = (this.root.querySelector('#bulk-words-input')?.value || '').trim();
    if (!raw) return alert('请先粘贴或输入词条内容');
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    const parsed = lines.map(line => {
      const parts = line.includes('|') || line.includes('｜') || line.includes('\t')
        ? line.split(/\s*[\|｜\t]\s*/)
        : line.split(/\s{2,}|,|，/);
      return {
        word: (parts[0] || '').trim(),
        ipa: parts.length >= 4 ? (parts[1] || '').trim() : '',
        pos: parts.length >= 4 ? (parts[2] || '').trim() : '',
        meaning: parts.length >= 4 ? (parts[3] || '').trim() : (parts[1] || '（待补充释义）').trim(),
        sentence: parts[4] ? parts[4].trim() : `Please master the contextual usage of "${(parts[0] || '').trim()}".`,
        sentenceZh: parts[5] ? parts[5].trim() : '',
        mnemonic: parts[6] ? parts[6].trim() : '',
        page: '教师导入'
      };
    }).filter(x => x.word);

    if (!parsed.length) return alert('未识别到有效词条');

    if (asNewUnit) {
      const unitTitle = (this.root.querySelector('#new-unit-name')?.value || '').trim() || `自编词库 ${this.state.vocabUnits.length + 1}`;
      this.state.vocabUnits.push({
        id: 'custom-unit-' + Date.now(),
        publisher: '教师自编',
        book: `${this.state.schoolName} · 教师自编早读词库`,
        unitTag: unitTitle,
        words: parsed
      });
      this.unitIdx = this.state.vocabUnits.length - 1;
      this.wordIdx = 0;
    } else {
      this.currentUnit.words.push(...parsed);
    }
    this.onSave();
    this.mode = 'read';
    this.render();
  }

  stepWord(delta) {
    const len = this.currentUnit?.words.length || 1;
    const wasPlaying = this.isPlaying;
    this.stopReading();
    this.wordIdx = (this.wordIdx + delta + len) % len;
    this.revealed = false;
    this.render();
    if (wasPlaying) this.startReading();
    else this.speakCurrentOnce();
  }

  startReading() {
    this.stopReading();
    this.isPlaying = true;
    const myToken = ++this.playToken;
    this.updatePlayUI();
    this.runAutoLoop(myToken);
  }

  stopReading() {
    this.isPlaying = false;
    this.playToken++;
    if (this.timerId) clearTimeout(this.timerId);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.updatePlayUI();
  }

  togglePlayPause() {
    if (this.isPlaying) this.stopReading();
    else this.startReading();
  }

  updatePlayUI() {
    const startBtn = this.root.querySelector('#btn-vocab-start');
    const st = this.root.querySelector('#vocab-status-text');
    if (startBtn) startBtn.textContent = this.isPlaying ? '🔊 正在早读...' : '▶ 开始早读';
    if (st) st.textContent = this.isPlaying ? '早读自动朗读中' : '就绪';
  }

  async runAutoLoop(token) {
    while (token === this.playToken && this.isPlaying) {
      const w = this.currentWord;
      if (!w) break;

      // Repeat word N times
      for (let i = 0; i < this.cfg.wordRepeats; i++) {
        if (token !== this.playToken) return;
        await this.speakTextAsync(w.word, token);
        if (token !== this.playToken) return;
        await this.waitMs(this.cfg.wordGapSec * 1000, token);
      }

      // Repeat sentence M times (only in read mode, or after reveal)
      if (this.mode === 'read' && w.sentence && this.cfg.sentenceRepeats > 0) {
        for (let j = 0; j < this.cfg.sentenceRepeats; j++) {
          if (token !== this.playToken) return;
          await this.speakTextAsync(w.sentence, token);
          if (token !== this.playToken) return;
          await this.waitMs(this.cfg.afterSentenceSec * 1000, token);
        }
      } else {
        await this.waitMs(this.cfg.afterSentenceSec * 1000, token);
      }

      if (token !== this.playToken) return;
      const total = this.currentUnit.words.length;
      if (this.wordIdx + 1 < total) {
        this.wordIdx++;
        this.revealed = false;
        this.render();
      } else if (this.loopUnit) {
        this.wordIdx = 0;
        this.revealed = false;
        this.render();
      } else {
        this.stopReading();
        break;
      }
    }
  }

  speakCurrentOnce() {
    const w = this.currentWord;
    if (!w) return;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.speakText(w.word);
  }

  speakText(text) {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.volume = this.cfg.volume;
    u.rate = this.cfg.slowMode ? 0.7 : 0.96;
    window.speechSynthesis.speak(u);
  }

  speakTextAsync(text, token) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window) || token !== this.playToken) {
        resolve();
        return;
      }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.volume = this.cfg.volume;
      u.rate = this.cfg.slowMode ? 0.7 : 0.96;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    });
  }

  waitMs(ms, token) {
    return new Promise((resolve) => {
      this.timerId = setTimeout(() => {
        resolve(token === this.playToken);
      }, Math.max(100, ms));
    });
  }

  handleKey(e) {
    if (this.mode === 'manage') return;
    if (e.code === 'Space') {
      e.preventDefault();
      this.togglePlayPause();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      this.stepWord(1);
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      this.stepWord(-1);
    }
  }
}

function highlightWordInSentence(sentence, word) {
  const safe = escapeHtml(sentence || '');
  if (!word) return safe;
  const rx = new RegExp(`\\b(${escapeRegex(word)}[a-z]*)\\b`, 'ig');
  return safe.replace(rx, '<span class="vocab-inline-hit">$1</span>');
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
