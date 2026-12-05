// UI click sounds, from https://github.com/joshwcomeau/button-sounds (MIT).
//
// Each sound is a set of recorded press/release pairs; the library picks one
// at random per click so repeated clicks don't sound robotic. Only the MP3s
// listed in RULES are copied into public/sounds/ — to add a sound, copy its
// file from the repo's package/assets/ folder and add a rule here.
//
// Sounds are wired by event delegation on `document`, so it doesn't matter
// whether a target exists yet (the Tinylytics kudos button is filled in by a
// third-party script) or which page we're on.

import { load, press, release, setPath, type SoundName } from 'button-sounds';

setPath('/sounds/');

// The library's author suggests 25–50% so nobody with their volume up is startled.
const VOLUME = 0.3;
// Read by BaseHead.astro's inline script too, to set html[data-sounds] before paint.
const MUTE_KEY = 'sounds-muted';

interface Rule {
  selector: string;
  // Every sound the rule can play, so all of them get preloaded.
  sounds: SoundName[];
  // Which of `sounds` to play right now. Defaults to the first.
  pick?: () => SoundName;
  // +/- playback rate, for a little variation in pitch.
  pitchVariation?: number;
}

const RULES: Rule[] = [
  {
    selector: '#vanilla-theme-toggle',
    sounds: ['tonal-on', 'tonal-off'],
    // These listeners run in the capture phase, before the toggle's own click
    // handler, so data-theme is still the theme we're switching *away* from.
    pick: () =>
      document.documentElement.getAttribute('data-theme') === 'light'
        ? 'tonal-off'
        : 'tonal-on',
  },
  { selector: '.tinylytics_kudos', sounds: ['popper-empty'], pitchVariation: 0.05 },
  { selector: '#refreshQuote', sounds: ['hi75-knob'], pitchVariation: 0.05 },
  // Homepage LinkedIn / Resume buttons. Both open a new tab, so the page (and
  // the sound) keeps playing; a same-tab link would cut the release off.
  { selector: '.contact-links a', sounds: ['ps5-snappy'], pitchVariation: 0.05 },
];

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

function setMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, String(muted));
  } catch {
    // Storage blocked: the choice just won't persist.
  }
  document.documentElement.dataset.sounds = muted ? 'off' : 'on';
}

function matchRule(target: EventTarget | null): Rule | undefined {
  if (!(target instanceof Element)) return undefined;
  return RULES.find((rule) => target.closest(rule.selector));
}

function options(rule: Rule) {
  const v = rule.pitchVariation;
  return {
    volume: VOLUME,
    playbackRate: v ? 1 - v + Math.random() * 2 * v : undefined,
  };
}

// Plays press, then release when `onRelease` calls back.
function play(rule: Rule, onRelease: (releaseSound: () => void) => void): void {
  const name = rule.pick ? rule.pick() : rule.sounds[0];
  press(name, options(rule));
  onRelease(() => release(name, options(rule)));
}

// Fetch a target's audio when the pointer or focus first reaches it, so the
// first click isn't waiting on the network, without every page load paying
// for files most visitors never use.
function warm(event: Event): void {
  const rule = matchRule(event.target);
  if (rule && !isMuted()) rule.sounds.forEach((name) => load(name));
}

function handlePointerDown(event: PointerEvent): void {
  if (event.button !== 0 || isMuted()) return;
  const rule = matchRule(event.target);
  if (!rule) return;

  // Listen for the release on window, not the button, so the release still
  // plays if the pointer slides off before it's let go.
  play(rule, (releaseSound) => {
    const done = new AbortController();
    window.addEventListener(
      'pointerup',
      () => {
        releaseSound();
        done.abort();
      },
      { signal: done.signal },
    );
    window.addEventListener('pointercancel', () => done.abort(), {
      signal: done.signal,
    });
  });
}

// Enter/Space produce a click with detail 0 and no pointer events.
function handleKeyboardClick(event: MouseEvent): void {
  if (event.detail !== 0 || isMuted()) return;
  const rule = matchRule(event.target);
  if (rule) play(rule, (releaseSound) => setTimeout(releaseSound, 90));
}

function setupMuteToggle(): void {
  const button = document.getElementById('sound-toggle');
  if (!button) return;

  const sync = () => button.setAttribute('aria-pressed', String(!isMuted()));
  sync();

  // Ready for the confirmation click below.
  button.addEventListener('pointerover', () => load('tonal-on'), { once: true });

  button.addEventListener('click', () => {
    const nowMuted = !isMuted();
    setMuted(nowMuted);
    sync();
    // A click of confirmation when sound comes back on.
    if (!nowMuted) {
      press('tonal-on', { volume: VOLUME });
      setTimeout(() => release('tonal-on', { volume: VOLUME }), 90);
    }
  });
}

export function initButtonSounds(): void {
  document.addEventListener('pointerover', warm, { capture: true, passive: true });
  document.addEventListener('focusin', warm, { capture: true });
  document.addEventListener('pointerdown', handlePointerDown, { capture: true });
  document.addEventListener('click', handleKeyboardClick, { capture: true });
  setupMuteToggle();
}
