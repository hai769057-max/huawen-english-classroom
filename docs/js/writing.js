// Module 4: ✍️ 写作升格 · 新高考应用文 (15分) & 读后续写 (25分)
// Blank-slate ready for real teacher prompts & student essays + built-in micro-skill upgrade cards.

import { WRITING_UPGRADE_BANK } from './data.js';
import { parseDocxFile } from './docx-parser.js';
import { translateParagraphs } from './translator.js';

export class WritingModule {
  constructor(rootEl, state, onSave) {
    this.root = rootEl;
    this.state = state;
    this.onSave = onSave;

    this.subType = 'continuation'; // 'continuation' | 'practical'
    this.taskIdx = 0;
    this.showSkillDrawer = true;
    this.translating = false;
    this.statusTip = '';
  }

  get filteredTasks() {
    return (this.state.writingTasks || []).filter(t => t.type === this.subType);
  }

  get currentTask() {
    const list = this.filteredTasks;
    if (!list.length) return null;
    if (this.taskIdx >= list.length) this.taskIdx = 0;
    return list[this.taskIdx];
  }

  render() {
    const list = this.filteredTasks;
    const task = this.currentTask;

    this.root.innerHTML = `
      <div class="writing-shell">
        <div class="writing-header">
          <div>
            <h2 class="writing-title">✍️ 新高考写作讲评与升格工作台（40 分）</h2>
            <p class="writing-sub">同屏对比「学生原稿 vs 高分升格范文」，配合右上角「✍️ 手写划线」红笔当堂批改</p>
          </div>
          <div class="writing-tabs-right">
            <div class="writing-type-pills">
              <button class="mode-pill ${this.subType === 'continuation' ? 'active' : ''}" data-wtype="continuation">📖 读后续写 (25分)</button>
              <button class="mode-pill ${this.subType === 'practical' ? 'active' : ''}" data-wtype="practical">📧 应用文写作 (15分)</button>
            </div>
            <button class="btn-royal" id="btn-new-writing">📤 导入 / 新建写作讲评</button>
          </div>
        </div>

        ${this.statusTip ? `<div class="exam-status-banner">${escapeHtml(this.statusTip)}</div>` : ''}

        ${!task ? this.renderEmptyWriting() : this.renderTaskStage(task, list)}

        <!-- Micro-Skill Reference Drawer (Tools, not demo textbook) -->
        <div class="writing-skills-panel">
          <div class="wsp-head">
            <h3>💡 ${this.subType === 'continuation' ? '读后续写 · 高频情绪/动作微技能升格卡' : '应用文 · 高频体裁审题结构与高分首尾句'}</h3>
            <button class="tiny-btn" id="btn-toggle-skill-drawer">${this.showSkillDrawer ? '收起参考卡' : '展开参考卡'}</button>
          </div>
          ${this.showSkillDrawer ? (this.subType === 'continuation' ? this.renderContinuationSkills() : this.renderPracticalFrameworks()) : ''}
        </div>

        ${this.renderImportWritingModal()}
      </div>
    `;

    this.bindEvents();
  }

  renderEmptyWriting() {
    const isCont = this.subType === 'continuation';
    return `
      <div class="empty-hub">
        <div class="empty-hub-icon">${isCont ? '📖' : '📧'}</div>
        <h3>暂未导入${isCont ? '读后续写' : '应用文'}讲评课件</h3>
        <p class="muted">支持上传 Word (<code>.docx</code>) / 文本 (<code>.txt</code>) 或直接粘贴${isCont ? '续写阅读材料 + 两段首句 + 学生习作 + 升格范文' : '应用文题干 + 学生原稿 + 升格范文'}，导入后支持大屏左右同屏对比批改。</p>
        <button class="btn-royal btn-lg" id="btn-empty-new-writing">📤 立即导入${isCont ? '读后续写' : '应用文'}题目与习作</button>
      </div>
    `;
  }

