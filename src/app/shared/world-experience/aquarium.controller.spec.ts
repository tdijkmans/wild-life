import { AQUARIUM_IDLE_MS, AquariumController } from './aquarium.controller';

function setup() {
  const callbacks = {
    onEnter: vi.fn(),
    onExit: vi.fn(),
    onInteractionDisabled: vi.fn(),
    onResize: vi.fn(),
    onDisplayChanged: vi.fn(),
  };
  const controller = new AquariumController(callbacks, [
    { id: 'population', title: 'Population', subtitle: '', glance: true },
    { id: 'evolution', title: 'Evolution', subtitle: '' },
    { id: 'timeline', title: 'Timeline', subtitle: '' },
    { id: 'journal', title: 'Journal', subtitle: '' },
  ]);
  const frame = document.createElement('div');
  controller.attach(frame);
  return { controller, callbacks, frame };
}

describe('AquariumController', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    document.body.style.overflow = '';
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'fullscreenElement');
    document.body.style.overflow = '';
  });

  it('starts in passive Zen mode with all information cards hidden', () => {
    const { controller } = setup();
    expect(controller.preset()).toBe('zen');
    expect(Object.values(controller.cards()).every((visible) => !visible)).toBe(true);
    expect(controller.interactionEnabled()).toBe(false);
    expect(controller.active()).toBe(false);
    controller.dispose();
  });

  it('applies glance and discover presets and allows custom card selection', () => {
    const { controller, callbacks } = setup();
    controller.setPreset('glance');
    expect(controller.cards()).toEqual({
      population: true,
      evolution: false,
      timeline: false,
      journal: false,
    });
    controller.setPreset('discover');
    expect(Object.values(controller.cards()).every(Boolean)).toBe(true);
    controller.toggleCard('timeline');
    expect(controller.preset()).toBe('custom');
    expect(controller.cards()['timeline']).toBe(false);
    expect(callbacks.onDisplayChanged).toHaveBeenCalledTimes(3);
    controller.dispose();
  });

  it('enters CSS Aquarium mode and restores the original body overflow on exit', async () => {
    const { controller, callbacks } = setup();
    document.body.style.overflow = 'auto';
    await controller.toggle();
    expect(controller.active()).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    expect(controller.usingNativeFullscreen).toBe(false);
    expect(callbacks.onEnter).toHaveBeenCalledTimes(1);

    controller.exit();
    expect(controller.active()).toBe(false);
    expect(document.body.style.overflow).toBe('auto');
    expect(callbacks.onExit).toHaveBeenCalledTimes(1);
    controller.dispose();
  });

  it('uses CSS Aquarium mode when native fullscreen is rejected', async () => {
    const { controller, frame } = setup();
    frame.requestFullscreen = vi.fn().mockRejectedValue(new Error('Not supported'));
    await controller.toggle();
    expect(controller.active()).toBe(true);
    expect(controller.usingNativeFullscreen).toBe(false);
    controller.dispose();
  });

  it('handles a native fullscreen exit notification without leaving the body locked', async () => {
    const { controller, callbacks, frame } = setup();
    frame.requestFullscreen = vi.fn(async () => {
      Object.defineProperty(document, 'fullscreenElement', {
        configurable: true,
        value: frame,
      });
    });
    await controller.toggle();
    expect(controller.usingNativeFullscreen).toBe(true);
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: null,
    });
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(controller.active()).toBe(false);
    expect(callbacks.onExit).toHaveBeenCalledTimes(1);
    expect(document.body.style.overflow).toBe('');
    controller.dispose();
  });

  it('closes all menu levels on inactivity, except while a control is actively held', async () => {
    vi.useFakeTimers();
    const { controller } = setup();
    await controller.toggle();
    vi.advanceTimersByTime(AQUARIUM_IDLE_MS + 1);
    expect(controller.idle()).toBe(true);
    controller.toggleSettings();
    expect(controller.panel()).toBe('menu');
    expect(controller.idle()).toBe(false);
    controller.setPanel('mix');
    controller.hold('pointer', true);
    vi.advanceTimersByTime(10_000);
    expect(controller.panel()).toBe('mix');
    expect(controller.idle()).toBe(false);
    controller.hold('pointer', false);
    vi.advanceTimersByTime(AQUARIUM_IDLE_MS + 1);
    expect(controller.panel()).toBe('closed');
    expect(controller.idle()).toBe(true);
    controller.hold('keyboard', false); // Focusout from the auto-removed panel.
    expect(controller.idle()).toBe(true);
    controller.wake();
    expect(controller.idle()).toBe(false);
    expect(controller.settingsOpen()).toBe(false);
    controller.setPanel('display');
    vi.advanceTimersByTime(AQUARIUM_IDLE_MS + 1);
    expect(controller.panel()).toBe('closed');
    controller.dispose();
  });

  it('transfers native fullscreen and original scroll lock to a new route without requesting fullscreen again', async () => {
    const source = setup();
    const target = document.createElement('div');
    source.controller.attach(source.frame, target);
    document.body.style.overflow = 'scroll';
    target.requestFullscreen = vi.fn(async () => {
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: target });
    });
    await source.controller.toggle();
    source.controller.setPreset('discover');
    source.controller.toggleCard('timeline');
    source.controller.toggleInteraction();
    expect(source.controller.prepareHandoff()).toBe(true);
    source.controller.dispose();
    const handoff = source.controller.takeHandoff();
    expect(handoff).toBeDefined();
    expect(document.body.style.overflow).toBe('hidden');
    const destination = setup();
    destination.controller.attach(destination.frame, target);
    destination.controller.resume(handoff!);
    expect(destination.controller.active()).toBe(true);
    expect(destination.controller.usingNativeFullscreen).toBe(true);
    expect(destination.controller.preset()).toBe('custom');
    expect(destination.controller.cards()['timeline']).toBe(false);
    expect(destination.controller.interactionEnabled()).toBe(false);
    expect(target.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(source.controller.takeHandoff()).toBeUndefined();
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(destination.controller.active()).toBe(false);
    expect(document.body.style.overflow).toBe('scroll');
    destination.controller.dispose();
  });

  it('releases the scroll lock when a disposed handoff is not claimed', async () => {
    const { controller } = setup();
    document.body.style.overflow = 'auto';
    await controller.toggle();
    expect(controller.prepareHandoff()).toBe(true);
    controller.dispose();
    controller.cancelHandoff();
    expect(document.body.style.overflow).toBe('auto');
  });

  it('disabling touch immediately revokes interaction and notifies its owner', async () => {
    const { controller, callbacks } = setup();
    await controller.toggle();
    controller.toggleInteraction();
    expect(controller.interactionEnabled()).toBe(true);
    controller.toggleInteraction();
    expect(controller.interactionEnabled()).toBe(false);
    expect(callbacks.onInteractionDisabled).toHaveBeenCalledTimes(1);
    controller.dispose();
  });

  it('disposes timers, events and body scroll state while Aquarium is active', async () => {
    vi.useFakeTimers();
    const { controller, callbacks } = setup();
    document.body.style.overflow = 'scroll';
    await controller.toggle();
    controller.dispose();
    vi.advanceTimersByTime(20_000);
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(document.body.style.overflow).toBe('scroll');
    expect(controller.active()).toBe(false);
    expect(controller.idle()).toBe(false);
    expect(callbacks.onExit).not.toHaveBeenCalled();
  });
});
