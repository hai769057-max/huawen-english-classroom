// Main Application Coordinator for Welcome to Ella's English class

import {
  DEFAULT_BRAND_TITLE,
  INITIAL_VOCAB_UNITS,
  INITIAL_READING_PAPERS,
  INITIAL_GRAMMAR_PAPERS,
  INITIAL_EXERCISE_PAPERS,
  INITIAL_LISTENING_LESSON,
  INITIAL_WRITING_TASKS,
  DEFAULT_CLASS_ROSTER
} from './data.js';
import { TRANSLATION_MODES, LLM_PRESETS } from './translator.js';
import { VocabModule } from './vocab.js';
import { ExamModule } from './exam.js';
import { ListeningModule } from './listening.js';
import { WritingModule } from './writing.js';
import { WhiteboardAnnotator, RollCallModal, ExamTimerWidget } from './toolbox.js';

const STORAGE_KEY = 'ella_english_classroom_v3';

function loadInitialState() {
  const fallback = {
    brandTitle: DEFAULT_BRAND_TITLE,
    activeTab: 'reading',
    exerciseSubTab: 'paper', // 'paper' | 'listening'
    vocabUnits: structuredClone(INITIAL_VOCAB_UNITS),
    readingPapers: structuredClone(INITIAL_READING_PAPERS),
    grammarPapers: structuredClone(INITIAL_GRAMMAR_PAPERS),
    exercisePapers: structuredClone(INITIAL_EXERCISE_PAPERS),
    listeningLesson: structuredClone(INITIAL_LISTENING_LESSON),
    writingTasks: structuredClone(INITIAL_WRITING_TASKS),
    classRoster: [...DEFAULT_CLASS_ROSTER],
    vocabConfig: null,
    settings: {
      translationMode: 'free_api',
      llmProvider: 'qwen',
      llmEndpoint: LLM_PRESETS.qwen.endpoint,
      llmModel: LLM_PRESETS.qwen.model,
      llmApiKey: ''
    }
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw);
    return {
      ...fallback,
      ...saved,
      settings: { ...fallback.settings, ...(saved.settings || {}) }
    };
  } catch {
    return fallback;
  }
}

