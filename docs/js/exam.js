// Module 2: 试卷讲评 · 语境融合翻译 (Split-Screen Exam Paper Review)
// Faithful to Screenshot 2 + Upload .docx/.txt/paste + Contextual Translation
// + Gaokao Secondary Meanings (熟词生义) + Complex Sentence Analyzer (长难句) + Class Stats.

import { parseDocxFile, parseRawExamText } from './docx-parser.js';
import {
  translateParagraphs,
  findSecondaryMeaningsInText,
  analyzeComplexSentences,
  lookupAuthoritativeWord,
  TRANSLATION_MODES
} from './translator.js';

export class ExamModule {
  constructor(rootEl, state, onSave, onOpenSettings) {
    this.root = rootEl;
    this.state = state;
    this.onSave = onSave;
    this.onOpenSettings = onOpenSettings;

    this.paperIdx = 0;
    this.sectionIdx = 0;
    this.subMode = 'walkthrough'; // 'quick' | 'walkthrough' | 'vocab_grammar' | 'stats'
    this.fontScale = 100;
    this.showAllTrans = false;
    this.hideAnswers = false;
    this.highlightSecondary = true;
    this.expandedParas = new Set();
    this.activeQId = null;
    this.translating = false;
    this.translateStatus = '';
  }

  get currentPaper() {
    return this.state.examPapers[this.paperIdx] || this.state.examPapers[0];
  }

  get currentSection() {
    const p = this.currentPaper;
    if (!p) return null;
    if (this.sectionIdx >= p.sections.length) this.sectionIdx = 0;
    return p.sections[this.sectionIdx];
  }

