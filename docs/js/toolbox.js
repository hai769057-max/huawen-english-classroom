// Classroom Interactive Toolbox:
// 1. Multi-input Whiteboard Annotation Layer (Mouse + Stylus Pressure + Touch Finger + Eraser + Straight Underline + Highlighter + Undo)
// 2. Fair Random Roll Call (随机点名)
// 3. Gaokao Exam Countdown Timer (高考限时倒计时 + 轻柔铃声)

export class WhiteboardAnnotator {
  constructor(canvasEl, toolbarEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.toolbar = toolbarEl;

    this.open = false;       // Toolbar visible?
    this.drawingEnabled = false; // Capturing pointer events?
    this.hiddenInk = false;

    // Tools: 'pen' | 'line' | 'highlighter' | 'eraser'
    this.tool = 'pen';
    this.color = '#EF4444';
    this.size = 4;
    this.eraserSize = 26;

    this.isPointerDown = false;
    this.activePointerId = null;
    this.startPt = null;
    this.lastPt = null;
    this.undoStack = [];
    this.previewSnapshot = null;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.bindCanvasEvents();
    this.renderToolbar();
  }

  resize() {
    // Preserve existing drawing on resize
    let saved = null;
    if (this.canvas.width > 0 && this.canvas.height > 0) {
      saved = document.createElement('canvas');
      saved.width = this.canvas.width;
      saved.height = this.canvas.height;
      saved.getContext('2d').drawImage(this.canvas, 0, 0);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (saved) {
      this.ctx.drawImage(saved, 0, 0, w, h);
    }
  }

  toggleOpen() {
    this.open = !this.open;
    this.drawingEnabled = this.open;
    this.syncOverlayState();
    this.renderToolbar();
  }

  setDrawingEnabled(enabled) {
    this.drawingEnabled = enabled;
    this.syncOverlayState();
    this.renderToolbar();
  }

  syncOverlayState() {
    this.canvas.classList.toggle('wb-active', this.drawingEnabled);
    this.canvas.classList.toggle('wb-hidden', this.hiddenInk);
    this.canvas.classList.toggle('wb-eraser-cursor', this.drawingEnabled && this.tool === 'eraser');
    this.toolbar.classList.toggle('hidden', !this.open);
    const topBtn = document.getElementById('btn-top-whiteboard');
    if (topBtn) topBtn.classList.toggle('top-btn-active', this.open && this.drawingEnabled);
  }

  pushSnapshot() {
    if (this.undoStack.length >= 25) this.undoStack.shift();
    this.undoStack.push(this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height));
  }

  undo() {
    if (!this.undoStack.length) return;
    const prev = this.undoStack.pop();
    this.ctx.putImageData(prev, 0, 0);
  }

