import type { InputManager } from '../core/input';

export class MobileControls {
  private root: HTMLElement;
  private input: InputManager;

  private joyZone!: HTMLElement;
  private joyKnob!: HTMLElement;
  private fireBtn!: HTMLElement;
  private skillBtn!: HTMLElement;
  private swapBtn!: HTMLElement;
  private pauseBtn!: HTMLElement;

  private joyPointerId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private joyRadius = 42;

  private firePointerId: number | null = null;
  private skillPointerId: number | null = null;
  private swapPointerId: number | null = null;
  private activeInDungeon = false;

  constructor(root: HTMLElement, input: InputManager) {
    this.root = root;
    this.input = input;
    this.mount();
    this.updateVisibility();
    window.addEventListener('pointerdown', this.handleAnyPointerDown, { passive: true });
    window.addEventListener('resize', this.updateVisibility);
    window.addEventListener('orientationchange', this.updateVisibility);
  }

  public setActive(active: boolean): void {
    this.activeInDungeon = active;
    if (!active) {
      this.resetPointers();
      this.setSkillCooldown(0, 0);
    }
    this.updateVisibility();
  }

  public setSkillCooldown(ratioRemaining: number, secondsLeft: number): void {
    if (!this.skillBtn) return;
    const clamped = Math.max(0, Math.min(1, ratioRemaining));
    if (clamped > 0.01) {
      const deg = Math.round(clamped * 360);
      this.skillBtn.style.background = `conic-gradient(rgba(13,12,20,0.78) ${deg}deg, rgba(199,125,255,0.45) ${deg}deg)`;
      this.skillBtn.textContent = `${Math.ceil(secondsLeft)}s`;
    } else {
      this.skillBtn.style.background = '';
      this.skillBtn.textContent = 'SKILL';
    }
  }

  private resetPointers(): void {
    this.joyPointerId = null;
    this.firePointerId = null;
    this.skillPointerId = null;
    this.swapPointerId = null;
    this.input.mobileMove.x = 0;
    this.input.mobileMove.y = 0;
    this.input.mobileFire = false;
    this.joyKnob.style.transform = 'translate(0px, 0px)';
    this.fireBtn.classList.remove('active');
    this.skillBtn.classList.remove('active');
    this.swapBtn.classList.remove('active');
  }

  public destroy(): void {
    window.removeEventListener('pointerdown', this.handleAnyPointerDown);
    window.removeEventListener('resize', this.updateVisibility);
    window.removeEventListener('orientationchange', this.updateVisibility);
  }

  private mount(): void {
    this.root.innerHTML = `
      <button class="mobile-pause-btn" id="mobile-btn-pause" type="button" aria-label="Pause">II</button>
      <div class="mobile-joystick-zone" id="mobile-joy-zone">
        <div class="mobile-joystick-knob" id="mobile-joy-knob"></div>
      </div>
      <div class="mobile-actions">
        <button class="mobile-btn swap" id="mobile-btn-swap" type="button">ĐỔI/E</button>
        <button class="mobile-btn skill" id="mobile-btn-skill" type="button">SKILL</button>
        <button class="mobile-btn fire" id="mobile-btn-fire" type="button">BẮN</button>
      </div>
    `;

    this.joyZone = this.root.querySelector('#mobile-joy-zone') as HTMLElement;
    this.joyKnob = this.root.querySelector('#mobile-joy-knob') as HTMLElement;
    this.fireBtn = this.root.querySelector('#mobile-btn-fire') as HTMLElement;
    this.skillBtn = this.root.querySelector('#mobile-btn-skill') as HTMLElement;
    this.swapBtn = this.root.querySelector('#mobile-btn-swap') as HTMLElement;
    this.pauseBtn = this.root.querySelector('#mobile-btn-pause') as HTMLElement;

    // Virtual joystick via independent pointerId (supports multi-touch with fire/skill)
    this.joyZone.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      if (this.joyPointerId !== null) return;
      this.joyPointerId = e.pointerId;
      try {
        this.joyZone.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer events
      }
      const rect = this.joyZone.getBoundingClientRect();
      this.joyCenterX = rect.left + rect.width / 2;
      this.joyCenterY = rect.top + rect.height / 2;
      this.joyRadius = Math.max(28, rect.width * 0.36);
      this.updateJoystick(e.clientX, e.clientY);
    });

    this.joyZone.addEventListener('pointermove', (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.updateJoystick(e.clientX, e.clientY);
    });

    const releaseJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.input.mobileMove.x = 0;
      this.input.mobileMove.y = 0;
      this.joyKnob.style.transform = 'translate(0px, 0px)';
    };
    this.joyZone.addEventListener('pointerup', releaseJoy);
    this.joyZone.addEventListener('pointercancel', releaseJoy);

    // Fire button (hold, independent pointerId for multi-touch)
    this.fireBtn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      if (this.firePointerId !== null) return;
      this.firePointerId = e.pointerId;
      try {
        this.fireBtn.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer events
      }
      this.input.mobileFire = true;
      this.fireBtn.classList.add('active');
    });

    const releaseFire = (e: PointerEvent) => {
      if (e.pointerId !== this.firePointerId) return;
      this.firePointerId = null;
      this.input.mobileFire = false;
      this.fireBtn.classList.remove('active');
    };
    this.fireBtn.addEventListener('pointerup', releaseFire);
    this.fireBtn.addEventListener('pointercancel', releaseFire);

    // Skill button (multi-touch safe)
    this.skillBtn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.skillPointerId = e.pointerId;
      this.input.triggerVirtualKey('Space');
      this.skillBtn.classList.add('active');
    });
    const releaseSkill = (e: PointerEvent) => {
      if (this.skillPointerId !== null && e.pointerId !== this.skillPointerId) return;
      this.skillPointerId = null;
      this.skillBtn.classList.remove('active');
    };
    this.skillBtn.addEventListener('pointerup', releaseSkill);
    this.skillBtn.addEventListener('pointercancel', releaseSkill);

    // Swap/Interact button (multi-touch safe)
    this.swapBtn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.swapPointerId = e.pointerId;
      this.input.triggerVirtualKey('KeyE');
      this.swapBtn.classList.add('active');
    });
    const releaseSwap = (e: PointerEvent) => {
      if (this.swapPointerId !== null && e.pointerId !== this.swapPointerId) return;
      this.swapPointerId = null;
      this.swapBtn.classList.remove('active');
    };
    this.swapBtn.addEventListener('pointerup', releaseSwap);
    this.swapBtn.addEventListener('pointercancel', releaseSwap);

    // Pause button for touch/mobile screens
    this.pauseBtn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.input.triggerVirtualKey('Escape');
    });
  }

  private handleAnyPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.input.usingTouch = true;
      this.updateVisibility();
    }
  };

  private updateVisibility = (): void => {
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    const isMobileViewport =
      window.innerWidth <= 500 || (window.innerHeight <= 420 && window.innerWidth <= 840);
    const shouldShow = this.activeInDungeon && (isCoarse || this.input.usingTouch || isMobileViewport);
    this.root.style.display = shouldShow ? 'block' : 'none';
  };

  private updateJoystick(clientX: number, clientY: number): void {
    const dx = clientX - this.joyCenterX;
    const dy = clientY - this.joyCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.joyRadius);
    const angle = Math.atan2(dy, dx);

    const offsetX = dist > 0 ? Math.cos(angle) * clamped : 0;
    const offsetY = dist > 0 ? Math.sin(angle) * clamped : 0;

    this.joyKnob.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
    this.input.mobileMove.x = offsetX / this.joyRadius;
    this.input.mobileMove.y = offsetY / this.joyRadius;
  }
}