  render() {
    const paper = this.currentPaper;
    const sec = this.currentSection;
    if (!paper || !sec) return;

    const transModeInfo = TRANSLATION_MODES[this.state.settings.translationMode || 'free_api'];

    this.root.innerHTML = `
      <div class="exam-shell">
        <!-- Royal Blue Paper Header matching Screenshot 2 -->
        <div class="exam-banner">
          <div class="exam-banner-left">
            <h2 class="exam-paper-title">${escapeHtml(paper.title)}</h2>
            <div class="exam-paper-sub">${escapeHtml(paper.subtitle)}</div>
          </div>
          <div class="exam-banner-right">
            <select id="exam-paper-select" class="banner-select" aria-label="切换试卷">
              ${this.state.examPapers.map((p, idx) => `
                <option value="${idx}" ${idx === this.paperIdx ? 'selected' : ''}>[${escapeHtml(p.book)}] ${escapeHtml(p.title.slice(0, 26))}</option>
              `).join('')}
            </select>
            <button class="btn-banner-upload" id="btn-open-upload-paper">📤 上传试卷 / 粘贴文章</button>
          </div>
        </div>

        <!-- Toolbar Row 1: Mode Tabs + Classroom Controls -->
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
            <button class="tool-pill ${this.highlightSecondary ? 'pill-amber-on' : ''}" id="btn-toggle-secondary" title="自动标出高考熟词生义">💡 熟词生义高亮</button>
            <button class="tool-pill ${this.showAllTrans ? 'pill-blue-on' : ''}" id="btn-toggle-all-trans">显示全部翻译</button>
            <button class="tool-pill ${this.hideAnswers ? 'pill-rose-on' : ''}" id="btn-toggle-hide-ans">${this.hideAnswers ? '🔓 显示答案' : '🙈 隐藏答案（自测）'}</button>
            <button class="tool-pill pill-teal" id="btn-run-context-trans" ${this.translating ? 'disabled' : ''}>
              ${this.translating ? '⏳ 正在语境翻译...' : '✨ 一键语境翻译本篇'}
            </button>
            <button class="tool-pill" onclick="window.print()">🖨 打印 / 导出 PDF</button>
          </div>
        </div>

        <!-- Toolbar Row 2: Section Tabs + Engine Status -->
        <div class="exam-toolbar-sub">
          <div class="exam-section-tabs">
            ${paper.sections.map((s, idx) => `
              <button class="sec-tab ${idx === this.sectionIdx ? 'active' : ''}" data-sec-idx="${idx}">${escapeHtml(s.tabName)}</button>
            `).join('')}
          </div>
          <div class="exam-tip-line">
            <span>当前译库：<strong>${escapeHtml(transModeInfo.name)}</strong></span>
            <button class="link-inline-btn" id="btn-exam-switch-engine">切换端口</button>
            <span class="tip-sep">|</span>
            <span class="tip-hint">点击左侧原文高亮句 → 跳转右侧题卡；双击任意英文词 → 权威词典查词</span>
          </div>
        </div>

        ${this.translateStatus ? `<div class="exam-status-banner">${escapeHtml(this.translateStatus)}</div>` : ''}

        <!-- Content Area by Sub-mode -->
        <div class="exam-content-area" style="--exam-scale:${this.fontScale / 100}">
          ${this.subMode === 'walkthrough' ? this.renderWalkthrough(sec) :
            this.subMode === 'quick' ? this.renderQuickAnswers(paper) :
            this.subMode === 'vocab_grammar' ? this.renderVocabGrammar(sec) :
            this.renderStats(paper)}
        </div>

        <!-- Upload Paper Modal (Hidden by default) -->
        <div class="modal-backdrop hidden" id="upload-paper-modal">
          <div class="modal-card modal-lg">
            <div class="modal-head">
              <h3>📤 上传试卷 / 导入文章进行语境翻译与讲评</h3>
              <button class="modal-close" id="close-upload-modal">✕</button>
            </div>
            <div class="modal-body">
              <div class="upload-drop-row">
                <label class="file-pick-box">
                  <input type="file" id="exam-file-input" accept=".docx,.txt,.md,.json" hidden />
                  <strong>📁 选择本地试卷文件</strong>
                  <span>支持 Word (.docx 离线免插件解析)、纯文本 (.txt) 或课件包 (.json)</span>
                </label>
              </div>
              <div class="form-group">
                <label>试卷 / 文章标题</label>
                <input type="text" id="upload-paper-title" class="input-field" placeholder="例如：高二英语第十五周周测 · 阅读理解 C 篇" />
              </div>
              <div class="form-group">
                <label>或直接粘贴英文文章与题目（支持中英隔行自动识别）</label>
                <textarea id="upload-paper-text" class="textarea-field" rows="9" placeholder="直接粘贴阅读文章、完形填空或带 1. / A. B. C. D. 选项的试卷文本..."></textarea>
              </div>
              <div class="modal-foot-note">
                提示：导入后可点击顶部「✨ 一键语境翻译本篇」，使用你选择的权威翻译端口生成结合上下文的中文译文，并自动识别高考熟词生义与长难句。
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn-outline" id="cancel-upload-modal">取消</button>
              <button class="btn-royal" id="confirm-upload-paper">导入并开始讲评</button>
            </div>
          </div>
        </div>

        <!-- Authoritative Word Lookup Popover -->
        <div class="word-popover hidden" id="word-lookup-popover"></div>
      </div>
    `;

    this.bindEvents();
  }

  renderModePill(id, label) {
    return `<button class="mode-pill ${this.subMode === id ? 'active' : ''}" data-emode="${id}">${label}</button>`;
  }

