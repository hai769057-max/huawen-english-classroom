// Classroom Interactive Toolbox for Ella's English Class:
// 1. Document-Anchored Scroll-Synced Whiteboard Pen Box (Docked Bottom-Left)
//    - Strokes move in lockstep with page scroll!
//    - Collapsing the pen box OR switching to Touch/Browse NEVER deletes ink!
//    - Clearing ink keeps your current pen active (no tedious re-switching)!
//    - Separate "清屏退出" button clears ink + exits drawing + collapses box.
//    - Colors: Black, Blue, Red, Green, Amber; adjustable pen width & adjustable eraser size.
// 2. Fair Random Roll Call (随机点名)
// 3. Gaokao Exam Countdown Timer (限时倒计时)

export class WhiteboardAnnotator {
  constructor(canvasEl, boxEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.box = boxEl;

    this.tabKey = 'reading';
    this.strokesByTab = {}; // { [tabKey]: Array<StrokeOp> }

    this.boxExpanded = true;     // Pen box expanded at bottom-left?
    this.drawingEnabled = false; // Currently intercepting pointer events to draw?
    this.hiddenInk = false;

    // Tools: 'pen' | 'line' | 'highlighter' | 'eraser'
    this.tool = 'pen';
    this.color = '#EF4444'; // Default Red; supports Black, Blue, Red, Green, Amber
    this.penSize = 4;
    this.eraserSize = 28;

    this.isPointerDown = false;
    this.activePointerId = null;
    this.currentStroke = null;
    this.rafScrollPending = false;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('scroll', () => this.scheduleRedraw(), { passive: true });
    this.bindCanvasEvents();
    this.syncState();
    this.renderPenBox();
  }

  get strokes() {
    if (!this.strokesByTab[this.tabKey]) this.strokesByTab[this.tabKey] = [];
    return this.strokesByTab[this.tabKey];
  }

  setActiveTab(tabKey) {
    this.tabKey = tabKey || 'default';
    this.scheduleRedraw();
    this.renderPenBox();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.redraw();
  }

  scheduleRedraw() {
    if (this.rafScrollPending) return;
    this.rafScrollPending = true;
    requestAnimationFrame(() => {
      this.rafScrollPending = false;
      this.redraw();
    });
  }

  // Toggle from top shortcut if clicked — expands pen box without deleting ink
  toggleOpen() {
    if (!this.boxExpanded) {
      this.boxExpanded = true;
      this.drawingEnabled = true;
    } else {
      this.drawingEnabled = !this.drawingEnabled;
    }
    this.syncState();
    this.renderPenBox();
  }

  syncState() {
    this.canvas.classList.toggle('wb-active', this.drawingEnabled);
    this.canvas.classList.toggle('wb-hidden', this.hiddenInk);
    this.canvas.classList.toggle('wb-eraser-cursor', this.drawingEnabled && this.tool === 'eraser');
    const topBtn = document.getElementById('btn-top-whiteboard');
    if (topBtn) topBtn.classList.toggle('top-btn-active', this.drawingEnabled);
  }

  redraw() {
    const ctx = this.ctx;
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    if (this.hiddenInk) return;

    const sx = window.scrollX;
    const sy = window.scrollY;
    ctx.save();
    ctx.translate(-sx, -sy);

    for (const op of this.strokes) {
      this.drawStrokeOp(ctx, op);
    }
    if (this.currentStroke) {
      this.drawStrokeOp(ctx, this.currentStroke);
    }
    ctx.restore();
  }