  clearAll() {
    this.pushSnapshot();
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  bindCanvasEvents() {
    const getPt = (e) => ({
      x: e.clientX,
      y: e.clientY,
      pressure: e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.65,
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

      this.pushSnapshot();
      const pt = getPt(e);
      this.startPt = pt;
      this.lastPt = pt;

      if (this.tool === 'line') {
        this.previewSnapshot = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
      } else {
        this.drawSegment(pt, pt, pt.isStylusEraser);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isPointerDown || e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      const pt = getPt(e);

      if (this.tool === 'line' && !pt.isStylusEraser) {
        if (this.previewSnapshot) {
          this.ctx.putImageData(this.previewSnapshot, 0, 0);
        }
        // Gently snap to horizontal underline when angle is close to horizontal
        const dy = Math.abs(pt.y - this.startPt.y);
        const dx = Math.abs(pt.x - this.startPt.x);
        const targetPt = (dx > 20 && dy < 12) ? { ...pt, y: this.startPt.y } : pt;
        this.drawStraightLine(this.startPt, targetPt);
      } else {
        this.drawSegment(this.lastPt, pt, pt.isStylusEraser);
        this.lastPt = pt;
      }
    });

    const endStroke = (e) => {
      if (!this.isPointerDown || e.pointerId !== this.activePointerId) return;
      this.isPointerDown = false;
      this.activePointerId = null;
      this.previewSnapshot = null;
      try { this.canvas.releasePointerCapture(e.pointerId); } catch {}
    };

    this.canvas.addEventListener('pointerup', endStroke);
    this.canvas.addEventListener('pointercancel', endStroke);
  }

  drawSegment(from, to, forceEraser) {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const effectiveTool = forceEraser ? 'eraser' : this.tool;
    if (effectiveTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = this.eraserSize;
    } else if (effectiveTool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = hexToRgba(this.color, 0.28);
      ctx.lineWidth = Math.max(16, this.size * 4.5);
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = this.color;
      ctx.lineWidth = Math.max(1.8, this.size * (0.65 + to.pressure * 0.7));
    }

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  }

  drawStraightLine(from, to) {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = this.color;
    ctx.lineWidth = Math.max(2.5, this.size);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  }

  renderToolbar() {
    const colors = [
      { hex: '#EF4444', name: '重点红' },
      { hex: '#2563EB', name: '从句蓝' },
      { hex: '#10B981', name: '同义绿' },
      { hex: '#F59E0B', name: '荧光黄' }
    ];

    this.toolbar.innerHTML = `
      <div class="wb-bar-inner">
        <span class="wb-badge">✍️ 白板批注（支持鼠标/触屏/手写笔）</span>
        <div class="wb-divider"></div>
        <button class="wb-btn ${this.drawingEnabled && this.tool === 'pen' ? 'active' : ''}" data-wb-tool="pen" title="手写细钢笔（圈点主谓宾）">🖊 钢笔</button>
        <button class="wb-btn ${this.drawingEnabled && this.tool === 'line' ? 'active' : ''}" data-wb-tool="line" title="给句子拉直下划线（自动水平吸附）">📏 划线</button>
        <button class="wb-btn ${this.drawingEnabled && this.tool === 'highlighter' ? 'active' : ''}" data-wb-tool="highlighter" title="半透明荧光笔（不遮挡英文原字）">🖍 荧光笔</button>
        <button class="wb-btn ${this.drawingEnabled && this.tool === 'eraser' ? 'active' : ''}" data-wb-tool="eraser" title="局部橡皮擦（也可直接用触控笔尾端擦除）">🧽 橡皮擦</button>
        <div class="wb-divider"></div>
        <div class="wb-colors">
          ${colors.map(c => `
            <button class="wb-color-dot ${this.color === c.hex ? 'active' : ''}" data-wb-color="${c.hex}" style="background:${c.hex}" title="${c.name}"></button>
          `).join('')}
        </div>
        <div class="wb-size-wrap" title="调节笔触 / 橡皮大小">
          <span>${this.tool === 'eraser' ? '橡皮' : '粗细'}</span>
          <input type="range" id="wb-size-slider" min="${this.tool === 'eraser' ? 12 : 2}" max="${this.tool === 'eraser' ? 64 : 10}" step="1" value="${this.tool === 'eraser' ? this.eraserSize : this.size}" />
        </div>
        <div class="wb-divider"></div>
        <button class="wb-btn" id="wb-undo" title="撤销上一笔">↩ 撤销</button>
        <button class="wb-btn" id="wb-toggle-vis" title="隐藏或显示当前笔迹">${this.hiddenInk ? '👁 显示笔迹' : '🙈 隐藏笔迹'}</button>
        <button class="wb-btn wb-danger" id="wb-clear" title="清空全部手写笔迹">🗑 清空</button>
        <button class="wb-btn ${!this.drawingEnabled ? 'active' : ''}" id="wb-browse-mode" title="暂时切回正常鼠标点击网页（笔迹保留）">🖱 浏览</button>
        <button class="wb-close" id="wb-close-bar" title="关闭批注栏">✕</button>
      </div>
    `;

    this.toolbar.querySelectorAll('[data-wb-tool]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.tool = btn.dataset.wbTool;
        this.drawingEnabled = true;
        this.syncOverlayState();
        this.renderToolbar();
      });
    });

    this.toolbar.querySelectorAll('[data-wb-color]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.color = btn.dataset.wbColor;
        if (this.tool === 'eraser') this.tool = 'pen';
        this.drawingEnabled = true;
        this.syncOverlayState();
        this.renderToolbar();
      });
    });

    this.toolbar.querySelector('#wb-size-slider')?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      if (this.tool === 'eraser') this.eraserSize = v;
      else this.size = v;
    });

    this.toolbar.querySelector('#wb-undo')?.addEventListener('click', () => this.undo());
    this.toolbar.querySelector('#wb-clear')?.addEventListener('click', () => this.clearAll());
    this.toolbar.querySelector('#wb-toggle-vis')?.addEventListener('click', () => {
      this.hiddenInk = !this.hiddenInk;
      this.syncOverlayState();
      this.renderToolbar();
    });
    this.toolbar.querySelector('#wb-browse-mode')?.addEventListener('click', () => {
      this.setDrawingEnabled(!this.drawingEnabled);
    });
    this.toolbar.querySelector('#wb-close-bar')?.addEventListener('click', () => {
      this.open = false;
      this.drawingEnabled = false;
      this.syncOverlayState();
    });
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
    this.modal.querySelector('#rc-edit-roster')?.addEventListener('click', () => {
      this.editing = true;
      this.render();
    });
    this.modal.querySelector('#rc-cancel-edit')?.addEventListener('click', () => {
      this.editing = false;
      this.render();
    });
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