  renderWalkthrough(sec) {
    const allText = (sec.paragraphs || []).map(p => p.en).join(' ');
    const secMeanings = findSecondaryMeaningsInText(allText);

    return `
      <div class="exam-split-grid">
        <!-- Left Passage Pane -->
        <article class="exam-passage-pane" id="exam-passage-pane">
          <div class="passage-header-line">
            <h3 class="passage-title">${escapeHtml(sec.title)}</h3>
            <span class="passage-type-badge">${escapeHtml(sec.typeTag || '语篇精讲')}</span>
          </div>

          ${(sec.paragraphs || []).map((p, idx) => {
            const tableAfter = (sec.tables || []).find(t => t.afterParagraphId === p.id);
            const showZh = this.showAllTrans || this.expandedParas.has(p.id);
            return `
              ${p.subheading ? `<h4 class="passage-subhead">${escapeHtml(p.subheading)}</h4>` : ''}
              <div class="passage-para-block" data-para-id="${p.id}">
                <p class="passage-en-text">
                  ${this.renderAnnotatedParagraph(p)}
                  <button class="inline-zh-btn ${showZh ? 'open' : ''}" data-toggle-para="${p.id}" title="展开/收起本段语境翻译">译</button>
                </p>
                ${showZh ? `
                  <div class="passage-zh-box">
                    <div class="zh-box-head">
                      <span class="zh-tag">融合语境译文 · 第 ${idx + 1} 段</span>
                      <button class="tiny-link-btn" data-edit-para="${p.id}">✎ 微调译文</button>
                    </div>
                    <div class="zh-box-body" data-zh-body="${p.id}">${escapeHtml(p.zh || '暂无译文，点击顶部「✨ 一键语境翻译本篇」或右侧「微调译文」')}</div>
                  </div>
                ` : ''}
              </div>
              ${tableAfter ? this.renderPassageTable(tableAfter) : ''}
            `;
          }).join('')}

          ${secMeanings.length > 0 ? `
            <div class="secondary-inline-summary">
              <div class="sis-title">💡 本篇检出高考高频「熟词生义」（${secMeanings.length} 处）</div>
              <div class="sis-chips">
                ${secMeanings.map(m => `
                  <span class="sis-chip" data-lookup-word="${escapeHtml(m.word)}">
                    <strong>${escapeHtml(m.word)}</strong>：常见义“${escapeHtml(m.common)}” → <span class="sis-gaokao">高考义：${escapeHtml(m.gaokao)}</span>
                  </span>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </article>

        <!-- Right Question Cards Pane -->
        <aside class="exam-questions-pane" id="exam-questions-pane">
          <div class="q-pane-header">
            <span>${escapeHtml(sec.tabName)} · 共 ${(sec.questions || []).length} 题</span>
            <button class="tiny-btn" id="btn-add-question">＋ 手动加题</button>
          </div>
          ${(sec.questions || []).length === 0 ? `
            <div class="empty-q-box">
              <p>本篇为纯阅读/翻译语篇（暂无选择题卡）。</p>
              <p class="muted">老师可直接使用顶部「✨ 一键语境翻译」、开启「💡 熟词生义高亮」、切换「词汇 · 长难句」标签查看自动结构拆解，或使用右上角「🖍 白板手写」直接在左侧划主谓宾！</p>
            </div>
          ` : sec.questions.map(q => this.renderQuestionCard(q)).join('')}
        </aside>
      </div>
    `;
  }

  renderPassageTable(tbl) {
    return `
      <div class="passage-table-wrap">
        ${tbl.title ? `<h4 class="passage-subhead">${escapeHtml(tbl.title)}</h4>` : ''}
        <table class="passage-table">
          <thead>
            <tr>${tbl.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${tbl.rows.map(r => `
              <tr>
                ${r.cells.map((cell, ci) => {
                  const isEvidence = ci === r.highlightCol && r.qId;
                  const activeCls = isEvidence && this.activeQId === r.qId ? 'evidence-active' : '';
                  const content = escapeHtml(cell).replace(/\n/g, '<br/>');
                  return isEvidence
                    ? `<td><span class="evidence-span ${activeCls}" data-jump-q="${r.qId}">${content}</span></td>`
                    : `<td class="${ci === 0 ? 'tbl-event-col' : ''}">${content}</td>`;
                }).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  renderAnnotatedParagraph(p) {
    let html = escapeHtml(p.en || '');
    // 1. Highlight evidence spans for bidirectional locate
    if (p.highlights && p.highlights.length) {
      for (const h of p.highlights) {
        const safeTarget = escapeHtml(h.text);
        const activeCls = this.activeQId === h.qId ? 'evidence-active' : '';
        html = html.replace(
          safeTarget,
          `<span class="evidence-span ${activeCls}" data-jump-q="${h.qId}" title="点击跳转右侧对应题目">${safeTarget}</span>`
        );
      }
    }
    // 2. Highlight Gaokao secondary meanings (熟词生义) safely outside HTML tags
    if (this.highlightSecondary) {
      const found = findSecondaryMeaningsInText(p.en);
      if (found.length) {
        const allForms = [];
        for (const item of found) {
          allForms.push(item.word, ...(item.forms || []));
        }
        const rx = new RegExp(`\\b(${allForms.map(escapeRegex).join('|')})\\b`, 'gi');
        html = replaceOutsideTags(html, rx, (m) => `<span class="sec-meaning-word" data-lookup-word="${m.toLowerCase()}" title="高考熟词生义 · 点击查看语境详解">${m}</span>`);
      }
    }
    return html;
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
          <button class="btn-locate-origin" data-locate-q="${q.id}">定位原文 ↩</button>
        </div>

        <div class="q-tags-row">
          ${(q.tags || []).map((t, idx) => `<span class="q-tag ${idx === 0 ? 'q-tag-primary' : ''}">${escapeHtml(t)}</span>`).join('')}
          ${q.difficulty ? `<span class="q-diff ${diffClass}">难度 ${escapeHtml(q.difficulty)}</span>` : ''}
        </div>

        <div class="q-options-list">
          ${(q.options || []).map(opt => {
            const isCorrect = !this.hideAnswers && opt.label === q.answer;
            return `
              <div class="q-option ${isCorrect ? 'q-option-correct' : ''}">
                <strong>${escapeHtml(opt.label)}.</strong> ${escapeHtml(opt.text)} ${isCorrect ? '<span class="opt-check">✓</span>' : ''}
              </div>
            `;
          }).join('')}
        </div>

        ${this.hideAnswers ? `
          <div class="q-hidden-notice">答案与解析已隐藏（课堂自测模式）</div>
        ` : `
          <div class="q-analysis-box">
            <div class="qa-row"><span class="qa-label">答案</span><strong class="qa-ans">${escapeHtml(q.answer || '待定')}</strong></div>
            ${q.evidenceText ? `<div class="qa-row"><span class="qa-label">出处</span><span class="qa-evidence">${escapeHtml(q.evidenceText)}</span></div>` : ''}
            <div class="qa-row"><span class="qa-label">解析</span><span>${escapeHtml(q.analysis || '')}</span></div>
            ${q.pitfall ? `<div class="qa-row"><span class="qa-label qa-warn">易错</span><span class="qa-pitfall">${escapeHtml(q.pitfall)}</span></div>` : ''}
          </div>
        `}
      </div>
    `;
  }

  renderQuickAnswers(paper) {
    const allQs = [];
    for (const s of paper.sections) {
      for (const q of (s.questions || [])) {
        allQs.push({ section: s.tabName, ...q });
      }
    }
    return `
      <div class="quick-answer-panel">
        <div class="panel-header-bar">
          <h3>⚡ 全卷答案速查表（共 ${allQs.length} 题）</h3>
          <span class="muted">适合课前 2 分钟快速对答案，点击任意题号跳转至逐题讲评</span>
        </div>
        <div class="quick-grid">
          ${allQs.map((q, idx) => `
            <div class="quick-item" data-jump-sec="${escapeHtml(q.section)}" data-jump-qid="${q.id}">
              <span class="quick-sec">${escapeHtml(q.section)}</span>
              <div class="quick-num-ans">
                <span>第 ${q.num} 题</span>
                <strong class="quick-ans-letter">${this.hideAnswers ? '?' : escapeHtml(q.answer || '-')}</strong>
              </div>
              <span class="quick-tag">${escapeHtml((q.tags && q.tags[0]) || '')}</span>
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
                  <div class="vg-word-head">
                    <strong>${escapeHtml(m.word)}</strong> <span class="vg-pos">${escapeHtml(m.pos)}</span>
                  </div>
                  <div class="vg-compare">
                    <span class="vg-common">常见义：${escapeHtml(m.common)}</span>
                    <span class="vg-arrow">→</span>
                    <span class="vg-gaokao">高考语境义：${escapeHtml(m.gaokao)}</span>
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
                    <div class="complex-badges">
                      ${c.features.map(f => `<span class="cbadge cbadge-${f.color}">${escapeHtml(f.type)}</span>`).join('')}
                    </div>
                  </div>
                  <div class="complex-en">${c.annotated}</div>
                  <div class="complex-tips">
                    ${c.features.map(f => `<div>• <strong>${escapeHtml(f.type)}：</strong>${escapeHtml(f.tip)}</div>`).join('')}
                  </div>
                  ${c.paraZh ? `<div class="complex-zh"><strong>所在段语境参考译文：</strong>${escapeHtml(c.paraZh)}</div>` : ''}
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
          <div>
            <h3>📊 班级作答正确率统计 · 自动按「高频错题优先讲评」排序</h3>
            <p class="muted">点击任意题目右侧百分比可直接修改为本班真实得分率，低于 65% 自动标红置顶</p>
          </div>
        </div>
        <div class="stats-bars">
          ${sorted.map(item => {
            const danger = item.accuracy < 65;
            const warn = item.accuracy >= 65 && item.accuracy < 80;
            const colorCls = danger ? 'bar-red' : warn ? 'bar-amber' : 'bar-green';
            return `
              <div class="stat-row ${danger ? 'stat-priority' : ''}">
                <div class="stat-meta">
                  <strong>第 ${item.num} 题</strong>
                  <span class="stat-sec">${escapeHtml(item.section)}</span>
                  <span class="stat-tag">${escapeHtml(item.tag || '')}</span>
                  ${danger ? '<span class="priority-pill">🔥 重点精讲</span>' : ''}
                </div>
                <div class="stat-bar-track">
                  <div class="stat-bar-fill ${colorCls}" style="width:${item.accuracy}%"></div>
                </div>
                <div class="stat-val-edit">
                  <input type="number" min="0" max="100" value="${item.accuracy}" data-stat-num="${item.num}" class="stat-num-input" />%
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  bindEvents() {
    // Paper select
    const paperSel = this.root.querySelector('#exam-paper-select');
    if (paperSel) {
      paperSel.addEventListener('change', (e) => {
        this.paperIdx = Number(e.target.value);
        this.sectionIdx = 0;
        this.activeQId = null;
        this.translateStatus = '';
        this.render();
      });
    }

    // Sub-mode pills
    this.root.querySelectorAll('[data-emode]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.subMode = btn.dataset.emode;
        this.render();
      });
    });

    // Section tabs
    this.root.querySelectorAll('[data-sec-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.sectionIdx = Number(btn.dataset.secIdx);
        this.activeQId = null;
        this.translateStatus = '';
        this.render();
      });
    });

    // Font zoom
    const setScale = (val) => {
      this.fontScale = Math.max(80, Math.min(150, val));
      this.render();
    };
    this.root.querySelector('#btn-font-dec')?.addEventListener('click', () => setScale(this.fontScale - 10));
    this.root.querySelector('#btn-font-inc')?.addEventListener('click', () => setScale(this.fontScale + 10));
    this.root.querySelector('#btn-font-reset')?.addEventListener('click', () => setScale(100));

    // Toggles
    this.root.querySelector('#btn-toggle-secondary')?.addEventListener('click', () => {
      this.highlightSecondary = !this.highlightSecondary;
      this.render();
    });
    this.root.querySelector('#btn-toggle-all-trans')?.addEventListener('click', () => {
      this.showAllTrans = !this.showAllTrans;
      this.render();
    });
    this.root.querySelector('#btn-toggle-hide-ans')?.addEventListener('click', () => {
      this.hideAnswers = !this.hideAnswers;
      this.render();
    });
    this.root.querySelector('#btn-exam-switch-engine')?.addEventListener('click', () => {
      this.onOpenSettings();
    });

    // Contextual translation runner
    this.root.querySelector('#btn-run-context-trans')?.addEventListener('click', () => this.runContextualTranslation());

    // Inline paragraph translation toggle
    this.root.querySelectorAll('[data-toggle-para]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.dataset.togglePara;
        if (this.expandedParas.has(pid)) this.expandedParas.delete(pid);
        else this.expandedParas.add(pid);
        this.render();
      });
    });

    // Inline edit translation
    this.root.querySelectorAll('[data-edit-para]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.editPara;
        const para = this.currentSection.paragraphs.find(p => p.id === pid);
        if (!para) return;
        const edited = prompt('编辑本段融合语境译文（实时保存至本地课件）：', para.zh || '');
        if (edited !== null) {
          para.zh = edited.trim();
          this.onSave();
          this.render();
        }
      });
    });

    // Bidirectional locate: Question -> Passage
    this.root.querySelectorAll('[data-locate-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qId = btn.dataset.locateQ;
        this.activeQId = qId;
        this.render();
        const target = this.root.querySelector(`.evidence-span[data-jump-q="${qId}"]`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.classList.add('evidence-pulse');
        }
      });
    });

    // Bidirectional locate: Passage -> Question
    this.root.querySelectorAll('.evidence-span[data-jump-q]').forEach(span => {
      span.addEventListener('click', (e) => {
        e.stopPropagation();
        const qId = span.dataset.jumpQ;
        this.activeQId = qId;
        this.render();
        const card = this.root.querySelector(`#qcard-${qId}`);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    // Click secondary meaning word or double-click any English word for authoritative dictionary lookup
    this.root.querySelectorAll('[data-lookup-word]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.showWordPopover(el.dataset.lookupWord, e.clientX, e.clientY);
      });
    });
    const passagePane = this.root.querySelector('#exam-passage-pane');
    if (passagePane) {
      passagePane.addEventListener('dblclick', (e) => {
        const sel = window.getSelection()?.toString().trim();
        if (sel && /^[A-Za-z'-]{2,24}$/.test(sel)) {
          this.showWordPopover(sel, e.clientX, e.clientY);
        }
      });
    }

    // Quick answers jump
    this.root.querySelectorAll('.quick-item').forEach(el => {
      el.addEventListener('click', () => {
        const secName = el.dataset.jumpSec;
        const qid = el.dataset.jumpQid;
        const sIdx = this.currentPaper.sections.findIndex(s => s.tabName === secName);
        if (sIdx >= 0) this.sectionIdx = sIdx;
        this.activeQId = qid;
        this.subMode = 'walkthrough';
        this.render();
      });
    });

    // Add manual question
    this.root.querySelector('#btn-add-question')?.addEventListener('click', () => {
      const stem = prompt('请输入题干（例如：What is the main idea of the passage?）：');
      if (!stem) return;
      const answer = (prompt('请输入正确答案字母（A/B/C/D）：', 'A') || 'A').toUpperCase();
      const analysis = prompt('请输入解析（可选）：', '') || '课堂口头精讲要点。';
      const qs = this.currentSection.questions;
      qs.push({
        id: 'q-manual-' + Date.now(),
        num: qs.length + 1,
        stem,
        tags: ['教师补充题'],
        difficulty: '中',
        options: [
          { label: 'A', text: '选项 A' },
          { label: 'B', text: '选项 B' },
          { label: 'C', text: '选项 C' },
          { label: 'D', text: '选项 D' }
        ],
        answer,
        evidenceText: '',
        analysis,
        pitfall: ''
      });
      this.onSave();
      this.render();
    });

    // Stats inline edit
    this.root.querySelectorAll('.stat-num-input').forEach(inp => {
      inp.addEventListener('change', () => {
        const num = Number(inp.dataset.statNum);
        const val = Math.max(0, Math.min(100, Number(inp.value) || 0));
        const item = this.currentPaper.stats.find(s => s.num === num);
        if (item) {
          item.accuracy = val;
          this.onSave();
          this.render();
        }
      });
    });

    // Upload paper modal
    const modal = this.root.querySelector('#upload-paper-modal');
    const openModal = () => modal?.classList.remove('hidden');
    const closeModal = () => modal?.classList.add('hidden');
    this.root.querySelector('#btn-open-upload-paper')?.addEventListener('click', openModal);
    this.root.querySelector('#close-upload-modal')?.addEventListener('click', closeModal);
    this.root.querySelector('#cancel-upload-modal')?.addEventListener('click', closeModal);

    const fileInput = this.root.querySelector('#exam-file-input');
    fileInput?.addEventListener('change', async (e) => {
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
            this.state.examPapers.unshift(obj);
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
      const title = (this.root.querySelector('#upload-paper-title')?.value || '').trim() || '自定义上传试卷';
      const raw = (this.root.querySelector('#upload-paper-text')?.value || '').trim();
      if (!raw) return alert('请上传文件或粘贴英文文章内容');
      const newPaper = parseRawExamText(raw, title);
      this.state.examPapers.unshift(newPaper);
      this.paperIdx = 0;
      this.sectionIdx = 0;
      this.subMode = 'walkthrough';
      this.showAllTrans = false;
      this.onSave();
      closeModal();
      this.render();
    });
  }

  async runContextualTranslation() {
    const sec = this.currentSection;
    if (!sec || !sec.paragraphs.length) return;
    this.translating = true;
    this.translateStatus = '正在调用所选权威翻译引擎进行逐段语境翻译...';
    this.render();

    try {
      const updated = await translateParagraphs(sec.paragraphs, this.state.settings, (done, total) => {
        this.translateStatus = `正在翻译第 ${done} / ${total} 段...`;
        const banner = this.root.querySelector('.exam-status-banner');
        if (banner) banner.textContent = this.translateStatus;
      });
      sec.paragraphs = updated;
      this.showAllTrans = true;
      this.translateStatus = `✅ 已完成本篇 ${updated.length} 段翻译（点击任意段落右上角「✎ 微调译文」可按教学口吻进一步润色）。`;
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
        <div>
          <strong class="wp-word">${escapeHtml(data.word)}</strong>
          <span class="wp-ipa">${escapeHtml(data.phonetic || '')}</span>
        </div>
        <div class="wp-head-ops">
          <button class="tiny-btn" id="wp-speak-btn">🔊 发音</button>
          <button class="tiny-btn" id="wp-close-btn">✕</button>
        </div>
      </div>
      ${data.secondaryMeaning ? `
        <div class="wp-sec-box">
          <div class="wp-sec-badge">🔥 高考高频熟词生义</div>
          <div>常见义：${escapeHtml(data.secondaryMeaning.common)}</div>
          <div><strong>高考语境义：${escapeHtml(data.secondaryMeaning.gaokao)}</strong></div>
          <div class="wp-sec-ex">例：${escapeHtml(data.secondaryMeaning.example)}（${escapeHtml(data.secondaryMeaning.zh)}）</div>
        </div>
      ` : ''}
      ${data.definitions.length ? `
        <div class="wp-defs">
          ${data.definitions.slice(0, 3).map(d => `
            <div class="wp-def-row">
              <span class="wp-pos">${escapeHtml(d.pos)}</span>
              <span>${escapeHtml(d.en)}</span>
            </div>
          `).join('')}
        </div>
      ` : `<div class="wp-offline-note">当前为离线模式或暂未拉取英文释义，可点击下方权威词典直达查证：</div>`}
      <div class="wp-links">
        <a href="${data.links.cambridge}" target="_blank" rel="noopener">剑桥双语词典 ↗</a>
        <a href="${data.links.oxford}" target="_blank" rel="noopener">牛津高阶 ↗</a>
        <a href="${data.links.youdao}" target="_blank" rel="noopener">有道权威 ↗</a>
      </div>
    `;

    pop.querySelector('#wp-close-btn')?.addEventListener('click', () => pop.classList.add('hidden'));
    pop.querySelector('#wp-speak-btn')?.addEventListener('click', () => {
      if (data.audioUrl) {
        new Audio(data.audioUrl).play().catch(() => {});
      } else if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(data.word);
        u.lang = 'en-US';
        window.speechSynthesis.speak(u);
      }
    });
  }
}

function replaceOutsideTags(html, regex, replacer) {
  return html.split(/(<[^>]+>)/g).map(part => {
    if (part.startsWith('<')) return part;
    return part.replace(regex, replacer);
  }).join('');
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