  renderTaskStage(task, list) {
    const isCont = task.type === 'continuation';
    return `
      <div class="writing-stage">
        <div class="writing-task-bar">
          <div class="wtb-left">
            <select id="writing-task-select" class="mini-select">
              ${list.map((t, idx) => `<option value="${idx}" ${idx === this.taskIdx ? 'selected' : ''}>${escapeHtml(t.title)}</option>`).join('')}
            </select>
            ${isCont && task.promptEn ? `
              <button class="tool-pill pill-emerald" id="btn-import-writing-zh">📥 导入标准译文</button>
              <button class="tool-pill pill-teal" id="btn-trans-writing-prompt" ${this.translating ? 'disabled' : ''}>
                ${this.translating ? '⏳ 正在翻译...' : '✨ 在线辅助翻译'}
              </button>
            ` : ''}
          </div>
          <div class="wtb-right">
            <button class="tiny-btn tiny-danger" id="btn-del-writing">删除本篇</button>
          </div>
        </div>

        <!-- Prompt / Reading Material Card -->
        <div class="writing-prompt-card">
          <div class="wpc-title">${isCont ? '📖 读后续写阅读材料与两段首句' : '📋 应用文审题题干'}</div>
          <div class="wpc-body">${escapeHtml(task.promptEn || '').replace(/\n/g, '<br/>')}</div>
          ${task.promptZh ? `<div class="passage-zh-box"><div class="zh-tag">续写原文语境参考译文</div><div>${escapeHtml(task.promptZh).replace(/\n/g, '<br/>')}</div></div>` : ''}
          ${isCont && (task.para1Start || task.para2Start) ? `
            <div class="cont-starters">
              ${task.para1Start ? `<div class="starter-line"><strong>Paragraph 1:</strong> ${escapeHtml(task.para1Start)}</div>` : ''}
              ${task.para2Start ? `<div class="starter-line"><strong>Paragraph 2:</strong> ${escapeHtml(task.para2Start)}</div>` : ''}
            </div>
          ` : ''}
        </div>

        <!-- Side-by-Side Comparison: Student Draft vs Upgraded Version -->
        <div class="writing-compare-grid">
          <div class="wc-col wc-student">
            <div class="wc-col-head">
              <span>📝 学生原稿 / 课堂实录（可直接编辑）</span>
              <span class="wc-tip">配合右上角红笔现场圈改病句</span>
            </div>
            <textarea id="wc-student-area" class="wc-textarea" rows="11" placeholder="粘贴学生习作，配合红笔手写批注当堂讲评...">${escapeHtml(task.studentDraft || '')}</textarea>
          </div>
          <div class="wc-col wc-upgraded">
            <div class="wc-col-head">
              <span>🌟 高分升格示范 / 范文对照（可直接编辑）</span>
              <span class="wc-tip">点击下方微技能卡片可一键插入高级句</span>
            </div>
            <textarea id="wc-upgraded-area" class="wc-textarea" rows="11" placeholder="粘贴或现场改写高分升格范文，与左侧原稿同屏对比...">${escapeHtml(task.upgradedSample || '')}</textarea>
          </div>
        </div>
      </div>
    `;
  }

  renderContinuationSkills() {
    return `
      <div class="skill-cards-grid">
        ${WRITING_UPGRADE_BANK.continuation.map((item, idx) => `
          <div class="skill-card">
            <div class="sc-head">
              <span class="sc-cat">${escapeHtml(item.category)}</span>
              <span class="sc-tag">${escapeHtml(item.skill)}</span>
            </div>
            <div class="sc-basic">普通：${escapeHtml(item.basic)}</div>
            <div class="sc-up">升格：${escapeHtml(item.upgraded)}</div>
            <div class="sc-zh">${escapeHtml(item.zh)}</div>
            <button class="tiny-btn" data-insert-sentence="${idx}" style="margin-top:6px">＋ 插入到右侧升格区</button>
          </div>
        `).join('')}
      </div>
    `;
  }

  renderPracticalFrameworks() {
    return `
      <div class="skill-cards-grid">
        ${WRITING_UPGRADE_BANK.practical.map((item, idx) => `
          <div class="skill-card">
            <div class="sc-head"><span class="sc-cat">${escapeHtml(item.genre)}</span></div>
            <div class="sc-zh"><strong>谋篇结构：</strong>${escapeHtml(item.structure)}</div>
            <div class="sc-up"><strong>开头金句：</strong>${escapeHtml(item.openLine)}</div>
            <div class="sc-up"><strong>结尾金句：</strong>${escapeHtml(item.closeLine)}</div>
            <button class="tiny-btn" data-insert-practical="${idx}" style="margin-top:6px">＋ 插入首尾句到升格区</button>
          </div>
        `).join('')}
      </div>
    `;
  }

