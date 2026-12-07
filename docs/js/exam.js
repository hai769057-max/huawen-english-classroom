// Module 2: 试卷讲评 · 新高考全题型（阅读理解 / 七选五 / 完形填空 / 语法填空）
// Blank-slate ready for real teacher imports (.docx / .txt / .json / paste).

import { parseDocxFile, parseRawExamText, parseExamSection } from './docx-parser.js';
import {
  translateParagraphs,
  findSecondaryMeaningsInText,
  analyzeComplexSentences,
  lookupAuthoritativeWord,
  autoAnalyzeExamSection,
  TRANSLATION_MODES
} from './translator.js';

export class ExamModule {
  constructor(rootEl, state, onSave, onOpenSettings, config = {}) {
    this.root = rootEl;
    this.state = state;
    this.onSave = onSave;
    this.onOpenSettings = onOpenSettings;
    this.config = Object.assign({
      storageField: 'readingPapers',
      heading: '📖 阅读讲评 · 语境融合翻译',
      subtitle: '支持阅读理解 A/B/C/D 与七选五讲评，融合语境翻译、熟词生义与长难句拆解',
      defaultPreset: 'reading',
      quickCards: [
        { type: 'reading', icon: '📖', title: '导入阅读理解 (A/B/C/D)', desc: '左右分栏讲评、单段语境翻译、熟词生义与长难句拆解' },
        { type: 'seven_five', icon: '🧩', title: '导入七选五 (阅读第二节)', desc: '原文嵌空 + A–G 候选句池 + 代词/转折词逻辑线索高亮' },
        { type: 'auto', icon: '📑', title: '多篇阅读整套导入', desc: '一次上传含多篇阅读或七选五的 Word / 文本自动分节' }
      ]
    }, config);

    this.paperIdx = 0;
    this.sectionIdx = 0;
    this.subMode = 'walkthrough'; // 'quick' | 'walkthrough' | 'vocab_grammar' | 'stats'
    this.fontScale = 100;
    this.showAllTrans = false;
    this.hideAnswers = false;
    this.highlightSecondary = true;
    this.highlightLogicClues = true;
    this.expandedParas = new Set();
    this.revealedGaps = new Set();
    this.activeQId = null;
    this.translating = false;
    this.translateStatus = '';

    this.uploadMode = 'new_paper';
    this.uploadPresetType = this.config.defaultPreset;
  }

  get papersList() {
    const field = this.config.storageField;
    if (!this.state[field]) this.state[field] = [];
    return this.state[field];
  }

  get currentPaper() {
    const list = this.papersList;
    if (!list.length) return null;
    if (this.paperIdx >= list.length) this.paperIdx = 0;
    return list[this.paperIdx];
  }

  get currentSection() {
    const p = this.currentPaper;
    if (!p || !p.sections.length) return null;
    if (this.sectionIdx >= p.sections.length) this.sectionIdx = 0;
    return p.sections[this.sectionIdx];
  }

  render() {
    const paper = this.currentPaper;
    const sec = this.currentSection;
    const transModeInfo = TRANSLATION_MODES[this.state.settings.translationMode || 'free_api'];

    if (!paper || !sec) {
      this.root.innerHTML = `
        <div class="exam-shell">
          <div class="exam-banner">
            <div class="exam-banner-left">
              <h2 class="exam-paper-title">${escapeHtml(this.config.heading)}</h2>
              <div class="exam-paper-sub">${escapeHtml(this.config.subtitle)}</div>
            </div>
            <div class="exam-banner-right">
              <span class="banner-pill">当前译库：${escapeHtml(transModeInfo.name)}</span>
              <button class="btn-banner-upload" id="btn-empty-upload-auto">📤 上传 Word / 文本</button>
            </div>
          </div>

          <div class="empty-hub">
            <div class="empty-hub-icon">📂</div>
            <h3>暂未导入课件，请选择下方入口快速上传或粘贴</h3>
            <p class="muted">支持离线直读 Word（<code>.docx</code>）、纯文本（<code>.txt</code>）、课件包（<code>.json</code>）或直接复制粘贴内容；导入后即可使用融合语境翻译、熟词生义标亮、长难句拆解与左下角随屏滚动笔盒批注。</p>

            <div class="type-launch-grid">
              ${this.config.quickCards.map(c => `
                <button class="type-launch-card" data-quick-import="${c.type}">
                  <span class="tl-icon">${c.icon}</span>
                  <strong>${escapeHtml(c.title)}</strong>
                  <span>${escapeHtml(c.desc)}</span>
                </button>
              `).join('')}
            </div>
          </div>
          ${this.renderUploadModal()}
        </div>
      `;
      this.bindEmptyEvents();
      return;
    }

    const secType = sec.sectionType || 'reading';

    this.root.innerHTML = `
      <div class="exam-shell">
        <div class="exam-banner">
          <div class="exam-banner-left">
            <h2 class="exam-paper-title">${escapeHtml(paper.title)}</h2>
            <div class="exam-paper-sub">${escapeHtml(paper.subtitle)}</div>
          </div>
          <div class="exam-banner-right">
            <select id="exam-paper-select" class="banner-select" aria-label="切换试卷">
              ${this.papersList.map((p, idx) => `
                <option value="${idx}" ${idx === this.paperIdx ? 'selected' : ''}>[${escapeHtml(p.book)}] ${escapeHtml(p.title.slice(0, 26))}</option>
              `).join('')}
            </select>
            <button class="btn-banner-sub" id="btn-append-section">＋ 追加题型</button>
            <button class="btn-banner-upload" id="btn-open-upload-paper">📤 新建/上传试卷</button>
            <button class="btn-banner-danger" id="btn-del-paper" title="删除当前试卷">删</button>
          </div>
        </div>

        <div class="exam-toolbar-top">
          <div class="exam-mode-pills">
            ${this.renderModePill('quick', '答案速查')}
            ${this.renderModePill('walkthrough', '逐题讲评')}
            ${this.renderModePill('vocab_grammar', '词汇 · 长难句')}
            ${this.renderModePill('stats', `统计 · ${(paper.stats || []).length} 题`)}
          </div>

          <div class="exam-tool-controls">
            <div class="font-zoom-group" title="调节大屏阅读字号">
              <button class="zoom-btn" id="btn-font-dec">A-</button>
              <span class="zoom-val">${this.fontScale}%</span>
              <button class="zoom-btn" id="btn-font-inc">A+</button>
              <button class="zoom-btn" id="btn-font-reset">默认</button>
            </div>
            ${secType === 'seven_five' ? `
              <button class="tool-pill ${this.highlightLogicClues ? 'pill-blue-on' : ''}" id="btn-toggle-logic">🔗 逻辑线索高亮</button>
            ` : ''}
            <button class="tool-pill ${this.highlightSecondary ? 'pill-amber-on' : ''}" id="btn-toggle-secondary">💡 熟词生义</button>
            <button class="tool-pill ${this.showAllTrans ? 'pill-blue-on' : ''}" id="btn-toggle-all-trans">显示全部翻译</button>
            <button class="tool-pill ${this.hideAnswers ? 'pill-rose-on' : ''}" id="btn-toggle-hide-ans">${this.hideAnswers ? '🔓 显示答案' : '🙈 隐藏答案（自测）'}</button>
            <button class="tool-pill pill-purple" id="btn-auto-analyze" ${this.translating ? 'disabled' : ''} title="即使上传的是完全空白无答案的试卷，也能自动定位原文证据句并生成解析">🧠 智能解析与定位出处</button>
            <button class="tool-pill pill-emerald" id="btn-open-import-zh" title="上传或粘贴权威标准中文译文，按段自动对齐">📥 导入标准译文</button>
            <button class="tool-pill pill-teal" id="btn-run-context-trans" ${this.translating ? 'disabled' : ''}>
              ${this.translating ? '⏳ 正在翻译...' : '✨ 在线辅助翻译'}
            </button>
            <button class="tool-pill" onclick="window.print()">🖨 打印 / PDF</button>
          </div>
        </div>

        <div class="exam-toolbar-sub">
          <div class="exam-section-tabs">
            ${paper.sections.map((s, idx) => `
              <button class="sec-tab ${idx === this.sectionIdx ? 'active' : ''}" data-sec-idx="${idx}">
                ${typeIcon(s.sectionType)} ${escapeHtml(s.tabName)}
              </button>
            `).join('')}
          </div>
          <div class="exam-tip-line">
            <span>译库：<strong>${escapeHtml(transModeInfo.name)}</strong></span>
            <button class="link-inline-btn" id="btn-exam-switch-engine">切换端口</button>
            <span class="tip-sep">|</span>
            <span>双击任意英文单词 → 权威词典查词</span>
          </div>
        </div>

        ${this.translateStatus ? `<div class="exam-status-banner">${escapeHtml(this.translateStatus)}</div>` : ''}

        <div class="exam-content-area" style="--exam-scale:${this.fontScale / 100}">
          ${this.subMode === 'walkthrough' ? this.renderWalkthroughByType(sec) :
            this.subMode === 'quick' ? this.renderQuickAnswers(paper) :
            this.subMode === 'vocab_grammar' ? this.renderVocabGrammar(sec) :
            this.renderStats(paper)}
        </div>

        ${this.renderUploadModal()}
        ${this.renderImportZhModal(sec)}
        <div class="word-popover hidden" id="word-lookup-popover"></div>
      </div>
    `;

    this.bindEvents();
  }