  drawStrokeOp(ctx, op) {
    const pts = op.points;
    if (!pts || !pts.length) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (op.type === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = op.size;
    } else if (op.type === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = hexToRgba(op.color, 0.3);
      ctx.lineWidth = Math.max(16, op.size * 4);
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = op.color;
      ctx.lineWidth = op.size;
    }

    ctx.beginPath();
    if (op.type === 'line' && pts.length >= 2) {
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.stroke();
    } else if (pts.length === 1) {
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[0].x + 0.1, pts[0].y + 0.1);
      ctx.stroke();
    } else {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  bindCanvasEvents() {
    const toDocPt = (e) => ({
      x: e.clientX + window.scrollX,
      y: e.clientY + window.scrollY,
      p: e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.65,
      isStylusEraser: e.pointerType === 'pen' && e.buttons === 32
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.drawingEnabled) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      this.activePointerId = e.pointerId;
      this.isPointerDown = true;
      this.hiddenInk = false;
      this.canvas.classList.remove('wb-hidden');

      const pt = toDocPt(e);
      const effectiveType = pt.isStylusEraser ? 'eraser' : this.tool;
      const effectiveSize = effectiveType === 'eraser'
        ? this.eraserSize
        : (effectiveType === 'pen' ? Math.max(1.5, this.penSize * (0.75 + pt.p * 0.45)) : this.penSize);

      this.currentStroke = {
        type: effectiveType,
        color: this.color,
        size: effectiveSize,
        points: [pt]
      };
      this.redraw();
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isPointerDown || e.pointerId !== this.activePointerId || !this.currentStroke) return;
      e.preventDefault();
      const pt = toDocPt(e);

      if (this.currentStroke.type === 'line') {
        const start = this.currentStroke.points[0];
        const dy = Math.abs(pt.y - start.y);
        const dx = Math.abs(pt.x - start.x);
        const snapped = (dx > 20 && dy < 14) ? { ...pt, y: start.y } : pt;
        this.currentStroke.points = [start, snapped];
        this.redraw();
      } else {
        const prev = this.currentStroke.points[this.currentStroke.points.length - 1];
        this.currentStroke.points.push(pt);
        // Fast incremental draw for silky-smooth stylus latency
        const ctx = this.ctx;
        ctx.save();
        ctx.translate(-window.scrollX, -window.scrollY);
        this.drawStrokeOp(ctx, {
          type: this.currentStroke.type,
          color: this.currentStroke.color,
          size: this.currentStroke.size,
          points: [prev, pt]
        });
        ctx.restore();
      }
    });

    const finishStroke = (e) => {
      if (!this.isPointerDown || e.pointerId !== this.activePointerId) return;
      this.isPointerDown = false;
      this.activePointerId = null;
      if (this.currentStroke) {
        this.strokes.push(this.currentStroke);
        this.currentStroke = null;
        this.redraw();
        this.renderPenBox();
      }
      try { this.canvas.releasePointerCapture(e.pointerId); } catch {}
    };

