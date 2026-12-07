// Main Application Coordinator for 深圳市华文高级中学 · 高中英语智慧课堂

import {
  DEFAULT_SCHOOL_NAME,
  INITIAL_VOCAB_UNITS,
  INITIAL_EXAM_PAPERS,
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

const STORAGE_KEY = 'huawen_english_classroom_v2';

function loadInitialState() {
  const fallback = {
    schoolName: DEFAULT_SCHOOL_NAME,
    activeTab: 'exam',
    vocabUnits: structuredClone(INITIAL_VOCAB_UNITS),
    examPapers: structuredClone(INITIAL_EXAM_PAPERS),
    listeningLesson: structuredClone(INITIAL_LISTENING_LESSON),
    writingTasks: structuredClone(INITIAL_WRITING_TASKS),
    classRoster: [...DEFAULT_CLASS_ROSTER],
    vocabConfig: null,
    settings: {
      translationMode: 'free_api', // 'offline' | 'free_api' | 'llm_byok'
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
    this.activeTab = this.state.activeTab || 'vocab';

    this.vocabRoot = document.getElementById('panel-vocab');
    this.examRoot = document.getElementById('panel-exam');
    this.listenRoot = document.getElementById('panel-listening');
    this.writingRoot = document.getElementById('panel-writing');
    this.settingsModal = document.getElementById('settings-modal');

    this.saveState = () => {
      try {
        const toSave = {
          ...this.state,
          activeTab: this.activeTab,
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

    this.vocabMod = new VocabModule(this.vocabRoot, this.state, this.saveState);
    this.examMod = new ExamModule(this.examRoot, this.state, this.saveState, () => this.openSettings());
    this.listenMod = new ListeningModule(this.listenRoot, this.state, this.saveState);
    this.writingMod = new WritingModule(this.writingRoot, this.state, this.saveState);

    this.whiteboard = new WhiteboardAnnotator(
      document.getElementById('whiteboard-canvas'),
      document.getElementById('whiteboard-toolbar')
    );
    this.rollCall = new RollCallModal(document.getElementById('rollcall-modal'), this.state, this.saveState);
    this.timer = new ExamTimerWidget(document.getElementById('timer-widget'));

    this.initWatermark();
    this.bindGlobalUI();
    this.switchTab(this.activeTab);
    this.updateSchoolTitleUI();
  }

  initWatermark() {
    const el = document.getElementById('site-watermark');
    if (!el) return;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="170">
      <text x="130" y="92" text-anchor="middle" fill="rgba(15, 23, 42, 0.055)" font-size="22" font-weight="700" font-family="PingFang SC, Microsoft YaHei, sans-serif" transform="rotate(-24 130 85)">高楠自用</text>
    </svg>`;
    el.style.backgroundImage = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
  }

  updateSchoolTitleUI() {
    const el = document.getElementById('nav-school-name');
    if (el) el.textContent = this.state.schoolName || DEFAULT_SCHOOL_NAME;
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
    this.examRoot.classList.toggle('hidden', tab !== 'exam');
    this.listenRoot.classList.toggle('hidden', tab !== 'listening');
    this.writingRoot.classList.toggle('hidden', tab !== 'writing');

    if (tab === 'vocab') this.vocabMod.render();
    else if (tab === 'exam') this.examMod.render();
    else if (tab === 'listening') this.listenMod.render();
    else if (tab === 'writing') this.writingMod.render();

    this.saveState();
  }

  bindGlobalUI() {
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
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
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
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
        if (this.whiteboard.drawingEnabled) this.whiteboard.setDrawingEnabled(false);
        return;
      }

      if (this.activeTab === 'vocab') this.vocabMod.handleKey(e);
      else if (this.activeTab === 'listening') this.listenMod.handleKey(e);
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
            <label>学校名称（显示在顶部导航栏）</label>
            <input type="text" id="set-school-name" class="input-field" value="${escapeHtml(this.state.schoolName)}" />
          </div>

          <div class="form-group">
            <label>选择「试卷与听力原文」翻译引擎模式（可随时切换）</label>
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
              <label>官方 API Key（仅保存在当前浏览器本地，绝不上传至任何第三方）</label>
              <input type="password" id="set-llm-key" class="input-field" value="${escapeHtml(s.llmApiKey)}" placeholder="sk-..." />
            </div>
          </div>

          <div class="courseware-pack-box">
            <h4>💾 离线课件包导入 / 导出（家中备课 → 教室一键载入）</h4>
            <p class="muted">把你自建的词库、助记配图、双语试卷和听力打点数据打包成一个 <code>.json</code> 文件，带到教室电脑断网也能一键打开上课。</p>
            <div class="manage-btn-row">
              <button class="btn-outline" id="btn-export-pack">⬇ 导出全部课件包 (.json)</button>
              <label class="btn-outline">
                ⬆ 导入课件包 (.json)
                <input type="file" id="input-import-pack" accept=".json" hidden />
              </label>
              <button class="btn-outline btn-danger-outline" id="btn-reset-demo">🗑 清空全部已导入课件</button>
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
        const box = this.settingsModal.querySelector('#llm-config-box');
        box?.classList.toggle('hidden', e.target.value !== 'llm_byok');
      });
    });

    this.settingsModal.querySelector('#set-llm-provider')?.addEventListener('change', (e) => {
      const preset = LLM_PRESETS[e.target.value];
      if (!preset) return;
      this.settingsModal.querySelector('#set-llm-endpoint').value = preset.endpoint;
      this.settingsModal.querySelector('#set-llm-model').value = preset.model;
    });

    this.settingsModal.querySelector('#set-save')?.addEventListener('click', () => {
      this.state.schoolName = this.settingsModal.querySelector('#set-school-name').value.trim() || DEFAULT_SCHOOL_NAME;
      const modeRadio = this.settingsModal.querySelector('input[name="trans-mode"]:checked');
      this.state.settings.translationMode = modeRadio ? modeRadio.value : 'free_api';
      this.state.settings.llmProvider = this.settingsModal.querySelector('#set-llm-provider')?.value || 'qwen';
      this.state.settings.llmEndpoint = this.settingsModal.querySelector('#set-llm-endpoint')?.value.trim() || '';
      this.state.settings.llmModel = this.settingsModal.querySelector('#set-llm-model')?.value.trim() || '';
      this.state.settings.llmApiKey = this.settingsModal.querySelector('#set-llm-key')?.value.trim() || '';
      this.saveState();
      this.updateSchoolTitleUI();
      if (this.activeTab === 'exam') this.examMod.render();
      close();
    });

    this.settingsModal.querySelector('#btn-export-pack')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(this.state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `华文高中英语课件包_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    this.settingsModal.querySelector('#input-import-pack')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (parsed.vocabUnits) this.state.vocabUnits = parsed.vocabUnits;
        if (parsed.examPapers) this.state.examPapers = parsed.examPapers;
        if (parsed.listeningLesson) this.state.listeningLesson = parsed.listeningLesson;
        if (parsed.writingTasks) this.state.writingTasks = parsed.writingTasks;
        if (parsed.classRoster) this.state.classRoster = parsed.classRoster;
        if (parsed.schoolName) this.state.schoolName = parsed.schoolName;
        this.saveState();
        this.updateSchoolTitleUI();
        this.switchTab(this.activeTab);
        close();
        alert('✅ 课件包导入成功！');
      } catch (err) {
        alert('课件包 JSON 解析失败：' + err.message);
      }
    });

    this.settingsModal.querySelector('#btn-reset-demo')?.addEventListener('click', () => {
      if (!confirm('确认清空全部已导入的词库、试卷、听力与写作课件吗？')) return;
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
