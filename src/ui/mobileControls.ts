import type { InputManager } from '../core/input';

export class MobileControls {
  private root: HTMLElement;
  private input: InputManager;

  private joyZone!: HTMLElement;
  private joyKnob!: HTMLElement;
  private fireBtn!: HTMLElement;
  private skillBtn!: HTMLElement;
  private swapBtn!: HTMLElement;

  private joyPointerId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private readonly joyRadius = 46;

  private firePointerId: number | null = null;

  constructor(root: HTMLElement, input: InputManager) {
    this.root = root;
    this.input = input;
    this.mount();
    this.updateVisibility();
    window.addEventListener('pointerdown', this.handleAnyPointerDown, { passive: true });
    window.addEventListener('resize', this.updateVisibility);
  }

  private mount(): void {
    this.root.innerHTML = `
      <div class="mobile-joystick-zone" id="mobile-joy-zone">
        <div class="mobile-joystick-knob" id="mobile-joy-knob"></div>
      </div>
      <div class="mobile-actions">
        <button class="mobile-btn swap" id="mobile-btn-swap" type="button">ĐỔI</button>
        <button class="mobile-btn skill" id="mobile-btn-skill" type="button">SKILL</button>
        <button class="mobile-btn fire" id="mobile-btn-fire" type="button">BẮN</button>
      </div>
    `;

    this.joyZone = this.root.querySelector('#mobile-joy-zone') as HTMLElement;
    this.joyKnob = this.root.querySelector('#mobile-joy-knob') as HTMLElement;
    this.fireBtn = this.root.querySelector('#mobile-btn-fire') as HTMLElement;
    this.skillBtn = this.root.querySelector('#mobile-btn-skill') as HTMLElement;
    this.swapBtn = this.root.querySelector('#mobile-btn-swap') as HTMLElement;

    // Virtual joystick via Pointer Events
    this.joyZone.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      if (this.joyPointerId !== null) return;
      this.joyPointerId = e.pointerId;
      this.joyZone.setPointerCapture(e.pointerId);
      const rect = this.joyZone.getBoundingClientRect();
      this.joyCenterX = rect.left + rect.width / 2;
      this.joyCenterY = rect.top + rect.height / 2;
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

    // Fire button (hold)
    this.fireBtn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.firePointerId = e.pointerId;
      this.fireBtn.setPointerCapture(e.pointerId);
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

    // Skill button (tap)
    this.skillBtn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.input.triggerVirtualKey('Space');
      this.skillBtn.classList.add('active');
    });
    const releaseSkill = () => this.skillBtn.classList.remove('active');
    this.skillBtn.addEventListener('pointerup', releaseSkill);
    this.skillBtn.addEventListener('pointercancel', releaseSkill);

    // Swap weapon button (tap)
    this.swapBtn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.input.triggerVirtualKey('KeyE');
      this.swapBtn.classList.add('active');
    });
    const releaseSwap = () => this.swapBtn.classList.remove('active');
    this.swapBtn.addEventListener('pointerup', releaseSwap);
    this.swapBtn.addEventListener('pointercancel', releaseSwap);
  }

  private handleAnyPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.input.usingTouch = true;
      this.root.style.display = 'block';
    }
  };

  private updateVisibility = (): void => {
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    const shouldShow = isCoarse || this.input.usingTouch;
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
