// Module 3: 听力精听 · 原文同步课堂
// Features: Upload audio (MP3/WAV/M4A) + transcript (.txt/.lrc/.srt),
// Play/Pause, Rewind 3s (-3s), Forward 3s (+3s), Speed, A-B Loop,
// Live Timestamp Tapping (随手打点切句), Cloze Listening Mode (挖空精听),
// and Bilingual Contextual Translation.

import { parseListeningTranscript, parseDocxFile } from './docx-parser.js';
import { translateParagraphs } from './translator.js';

export class ListeningModule {
  constructor(rootEl, state, onSave) {
    this.root = rootEl;
    this.state = state;
    this.onSave = onSave;

    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.objectUrl = null;

    this.isPlaying = false;
    this.playbackRate = 1.0;
    this.loopA = null;
    this.loopB = null;
    this.loopActive = false;
    this.singleSentenceLoop = false;

    this.showZh = true;
    this.maskTranscript = false;
    this.clozeMode = false;
    this.clozeLevel = 'key'; // 'key' | 'medium' | 'hard'
    this.revealedBlanks = new Set();

    this.tappingMode = false;
    this.tappingIdx = 0;
    this.activeSentenceIdx = -1;
    this.translating = false;
    this.statusTip = '';

    this.bindAudioEvents();
    this.loadAudioSource(this.lesson.audioUrl);
  }

  get lesson() {
    return this.state.listeningLesson;
  }

  loadAudioSource(url) {
    if (!url) return;
    this.audio.src = url;
    this.audio.playbackRate = this.playbackRate;
    this.audio.load();
  }

  bindAudioEvents() {
    this.audio.addEventListener('play', () => {
      this.isPlaying = true;
      this.updatePlayerDom();
    });
    this.audio.addEventListener('pause', () => {
      this.isPlaying = false;
      this.updatePlayerDom();
    });
    this.audio.addEventListener('ended', () => {
      this.isPlaying = false;
      this.updatePlayerDom();
    });
    this.audio.addEventListener('loadedmetadata', () => {
      this.updatePlayerDom();
    });
    this.audio.addEventListener('durationchange', () => {
      this.updatePlayerDom();
    });
    this.audio.addEventListener('canplay', () => {
      this.updatePlayerDom();
    });
    this.audio.addEventListener('timeupdate', () => {
      const t = this.audio.currentTime;
      // Handle A-B loop
      if (this.loopActive && this.loopA !== null && this.loopB !== null && this.loopB > this.loopA) {
        if (t >= this.loopB) {
          this.audio.currentTime = this.loopA;
          return;
        }
      }
      // Highlight currently playing sentence
      const sents = this.lesson.sentences || [];
      let foundIdx = -1;
      for (let i = 0; i < sents.length; i++) {
        if (sents[i].start !== null && sents[i].end !== null && t >= sents[i].start && t < sents[i].end) {
          foundIdx = i;
          break;
        }
      }
      if (foundIdx !== this.activeSentenceIdx) {
        this.activeSentenceIdx = foundIdx;
        this.highlightActiveSentenceDom();
      }
      this.updatePlayerDom();
    });
  }

  getEffectiveDuration() {
    if (isFinite(this.audio.duration) && this.audio.duration > 0) return this.audio.duration;
    const sents = this.lesson?.sentences || [];
    const maxEnd = sents.reduce((m, s) => (s.end && s.end > m ? s.end : m), 0);
    return maxEnd || 0;
  }