  renderImportWritingModal() {
    const isCont = this.subType === 'continuation';
    return `
      <div class="modal-backdrop hidden" id="writing-import-modal">
        <div class="modal-card modal-lg">
          <div class="modal-head">
            <h3>📤 导入${isCont ? '读后续写 (25分)' : '应用文写作 (15分)'}讲评课件</h3>
            <button class="modal-close" id="close-writing-modal">✕</button>
          </div>
          <div class="modal-body">
            <label class="file-pick-box">
              <input type="file" id="writing-file-input" accept=".docx,.txt" hidden />
              <strong>📁 从本地 Word (.docx) 或文本 (.txt) 读取题目材料</strong>
              <span>读取后自动填入下方材料框，可再补充学生习作与范文</span>
            </label>
            <div class="form-group">
              <label>写作课题标题</label>
              <input type="text" id="wi-title" class="input-field" placeholder="${isCont ? '例如：高二周测读后续写 · 暴雨中的温暖' : '例如：高二应用文 · 科技节邀请信'}" />
            </div>
            <div class="form-group">
              <label>${isCont ? '续写阅读原文' : '应用文审题要求'}</label>
              <textarea id="wi-prompt" class="textarea-field" rows="5" placeholder="粘贴题目材料..."></textarea>
            </div>
            ${isCont ? `
              <div class="llm-grid">
                <div class="form-group">
                  <label>Paragraph 1 首句</label>
                  <input type="text" id="wi-p1" class="input-field" placeholder="Paragraph 1 given sentence..." />
                </div>
                <div class="form-group">
                  <label>Paragraph 2 首句</label>
                  <input type="text" id="wi-p2" class="input-field" placeholder="Paragraph 2 given sentence..." />
                </div>
              </div>
            ` : ''}
            <div class="llm-grid">
              <div class="form-group">
                <label>学生原稿（可选，上课时也可直接贴）</label>
                <textarea id="wi-student" class="textarea-field" rows="4" placeholder="粘贴学生习作原句..."></textarea>
              </div>
              <div class="form-group">
                <label>高分升格范文（可选）</label>
                <textarea id="wi-upgraded" class="textarea-field" rows="4" placeholder="粘贴或参考范文..."></textarea>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-outline" id="cancel-writing-modal">取消</button>
            <button class="btn-royal" id="confirm-writing-import">保存并开始讲评</button>
          </div>
        </div>
      </div>
    `;
  }