    this.canvas.addEventListener('pointerup', finishStroke);
    this.canvas.addEventListener('pointercancel', finishStroke);
  }

  undo() {
    if (!this.strokes.length) return;
    this.strokes.pop();
    this.redraw();
    this.renderPenBox();
  }

  // Clear ink ONLY — keeps current pen active & ready to write!
  clearKeepPen() {
    this.strokesByTab[this.tabKey] = [];
    this.currentStroke = null;
    this.hiddenInk = false;
    this.redraw();
    this.renderPenBox();
  }

  // Clear ink AND exit drawing mode AND collapse box cleanly
  clearAndExit() {
    this.strokesByTab[this.tabKey] = [];
    this.currentStroke = null;
    this.drawingEnabled = false;
    this.boxExpanded = false;
    this.redraw();
    this.syncState();
    this.renderPenBox();
  }

  renderPenBox() {
    const strokeCount = this.strokes.length;

    // Collapsed dock pill at bottom-left (INK STAYS VISIBLE & SCROLL-SYNCED!)
    if (!this.boxExpanded) {
      this.box.innerHTML = `
        <div class="penbox-collapsed">
          <button class="penbox-fab ${this.drawingEnabled ? 'fab-writing' : ''}" id="pb-expand" title="展开左下角笔盒（所有笔迹已保留并随屏滚动）">
            <span class="fab-icon">✏️</span>
            <span>笔盒</span>
            ${strokeCount > 0 ? `<span class="fab-count">${strokeCount}</span>` : ''}
          </button>
        </div>
      `;
      this.box.querySelector('#pb-expand')?.addEventListener('click', () => {
        this.boxExpanded = true;
        this.renderPenBox();
      });
      return;
    }

    const colors = [
      { hex: '#111827', name: '黑色' },
      { hex: '#2563EB', name: '蓝色' },
      { hex: '#EF4444', name: '红色' },
      { hex: '#10B981', name: '绿色' },
      { hex: '#F59E0B', name: '荧光黄' }
    ];

    const isEraser = this.tool === 'eraser';
    const curPreviewSize = isEraser ? Math.min(28, Math.max(10, Math.round(this.eraserSize * 0.45))) : Math.min(20, Math.max(4, this.penSize + 2));

    this.box.innerHTML = `
      <div class="penbox-card">
        <!-- Row 1: Status + Collapse (Collapse keeps ink!) -->
        <div class="pb-header">
          <span class="pb-title">
            ✏️ 笔盒
            <span class="pb-mode-pill ${this.drawingEnabled ? 'pill-on' : 'pill-browse'}">
              ${this.drawingEnabled ? (isEraser ? '橡皮擦中' : '书写中 · 随屏滚动') : '触屏浏览 · 笔迹保留'}
            </span>
          </span>
          <button class="pb-mini-btn" id="pb-collapse" title="收起笔盒（不清除任何笔迹）">收起 ▾</button>
        </div>

        <!-- Row 2: Tools (Pen / Line / Highlighter / Eraser / Touch-Scroll) -->
        <div class="pb-tools-row">
          <button class="pb-tool ${this.drawingEnabled && this.tool === 'pen' ? 'active' : ''}" data-pb-tool="pen">🖊 钢笔</button>
          <button class="pb-tool ${this.drawingEnabled && this.tool === 'line' ? 'active' : ''}" data-pb-tool="line">📏 划线</button>
          <button class="pb-tool ${this.drawingEnabled && this.tool === 'highlighter' ? 'active' : ''}" data-pb-tool="highlighter">🖍 荧光笔</button>
          <button class="pb-tool ${this.drawingEnabled && this.tool === 'eraser' ? 'active' : ''}" data-pb-tool="eraser">🧽 橡皮</button>
          <button class="pb-tool pb-touch-btn ${!this.drawingEnabled ? 'active-touch' : ''}" id="pb-touch-mode" title="切回触屏滚动和点击按钮，已写的字保留并跟屏幕一起动">👆 触屏</button>
        </div>

        <!-- Row 3: Colors (Black, Blue, Red, Green, Amber) -->
        <div class="pb-colors-row">
          <span class="pb-label">颜色</span>
          <div class="pb-color-dots">
            ${colors.map(c => `
              <button class="pb-dot ${this.color === c.hex ? 'active' : ''}" data-pb-color="${c.hex}" style="background:${c.hex}" title="${c.name}"></button>
            `).join('')}
          </div>
          <span class="pb-preview-dot" style="width:${curPreviewSize}px;height:${curPreviewSize}px;background:${isEraser ? '#FFFFFF' : this.color};border:${isEraser ? '2px dashed #94A3B8' : 'none'}"></span>
        </div>

        <!-- Row 4: Thickness / Eraser Size Slider -->
        <div class="pb-slider-row">
          <span class="pb-label">${isEraser ? '橡皮大小' : '笔触粗细'}</span>
          <input type="range" id="pb-size-range" min="${isEraser ? 12 : 1}" max="${isEraser ? 72 : 14}" step="1" value="${isEraser ? this.eraserSize : this.penSize}" />
          <span class="pb-size-val" id="pb-size-val">${isEraser ? this.eraserSize : this.penSize}px</span>
        </div>

        <!-- Row 5: Undo / Clear (Keep Pen!) / Hide-Show / Clear & Exit -->
        <div class="pb-actions-row">
          <button class="pb-act" id="pb-undo" ${strokeCount === 0 ? 'disabled' : ''}>↩ 撤销</button>
          <button class="pb-act" id="pb-toggle-vis">${this.hiddenInk ? '👁 显字' : '🙈 隐字'}</button>
          <button class="pb-act pb-act-clear" id="pb-clear-keep" title="清空笔迹但继续保留手里的笔，不用重新选笔">🧹 清屏</button>
          <button class="pb-act pb-act-exit" id="pb-clear-exit" title="清空全部笔迹并退出笔盒">✕ 清屏退出</button>
        </div>
      </div>
    `;

    // Bind tool buttons
    this.box.querySelectorAll('[data-pb-tool]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.tool = btn.dataset.pbTool;
        this.drawingEnabled = true;
        this.hiddenInk = false;
        this.syncState();
        this.redraw();
        this.renderPenBox();
      });
    });

    // Touch/Browse mode (keeps all ink visible & scroll-synced!)
    this.box.querySelector('#pb-touch-mode')?.addEventListener('click', () => {
      this.drawingEnabled = false;
      this.syncState();
      this.renderPenBox();
    });

    // Color dots (clicking any color switches back from eraser to pen & activates writing)
    this.box.querySelectorAll('[data-pb-color]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.color = btn.dataset.pbColor;
        if (this.tool === 'eraser') this.tool = 'pen';
        this.drawingEnabled = true;
        this.hiddenInk = false;
        this.syncState();
        this.renderPenBox();
      });
    });

    // Size slider (updates pen width OR eraser size live)
    const slider = this.box.querySelector('#pb-size-range');
    slider?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      if (this.tool === 'eraser') this.eraserSize = v;
      else this.penSize = v;
      const valEl = this.box.querySelector('#pb-size-val');
      if (valEl) valEl.textContent = v + 'px';
      const dot = this.box.querySelector('.pb-preview-dot');
      if (dot) {
        const px = this.tool === 'eraser' ? Math.min(28, Math.max(10, Math.round(v * 0.45))) : Math.min(20, Math.max(4, v + 2));
        dot.style.width = px + 'px';
        dot.style.height = px + 'px';
      }
    });

    // Collapse pen box (KEEPS ink visible & scroll-synced, switches to touch-browse so teacher can tap screen!)
    this.box.querySelector('#pb-collapse')?.addEventListener('click', () => {
      this.boxExpanded = false;
      this.drawingEnabled = false;
      this.syncState();
      this.renderPenBox();
    });

    this.box.querySelector('#pb-undo')?.addEventListener('click', () => this.undo());
    this.box.querySelector('#pb-toggle-vis')?.addEventListener('click', () => {
      this.hiddenInk = !this.hiddenInk;
      this.syncState();
      this.redraw();
      this.renderPenBox();
    });
    // Clear ink ONLY — keeps current pen & color active!
    this.box.querySelector('#pb-clear-keep')?.addEventListener('click', () => this.clearKeepPen());
    // Clear & Exit completely
    this.box.querySelector('#pb-clear-exit')?.addEventListener('click', () => this.clearAndExit());
  }
}