  render() {
    const lesson = this.lesson;
    const sents = lesson.sentences || [];
    const cur = this.audio.currentTime || 0;
    const dur = this.getEffectiveDuration();

    this.root.innerHTML = `
      <div class="listen-shell">
        <!-- Studio Header -->
        <div class="listen-header">
          <div>
            <h2 class="listen-title">🎧 听力精听与原文同步课堂</h2>
            <p class="listen-sub">${escapeHtml(lesson.title || '暂未加载听力音频，请点击右侧上传 MP3/WAV/M4A 音频与听力原文')}</p>
          </div>
          <div class="listen-upload-bar">
            <label class="btn-upload-pill">
              🎵 上传听力音频 (MP3/WAV/M4A)
              <input type="file" id="listen-audio-input" accept="audio/*" hidden />
            </label>
            <button class="btn-upload-pill btn-upload-secondary" id="btn-open-script-modal">📄 上传 / 粘贴听力原文</button>
          </div>
        </div>

        <!-- Big Tactile Audio Player Deck -->
        <div class="player-deck">
          <div class="player-scrubber-row">
            <span class="time-mono" id="listen-cur-time">${fmtTime(cur)}</span>
            <div class="scrubber-wrap">
              <input type="range" id="listen-seek" min="0" max="${dur || 100}" step="0.05" value="${cur}" />
              ${this.renderABMarkerBar(dur)}
            </div>
            <span class="time-mono" id="listen-dur-time">${fmtTime(dur)}</span>
          </div>

          <div class="player-controls-row">
            <!-- Core ±3s & Play/Pause Controls -->
            <div class="player-main-btns">
              <button class="btn-seek-3s" id="btn-rewind-3s" title="后退 3 秒 (快捷键 ←)">
                <span class="seek-icon">⏪</span>
                <span class="seek-label">后退 3 秒</span>
              </button>
              <button class="btn-play-hero" id="btn-listen-toggle" title="播放 / 暂停 (快捷键 空格)">
                ${this.isPlaying ? '⏸ 暂停' : '▶ 播放'}
              </button>
              <button class="btn-seek-3s" id="btn-forward-3s" title="快进 3 秒 (快捷键 →)">
                <span class="seek-label">快进 3 秒</span>
                <span class="seek-icon">⏩</span>
              </button>
            </div>

            <!-- Speed & A-B Loop Controls -->
            <div class="player-aux-btns">
              <div class="speed-group" title="语速调节">
                ${[0.75, 0.85, 1.0, 1.15, 1.25].map(r => `
                  <button class="speed-btn ${this.playbackRate === r ? 'active' : ''}" data-rate="${r}">${r}×</button>
                `).join('')}
              </div>

              <div class="ab-group">
                <button class="ab-btn ${this.loopA !== null ? 'set' : ''}" id="btn-set-a">A 点${this.loopA !== null ? ' ' + fmtTimeShort(this.loopA) : ''}</button>
                <button class="ab-btn ${this.loopB !== null ? 'set' : ''}" id="btn-set-b">B 点${this.loopB !== null ? ' ' + fmtTimeShort(this.loopB) : ''}</button>
                <button class="ab-btn ${this.loopActive ? 'active' : ''}" id="btn-toggle-ab">🔁 A-B复读</button>
                ${(this.loopA !== null || this.loopB !== null) ? `<button class="ab-btn" id="btn-clear-ab">清除</button>` : ''}
              </div>
            </div>
          </div>

          <div class="player-shortcut-line">
            <span>快捷键：<code>空格</code> 播放/暂停 · <code>←</code> 后退 3 秒 · <code>→</code> 快进 3 秒 · <code>T</code> 打点标记本句结束</span>
            <label class="checkbox-inline"><input type="checkbox" id="chk-single-loop" ${this.singleSentenceLoop ? 'checked' : ''} /> 点击句子自动单句循环</label>
          </div>
        </div>

        <!-- Classroom Mode Bar: Tapping + Cloze + Translation -->
        <div class="listen-tools-bar">
          <div class="lt-left">
            <button class="tool-pill ${this.tappingMode ? 'pill-amber-on' : ''}" id="btn-toggle-tap">
              ⏱ ${this.tappingMode ? '退出打点切句模式' : '随手打点切句'}
            </button>
            <button class="tool-pill ${this.clozeMode ? 'pill-blue-on' : ''}" id="btn-toggle-cloze">
              ✍️ ${this.clozeMode ? '关闭挖空精听' : '挖空精听模式'}
            </button>
            ${this.clozeMode ? `
              <select id="cloze-level-select" class="mini-select">
                <option value="key" ${this.clozeLevel === 'key' ? 'selected' : ''}>精选考点词</option>
                <option value="medium" ${this.clozeLevel === 'medium' ? 'selected' : ''}>中度挖空 (35%)</option>
                <option value="hard" ${this.clozeLevel === 'hard' ? 'selected' : ''}>高难听写 (55%)</option>
              </select>
              <button class="tool-pill" id="btn-reveal-all-blanks">👁 揭晓全部空</button>
            ` : ''}
            <button class="tool-pill ${this.maskTranscript ? 'pill-rose-on' : ''}" id="btn-toggle-mask">
              ${this.maskTranscript ? '🔓 取消遮罩原文' : '🙈 盲听遮罩原文'}
            </button>
            <button class="tool-pill ${this.showZh ? 'pill-teal' : ''}" id="btn-toggle-listen-zh">
              ${this.showZh ? '隐藏中文译文' : '显示中文译文'}
            </button>
          </div>
          <div class="lt-right">
            <button class="tool-pill pill-emerald" id="btn-open-listen-zh-modal">📥 导入标准译文</button>
            <button class="tool-pill pill-teal" id="btn-translate-script" ${this.translating ? 'disabled' : ''}>
              ${this.translating ? '⏳ 正在翻译...' : '✨ 在线辅助翻译'}
            </button>
          </div>
        </div>

        ${this.tappingMode ? `
          <div class="tapping-banner">
            <div>
              <strong>📍 正在打点切句（当前第 ${Math.min(this.tappingIdx + 1, sents.length)} / ${sents.length} 句）：</strong>
              播放音频后，每听到当前高亮句读完，点击右侧按钮或按键盘 <code>T</code> 键，即可自动切分并进入下一句！
            </div>
            <div class="tapping-ops">
              <button class="btn-amber" id="btn-tap-stamp">📍 标记本句结束 (T)</button>
              <button class="btn-outline" id="btn-tap-reset">重置全部时间戳</button>
            </div>
          </div>
        ` : ''}

        ${this.statusTip ? `<div class="exam-status-banner">${escapeHtml(this.statusTip)}</div>` : ''}

        <!-- Synchronized Transcript Cards -->
        <div class="transcript-list ${this.maskTranscript ? 'transcript-masked' : ''}" id="listening-transcript-list">
          ${sents.length === 0 ? `
            <div class="empty-card">暂无听力原文，请点击右上角「📄 上传 / 粘贴听力原文」导入文本、LRC 或 SRT 字幕。</div>
          ` : sents.map((s, idx) => this.renderSentenceRow(s, idx)).join('')}
        </div>

        <!-- Upload Transcript Modal -->
        <div class="modal-backdrop hidden" id="script-upload-modal">
          <div class="modal-card modal-lg">
            <div class="modal-head">
              <h3>📄 导入听力原文（支持纯文本 / LRC / SRT 字幕）</h3>
              <button class="modal-close" id="close-script-modal">✕</button>
            </div>
            <div class="modal-body">
              <label class="file-pick-box">
                <input type="file" id="script-file-input" accept=".docx,.txt,.lrc,.srt" hidden />
                <strong>📁 选择本地 Word (.docx) / 文本 (.txt) / 字幕 (.lrc / .srt)</strong>
                <span>支持直接读取 Word 听力原文、纯文本（自动分句、中英隔行配对）以及带时间轴的 LRC/SRT</span>
              </label>
              <div class="form-group">
                <label>本节听力课题标题</label>
                <input type="text" id="script-title-input" class="input-field" value="${escapeHtml(lesson.title)}" />
              </div>
              <div class="form-group">
                <label>听力原文内容</label>
                <textarea id="script-text-input" class="textarea-field" rows="9" placeholder="粘贴听力原文（每行一句英文，或一行英文一行中文，或直接粘贴 LRC/SRT 时间轴）..."></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn-outline" id="cancel-script-modal">取消</button>
              <button class="btn-royal" id="confirm-script-import">导入听力原文</button>
            </div>
          </div>
        </div>

        <!-- Import Authoritative Listening Translation Modal -->
        <div class="modal-backdrop hidden" id="listen-zh-modal">
          <div class="modal-card modal-lg">
            <div class="modal-head">
              <h3>📥 导入 / 精校听力标准中文译文（共 ${sents.length} 句）</h3>
              <button class="modal-close" id="close-listen-zh-modal">✕</button>
            </div>
            <div class="modal-body">
              <label class="file-pick-box">
                <input type="file" id="listen-zh-file-input" accept=".docx,.txt" hidden />
                <strong>📁 上传听力中文译文 Word (.docx) 或文本 (.txt)</strong>
                <span>读取后按行一一对应到每句英文听力原文</span>
              </label>
              <div class="form-group">
                <label>整篇粘贴中文译文（一行对应一句）</label>
                <textarea id="listen-zh-bulk" class="textarea-field" rows="4" placeholder="粘贴标准中文译文（每行一句），点击下方按钮一键对齐..."></textarea>
                <div class="manage-btn-row">
                  <button class="btn-emerald" id="btn-distribute-listen-zh">⬇ 一键按句对齐到下方</button>
                </div>
              </div>
              <div class="zh-align-list">
                ${sents.map((s, idx) => `
                  <div class="zh-align-item">
                    <div class="zh-align-en"><strong>第 ${idx + 1} 句：</strong>${escapeHtml(s.en)}</div>
                    <input type="text" class="input-field listen-zh-line" data-lzh-idx="${idx}" value="${escapeHtml(s.zh || '')}" placeholder="输入第 ${idx + 1} 句中文译文..." />
                  </div>
                `).join('')}
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn-outline" id="cancel-listen-zh-modal">取消</button>
              <button class="btn-royal" id="save-listen-zh-modal">保存标准译文</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  renderABMarkerBar(dur) {
    if (!dur || (this.loopA === null && this.loopB === null)) return '';
    const left = this.loopA !== null ? Math.min(100, (this.loopA / dur) * 100) : 0;
    const right = this.loopB !== null ? Math.min(100, (this.loopB / dur) * 100) : left;
    const width = Math.max(1, right - left);
    return `<div class="ab-range-highlight" style="left:${left}%;width:${width}%"></div>`;
  }

  renderSentenceRow(s, idx) {
    const isActive = idx === this.activeSentenceIdx;
    const isTappingTarget = this.tappingMode && idx === this.tappingIdx;
    const hasTime = s.start !== null && s.end !== null;
    const renderedEn = this.clozeMode ? this.renderClozeSentence(s, idx) : escapeHtml(s.en);

    return `
      <div class="sent-card ${isActive ? 'sent-active' : ''} ${isTappingTarget ? 'sent-tapping' : ''}" data-sent-idx="${idx}">
        <div class="sent-left-meta">
          <span class="sent-idx-badge">${idx + 1}</span>
          ${hasTime
            ? `<button class="sent-time-pill" data-play-sent="${idx}" title="点击播放此句">▶ ${fmtTimeShort(s.start)} - ${fmtTimeShort(s.end)}</button>`
            : `<span class="sent-time-unset">未打点</span>`
          }
        </div>
        <div class="sent-body">
          <div class="sent-en-text">${renderedEn}</div>
          ${this.showZh && s.zh ? `<div class="sent-zh-text">${escapeHtml(s.zh)}</div>` : ''}
        </div>
        <div class="sent-actions">
          ${hasTime ? `<button class="tiny-btn" data-loop-sent="${idx}" title="用 A-B 单句循环复读本句">🔁 复读</button>` : ''}
        </div>
      </div>
    `;
  }

  renderClozeSentence(s, sentIdx) {
    const tokens = s.en.split(/(\b[A-Za-z]{4,}\b)/g);
    const keySet = new Set((s.blanks || []).map(b => b.toLowerCase()));
    let wordCounter = 0;

    return tokens.map((tok, ti) => {
      if (!/^[A-Za-z]{4,}$/.test(tok)) return escapeHtml(tok);
      wordCounter++;
      let shouldBlank = false;
      if (this.clozeLevel === 'key') {
        shouldBlank = keySet.size > 0 ? keySet.has(tok.toLowerCase()) : (wordCounter % 4 === 0);
      } else if (this.clozeLevel === 'medium') {
        shouldBlank = wordCounter % 3 === 1;
      } else {
        shouldBlank = wordCounter % 2 === 1;
      }

      if (!shouldBlank) return escapeHtml(tok);
      const blankKey = `${sentIdx}-${ti}`;
      const isRev = this.revealedBlanks.has(blankKey);
      return `<button class="cloze-blank ${isRev ? 'revealed' : ''}" data-blank-key="${blankKey}" title="点击揭晓/隐藏此空">
        ${isRev ? escapeHtml(tok) : `${tok[0]}______`}
      </button>`;
    }).join('');
  }

  bindEvents() {
    // Upload Audio
    this.root.querySelector('#listen-audio-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = URL.createObjectURL(file);
      this.lesson.title = `本地音频 · ${file.name}`;
      this.loopA = null;
      this.loopB = null;
      this.loopActive = false;
      this.loadAudioSource(this.objectUrl);
      this.statusTip = `✅ 已加载本地音频「${file.name}」，可随时点击「后退 3 秒 / 快进 3 秒」或开启「随手打点切句」。`;
      this.render();
    });

    // Core Player Controls
    this.root.querySelector('#btn-listen-toggle')?.addEventListener('click', () => this.togglePlay());
    this.root.querySelector('#btn-rewind-3s')?.addEventListener('click', () => this.seekBy(-3));
    this.root.querySelector('#btn-forward-3s')?.addEventListener('click', () => this.seekBy(3));

    const seekSlider = this.root.querySelector('#listen-seek');
    seekSlider?.addEventListener('input', (e) => {
      this.audio.currentTime = Number(e.target.value);
      this.updatePlayerDom();
    });

    // Speed
    this.root.querySelectorAll('[data-rate]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.playbackRate = Number(btn.dataset.rate);
        this.audio.playbackRate = this.playbackRate;
        this.render();
      });
    });

    // A-B Loop
    this.root.querySelector('#btn-set-a')?.addEventListener('click', () => {
      this.loopA = round2(this.audio.currentTime);
      if (this.loopB !== null && this.loopB <= this.loopA) this.loopB = null;
      this.render();
    });
    this.root.querySelector('#btn-set-b')?.addEventListener('click', () => {
      this.loopB = round2(this.audio.currentTime);
      if (this.loopA === null) this.loopA = Math.max(0, round2(this.loopB - 4));
      this.loopActive = true;
      this.render();
    });
    this.root.querySelector('#btn-toggle-ab')?.addEventListener('click', () => {
      if (this.loopA === null || this.loopB === null) {
        alert('请先在播放时分别点击「A 点」和「B 点」，或直接点击任意句子右侧的「🔁 复读」。');
        return;
      }
      this.loopActive = !this.loopActive;
      if (this.loopActive) {
        this.audio.currentTime = this.loopA;
        this.audio.play().catch(() => {});
      }
      this.render();
    });
    this.root.querySelector('#btn-clear-ab')?.addEventListener('click', () => {
      this.loopA = null;
      this.loopB = null;
      this.loopActive = false;
      this.render();
    });

    this.root.querySelector('#chk-single-loop')?.addEventListener('change', (e) => {
      this.singleSentenceLoop = e.target.checked;
    });

    // Mode Toggles
    this.root.querySelector('#btn-toggle-tap')?.addEventListener('click', () => {
      this.tappingMode = !this.tappingMode;
      this.tappingIdx = 0;
      this.render();
    });
    this.root.querySelector('#btn-tap-stamp')?.addEventListener('click', () => this.stampCurrentSentence());
    this.root.querySelector('#btn-tap-reset')?.addEventListener('click', () => {
      this.lesson.sentences.forEach(s => { s.start = null; s.end = null; });
      this.tappingIdx = 0;
      this.onSave();
      this.render();
    });

    this.root.querySelector('#btn-toggle-cloze')?.addEventListener('click', () => {
      this.clozeMode = !this.clozeMode;
      this.revealedBlanks.clear();
      this.render();
    });
    this.root.querySelector('#cloze-level-select')?.addEventListener('change', (e) => {
      this.clozeLevel = e.target.value;
      this.revealedBlanks.clear();
      this.render();
    });
    this.root.querySelector('#btn-reveal-all-blanks')?.addEventListener('click', () => {
      this.root.querySelectorAll('.cloze-blank').forEach(b => {
        this.revealedBlanks.add(b.dataset.blankKey);
      });
      this.render();
    });
    this.root.querySelectorAll('.cloze-blank').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const k = btn.dataset.blankKey;
        if (this.revealedBlanks.has(k)) this.revealedBlanks.delete(k);
        else this.revealedBlanks.add(k);
        this.render();
      });
    });

    this.root.querySelector('#btn-toggle-mask')?.addEventListener('click', () => {
      this.maskTranscript = !this.maskTranscript;
      this.render();
    });
    this.root.querySelector('#btn-toggle-listen-zh')?.addEventListener('click', () => {
      this.showZh = !this.showZh;
      this.render();
    });

    // Click sentence to play / loop
    this.root.querySelectorAll('[data-play-sent]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.playSentence(Number(btn.dataset.playSent), this.singleSentenceLoop);
      });
    });
    this.root.querySelectorAll('[data-loop-sent]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.playSentence(Number(btn.dataset.loopSent), true);
      });
    });

    // Translate transcript & Import Authoritative Listening Translation
    this.root.querySelector('#btn-translate-script')?.addEventListener('click', () => this.translateTranscript());

    const lzhModal = this.root.querySelector('#listen-zh-modal');
    const closeLzh = () => lzhModal?.classList.add('hidden');
    this.root.querySelector('#btn-open-listen-zh-modal')?.addEventListener('click', () => {
      if (!this.lesson.sentences.length) return alert('请先上传或粘贴英文听力原文，再导入对应的中文译文。');
      lzhModal?.classList.remove('hidden');
    });
    this.root.querySelector('#close-listen-zh-modal')?.addEventListener('click', closeLzh);
    this.root.querySelector('#cancel-listen-zh-modal')?.addEventListener('click', closeLzh);

    const applyListenZhBulk = (text) => {
      const lines = text.replace(/\r\n/g, '\n').split(/\n+/).map(s => s.trim()).filter(Boolean);
      const inputs = Array.from(this.root.querySelectorAll('.listen-zh-line'));
      lines.forEach((line, i) => { if (inputs[i]) inputs[i].value = line; });
    };

    this.root.querySelector('#listen-zh-file-input')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const text = f.name.toLowerCase().endsWith('.docx') ? (await parseDocxFile(f)).rawText : await f.text();
        const bulk = this.root.querySelector('#listen-zh-bulk');
        if (bulk) bulk.value = text;
        applyListenZhBulk(text);
      } catch (err) {
        alert('译文读取失败：' + err.message);
      }
    });

    this.root.querySelector('#btn-distribute-listen-zh')?.addEventListener('click', () => {
      const text = this.root.querySelector('#listen-zh-bulk')?.value || '';
      if (!text.trim()) return alert('请先粘贴或上传中文译文');
      applyListenZhBulk(text);
    });

    this.root.querySelector('#save-listen-zh-modal')?.addEventListener('click', () => {
      this.root.querySelectorAll('.listen-zh-line').forEach(inp => {
        const idx = Number(inp.dataset.lzhIdx);
        if (this.lesson.sentences[idx]) this.lesson.sentences[idx].zh = inp.value.trim();
      });
      this.showZh = true;
      this.statusTip = '✅ 已导入并保存权威听力中文译文。';
      this.onSave();
      closeLzh();
      this.render();
    });

    // Script Upload Modal
    const modal = this.root.querySelector('#script-upload-modal');
    const openM = () => modal?.classList.remove('hidden');
    const closeM = () => modal?.classList.add('hidden');
    this.root.querySelector('#btn-open-script-modal')?.addEventListener('click', openM);
    this.root.querySelector('#close-script-modal')?.addEventListener('click', closeM);
    this.root.querySelector('#cancel-script-modal')?.addEventListener('click', closeM);

    this.root.querySelector('#script-file-input')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const text = f.name.toLowerCase().endsWith('.docx') ? (await parseDocxFile(f)).rawText : await f.text();
        this.root.querySelector('#script-text-input').value = text;
        const ti = this.root.querySelector('#script-title-input');
        if (ti && !ti.value) ti.value = f.name.replace(/\.[^.]+$/, '');
      } catch (err) {
        alert('听力原文读取失败：' + err.message);
      }
    });

    this.root.querySelector('#confirm-script-import')?.addEventListener('click', () => {
      const title = (this.root.querySelector('#script-title-input')?.value || '').trim();
      const raw = (this.root.querySelector('#script-text-input')?.value || '').trim();
      if (!raw) return alert('请粘贴或上传听力原文');
      const parsed = parseListeningTranscript(raw);
      if (!parsed.length) return alert('未识别到有效句子');
      if (title) this.lesson.title = title;
      this.lesson.sentences = parsed;
      this.tappingIdx = 0;
      this.revealedBlanks.clear();
      this.onSave();
      closeM();
      this.render();
    });
  }

  togglePlay() {
    if (this.audio.paused) {
      this.audio.play().catch(err => {
        this.statusTip = '⚠️ 音频播放被浏览器拦截，请再次点击播放按钮。' + (err?.message || '');
        this.render();
      });
    } else {
      this.audio.pause();
    }
  }

  seekBy(deltaSeconds) {
    const dur = isFinite(this.audio.duration) ? this.audio.duration : 9999;
    const next = Math.max(0, Math.min(dur, (this.audio.currentTime || 0) + deltaSeconds));
    this.audio.currentTime = next;
    this.updatePlayerDom();
  }

  playSentence(idx, enableLoop) {
    const s = this.lesson.sentences[idx];
    if (!s || s.start === null) return;
    this.audio.currentTime = s.start;
    if (enableLoop && s.end !== null && s.end > s.start) {
      this.loopA = s.start;
      this.loopB = s.end;
      this.loopActive = true;
    } else {
      this.loopActive = false;
    }
    this.audio.play().catch(() => {});
    this.render();
  }

  stampCurrentSentence() {
    const sents = this.lesson.sentences;
    if (!sents.length || this.tappingIdx >= sents.length) return;
    const now = round2(this.audio.currentTime || 0);
    const prevEnd = this.tappingIdx > 0 ? (sents[this.tappingIdx - 1].end ?? 0) : 0;
    sents[this.tappingIdx].start = prevEnd;
    sents[this.tappingIdx].end = Math.max(prevEnd + 0.3, now);
    this.tappingIdx++;
    this.onSave();
    if (this.tappingIdx >= sents.length) {
      this.tappingMode = false;
      this.statusTip = '✅ 全部句子打点完成！现在上课时点击任意句子即可精准播放或单句复读。';
    }
    this.render();
  }

  async translateTranscript() {
    if (!this.lesson.sentences.length) return;
    this.translating = true;
    this.statusTip = '正在调用所选权威译库翻译听力原文...';
    this.render();
    try {
      const updated = await translateParagraphs(this.lesson.sentences, this.state.settings);
      this.lesson.sentences = updated;
      this.showZh = true;
      this.statusTip = '✅ 听力原文译文已生成并保存。';
      this.onSave();
    } catch (err) {
      this.statusTip = '⚠️ ' + err.message;
    } finally {
      this.translating = false;
      this.render();
    }
  }

  updatePlayerDom() {
    const curEl = this.root.querySelector('#listen-cur-time');
    const durEl = this.root.querySelector('#listen-dur-time');
    const seekEl = this.root.querySelector('#listen-seek');
    const btnEl = this.root.querySelector('#btn-listen-toggle');
    const cur = this.audio.currentTime || 0;
    const dur = this.getEffectiveDuration();
    if (curEl) curEl.textContent = fmtTime(cur);
    if (durEl) durEl.textContent = fmtTime(dur);
    if (seekEl) {
      if (dur) seekEl.max = dur;
      seekEl.value = cur;
    }
    if (btnEl) btnEl.textContent = this.isPlaying ? '⏸ 暂停' : '▶ 播放';
  }

  highlightActiveSentenceDom() {
    this.root.querySelectorAll('.sent-card').forEach((el, idx) => {
      el.classList.toggle('sent-active', idx === this.activeSentenceIdx);
    });
  }

  handleKey(e) {
    if (e.code === 'Space') {
      e.preventDefault();
      this.togglePlay();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      this.seekBy(-3);
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      this.seekBy(3);
    } else if (e.key.toLowerCase() === 't' && this.tappingMode) {
      e.preventDefault();
      this.stampCurrentSentence();
    }
  }
}

function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '00:00.0';
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

function fmtTimeShort(sec) {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