  bindEvents() {
    this.root.querySelectorAll('[data-wtype]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.subType = btn.dataset.wtype;
        this.taskIdx = 0;
        this.statusTip = '';
        this.render();
      });
    });

    const modal = this.root.querySelector('#writing-import-modal');
    const openM = () => modal?.classList.remove('hidden');
    const closeM = () => modal?.classList.add('hidden');
    this.root.querySelector('#btn-new-writing')?.addEventListener('click', openM);
    this.root.querySelector('#btn-empty-new-writing')?.addEventListener('click', openM);
    this.root.querySelector('#close-writing-modal')?.addEventListener('click', closeM);
    this.root.querySelector('#cancel-writing-modal')?.addEventListener('click', closeM);

    this.root.querySelector('#writing-file-input')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const text = f.name.toLowerCase().endsWith('.docx') ? (await parseDocxFile(f)).rawText : await f.text();
        this.root.querySelector('#wi-prompt').value = text;
        const ti = this.root.querySelector('#wi-title');
        if (ti && !ti.value) ti.value = f.name.replace(/\.[^.]+$/, '');
      } catch (err) {
        alert('文件读取失败：' + err.message);
      }
    });

    this.root.querySelector('#confirm-writing-import')?.addEventListener('click', () => {
      const title = (this.root.querySelector('#wi-title')?.value || '').trim() || (this.subType === 'continuation' ? '读后续写讲评' : '应用文写作讲评');
      const promptEn = (this.root.querySelector('#wi-prompt')?.value || '').trim();
      if (!promptEn) return alert('请粘贴或上传题目材料');
      const item = {
        id: 'w-' + Date.now(),
        type: this.subType,
        title,
        promptEn,
        promptZh: '',
        para1Start: (this.root.querySelector('#wi-p1')?.value || '').trim(),
        para2Start: (this.root.querySelector('#wi-p2')?.value || '').trim(),
        studentDraft: (this.root.querySelector('#wi-student')?.value || '').trim(),
        upgradedSample: (this.root.querySelector('#wi-upgraded')?.value || '').trim()
      };
      this.state.writingTasks.unshift(item);
      this.taskIdx = 0;
      this.onSave();
      closeM();
      this.render();
    });

    this.root.querySelector('#writing-task-select')?.addEventListener('change', (e) => {
      this.taskIdx = Number(e.target.value);
      this.render();
    });

    this.root.querySelector('#btn-del-writing')?.addEventListener('click', () => {
      const t = this.currentTask;
      if (!t || !confirm('确认删除这篇写作讲评吗？')) return;
      const idx = this.state.writingTasks.findIndex(x => x.id === t.id);
      if (idx >= 0) this.state.writingTasks.splice(idx, 1);
      this.taskIdx = 0;
      this.onSave();
      this.render();
    });

    // Live edit student draft & upgraded sample
    this.root.querySelector('#wc-student-area')?.addEventListener('input', (e) => {
      if (this.currentTask) { this.currentTask.studentDraft = e.target.value; this.onSave(); }
    });
    this.root.querySelector('#wc-upgraded-area')?.addEventListener('input', (e) => {
      if (this.currentTask) { this.currentTask.upgradedSample = e.target.value; this.onSave(); }
    });

    // Import authoritative translation for continuation prompt
    this.root.querySelector('#btn-import-writing-zh')?.addEventListener('click', () => {
      const t = this.currentTask;
      if (!t) return;
      const edited = prompt('粘贴或编辑续写阅读原文的权威标准中文译文：', t.promptZh || '');
      if (edited !== null) {
        t.promptZh = edited.trim();
        this.statusTip = '✅ 已保存权威续写原文中文译文。';
        this.onSave();
        this.render();
      }
    });

    // Translate continuation prompt
    this.root.querySelector('#btn-trans-writing-prompt')?.addEventListener('click', async () => {
      const t = this.currentTask;
      if (!t || !t.promptEn) return;
      this.translating = true;
      this.statusTip = '正在调用所选权威翻译端口翻译续写阅读原文...';
      this.render();
      try {
        const paras = t.promptEn.split(/\n+/).filter(Boolean).map((en, i) => ({ id: 'wp-' + i, en, zh: '' }));
        const out = await translateParagraphs(paras, this.state.settings);
        t.promptZh = out.map(p => p.zh).join('\n');
        this.statusTip = '✅ 续写阅读原文译文已生成。';
        this.onSave();
      } catch (err) {
        this.statusTip = '⚠️ ' + err.message;
      } finally {
        this.translating = false;
        this.render();
      }
    });

    this.root.querySelector('#btn-toggle-skill-drawer')?.addEventListener('click', () => {
      this.showSkillDrawer = !this.showSkillDrawer;
      this.render();
    });

    // Insert upgraded sentences into comparison area
    this.root.querySelectorAll('[data-insert-sentence]').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = WRITING_UPGRADE_BANK.continuation[Number(btn.dataset.insertSentence)];
        if (!item) return;
        const area = this.root.querySelector('#wc-upgraded-area');
        if (area && this.currentTask) {
          area.value = (area.value ? area.value + '\n' : '') + item.upgraded;
          this.currentTask.upgradedSample = area.value;
          this.onSave();
        } else {
          navigator.clipboard?.writeText(item.upgraded).catch(() => {});
          alert('已复制高分升格句（导入写作任务后可直接一键插入）：\n' + item.upgraded);
        }
      });
    });
    this.root.querySelectorAll('[data-insert-practical]').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = WRITING_UPGRADE_BANK.practical[Number(btn.dataset.insertPractical)];
        if (!item) return;
        const snippet = `${item.openLine}\n\n[主体段落]\n\n${item.closeLine}`;
        const area = this.root.querySelector('#wc-upgraded-area');
        if (area && this.currentTask) {
          area.value = (area.value ? area.value + '\n\n' : '') + snippet;
          this.currentTask.upgradedSample = area.value;
          this.onSave();
        } else {
          navigator.clipboard?.writeText(snippet).catch(() => {});
          alert('已复制应用文首尾金句模板！');
        }
      });
    });
  }
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