  renderUploadModal() {
    const isAppend = this.uploadMode === 'append_section';
    return `
      <div class="modal-backdrop hidden" id="upload-paper-modal">
        <div class="modal-card modal-lg">
          <div class="modal-head">
            <h3>${isAppend ? '＋ 追加新题型板块到当前试卷' : '📤 导入试卷 / 试题（全题型自动识别）'}</h3>
            <button class="modal-close" id="close-upload-modal">✕</button>
          </div>
          <div class="modal-body">
            <label class="file-pick-box">
              <input type="file" id="exam-file-input" accept=".docx,.txt,.md,.json" hidden />
              <strong>📁 选择本地 Word (.docx) / 文本 (.txt) / 课件包 (.json)</strong>
              <span>离线直读 .docx 无需联网插件；也可直接在下方文本框粘贴试题</span>
            </label>

            <div class="llm-grid">
              <div class="form-group">
                <label>题型识别模式</label>
                <select id="upload-section-type" class="input-field">
                  ${!isAppend ? `<option value="auto" ${this.uploadPresetType === 'auto' ? 'selected' : ''}>✨ 自动识别题型 / 整卷自动分节</option>` : ''}
                  <option value="reading" ${this.uploadPresetType === 'reading' ? 'selected' : ''}>📖 阅读理解（A/B/C/D 篇）</option>
                  <option value="seven_five" ${this.uploadPresetType === 'seven_five' ? 'selected' : ''}>🧩 七选五（嵌空 + A–G 候选池）</option>
                  <option value="cloze" ${this.uploadPresetType === 'cloze' ? 'selected' : ''}>🎯 完形填空（15 空原文嵌空）</option>
                  <option value="grammar" ${this.uploadPresetType === 'grammar' ? 'selected' : ''}>🔤 语法填空（10 空有/无提示词）</option>
                </select>
              </div>
              <div class="form-group">
                <label>${isAppend ? '本板块标签名（如：七选五 / 完形填空）' : '试卷标题'}</label>
                <input type="text" id="upload-paper-title" class="input-field" placeholder="${isAppend ? '例如：阅读 B 篇 / 七选五 / 完形填空' : '例如：高二英语第十五周周测'}" />
              </div>
            </div>

            <div class="form-group">
              <label>试题原文内容（支持粘贴中英隔行双语、带答案与解析）</label>
              <textarea id="upload-paper-text" class="textarea-field" rows="8" placeholder="粘贴示例提示：&#10;• 阅读：直接粘贴英文段落 + 1. 题干 + A. B. C. D. + 答案: C&#10;• 七选五：段落中用 ___36___ 或 (36) 标空，下方附 A. ~ G. 七个候选句 + 答案: 36-C 37-A...&#10;• 完形：文中用 ___41___ 或 (41) 标空，下方附 41. A. xxx B. xxx C. xxx D. xxx&#10;• 语法填空：文中写 ___56___ (develop) 或 ___57___，下方附 56. developing"></textarea>
            </div>
            <div class="form-group">
              <label>权威标准中文译文（选填 · 每段一行，导入时自动按段绑定到英文段落）</label>
              <textarea id="upload-paper-zh" class="textarea-field" rows="4" placeholder="如果手头已有教辅/教研组标准中文译文，可直接粘贴到这里（一段一行），跳过在线机翻！"></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-outline" id="cancel-upload-modal">取消</button>
            <button class="btn-royal" id="confirm-upload-paper">${isAppend ? '追加到当前试卷' : '立即解析并进入讲评'}</button>
          </div>
        </div>
      </div>
    `;
  }

