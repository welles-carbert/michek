import test from 'node:test';
import assert from 'node:assert/strict';
import '../docs/assets/check-logic.js';

const logic = (globalThis as unknown as {
  CallReadyLogic: {
    classifyMediaError: (err: { name?: string; message?: string }) => { kind: string; anchor: string; summary: string };
    computeRmsLevel: (bytes: Uint8Array) => number;
    updateSpeechHold: (state: { heard: boolean; heldMs: number }, level: number, dtMs: number) => { heard: boolean; heldMs: number };
    formatCameraSpecs: (settings: { width?: number; height?: number; frameRate?: number }, fallback?: { width?: number; height?: number }) => { resolution: string; fps: string; text: string };
    evaluateHeadphoneChoice: (choice: string) => { status: string; label: string; message: string; anchor: string };
    getFixUrl: (deviceKey: string, errorKind: string) => string;
    formatResultSummary: (results: Record<string, { status: string }>) => string;
  };
}).CallReadyLogic;

test('classifyMediaError maps browser permission, missing, and busy errors', () => {
  assert.equal(logic.classifyMediaError({ name: 'NotAllowedError' }).kind, 'blocked');
  assert.equal(logic.classifyMediaError({ name: 'NotAllowedError' }).anchor, '#fix-blocked');

  assert.equal(logic.classifyMediaError({ name: 'NotFoundError' }).kind, 'not-found');
  assert.equal(logic.classifyMediaError({ name: 'NotFoundError' }).anchor, '#fix-not-found');

  assert.equal(logic.classifyMediaError({ name: 'NotReadableError' }).kind, 'busy');
  assert.equal(logic.classifyMediaError({ name: 'NotReadableError' }).anchor, '#fix-busy');

  assert.equal(logic.classifyMediaError({ name: 'SomethingElse', message: 'oops' }).kind, 'other');
});

test('computeRmsLevel returns 0 for silence and scales active audio cleanly', () => {
  const silence = new Uint8Array(256).fill(128);
  assert.equal(logic.computeRmsLevel(silence), 0);

  const moderate = new Uint8Array(256);
  for (let i = 0; i < moderate.length; i++) {
    moderate[i] = i % 2 === 0 ? 150 : 106;
  }
  const level = logic.computeRmsLevel(moderate);
  assert.ok(level > 20 && level <= 100, `Expected moderate level in (20, 100], got ${level}`);
});

test('updateSpeechHold confirms heard after sustained 500ms signal and stays confirmed', () => {
  let state = { heard: false, heldMs: 0 };
  state = logic.updateSpeechHold(state, 5, 200);
  assert.equal(state.heard, false);

  state = logic.updateSpeechHold(state, 30, 250);
  assert.equal(state.heard, false);

  state = logic.updateSpeechHold(state, 30, 250);
  assert.equal(state.heard, true);

  // Remains confirmed even when user stops talking
  state = logic.updateSpeechHold(state, 0, 200);
  assert.equal(state.heard, true);
});

test('formatCameraSpecs reads width, height, and frameRate with fallback', () => {
  const full = logic.formatCameraSpecs({ width: 1280, height: 720, frameRate: 29.97 });
  assert.equal(full.resolution, '1280 × 720');
  assert.equal(full.fps, '30 fps');
  assert.equal(full.text, '1280 × 720 · 30 fps');

  const fallback = logic.formatCameraSpecs({}, { width: 640, height: 480 });
  assert.equal(fallback.resolution, '640 × 480');
  assert.equal(fallback.fps, 'Not reported');
  assert.equal(fallback.text, '640 × 480');
});

test('evaluateHeadphoneChoice evaluates pass, swapped, and one-side outcomes', () => {
  assert.equal(logic.evaluateHeadphoneChoice('yes').status, 'pass');
  const swapped = logic.evaluateHeadphoneChoice('swapped');
  assert.equal(swapped.status, 'problem');
  assert.equal(swapped.anchor, '#fix-swapped');

  const oneSide = logic.evaluateHeadphoneChoice('one-side');
  assert.equal(oneSide.status, 'problem');
  assert.equal(oneSide.anchor, '#fix-one-side');
});

test('formatResultSummary builds exact plain-text summary line', () => {
  const summary = logic.formatResultSummary({
    mic: { status: 'pass' },
    camera: { status: 'pass' },
    speakers: { status: 'pass' },
    headphones: { status: 'skipped' },
  });
  assert.equal(
    summary,
    'Call-ready check: Mic pass, Camera pass, Speakers pass, Headphones skipped'
  );
});

test('getFixUrl routes device problems to matching help anchors', () => {
  assert.equal(logic.getFixUrl('mic', 'blocked'), 'mic-test.html#fix-blocked');
  assert.equal(logic.getFixUrl('mic', 'busy'), 'mic-test.html#fix-busy');
  assert.equal(logic.getFixUrl('camera', 'not-found'), 'webcam-test.html#fix-not-found');
  assert.equal(logic.getFixUrl('speakers', 'no-sound'), 'speaker-test.html#fix-no-sound');
  assert.equal(logic.getFixUrl('headphones', 'swapped'), 'headphone-test.html#fix-swapped');
  assert.equal(logic.getFixUrl('headphones', 'one-side'), 'headphone-test.html#fix-one-side');
});
