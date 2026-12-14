/* Call-ready check — pure diagnostic logic (browser global + Node CommonJS) */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CallReadyLogic = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function classifyMediaError(err) {
    var name = err && err.name ? String(err.name) : '';
    var message = err && err.message ? String(err.message) : '';

    if (
      name === 'NotAllowedError' ||
      name === 'PermissionDeniedError' ||
      name === 'SecurityError'
    ) {
      return {
        kind: 'blocked',
        anchor: '#fix-blocked',
        summary: 'Blocked by browser or system permission',
        message: message,
      };
    }

    if (
      name === 'NotFoundError' ||
      name === 'DevicesNotFoundError' ||
      name === 'OverconstrainedError'
    ) {
      return {
        kind: 'not-found',
        anchor: '#fix-not-found',
        summary: 'No device detected',
        message: message,
      };
    }

    if (
      name === 'NotReadableError' ||
      name === 'TrackStartError' ||
      name === 'AbortError'
    ) {
      return {
        kind: 'busy',
        anchor: '#fix-busy',
        summary: 'Another app is using the device',
        message: message,
      };
    }

    if (name === 'UnsupportedError') {
      return {
        kind: 'unsupported',
        anchor: '#fix-blocked',
        summary: 'Not supported in this browser or context',
        message: message,
      };
    }

    return {
      kind: 'other',
      anchor: '#fix-blocked',
      summary: 'Could not start device',
      message: message,
    };
  }

  function computeRmsLevel(bytes) {
    if (!bytes || !bytes.length) return 0;
    var sumSquares = 0;
    for (var i = 0; i < bytes.length; i++) {
      var centered = (bytes[i] - 128) / 128;
      sumSquares += centered * centered;
    }
    var rms = Math.sqrt(sumSquares / bytes.length);
    // Normal speaking rms typically sits around 0.03 - 0.25; scale smoothly to 0..100
    var scaled = Math.min(100, Math.round(rms * 340));
    return scaled;
  }

  function updateSpeechHold(state, level, dtMs, options) {
    var threshold = options && typeof options.threshold === 'number' ? options.threshold : 12;
    var holdMs = options && typeof options.holdMs === 'number' ? options.holdMs : 500;
    var safeDt = typeof dtMs === 'number' && dtMs > 0 ? Math.min(dtMs, 250) : 0;

    if (state && state.heard) {
      return { heard: true, heldMs: holdMs };
    }

    var currentHeld = state && typeof state.heldMs === 'number' ? state.heldMs : 0;
    if (level >= threshold) {
      currentHeld += safeDt;
      if (currentHeld >= holdMs) {
        return { heard: true, heldMs: holdMs };
      }
      return { heard: false, heldMs: currentHeld };
    }

    return {
      heard: false,
      heldMs: Math.max(0, currentHeld - safeDt * 0.5),
    };
  }

  function formatCameraSpecs(settings, fallback) {
    var width =
      (settings && typeof settings.width === 'number' && settings.width > 0
        ? settings.width
        : fallback && typeof fallback.width === 'number' && fallback.width > 0
          ? fallback.width
          : 0);
    var height =
      (settings && typeof settings.height === 'number' && settings.height > 0
        ? settings.height
        : fallback && typeof fallback.height === 'number' && fallback.height > 0
          ? fallback.height
          : 0);
    var rawFps =
      settings && typeof settings.frameRate === 'number' && settings.frameRate > 0
        ? settings.frameRate
        : 0;

    var resolution = width && height ? Math.round(width) + ' × ' + Math.round(height) : 'Not reported';
    var fps = rawFps ? Math.round(rawFps) + ' fps' : 'Not reported';
    var parts = [];
    if (width && height) parts.push(resolution);
    if (rawFps) parts.push(fps);

    return {
      width: width ? Math.round(width) : null,
      height: height ? Math.round(height) : null,
      frameRate: rawFps ? Math.round(rawFps) : null,
      resolution: resolution,
      fps: fps,
      text: parts.length ? parts.join(' · ') : 'Resolution not reported by browser',
    };
  }

  function evaluateHeadphoneChoice(choice) {
    if (choice === 'yes') {
      return {
        status: 'pass',
        label: 'Pass',
        message: 'Left and right channels match. Your headphones are ready.',
        anchor: '',
      };
    }
    if (choice === 'swapped') {
      return {
        status: 'problem',
        label: 'Problem',
        message: 'Left and right are swapped. Turn the headset around or check your audio adapter.',
        anchor: '#fix-swapped',
      };
    }
    if (choice === 'one-side') {
      return {
        status: 'problem',
        label: 'Problem',
        message: 'Sound only played on one side. Check the plug, balance slider, or inline mute switch.',
        anchor: '#fix-one-side',
      };
    }
    return {
      status: 'skipped',
      label: 'Skipped',
      message: 'Headphone check not completed.',
      anchor: '',
    };
  }

  function getFixUrl(deviceKey, errorKind) {
    if (deviceKey === 'mic') {
      if (errorKind === 'not-found') return 'mic-test.html#fix-not-found';
      if (errorKind === 'busy') return 'mic-test.html#fix-busy';
      if (errorKind === 'quiet') return 'mic-test.html#fix-quiet';
      return 'mic-test.html#fix-blocked';
    }
    if (deviceKey === 'camera') {
      if (errorKind === 'not-found') return 'webcam-test.html#fix-not-found';
      if (errorKind === 'busy') return 'webcam-test.html#fix-busy';
      return 'webcam-test.html#fix-blocked';
    }
    if (deviceKey === 'speakers') {
      return 'speaker-test.html#fix-no-sound';
    }
    if (deviceKey === 'headphones') {
      if (errorKind === 'swapped') return 'headphone-test.html#fix-swapped';
      if (errorKind === 'one-side') return 'headphone-test.html#fix-one-side';
      return 'headphone-test.html#fix-no-sound';
    }
    return 'index.html';
  }

  function normalizeStatusWord(status) {
    if (status === 'pass') return 'pass';
    if (status === 'problem') return 'problem';
    return 'skipped';
  }

  function formatResultSummary(results) {
    var safe = results || {};
    var mic = normalizeStatusWord(safe.mic && safe.mic.status);
    var cam = normalizeStatusWord(safe.camera && safe.camera.status);
    var spk = normalizeStatusWord(safe.speakers && safe.speakers.status);
    var hp = normalizeStatusWord(safe.headphones && safe.headphones.status);
    return (
      'Call-ready check: Mic ' +
      mic +
      ', Camera ' +
      cam +
      ', Speakers ' +
      spk +
      ', Headphones ' +
      hp
    );
  }

  return {
    classifyMediaError: classifyMediaError,
    computeRmsLevel: computeRmsLevel,
    updateSpeechHold: updateSpeechHold,
    formatCameraSpecs: formatCameraSpecs,
    evaluateHeadphoneChoice: evaluateHeadphoneChoice,
    getFixUrl: getFixUrl,
    formatResultSummary: formatResultSummary,
  };
});