class ClassroomApp {
  constructor() {
    this.state = loadInitialState();
    this.activeTab = this.state.activeTab || 'reading';
    this.exerciseSubTab = this.state.exerciseSubTab || 'paper';

    this.vocabRoot = document.getElementById('panel-vocab');
    this.readingRoot = document.getElementById('panel-reading');
    this.grammarRoot = document.getElementById('panel-grammar');
    this.exercisesRoot = document.getElementById('panel-exercises');
    this.exPaperRoot = document.getElementById('ex-pane-paper');
    this.exListenRoot = document.getElementById('ex-pane-listening');
    this.writingRoot = document.getElementById('panel-writing');
    this.settingsModal = document.getElementById('settings-modal');

    this.saveState = () => {
      try {
        const toSave = {
          ...this.state,
          activeTab: this.activeTab,
          exerciseSubTab: this.exerciseSubTab,
          listeningLesson: {
            ...this.state.listeningLesson,
            audioUrl: this.state.listeningLesson.audioUrl?.startsWith('blob:')
              ? ''
              : this.state.listeningLesson.audioUrl
          }
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
      } catch (e) {
        console.warn('LocalStorage quota warning:', e);
      }
    };

    // 1. 词汇讲评
    this.vocabMod = new VocabModule(this.vocabRoot, this.state, this.saveState);

    // 2. 阅读讲评 (Reading A/B/C/D + 七选五)
    this.readingMod = new ExamModule(this.readingRoot, this.state, this.saveState, () => this.openSettings(), {
      storageField: 'readingPapers',
      heading: '📖 阅读讲评 · 语境融合翻译与逻辑精讲',
      subtitle: '支持阅读理解 A/B/C/D 篇与七选五导入，内置融合语境翻译、熟词生义标亮、长难句拆解与随屏滚动手写批注',
      defaultPreset: 'reading',
      quickCards: [
        { type: 'reading', icon: '📖', title: '导入阅读理解 (A/B/C/D)', desc: '左右分栏讲评、单段语境翻译、熟词生义与长难句自动拆解' },
        { type: 'seven_five', icon: '🧩', title: '导入七选五 (阅读第二节)', desc: '原文嵌空 + A–G 候选句池 + 代词/转折词逻辑线索自动高亮' },
        { type: 'auto', icon: '📑', title: '多篇阅读整套导入', desc: '一次上传含多篇阅读或七选五的 Word / 文本自动分节' }
      ]
    });

    // 3. 语法讲评 (语法填空 + 长难句结构拆解)
    this.grammarMod = new ExamModule(this.grammarRoot, this.state, this.saveState, () => this.openSettings(), {
      storageField: 'grammarPapers',
      heading: '🔤 语法讲评 · 语法填空与长难句精析',
      subtitle: '支持语法填空 10 空逐空揭晓（自动区分有/无提示词）以及任意英语段落的长难句结构自动标亮',
      defaultPreset: 'grammar',
      quickCards: [
        { type: 'grammar', icon: '🔤', title: '导入语法填空 (10空)', desc: '自动识别 ___56___ (提示词) 与无提示词空位，课堂逐空揭晓考点' },
        { type: 'reading', icon: '🔬', title: '导入长难句 / 语篇精析', desc: '粘贴课文或真题段落，一键拆解定语从句、状语从句与非谓语结构' }
      ]
    });

    // 4. 习题讲评 (完形填空 / 综合试卷 + 听力精听 ±3s)
    this.exerciseMod = new ExamModule(this.exPaperRoot, this.state, this.saveState, () => this.openSettings(), {
      storageField: 'exercisePapers',
      heading: '📝 习题讲评 · 完形填空与综合试卷',
      subtitle: '支持 15 空完形填空原文嵌空联动、周测/月考整卷自动分节、答案速查与班级高频错题统计排序',
      defaultPreset: 'cloze',
      quickCards: [
        { type: 'cloze', icon: '🎯', title: '导入完形填空 (15空)', desc: '15 空直接嵌进原文，点空联动右侧 A/B/C/D 选项与语境解析' },
        { type: 'auto', icon: '📑', title: '整套周测 / 月考卷导入', desc: '智能识别卷内阅读、七选五、完形、语法填空并一键分节' },
        { type: 'reading', icon: '📋', title: '导入单项/专题习题', desc: '支持自由导入练习文本与选项，点击选项即可标定标准答案' }
      ]
    });
    this.listenMod = new ListeningModule(this.exListenRoot, this.state, this.saveState);

    // 5. 写作 (读后续写 + 应用文)
    this.writingMod = new WritingModule(this.writingRoot, this.state, this.saveState);

    // Bottom-Left Scroll-Synced Pen Box + Roll Call + Timer
    this.whiteboard = new WhiteboardAnnotator(
      document.getElementById('whiteboard-canvas'),
      document.getElementById('penbox-dock')
    );
    this.rollCall = new RollCallModal(document.getElementById('rollcall-modal'), this.state, this.saveState);
    this.timer = new ExamTimerWidget(document.getElementById('timer-widget'));

    this.initWatermark();
    this.bindGlobalUI();
    this.switchTab(this.activeTab);
    this.updateBrandUI();
  }

  initWatermark() {
    const el = document.getElementById('site-watermark');
    if (!el) return;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160">
      <text x="120" y="88" text-anchor="middle" fill="rgba(15, 23, 42, 0.055)" font-size="24" font-weight="700" font-family="Georgia, Segoe UI, sans-serif" transform="rotate(-24 120 80)">Ella</text>
    </svg>`;
    el.style.backgroundImage = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
  }

  updateBrandUI() {
    const el = document.getElementById('nav-brand-title');
    if (el) el.textContent = this.state.brandTitle || DEFAULT_BRAND_TITLE;
    document.title = this.state.brandTitle || DEFAULT_BRAND_TITLE;
    const badge = document.getElementById('nav-engine-badge');
    if (badge) {
      const m = TRANSLATION_MODES[this.state.settings.translationMode || 'free_api'];
      badge.textContent = m.id === 'offline' ? '离线课件' : m.id === 'llm_byok' ? '大模型语境' : '权威在线译';
    }
  }

  switchTab(tab) {
    this.activeTab = tab;
    this.state.activeTab = tab;
    this.vocabMod.stopReading();

    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    this.vocabRoot.classList.toggle('hidden', tab !== 'vocab');
    this.readingRoot.classList.toggle('hidden', tab !== 'reading');
    this.grammarRoot.classList.toggle('hidden', tab !== 'grammar');
    this.exercisesRoot.classList.toggle('hidden', tab !== 'exercises');
    this.writingRoot.classList.toggle('hidden', tab !== 'writing');

    if (tab === 'vocab') this.vocabMod.render();
    else if (tab === 'reading') this.readingMod.render();
    else if (tab === 'grammar') this.grammarMod.render();
    else if (tab === 'exercises') this.switchExerciseSub(this.exerciseSubTab);
    else if (tab === 'writing') this.writingMod.render();

    const wbKey = tab === 'exercises' ? `exercises:${this.exerciseSubTab}` : tab;
    this.whiteboard.setActiveTab(wbKey);
    this.saveState();
  }

  switchExerciseSub(sub) {
    this.exerciseSubTab = sub;
    this.state.exerciseSubTab = sub;
    document.querySelectorAll('[data-ex-sub]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.exSub === sub);
    });
    this.exPaperRoot.classList.toggle('hidden', sub !== 'paper');
    this.exListenRoot.classList.toggle('hidden', sub !== 'listening');

    if (sub === 'paper') this.exerciseMod.render();
    else this.listenMod.render();

    if (this.activeTab === 'exercises') {
      this.whiteboard.setActiveTab(`exercises:${sub}`);
    }
    this.saveState();
  }

  bindGlobalUI() {
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });

    document.querySelectorAll('[data-ex-sub]').forEach(btn => {
      btn.addEventListener('click', () => this.switchExerciseSub(btn.dataset.exSub));
    });

    document.getElementById('btn-top-whiteboard')?.addEventListener('click', () => {
      this.whiteboard.toggleOpen();
    });
    document.getElementById('btn-top-rollcall')?.addEventListener('click', () => {
      this.rollCall.open();
    });
    document.getElementById('btn-top-timer')?.addEventListener('click', () => {
      this.timer.toggleOpen();
    });
    document.getElementById('btn-top-settings')?.addEventListener('click', () => {
      this.openSettings();
    });
    document.getElementById('btn-top-fullscreen')?.addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
        return;
      }
      if (e.key === 'Escape') {
        this.settingsModal.classList.add('hidden');
        this.rollCall.close();
        // Switch back to Touch/Browse without deleting ink!
        if (this.whiteboard.drawingEnabled) {
          this.whiteboard.drawingEnabled = false;
          this.whiteboard.syncState();
          this.whiteboard.renderPenBox();
        }
        return;
      }

      if (this.activeTab === 'vocab') this.vocabMod.handleKey(e);
      else if (this.activeTab === 'exercises' && this.exerciseSubTab === 'listening') this.listenMod.handleKey(e);
    });
  }

  openSettings() {
    const s = this.state.settings;
    this.settingsModal.classList.remove('hidden');
    this.settingsModal.innerHTML = `
      <div class="modal-card modal-lg">
        <div class="modal-head">
          <h3>⚙️ 课堂设置 · 权威翻译端口 & 离线课件包管理</h3>
          <button class="modal-close" id="set-close">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label>课堂主页标题</label>
            <input type="text" id="set-brand-title" class="input-field" value="${escapeHtml(this.state.brandTitle)}" />
          </div>

          <div class="form-group">
            <label>选择「阅读 / 语法 / 习题 / 听力」翻译引擎模式（可随时切换）</label>
            <div class="mode-radio-list">
              ${Object.values(TRANSLATION_MODES).map(m => `
                <label class="mode-radio-card ${s.translationMode === m.id ? 'selected' : ''}">
                  <input type="radio" name="trans-mode" value="${m.id}" ${s.translationMode === m.id ? 'checked' : ''} />
                  <div>
                    <div class="mr-title">${escapeHtml(m.name)} <span class="mr-badge">${escapeHtml(m.badge)}</span></div>
                    <div class="mr-desc">${escapeHtml(m.desc)}</div>
                  </div>
                </label>
              `).join('')}
            </div>
          </div>

          <div class="llm-config-box ${s.translationMode === 'llm_byok' ? '' : 'hidden'}" id="llm-config-box">
            <div class="llm-grid">
              <div class="form-group">
                <label>权威大模型服务商</label>
                <select id="set-llm-provider" class="input-field">
                  ${Object.entries(LLM_PRESETS).map(([k, v]) => `
                    <option value="${k}" ${s.llmProvider === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>
                  `).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>模型名称</label>
                <input type="text" id="set-llm-model" class="input-field" value="${escapeHtml(s.llmModel)}" />
              </div>
            </div>
            <div class="form-group">
              <label>API Endpoint</label>
              <input type="text" id="set-llm-endpoint" class="input-field" value="${escapeHtml(s.llmEndpoint)}" />
            </div>
            <div class="form-group">
              <label>官方 API Key（仅保存在本地浏览器，绝不上传第三方）</label>
              <input type="password" id="set-llm-key" class="input-field" value="${escapeHtml(s.llmApiKey)}" placeholder="sk-..." />
            </div>
          </div>

          <div class="courseware-pack-box">
            <h4>💾 离线课件包导入 / 导出（家中备课 → 教室一键载入）</h4>
            <p class="muted">把你导入的词库、助记配图、阅读/语法/习题/写作和听力打点数据打包成单个 <code>.json</code> 文件，去教室断网也能一键载入上课。</p>
            <div class="manage-btn-row">
              <button class="btn-outline" id="btn-export-pack">⬇ 导出全部课件包 (.json)</button>
              <label class="btn-outline">
                ⬆ 导入课件包 (.json)
                <input type="file" id="input-import-pack" accept=".json" hidden />
              </label>
              <button class="btn-outline btn-danger-outline" id="btn-reset-all">🗑 清空全部已导入课件</button>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-outline" id="set-cancel">取消</button>
          <button class="btn-royal" id="set-save">保存设置</button>
        </div>
      </div>
    `;

    const close = () => this.settingsModal.classList.add('hidden');
    this.settingsModal.querySelector('#set-close')?.addEventListener('click', close);
    this.settingsModal.querySelector('#set-cancel')?.addEventListener('click', close);

    this.settingsModal.querySelectorAll('input[name="trans-mode"]').forEach(r => {
      r.addEventListener('change', (e) => {
        this.settingsModal.querySelectorAll('.mode-radio-card').forEach(c => c.classList.remove('selected'));
        e.target.closest('.mode-radio-card')?.classList.add('selected');
        this.settingsModal.querySelector('#llm-config-box')?.classList.toggle('hidden', e.target.value !== 'llm_byok');
      });
    });

    this.settingsModal.querySelector('#set-llm-provider')?.addEventListener('change', (e) => {
      const preset = LLM_PRESETS[e.target.value];
      if (!preset) return;
      this.settingsModal.querySelector('#set-llm-endpoint').value = preset.endpoint;
      this.settingsModal.querySelector('#set-llm-model').value = preset.model;
    });

    this.settingsModal.querySelector('#set-save')?.addEventListener('click', () => {
      this.state.brandTitle = this.settingsModal.querySelector('#set-brand-title').value.trim() || DEFAULT_BRAND_TITLE;
      const modeRadio = this.settingsModal.querySelector('input[name="trans-mode"]:checked');
      this.state.settings.translationMode = modeRadio ? modeRadio.value : 'free_api';
      this.state.settings.llmProvider = this.settingsModal.querySelector('#set-llm-provider')?.value || 'qwen';
      this.state.settings.llmEndpoint = this.settingsModal.querySelector('#set-llm-endpoint')?.value.trim() || '';
      this.state.settings.llmModel = this.settingsModal.querySelector('#set-llm-model')?.value.trim() || '';
      this.state.settings.llmApiKey = this.settingsModal.querySelector('#set-llm-key')?.value.trim() || '';
      this.saveState();
      this.updateBrandUI();
      this.switchTab(this.activeTab);
      close();
    });

    this.settingsModal.querySelector('#btn-export-pack')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(this.state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Ella英语课件包_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    this.settingsModal.querySelector('#input-import-pack')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (parsed.vocabUnits) this.state.vocabUnits = parsed.vocabUnits;
        if (parsed.readingPapers) this.state.readingPapers = parsed.readingPapers;
        if (parsed.grammarPapers) this.state.grammarPapers = parsed.grammarPapers;
        if (parsed.exercisePapers) this.state.exercisePapers = parsed.exercisePapers;
        if (parsed.listeningLesson) this.state.listeningLesson = parsed.listeningLesson;
        if (parsed.writingTasks) this.state.writingTasks = parsed.writingTasks;
        if (parsed.classRoster) this.state.classRoster = parsed.classRoster;
        if (parsed.brandTitle) this.state.brandTitle = parsed.brandTitle;
        this.saveState();
        this.updateBrandUI();
        this.switchTab(this.activeTab);
        close();
        alert('✅ 课件包导入成功！');
      } catch (err) {
        alert('课件包 JSON 解析失败：' + err.message);
      }
    });

    this.settingsModal.querySelector('#btn-reset-all')?.addEventListener('click', () => {
      if (!confirm('确认清空全部已导入的词库、阅读、语法、习题与写作课件吗？')) return;
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    });
  }
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

window.addEventListener('DOMContentLoaded', () => {
  window.__app = new ClassroomApp();
});