export class RollCallModal {
  constructor(modalEl, state, onSave) {
    this.modal = modalEl;
    this.state = state;
    this.onSave = onSave;
    this.pickedSet = new Set();
    this.spinning = false;
    this.currentWinner = '准备就绪';
    this.editing = false;
  }

  open() {
    this.modal.classList.remove('hidden');
    this.render();
  }

  close() {
    this.modal.classList.add('hidden');
  }

  render() {
    const roster = this.state.classRoster || [];
    const remaining = roster.filter(n => !this.pickedSet.has(n));

    this.modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-head">
          <h3>🎲 课堂随机点名（不重复抽签）</h3>
          <button class="modal-close" id="rc-close">✕</button>
        </div>
        <div class="modal-body">
          ${this.editing ? `
            <p class="muted">每行输入一位学生姓名，或用逗号/空格分隔：</p>
            <textarea id="rc-roster-text" class="textarea-field" rows="7">${escapeHtml(roster.join('\n'))}</textarea>
            <div class="manage-btn-row">
              <button class="btn-emerald" id="rc-save-roster">保存班级花名册</button>
              <button class="btn-outline" id="rc-cancel-edit">返回抽签</button>
            </div>
          ` : `
            <div class="rc-stage">
              <div class="rc-name ${this.spinning ? 'rc-spinning' : ''}" id="rc-display-name">${escapeHtml(this.currentWinner)}</div>
              <div class="rc-meta">本轮剩余未抽：<strong>${remaining.length}</strong> / ${roster.length} 人</div>
            </div>
            <div class="rc-btn-row">
              <button class="btn-emerald btn-lg" id="rc-pick-one" ${this.spinning ? 'disabled' : ''}>🎯 随机抽取 1 位同学</button>
              <button class="btn-outline" id="rc-reset-round">重置本轮</button>
              <button class="btn-outline" id="rc-edit-roster">✎ 编辑名单</button>
            </div>
            ${this.pickedSet.size > 0 ? `
              <div class="rc-history">
                <span class="muted">本轮已抽中：</span>
                ${Array.from(this.pickedSet).map(n => `<span class="rc-chip">${escapeHtml(n)}</span>`).join('')}
              </div>
            ` : ''}
          `}
        </div>
      </div>
    `;

    this.modal.querySelector('#rc-close')?.addEventListener('click', () => this.close());
    this.modal.querySelector('#rc-edit-roster')?.addEventListener('click', () => { this.editing = true; this.render(); });
    this.modal.querySelector('#rc-cancel-edit')?.addEventListener('click', () => { this.editing = false; this.render(); });
    this.modal.querySelector('#rc-save-roster')?.addEventListener('click', () => {
      const raw = this.modal.querySelector('#rc-roster-text')?.value || '';
      const names = raw.split(/[\n,，、\s]+/).map(s => s.trim()).filter(Boolean);
      if (!names.length) return alert('名单不能为空');
      this.state.classRoster = names;
      this.pickedSet.clear();
      this.editing = false;
      this.onSave();
      this.render();
    });
    this.modal.querySelector('#rc-reset-round')?.addEventListener('click', () => {
      this.pickedSet.clear();
      this.currentWinner = '已重置新一轮';
      this.render();
    });
    this.modal.querySelector('#rc-pick-one')?.addEventListener('click', () => this.spinPick());
  }

  spinPick() {
    const roster = this.state.classRoster || [];
    if (!roster.length) return;
    let pool = roster.filter(n => !this.pickedSet.has(n));
    if (!pool.length) {
      this.pickedSet.clear();
      pool = [...roster];
    }
    this.spinning = true;
    const nameEl = this.modal.querySelector('#rc-display-name');
    let ticks = 0;
    const iv = setInterval(() => {
      const tmp = pool[Math.floor(Math.random() * pool.length)];
      if (nameEl) nameEl.textContent = tmp;
      ticks++;
      if (ticks >= 14) {
        clearInterval(iv);
        const winner = pool[Math.floor(Math.random() * pool.length)];
        this.currentWinner = winner;
        this.pickedSet.add(winner);
        this.spinning = false;
        playSoftChime(660);
        this.render();
      }
    }, 55);
  }
}

export class ExamTimerWidget {
  constructor(widgetEl) {
    this.el = widgetEl;
    this.open = false;
    this.remainingSec = 7 * 60;
    this.initialSec = 7 * 60;
    this.running = false;
    this.timerId = null;
  }

  toggleOpen() {
    this.open = !this.open;
    this.el.classList.toggle('hidden', !this.open);
    if (this.open) this.render();
  }

  setPreset(minutes) {
    this.stop();
    this.initialSec = minutes * 60;
    this.remainingSec = this.initialSec;
    this.render();
  }

  start() {
    if (this.running) return;
    if (this.remainingSec <= 0) this.remainingSec = this.initialSec;
    this.running = true;
    this.timerId = setInterval(() => {
      this.remainingSec--;
      if (this.remainingSec <= 0) {
        this.remainingSec = 0;
        this.stop();
        playSoftChime(523);
        setTimeout(() => playSoftChime(659), 220);
        setTimeout(() => playSoftChime(784), 440);
      }
      this.updateDisplay();
    }, 1000);
    this.render();
  }

  stop() {
    this.running = false;
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = null;
  }

  updateDisplay() {
    const d = this.el.querySelector('#timer-clock-val');
    if (d) {
      d.textContent = fmtClock(this.remainingSec);
      d.classList.toggle('timer-urgent', this.remainingSec > 0 && this.remainingSec <= 60);
    }
  }

  render() {
    this.el.innerHTML = `
      <div class="timer-card">
        <div class="timer-head">
          <span>⏱ 高考限时倒计时</span>
          <button class="tiny-btn" id="tm-close">✕</button>
        </div>
        <div class="timer-clock ${this.remainingSec > 0 && this.remainingSec <= 60 ? 'timer-urgent' : ''}" id="timer-clock-val">${fmtClock(this.remainingSec)}</div>
        <div class="timer-presets">
          <button class="tiny-btn" data-tm-min="6">语法 6分</button>
          <button class="tiny-btn" data-tm-min="7">阅读 7分</button>
          <button class="tiny-btn" data-tm-min="8">七选五 8分</button>
          <button class="tiny-btn" data-tm-min="12">完形 12分</button>
          <button class="tiny-btn" data-tm-min="20">早读 20分</button>
        </div>
        <div class="timer-ops">
          <button class="btn-emerald" id="tm-toggle">${this.running ? '⏸ 暂停' : '▶ 开始计时'}</button>
          <button class="btn-outline" id="tm-reset">重置</button>
        </div>
      </div>
    `;

    this.el.querySelector('#tm-close')?.addEventListener('click', () => this.toggleOpen());
    this.el.querySelector('#tm-toggle')?.addEventListener('click', () => {
      if (this.running) { this.stop(); this.render(); }
      else this.start();
    });
    this.el.querySelector('#tm-reset')?.addEventListener('click', () => {
      this.stop();
      this.remainingSec = this.initialSec;
      this.render();
    });
    this.el.querySelectorAll('[data-tm-min]').forEach(btn => {
      btn.addEventListener('click', () => this.setPreset(Number(btn.dataset.tmMin)));
    });
  }
}

function fmtClock(totalSec) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function hexToRgba(hex, alpha) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function playSoftChime(freq = 587) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {}
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