  renderImportZhModal(sec) {
    const paras = sec?.paragraphs || [];
    return `
      <div class="modal-backdrop hidden" id="import-zh-modal">
        <div class="modal-card modal-lg">
          <div class="modal-head">
            <h3>📥 导入 / 精校权威标准中文译文（共 ${paras.length} 段）</h3>
            <button class="modal-close" id="close-zh-modal">✕</button>
          </div>
          <div class="modal-body">
            <label class="file-pick-box">
              <input type="file" id="zh-file-input" accept=".docx,.txt,.md" hidden />
              <strong>📁 上传标准译文 Word (.docx) 或文本 (.txt)</strong>
              <span>读取后自动按段落拆分，点击「一键按段填入下方」即可与英文逐段绑定</span>
            </label>
            <div class="form-group">
              <label>方式一：整篇粘贴标准中文译文（按段落换行自动对齐）</label>
              <textarea id="zh-bulk-paste" class="textarea-field" rows="4" placeholder="粘贴权威标准中文译文（一段一行），然后点击右侧按钮一键按段分发..."></textarea>
              <div class="manage-btn-row">
                <button class="btn-emerald" id="btn-distribute-zh">⬇ 一键按段对齐到下方逐段框</button>
              </div>
            </div>
            <div class="form-group">
              <label>方式二：逐段中英对照精校（可直接修改任意段落）</label>
              <div class="zh-align-list">
                ${paras.map((p, idx) => `
                  <div class="zh-align-item">
                    <div class="zh-align-en"><strong>第 ${idx + 1} 段：</strong>${escapeHtml(p.en)}</div>
                    <textarea class="textarea-field zh-para-input" data-zh-idx="${idx}" rows="2" placeholder="输入第 ${idx + 1} 段标准中文译文...">${escapeHtml(p.zh || '')}</textarea>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-outline" id="cancel-zh-modal">取消</button>
            <button class="btn-royal" id="save-zh-modal">保存标准译文并展示</button>
          </div>
        </div>
      </div>
    `;
  }

  renderModePill(id, label) {
    return `<button class="mode-pill ${this.subMode === id ? 'active' : ''}" data-emode="${id}">${label}</button>`;
  }

  renderWalkthroughByType(sec) {
    const t = sec.sectionType || 'reading';
    if (t === 'seven_five') return this.renderSevenFiveView(sec);
    if (t === 'cloze') return this.renderClozeView(sec);
    if (t === 'grammar') return this.renderGrammarView(sec);
    return this.renderReadingView(sec);
  }

  // ==================== 1. Reading View ====================
  renderReadingView(sec) {
    const allText = (sec.paragraphs || []).map(p => p.en).join(' ');
    const secMeanings = findSecondaryMeaningsInText(allText);

    return `
      <div class="exam-split-grid">
        <article class="exam-passage-pane" id="exam-passage-pane">
          <div class="passage-header-line">
            <h3 class="passage-title">📖 ${escapeHtml(sec.title)}</h3>
            <span class="passage-type-badge">${escapeHtml(sec.typeTag || '阅读理解')}</span>
          </div>
          ${this.renderParagraphList(sec, 'reading')}
          ${this.renderSecondarySummary(secMeanings)}
        </article>

        <aside class="exam-questions-pane" id="exam-questions-pane">
          <div class="q-pane-header">
            <span>${escapeHtml(sec.tabName)} · 共 ${(sec.questions || []).length} 题</span>
            <button class="tiny-btn" id="btn-add-question">＋ 手动加题</button>
          </div>
          ${(sec.questions || []).length === 0 ? `
            <div class="empty-q-box">
              <p>当前为纯文章语篇（暂未检测到选择题）。</p>
              <p class="muted">可直接点击顶部「✨ 一键语境翻译本篇」、切换「词汇 · 长难句」看自动结构拆解，或点右上角「✍️ 手写划线」带全班精读画主谓宾。</p>
            </div>
          ` : sec.questions.map(q => this.renderQuestionCard(q)).join('')}
        </aside>
      </div>
    `;
  }

  // ==================== 2. Seven-Choose-Five (七选五) View ====================
  renderSevenFiveView(sec) {
    const pool = sec.candidatePool || [];
    const qs = sec.questions || [];
    const matchedLetters = new Map();
    qs.forEach(q => { if (q.answer) matchedLetters.set(q.answer.toUpperCase(), q.num); });

    return `
      <div class="exam-split-grid">
        <article class="exam-passage-pane" id="exam-passage-pane">
          <div class="passage-header-line">
            <h3 class="passage-title">🧩 ${escapeHtml(sec.title)}</h3>
            <span class="passage-type-badge">点击文中空位可单独揭晓答案</span>
          </div>
          ${this.highlightLogicClues ? `
            <div class="clue-legend-bar">
              <span>逻辑线索图例：</span>
              <span class="clue-pronoun">代词指代 (it/they/this/such)</span>
              <span class="clue-connector">逻辑衔接 (however/instead/therefore)</span>
            </div>
          ` : ''}
          ${this.renderParagraphList(sec, 'seven_five')}
        </article>

        <aside class="exam-questions-pane" id="exam-questions-pane">
          <div class="q-pane-header">
            <span>A–G 七选五候选句池（共 ${pool.length} 项）</span>
            <button class="tiny-btn" id="btn-sf-edit-answers">✎ 录入/核对 5 空答案</button>
          </div>
          ${pool.length === 0 ? `<div class="empty-q-box">未检测到 A–G 候选句，请确认每条候选句以 <code>A.</code> ~ <code>G.</code> 开头。</div>` : `
            <div class="sf-pool-list">
              ${pool.map(opt => {
                const matchedNum = matchedLetters.get(opt.label);
                const showMatch = !this.hideAnswers && matchedNum;
                const enHtml = this.highlightLogicClues ? highlightLogicText(escapeHtml(opt.text)) : escapeHtml(opt.text);
                return `
                  <div class="sf-opt-card ${showMatch ? 'sf-opt-used' : ''}">
                    <div class="sf-opt-head">
                      <span class="sf-letter">${escapeHtml(opt.label)}</span>
                      ${showMatch ? `<span class="sf-match-pill">✓ 填入第 ${matchedNum} 空</span>` : '<span class="sf-unused-pill">干扰项 / 待定</span>'}
                    </div>
                    <div class="sf-opt-en">${enHtml}</div>
                    ${opt.zh ? `<div class="sf-opt-zh">${escapeHtml(opt.zh)}</div>` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </aside>
      </div>
    `;
  }

  // ==================== 3. Cloze (完形填空 15 空) View ====================
  renderClozeView(sec) {
    const qs = sec.questions || [];
    return `
      <div class="exam-split-grid">
        <article class="exam-passage-pane" id="exam-passage-pane">
          <div class="passage-header-line">
            <h3 class="passage-title">🎯 ${escapeHtml(sec.title)}</h3>
            <span class="passage-type-badge">点击文中空号 → 联动右侧选项</span>
          </div>
          ${this.renderParagraphList(sec, 'cloze')}
        </article>

        <aside class="exam-questions-pane" id="exam-questions-pane">
          <div class="q-pane-header">
            <span>完形选项与语境解析（共 ${qs.length} 空）</span>
            <span class="muted">点击选项字母可现场标为正确答案</span>
          </div>
          ${qs.length === 0 ? `<div class="empty-q-box">暂未解析到完形选项行，请按 <code>41. A. word1 B. word2 C. word3 D. word4</code> 格式粘贴。</div>` :
            qs.map(q => {
              const isFocused = this.activeQId === q.id;
              return `
                <div class="q-card cloze-q-card ${isFocused ? 'q-card-focused' : ''}" id="qcard-${q.id}">
                  <div class="cloze-card-head">
                    <span class="q-num-badge">${q.num}</span>
                    <div class="cloze-4opts">
                      ${(q.options || []).map(opt => {
                        const isAns = !this.hideAnswers && opt.label === q.answer;
                        return `<button class="cloze-opt-pill ${isAns ? 'correct' : ''}" data-set-ans-qid="${q.id}" data-ans-letter="${opt.label}">
                          <strong>${opt.label}.</strong> ${escapeHtml(opt.text)}
                        </button>`;
                      }).join('')}
                    </div>
                    <button class="btn-locate-origin" data-locate-q="${q.id}" title="定位到左侧文中该空">定位 ↩</button>
                  </div>
                  ${!this.hideAnswers && q.analysis ? `<div class="cloze-note">解析：${escapeHtml(q.analysis)}</div>` : ''}
                </div>
              `;
            }).join('')}
        </aside>
      </div>
    `;
  }

  // ==================== 4. Grammar Filling (语法填空 10 空) View ====================
  renderGrammarView(sec) {
    const qs = sec.questions || [];
    return `
      <div class="exam-split-grid">
        <article class="exam-passage-pane" id="exam-passage-pane">
          <div class="passage-header-line">
            <h3 class="passage-title">🔤 ${escapeHtml(sec.title)}</h3>
            <span class="passage-type-badge">点击文中空位 → 逐空揭晓答案</span>
          </div>
          ${this.renderParagraphList(sec, 'grammar')}
        </article>

        <aside class="exam-questions-pane" id="exam-questions-pane">
          <div class="q-pane-header">
            <span>语法考点逐空清单（共 ${qs.length} 空）</span>
            <button class="tiny-btn" id="btn-gr-reveal-all">👁 全部揭晓</button>
          </div>
          ${qs.length === 0 ? `<div class="empty-q-box">请在文中用 <code>___56___ (develop)</code> 或 <code>___57___</code> 标记语法填空空位。</div>` :
            qs.map(q => {
              const isFocused = this.activeQId === q.id;
              const isShown = !this.hideAnswers || this.revealedGaps.has(String(q.num));
              return `
                <div class="q-card ${isFocused ? 'q-card-focused' : ''}" id="qcard-${q.id}">
                  <div class="q-card-head">
                    <div class="q-stem-row">
                      <span class="q-num-badge">${q.num}</span>
                      <span class="q-stem-text">
                        ${q.hasHint ? `提示词：<code>${escapeHtml(q.hint)}</code>` : '无提示词（虚词 / 从句连词）'}
                      </span>
                    </div>
                    <div class="q-card-head-ops">
                      <button class="btn-locate-origin" data-locate-q="${q.id}">定位原文 ↩</button>
                      <button class="tiny-btn" data-edit-gr-q="${q.id}">✎ 编辑</button>
                    </div>
                  </div>
                  <div class="q-tags-row">
                    <span class="q-tag ${q.hasHint ? 'q-tag-primary' : 'q-tag-amber'}">${q.hasHint ? '有提示词' : '无提示词'}</span>
                    <span class="q-tag">答案：<strong class="qa-ans">${isShown ? escapeHtml(q.answer || '点击右上角填入') : '已隐藏（点空揭晓）'}</strong></span>
                  </div>
                  ${isShown ? `<div class="cloze-note">${escapeHtml(q.analysis || '')}</div>` : ''}
                </div>
              `;
            }).join('')}
        </aside>
      </div>
    `;
  }

  renderParagraphList(sec, mode) {
    return (sec.paragraphs || []).map((p, idx) => {
      const showZh = this.showAllTrans || this.expandedParas.has(p.id);
      return `
        <div class="passage-para-block" data-para-id="${p.id}">
          <p class="passage-en-text">
            ${this.renderParagraphHtml(p, sec, mode)}
            <button class="inline-zh-btn ${showZh ? 'open' : ''}" data-toggle-para="${p.id}" title="展开/收起本段语境翻译">译</button>
          </p>
          ${showZh ? `
            <div class="passage-zh-box">
              <div class="zh-box-head">
                <span class="zh-tag">融合语境译文 · 第 ${idx + 1} 段</span>
                <button class="tiny-link-btn" data-edit-para="${p.id}">✎ 微调译文</button>
              </div>
              <div class="zh-box-body">${escapeHtml(p.zh || '暂无译文，点击顶部「✨ 一键语境翻译本篇」或右侧「✎ 微调译文」')}</div>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  renderParagraphHtml(p, sec, mode) {
    let html = escapeHtml(p.en || '');

    // Interactive inline blanks for seven_five / cloze / grammar
    if (mode === 'seven_five' || mode === 'cloze' || mode === 'grammar') {
      const qs = sec.questions || [];
      const blankRx = /(?:_{2,}\s*(\d{1,2})\s*_{2,}|\(\s*(\d{1,2})\s*\)|\[\s*(\d{1,2})\s*\])(?:\s*[\(（]([A-Za-z\s'\-]+)[\)）])?/g;
      html = html.replace(blankRx, (full, n1, n2, n3, hint) => {
        const num = Number(n1 || n2 || n3);
        const q = qs.find(x => x.num === num);
        const isRev = !this.hideAnswers || this.revealedGaps.has(String(num));
        let display = `${num}`;

        if (mode === 'seven_five') {
          display = (isRev && q?.answer) ? `${num} · ${q.answer}` : `空 ${num}`;
        } else if (mode === 'cloze') {
          const ansOpt = q?.options?.find(o => o.label === q.answer);
          display = (isRev && ansOpt) ? `${num}. ${ansOpt.text}` : `${num}`;
        } else if (mode === 'grammar') {
          const hintStr = hint ? ` (${hint})` : '';
          display = (isRev && q?.answer) ? `${num}. ${q.answer}` : `___${num}___${hintStr}`;
        }

        const activeCls = q && this.activeQId === q.id ? 'gap-pill-active' : '';
        const filledCls = isRev && q?.answer ? 'gap-pill-filled' : '';
        return `<button class="inline-gap-pill ${activeCls} ${filledCls}" data-gap-num="${num}" data-gap-qid="${q?.id || ''}" title="点击聚焦 / 揭晓第 ${num} 空">${escapeHtml(display)}</button>`;
      });
    }

    // Reading evidence spans
    if (p.highlights && p.highlights.length) {
      for (const h of p.highlights) {
        const safeTarget = escapeHtml(h.text);
        const activeCls = this.activeQId === h.qId ? 'evidence-active' : '';
        html = html.replace(safeTarget, `<span class="evidence-span ${activeCls}" data-jump-q="${h.qId}">${safeTarget}</span>`);
      }
    }

    // Seven-choose-five logic clue highlights
    if (mode === 'seven_five' && this.highlightLogicClues) {
      html = highlightLogicText(html);
    }

    // Gaokao secondary meanings
    if (this.highlightSecondary) {
      const found = findSecondaryMeaningsInText(p.en);
      if (found.length) {
        const allForms = [];
        for (const item of found) allForms.push(item.word, ...(item.forms || []));
        const rx = new RegExp(`\\b(${allForms.map(escapeRegex).join('|')})\\b`, 'gi');
        html = replaceOutsideTags(html, rx, (m) => `<span class="sec-meaning-word" data-lookup-word="${m.toLowerCase()}" title="高考熟词生义 · 点击查词">${m}</span>`);
      }
    }

    return html;
  }

  renderSecondarySummary(secMeanings) {
    if (!secMeanings.length) return '';
    return `
      <div class="secondary-inline-summary">
        <div class="sis-title">💡 自动检出本篇高考高频「熟词生义」（${secMeanings.length} 处）</div>
        <div class="sis-chips">
          ${secMeanings.map(m => `
            <span class="sis-chip" data-lookup-word="${escapeHtml(m.word)}">
              <strong>${escapeHtml(m.word)}</strong>：常见义“${escapeHtml(m.common)}” → <span class="sis-gaokao">高考义：${escapeHtml(m.gaokao)}</span>
            </span>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderQuestionCard(q) {
    const isFocused = this.activeQId === q.id;
    const diffClass = q.difficulty === '难' ? 'diff-hard' : q.difficulty === '中' ? 'diff-mid' : 'diff-easy';
    return `
      <div class="q-card ${isFocused ? 'q-card-focused' : ''}" id="qcard-${q.id}" data-qid="${q.id}">
        <div class="q-card-head">
          <div class="q-stem-row">
            <span class="q-num-badge">${q.num}</span>
            <span class="q-stem-text">${escapeHtml(q.stem)}</span>
          </div>
          <div class="q-card-head-ops">
            <button class="btn-locate-origin" data-locate-q="${q.id}" title="在左侧原文标黄高亮并滚动定位本题出处">定位原文 ↩</button>
            <button class="tiny-btn" data-bind-selection-q="${q.id}" title="先在左侧用鼠标划选任意证据句，再点此一键绑定为本题出处">📌 绑定选中句</button>
            <button class="tiny-btn" data-edit-reading-q="${q.id}">✎ 编辑</button>
          </div>
        </div>
        ${(q.tags && q.tags.length) || q.difficulty ? `
          <div class="q-tags-row">
            ${(q.tags || []).map((t, idx) => `<span class="q-tag ${idx === 0 ? 'q-tag-primary' : ''}">${escapeHtml(t)}</span>`).join('')}
            ${q.difficulty ? `<span class="q-diff ${diffClass}">难度 ${escapeHtml(q.difficulty)}</span>` : ''}
          </div>
        ` : ''}
        <div class="q-options-list" style="margin-top:8px">
          ${(q.options || []).map(opt => {
            const isCorrect = !this.hideAnswers && opt.label === q.answer;
            return `
              <div class="q-option ${isCorrect ? 'q-option-correct' : ''}" data-set-ans-qid="${q.id}" data-ans-letter="${opt.label}" style="cursor:pointer" title="点击可设为正确答案">
                <strong>${escapeHtml(opt.label)}.</strong> ${escapeHtml(opt.text)} ${isCorrect ? '<span class="opt-check">✓</span>' : ''}
              </div>
            `;
          }).join('')}
        </div>
        ${this.hideAnswers ? `<div class="q-hidden-notice">答案与解析已隐藏（课堂自测模式）</div>` : `
          <div class="q-analysis-box">
            <div class="qa-row"><span class="qa-label">答案</span><strong class="qa-ans">${escapeHtml(q.answer || '点击选项设定或点顶部「智能解析」')}</strong></div>
            ${q.evidenceText ? `<div class="qa-row"><span class="qa-label">出处</span><span class="qa-evidence">${escapeHtml(q.evidenceText)}</span></div>` : ''}
            ${q.analysis ? `<div class="qa-row"><span class="qa-label">解析</span><span>${escapeHtml(q.analysis)}</span></div>` : ''}
            ${q.pitfall ? `<div class="qa-row"><span class="qa-label qa-warn">易错</span><span class="qa-pitfall">${escapeHtml(q.pitfall)}</span></div>` : ''}
          </div>
        `}
      </div>
    `;
  }

  renderQuickAnswers(paper) {
    const allQs = [];
    for (const s of paper.sections) {
      for (const q of (s.questions || [])) allQs.push({ section: s.tabName, ...q });
    }
    return `
      <div class="quick-answer-panel">
        <div class="panel-header-bar">
          <h3>⚡ 全卷答案速查表（共 ${allQs.length} 题）</h3>
          <span class="muted">点击任意题号跳转至对应题型讲评</span>
        </div>
        <div class="quick-grid">
          ${allQs.map(q => `
            <div class="quick-item" data-jump-sec="${escapeHtml(q.section)}" data-jump-qid="${q.id}">
              <span class="quick-sec">${escapeHtml(q.section)}</span>
              <div class="quick-num-ans">
                <span>第 ${q.num} 题</span>
                <strong class="quick-ans-letter">${this.hideAnswers ? '?' : escapeHtml(q.answer || '-')}</strong>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderVocabGrammar(sec) {
    const allText = (sec.paragraphs || []).map(p => p.en).join(' ');
    const secondaries = findSecondaryMeaningsInText(allText);
    const complexSentences = analyzeComplexSentences(sec.paragraphs || []);

    return `
      <div class="vg-grid">
        <div class="vg-card">
          <h3>💡 本篇高考「熟词生义」精讲（${secondaries.length} 词）</h3>
          ${secondaries.length === 0 ? `<p class="muted">本篇未匹配到内置熟词生义词条，双击正文任意英文单词可直接查询权威词典。</p>` : `
            <div class="vg-sec-list">
              ${secondaries.map(m => `
                <div class="vg-sec-item">
                  <div class="vg-word-head"><strong>${escapeHtml(m.word)}</strong> <span class="vg-pos">${escapeHtml(m.pos)}</span></div>
                  <div class="vg-compare">
                    <span class="vg-common">常见义：${escapeHtml(m.common)}</span> → <span class="vg-gaokao">高考义：${escapeHtml(m.gaokao)}</span>
                  </div>
                  <div class="vg-ex">例：<em>${escapeHtml(m.example)}</em>（${escapeHtml(m.zh)}）</div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
        <div class="vg-card">
          <h3>🔬 自动「长难句结构拆解」（共识别 ${complexSentences.length} 句）</h3>
          <div class="clause-legend">
            <span class="clause-tag clause-attr">定语从句</span>
            <span class="clause-tag clause-adv">状语从句</span>
            <span class="clause-tag clause-nonfinite">非谓语动词</span>
            <span class="clause-tag clause-logic">逻辑转折/对比</span>
          </div>
          ${complexSentences.length === 0 ? `<p class="muted">当前语篇句子较短，适合直接通读翻译。</p>` : `
            <div class="complex-list">
              ${complexSentences.map((c, idx) => `
                <div class="complex-item">
                  <div class="complex-head">
                    <span class="complex-num">长难句 #${idx + 1}（${c.wordCount} 词）</span>
                    <div class="complex-badges">${c.features.map(f => `<span class="cbadge cbadge-${f.color}">${escapeHtml(f.type)}</span>`).join('')}</div>
                  </div>
                  <div class="complex-en">${c.annotated}</div>
                  <div class="complex-tips">${c.features.map(f => `<div>• <strong>${escapeHtml(f.type)}：</strong>${escapeHtml(f.tip)}</div>`).join('')}</div>
                  ${c.paraZh ? `<div class="complex-zh"><strong>所在段译文：</strong>${escapeHtml(c.paraZh)}</div>` : ''}
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  renderStats(paper) {
    const sorted = [...(paper.stats || [])].sort((a, b) => a.accuracy - b.accuracy);
    return `
      <div class="stats-panel">
        <div class="panel-header-bar">
          <h3>📊 班级作答正确率统计 · 高频错题优先排序</h3>
          <p class="muted">修改右侧数字为本班真实得分率，低于 65% 自动标红置顶</p>
        </div>
        ${sorted.length === 0 ? `<p class="muted">当前试卷暂无可统计的客观题号。</p>` : `
          <div class="stats-bars">
            ${sorted.map(item => {
              const danger = item.accuracy < 65;
              const warn = item.accuracy >= 65 && item.accuracy < 80;
              return `
                <div class="stat-row ${danger ? 'stat-priority' : ''}">
                  <div class="stat-meta">
                    <strong>第 ${item.num} 题</strong>
                    <span class="stat-sec">${escapeHtml(item.section)}</span>
                    ${danger ? '<span class="priority-pill">🔥 重点精讲</span>' : ''}
                  </div>
                  <div class="stat-bar-track"><div class="stat-bar-fill ${danger ? 'bar-red' : warn ? 'bar-amber' : 'bar-green'}" style="width:${item.accuracy}%"></div></div>
                  <div class="stat-val-edit"><input type="number" min="0" max="100" value="${item.accuracy}" data-stat-num="${item.num}" class="stat-num-input" />%</div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  }

  bindEmptyEvents() {
    const openUpload = (preset) => {
      this.uploadMode = 'new_paper';
      this.uploadPresetType = preset;
      const modal = this.root.querySelector('#upload-paper-modal');
      const sel = this.root.querySelector('#upload-section-type');
      if (sel) sel.value = preset;
      modal?.classList.remove('hidden');
    };
    this.root.querySelector('#btn-empty-upload-auto')?.addEventListener('click', () => openUpload(this.config.defaultPreset));
    this.root.querySelectorAll('[data-quick-import]').forEach(btn => {
      btn.addEventListener('click', () => openUpload(btn.dataset.quickImport));
    });
    this.bindUploadModalEvents();
  }

  bindUploadModalEvents() {
    const modal = this.root.querySelector('#upload-paper-modal');
    const closeModal = () => modal?.classList.add('hidden');
    this.root.querySelector('#close-upload-modal')?.addEventListener('click', closeModal);
    this.root.querySelector('#cancel-upload-modal')?.addEventListener('click', closeModal);

    this.root.querySelector('#exam-file-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const titleInput = this.root.querySelector('#upload-paper-title');
      const textArea = this.root.querySelector('#upload-paper-text');
      const baseName = file.name.replace(/\.[^.]+$/, '');
      if (titleInput && !titleInput.value) titleInput.value = baseName;

      try {
        if (file.name.toLowerCase().endsWith('.docx')) {
          const parsed = await parseDocxFile(file);
          textArea.value = parsed.rawText;
        } else if (file.name.toLowerCase().endsWith('.json')) {
          const obj = JSON.parse(await file.text());
          if (obj.sections) {
            this.papersList.unshift(obj);
            this.paperIdx = 0;
            this.sectionIdx = 0;
            this.onSave();
            closeModal();
            this.render();
            return;
          }
        } else {
          textArea.value = await file.text();
        }
      } catch (err) {
        alert('文件解析失败：' + err.message);
      }
    });

    this.root.querySelector('#confirm-upload-paper')?.addEventListener('click', () => {
      const type = this.root.querySelector('#upload-section-type')?.value || 'auto';
      const title = (this.root.querySelector('#upload-paper-title')?.value || '').trim();
      const raw = (this.root.querySelector('#upload-paper-text')?.value || '').trim();
      const zhRaw = (this.root.querySelector('#upload-paper-zh')?.value || '').trim();
      if (!raw) return alert('请上传文件或粘贴试题文本');

      const applyBulkZh = (sec) => {
        if (!zhRaw || !sec?.paragraphs?.length) return;
        const zhLines = zhRaw.replace(/\r\n/g, '\n').split(/\n+/).map(s => s.trim()).filter(Boolean);
        sec.paragraphs.forEach((p, idx) => {
          if (zhLines[idx]) p.zh = zhLines[idx];
        });
      };

      if (this.uploadMode === 'append_section' && this.currentPaper) {
        const newSec = parseExamSection(raw, type === 'auto' ? 'reading' : type, title);
        applyBulkZh(newSec);
        this.currentPaper.sections.push(newSec);
        this.currentPaper.subtitle = `教师导入讲评课件 · 共 ${this.currentPaper.sections.length} 个题型板块 · 支持融合语境翻译与手写笔批注`;
        this.currentPaper.book = this.currentPaper.sections.length > 1 ? '全卷综合' : newSec.tabName;
        for (const q of (newSec.questions || [])) {
          this.currentPaper.stats.push({ num: q.num, section: newSec.tabName, accuracy: 75, tag: newSec.tabName });
        }
        this.sectionIdx = this.currentPaper.sections.length - 1;
      } else {
        const newPaper = parseRawExamText(raw, title || '自定义导入课件', type);
        if (newPaper.sections[0]) applyBulkZh(newPaper.sections[0]);
        this.papersList.unshift(newPaper);
        this.paperIdx = 0;
        this.sectionIdx = 0;
      }
      this.subMode = 'walkthrough';
      this.showAllTrans = Boolean(zhRaw);
      this.revealedGaps.clear();
      this.onSave();
      closeModal();
      this.render();
    });
  }

  bindEvents() {
    this.bindUploadModalEvents();

    this.root.querySelector('#exam-paper-select')?.addEventListener('change', (e) => {
      this.paperIdx = Number(e.target.value);
      this.sectionIdx = 0;
      this.activeQId = null;
      this.revealedGaps.clear();
      this.render();
    });

    this.root.querySelector('#btn-open-upload-paper')?.addEventListener('click', () => {
      this.uploadMode = 'new_paper';
      this.uploadPresetType = 'auto';
      this.render();
      this.root.querySelector('#upload-paper-modal')?.classList.remove('hidden');
    });

    this.root.querySelector('#btn-append-section')?.addEventListener('click', () => {
      this.uploadMode = 'append_section';
      this.uploadPresetType = 'seven_five';
      this.render();
      this.root.querySelector('#upload-paper-modal')?.classList.remove('hidden');
    });

    this.root.querySelector('#btn-del-paper')?.addEventListener('click', () => {
      if (!confirm('确认删除当前课件吗？')) return;
      this.papersList.splice(this.paperIdx, 1);
      this.paperIdx = 0;
      this.sectionIdx = 0;
      this.onSave();
      this.render();
    });

    this.root.querySelectorAll('[data-emode]').forEach(btn => {
      btn.addEventListener('click', () => { this.subMode = btn.dataset.emode; this.render(); });
    });
    this.root.querySelectorAll('[data-sec-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.sectionIdx = Number(btn.dataset.secIdx);
        this.activeQId = null;
        this.revealedGaps.clear();
        this.render();
      });
    });

    const setScale = (v) => { this.fontScale = Math.max(80, Math.min(150, v)); this.render(); };
    this.root.querySelector('#btn-font-dec')?.addEventListener('click', () => setScale(this.fontScale - 10));
    this.root.querySelector('#btn-font-inc')?.addEventListener('click', () => setScale(this.fontScale + 10));
    this.root.querySelector('#btn-font-reset')?.addEventListener('click', () => setScale(100));

    this.root.querySelector('#btn-toggle-secondary')?.addEventListener('click', () => { this.highlightSecondary = !this.highlightSecondary; this.render(); });
    this.root.querySelector('#btn-toggle-logic')?.addEventListener('click', () => { this.highlightLogicClues = !this.highlightLogicClues; this.render(); });
    this.root.querySelector('#btn-toggle-all-trans')?.addEventListener('click', () => { this.showAllTrans = !this.showAllTrans; this.render(); });
    this.root.querySelector('#btn-toggle-hide-ans')?.addEventListener('click', () => {
      this.hideAnswers = !this.hideAnswers;
      this.revealedGaps.clear();
      this.render();
    });
    this.root.querySelector('#btn-exam-switch-engine')?.addEventListener('click', () => this.onOpenSettings());
    this.root.querySelector('#btn-auto-analyze')?.addEventListener('click', () => this.runAutoAnalysis());
    this.root.querySelector('#btn-run-context-trans')?.addEventListener('click', () => this.runContextualTranslation());

    // Bidirectional Locate Origin (Question -> Passage Evidence Highlight OR Gap Pill)
    this.root.querySelectorAll('[data-locate-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qId = btn.dataset.locateQ;
        this.activeQId = qId;
        this.render();
        const target = this.root.querySelector(`.evidence-span[data-jump-q="${qId}"]`)
          || this.root.querySelector(`.inline-gap-pill[data-gap-qid="${qId}"]`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.classList.add('evidence-pulse');
        } else {
          this.translateStatus = '💡 本题尚未绑定原文出处：请点顶部「🧠 智能解析与定位出处」自动匹配，或直接在左侧原文用鼠标选中证据句后点本题的「📌 绑定选中句」。';
          this.render();
        }
      });
    });

    // Bidirectional Passage -> Question jump
    this.root.querySelectorAll('.evidence-span[data-jump-q]').forEach(span => {
      span.addEventListener('click', (e) => {
        e.stopPropagation();
        const qId = span.dataset.jumpQ;
        this.activeQId = qId;
        this.render();
        this.root.querySelector(`#qcard-${qId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    // Manual Bind Selected Text in Passage as Evidence for Question
    this.root.querySelectorAll('[data-bind-selection-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qId = btn.dataset.bindSelectionQ;
        const q = this.currentSection?.questions?.find(x => x.id === qId);
        if (!q) return;
        const selected = (window.getSelection()?.toString() || '').trim();
        if (!selected || selected.length < 4) {
          alert('请先在左侧英文原文中用鼠标划选对应的证据句，再点击「📌 绑定选中句」。');
          return;
        }
        const hitPara = (this.currentSection.paragraphs || []).find(p => p.en.includes(selected));
        if (!hitPara) {
          alert('所选内容需位于同一英文段落内，请重新划选单段内的证据句。');
          return;
        }
        // Replace any previous highlight for this qId
        (this.currentSection.paragraphs || []).forEach(p => {
          p.highlights = (p.highlights || []).filter(h => h.qId !== qId);
        });
        hitPara.highlights.push({ text: selected, qId, manual: true });
        q.evidenceText = selected;
        this.activeQId = qId;
        this.translateStatus = `✅ 已将所选句绑定为第 ${q.num} 题原文出处！现在点击「定位原文 ↩」即可一键高亮跳转。`;
        this.onSave();
        this.render();
      });
    });

    // Authoritative Chinese Translation Import Modal
    const zhModal = this.root.querySelector('#import-zh-modal');
    const closeZh = () => zhModal?.classList.add('hidden');
    this.root.querySelector('#btn-open-import-zh')?.addEventListener('click', () => zhModal?.classList.remove('hidden'));
    this.root.querySelector('#close-zh-modal')?.addEventListener('click', closeZh);
    this.root.querySelector('#cancel-zh-modal')?.addEventListener('click', closeZh);

    this.root.querySelector('#zh-file-input')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const text = f.name.toLowerCase().endsWith('.docx') ? (await parseDocxFile(f)).rawText : await f.text();
        const box = this.root.querySelector('#zh-bulk-paste');
        if (box) box.value = text;
        this.distributeZhBulk(text);
      } catch (err) {
        alert('译文文件读取失败：' + err.message);
      }
    });

    this.root.querySelector('#btn-distribute-zh')?.addEventListener('click', () => {
      const text = this.root.querySelector('#zh-bulk-paste')?.value || '';
      if (!text.trim()) return alert('请先上传或粘贴中文译文');
      this.distributeZhBulk(text);
    });

    this.root.querySelector('#save-zh-modal')?.addEventListener('click', () => {
      const paras = this.currentSection?.paragraphs || [];
      this.root.querySelectorAll('.zh-para-input').forEach(ta => {
        const idx = Number(ta.dataset.zhIdx);
        if (paras[idx]) paras[idx].zh = ta.value.trim();
      });
      this.showAllTrans = true;
      this.translateStatus = '✅ 已导入并保存权威标准中文译文（已锁定，不依赖在线机翻）。';
      this.onSave();
      closeZh();
      this.render();
    });

    // Inline paragraph translation toggle & edit
    this.root.querySelectorAll('[data-toggle-para]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.dataset.togglePara;
        if (this.expandedParas.has(pid)) this.expandedParas.delete(pid);
        else this.expandedParas.add(pid);
        this.render();
      });
    });
    this.root.querySelectorAll('[data-edit-para]').forEach(btn => {
      btn.addEventListener('click', () => {
        const para = this.currentSection.paragraphs.find(p => p.id === btn.dataset.editPara);
        if (!para) return;
        const edited = prompt('编辑本段融合语境译文：', para.zh || '');
        if (edited !== null) { para.zh = edited.trim(); this.onSave(); this.render(); }
      });
    });

    // Inline Gap Click (Seven-Five / Cloze / Grammar)
    this.root.querySelectorAll('[data-gap-num]').forEach(btn => {
      btn.addEventListener('click', () => {
        const num = btn.dataset.gapNum;
        const qid = btn.dataset.gapQid;
        if (this.hideAnswers) {
          if (this.revealedGaps.has(num)) this.revealedGaps.delete(num);
          else this.revealedGaps.add(num);
        }
        if (qid) this.activeQId = qid;
        this.render();
        if (qid) {
          this.root.querySelector(`#qcard-${qid}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });

    // Click option to mark/update answer directly in Reading & Cloze
    this.root.querySelectorAll('[data-set-ans-qid]').forEach(el => {
      el.addEventListener('click', () => {
        const q = this.currentSection.questions.find(x => x.id === el.dataset.setAnsQid);
        if (!q) return;
        q.answer = el.dataset.ansLetter;
        this.onSave();
        this.render();
      });
    });

    // Seven-Five batch edit answers
    this.root.querySelector('#btn-sf-edit-answers')?.addEventListener('click', () => {
      const qs = this.currentSection.questions || [];
      const curStr = qs.map(q => `${q.num}-${q.answer || '?'}`).join(' ');
      const input = prompt('请输入各空答案（格式如 36-C 37-A 38-F 39-E 40-G）：', curStr);
      if (!input) return;
      const pairs = input.match(/(\d{1,2})\s*[\-:\.]?\s*([A-G])/gi) || [];
      pairs.forEach(p => {
        const m = p.match(/(\d{1,2})\s*[\-:\.]?\s*([A-G])/i);
        const q = m && qs.find(x => x.num === Number(m[1]));
        if (q) q.answer = m[2].toUpperCase();
      });
      this.onSave();
      this.render();
    });

    // Grammar reveal all & edit single blank
    this.root.querySelector('#btn-gr-reveal-all')?.addEventListener('click', () => {
      this.hideAnswers = false;
      this.render();
    });
    this.root.querySelectorAll('[data-edit-gr-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const q = this.currentSection.questions.find(x => x.id === btn.dataset.editGrQ);
        if (!q) return;
        const ans = prompt(`第 ${q.num} 空标准答案：`, q.answer || '');
        if (ans !== null) q.answer = ans.trim();
        const ana = prompt(`第 ${q.num} 空语法考点解析：`, q.analysis || '');
        if (ana !== null) q.analysis = ana.trim();
        this.onSave();
        this.render();
      });
    });

    // Reading edit analysis
    this.root.querySelectorAll('[data-edit-reading-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const q = this.currentSection.questions.find(x => x.id === btn.dataset.editReadingQ);
        if (!q) return;
        const ana = prompt(`第 ${q.num} 题解析：`, q.analysis || '');
        if (ana !== null) q.analysis = ana.trim();
        const pit = prompt(`第 ${q.num} 题易错干扰分析：`, q.pitfall || '');
        if (pit !== null) q.pitfall = pit.trim();
        this.onSave();
        this.render();
      });
    });

    // Add manual question
    this.root.querySelector('#btn-add-question')?.addEventListener('click', () => {
      const stem = prompt('请输入题干：');
      if (!stem) return;
      const answer = (prompt('正确答案（A/B/C/D）：', 'A') || 'A').toUpperCase();
      const qs = this.currentSection.questions;
      qs.push({
        id: 'q-m-' + Date.now(),
        num: qs.length + 1,
        stem,
        tags: ['教师补充'],
        difficulty: '中',
        options: ['A', 'B', 'C', 'D'].map(l => ({ label: l, text: `选项 ${l}` })),
        answer,
        analysis: ''
      });
      this.onSave();
      this.render();
    });

    // Authoritative dictionary lookup on secondary meaning click / double-click
    this.root.querySelectorAll('[data-lookup-word]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.showWordPopover(el.dataset.lookupWord, e.clientX, e.clientY);
      });
    });
    this.root.querySelector('#exam-passage-pane')?.addEventListener('dblclick', (e) => {
      const sel = window.getSelection()?.toString().trim();
      if (sel && /^[A-Za-z'-]{2,24}$/.test(sel)) this.showWordPopover(sel, e.clientX, e.clientY);
    });

    // Quick answers jump & Stats edit
    this.root.querySelectorAll('.quick-item').forEach(el => {
      el.addEventListener('click', () => {
        const sIdx = this.currentPaper.sections.findIndex(s => s.tabName === el.dataset.jumpSec);
        if (sIdx >= 0) this.sectionIdx = sIdx;
        this.activeQId = el.dataset.jumpQid;
        this.subMode = 'walkthrough';
        this.render();
      });
    });
    this.root.querySelectorAll('.stat-num-input').forEach(inp => {
      inp.addEventListener('change', () => {
        const item = this.currentPaper.stats.find(s => s.num === Number(inp.dataset.statNum));
        if (item) { item.accuracy = Math.max(0, Math.min(100, Number(inp.value) || 0)); this.onSave(); this.render(); }
      });
    });
  }

  distributeZhBulk(rawText) {
    const lines = rawText.replace(/\r\n/g, '\n').split(/\n+/).map(s => s.trim()).filter(Boolean);
    const inputs = Array.from(this.root.querySelectorAll('.zh-para-input'));
    if (!inputs.length || !lines.length) return;
    if (lines.length >= inputs.length) {
      // Map 1-to-1; if extra trailing lines, merge into last paragraph
      inputs.forEach((inp, idx) => {
        if (idx === inputs.length - 1) inp.value = lines.slice(idx).join('\n');
        else inp.value = lines[idx];
      });
    } else {
      lines.forEach((line, idx) => {
        if (inputs[idx]) inputs[idx].value = line;
      });
    }
  }

  async runAutoAnalysis() {
    const sec = this.currentSection;
    if (!sec || !sec.paragraphs?.length) return;
    this.translating = true;
    this.translateStatus = '正在分析空白试卷、定位原文证据句并生成解析...';
    this.render();
    try {
      const res = await autoAnalyzeExamSection(sec, this.state.settings, (msg) => {
        this.translateStatus = msg;
        const b = this.root.querySelector('.exam-status-banner');
        if (b) b.textContent = msg;
      });
      this.hideAnswers = false;
      this.translateStatus = `✅ 已完成解析生成并自动定位 ${res.locatedCount} 处原文出处（引擎：${res.engine}）。点击任意题卡「定位原文 ↩」即可高亮跳转！`;
      this.onSave();
    } catch (err) {
      this.translateStatus = '⚠️ ' + err.message;
    } finally {
      this.translating = false;
      this.render();
    }
  }

  async runContextualTranslation() {
    const sec = this.currentSection;
    if (!sec || !sec.paragraphs.length) return;
    this.translating = true;
    this.translateStatus = '正在调用所选权威翻译端口进行逐段语境翻译...';
    this.render();

    try {
      sec.paragraphs = await translateParagraphs(sec.paragraphs, this.state.settings, (done, total) => {
        this.translateStatus = `正在翻译第 ${done} / ${total} 段...`;
        const b = this.root.querySelector('.exam-status-banner');
        if (b) b.textContent = this.translateStatus;
      });
      this.showAllTrans = true;
      this.translateStatus = `✅ 已完成本篇 ${sec.paragraphs.length} 段翻译（点击「✎ 微调译文」可按课堂讲法继续润色）。`;
      this.onSave();
    } catch (err) {
      this.translateStatus = '⚠️ ' + err.message;
    } finally {
      this.translating = false;
      this.render();
    }
  }

  async showWordPopover(word, clientX, clientY) {
    const pop = this.root.querySelector('#word-lookup-popover');
    if (!pop) return;
    pop.classList.remove('hidden');
    pop.style.left = Math.min(window.innerWidth - 360, Math.max(16, clientX + 10)) + 'px';
    pop.style.top = Math.min(window.innerHeight - 280, Math.max(70, clientY + 12)) + 'px';
    pop.innerHTML = `<div class="wp-loading">🔍 正在检索权威词典：<strong>${escapeHtml(word)}</strong> ...</div>`;

    const data = await lookupAuthoritativeWord(word, this.state.settings.translationMode || 'free_api');
    if (!data) return;

    pop.innerHTML = `
      <div class="wp-head">
        <div><strong class="wp-word">${escapeHtml(data.word)}</strong><span class="wp-ipa">${escapeHtml(data.phonetic || '')}</span></div>
        <div class="wp-head-ops"><button class="tiny-btn" id="wp-speak-btn">🔊</button><button class="tiny-btn" id="wp-close-btn">✕</button></div>
      </div>
      ${data.secondaryMeaning ? `
        <div class="wp-sec-box">
          <div class="wp-sec-badge">🔥 高考高频熟词生义</div>
          <div>常见义：${escapeHtml(data.secondaryMeaning.common)}</div>
          <div><strong>高考语境义：${escapeHtml(data.secondaryMeaning.gaokao)}</strong></div>
        </div>
      ` : ''}
      ${data.definitions.length ? `<div class="wp-defs">${data.definitions.slice(0, 3).map(d => `<div class="wp-def-row"><span class="wp-pos">${escapeHtml(d.pos)}</span>${escapeHtml(d.en)}</div>`).join('')}</div>` : '<div class="muted">可点击下方权威词典直达核验：</div>'}
      <div class="wp-links">
        <a href="${data.links.cambridge}" target="_blank" rel="noopener">剑桥双语 ↗</a>
        <a href="${data.links.oxford}" target="_blank" rel="noopener">牛津高阶 ↗</a>
        <a href="${data.links.youdao}" target="_blank" rel="noopener">有道权威 ↗</a>
      </div>
    `;
    pop.querySelector('#wp-close-btn')?.addEventListener('click', () => pop.classList.add('hidden'));
    pop.querySelector('#wp-speak-btn')?.addEventListener('click', () => {
      if (data.audioUrl) new Audio(data.audioUrl).play().catch(() => {});
      else if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(data.word);
        u.lang = 'en-US';
        window.speechSynthesis.speak(u);
      }
    });
  }
}

function highlightLogicText(html) {
  const pronounRx = /\b(it|its|they|them|their|this|these|that|those|such|one|ones)\b/gi;
  const connRx = /\b(however|but|yet|instead|therefore|thus|otherwise|besides|moreover|furthermore|meanwhile|finally|first|second|third|also|still|though|although)\b/gi;
  let out = replaceOutsideTags(html, connRx, m => `<span class="clue-connector">${m}</span>`);
  out = replaceOutsideTags(out, pronounRx, m => `<span class="clue-pronoun">${m}</span>`);
  return out;
}

function typeIcon(t) {
  return t === 'seven_five' ? '🧩' : t === 'cloze' ? '🎯' : t === 'grammar' ? '🔤' : '📖';
}

function replaceOutsideTags(html, regex, replacer) {
  return html.split(/(<[^>]+>)/g).map(part => (part.startsWith('<') ? part : part.replace(regex, replacer))).join('');
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
