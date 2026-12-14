/* Call-ready check — shared browser device helpers
   Exports on window.CallReadyDevices:
   getMic, getCamera, stopAll, playTone, playPanned, listDevices,
   supportsSinkId, supportsMediaRecorder */
(function (global) {
  'use strict';

  var activeStreams = new Set();
  var activeAudioContexts = new Set();
  var activeTimers = new Set();
  var activeRecorders = new Set();
  var activeBlobUrls = new Set();
  var activeAudioEls = new Set();
  var activeRafIds = new Set();

  function getAudioContextClass() {
    return global.AudioContext || global.webkitAudioContext || null;
  }

  function registerStream(stream) {
    if (stream) activeStreams.add(stream);
    return stream;
  }

  function stopStream(stream) {
    if (!stream) return;
    try {
      var tracks = stream.getTracks();
      for (var i = 0; i < tracks.length; i++) {
        tracks[i].stop();
      }
    } catch (e) {
      // Ignore already-stopped tracks
    }
    activeStreams.delete(stream);
  }

  function createTrackedTimer(fn, ms) {
    var id = global.setTimeout(function () {
      activeTimers.delete(id);
      fn();
    }, ms);
    activeTimers.add(id);
    return id;
  }

  function clearTrackedTimer(id) {
    global.clearTimeout(id);
    activeTimers.delete(id);
  }

  function registerBlobUrl(url) {
    if (url) activeBlobUrls.add(url);
    return url;
  }

  function revokeBlobUrl(url) {
    if (!url) return;
    try {
      URL.revokeObjectURL(url);
    } catch (e) {
      // Ignore revoke errors
    }
    activeBlobUrls.delete(url);
  }

  function trackRaf(id) {
    activeRafIds.add(id);
    return id;
  }

  function untrackRaf(id) {
    global.cancelAnimationFrame(id);
    activeRafIds.delete(id);
  }

  function supportsSinkId() {
    return (
      typeof HTMLMediaElement !== 'undefined' &&
      typeof HTMLMediaElement.prototype.setSinkId === 'function'
    );
  }

  function supportsMediaRecorder() {
    return typeof global.MediaRecorder !== 'undefined';
  }

  function pickAudioMimeType() {
    if (!supportsMediaRecorder() || typeof MediaRecorder.isTypeSupported !== 'function') {
      return '';
    }
    var candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ];
    for (var i = 0; i < candidates.length; i++) {
      if (MediaRecorder.isTypeSupported(candidates[i])) {
        return candidates[i];
      }
    }
    return '';
  }

  function listDevices(kind) {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') {
      return Promise.resolve({ devices: [], hasLabels: false });
    }
    return navigator.mediaDevices.enumerateDevices().then(
      function (all) {
        var filtered = [];
        var hasLabels = false;
        for (var i = 0; i < all.length; i++) {
          if (!kind || all[i].kind === kind) {
            filtered.push(all[i]);
            if (all[i].label && all[i].label.trim().length > 0) {
              hasLabels = true;
            }
          }
        }
        return { devices: filtered, hasLabels: hasLabels };
      },
      function () {
        return { devices: [], hasLabels: false };
      }
    );
  }

  function getMic(deviceId) {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      var err = new Error('Microphone access requires a modern browser over HTTPS.');
      err.name = 'UnsupportedError';
      return Promise.reject(err);
    }

    var audioConstraints = deviceId
      ? { deviceId: { exact: deviceId } }
      : true;

    return navigator.mediaDevices.getUserMedia({ audio: audioConstraints }).then(function (stream) {
      registerStream(stream);
      var tracks = stream.getAudioTracks();
      var track = tracks[0] || null;
      var deviceLabel = track && track.label ? track.label : '';

      var AudioCtx = getAudioContextClass();
      var audioCtx = AudioCtx ? new AudioCtx() : null;
      var analyser = null;
      var dataArray = null;

      if (audioCtx) {
        activeAudioContexts.add(audioCtx);
        if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
          audioCtx.resume().catch(function () {});
        }
        var source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.2;
        source.connect(analyser);
        dataArray = new Uint8Array(analyser.fftSize);
      }

      var currentRecorder = null;
      var stopTimer = null;

      function readLevel() {
        if (!analyser || !dataArray) return 0;
        analyser.getByteTimeDomainData(dataArray);
        if (global.CallReadyLogic) {
          return global.CallReadyLogic.computeRmsLevel(dataArray);
        }
        return 0;
      }

      function startRecording(durationMs, onTick, onComplete, onError) {
        if (!supportsMediaRecorder()) {
          if (onError) onError(new Error('Recording is not supported in this browser.'));
          return;
        }
        stopRecording();

        var mimeType = pickAudioMimeType();
        var chunks = [];
        try {
          currentRecorder = mimeType
            ? new MediaRecorder(stream, { mimeType: mimeType })
            : new MediaRecorder(stream);
        } catch (e) {
          try {
            currentRecorder = new MediaRecorder(stream);
          } catch (e2) {
            if (onError) onError(e2);
            return;
          }
        }

        activeRecorders.add(currentRecorder);
        var startedAt = Date.now();
        var totalMs = durationMs || 5000;

        currentRecorder.ondataavailable = function (ev) {
          if (ev.data && ev.data.size > 0) {
            chunks.push(ev.data);
          }
        };

        currentRecorder.onstop = function () {
          activeRecorders.delete(currentRecorder);
          if (stopTimer) {
            clearTrackedTimer(stopTimer);
            stopTimer = null;
          }
          if (chunks.length > 0) {
            var blobType = (currentRecorder && currentRecorder.mimeType) || mimeType || 'audio/webm';
            var blob = new Blob(chunks, { type: blobType });
            var url = registerBlobUrl(URL.createObjectURL(blob));
            if (onComplete) onComplete(url);
          } else if (onError) {
            onError(new Error('No audio data was captured.'));
          }
          currentRecorder = null;
        };

        currentRecorder.onerror = function (ev) {
          activeRecorders.delete(currentRecorder);
          currentRecorder = null;
          if (onError) onError(ev.error || new Error('Recording failed.'));
        };

        currentRecorder.start();

        function tick() {
          if (!currentRecorder || currentRecorder.state !== 'recording') return;
          var elapsed = Date.now() - startedAt;
          var remaining = Math.max(0, totalMs - elapsed);
          if (onTick) onTick(remaining, totalMs);
          if (remaining <= 0) {
            stopRecording();
          } else {
            stopTimer = createTrackedTimer(tick, 120);
          }
        }
        tick();
      }

      function stopRecording() {
        if (stopTimer) {
          clearTrackedTimer(stopTimer);
          stopTimer = null;
        }
        if (currentRecorder && currentRecorder.state === 'recording') {
          try {
            currentRecorder.stop();
          } catch (e) {
            // Ignore stop error
          }
        }
      }

      function stop() {
        stopRecording();
        stopStream(stream);
        if (audioCtx) {
          activeAudioContexts.delete(audioCtx);
          if (audioCtx.state !== 'closed' && typeof audioCtx.close === 'function') {
            audioCtx.close().catch(function () {});
          }
          audioCtx = null;
        }
      }

      return {
        stream: stream,
        track: track,
        deviceLabel: deviceLabel,
        readLevel: readLevel,
        startRecording: startRecording,
        stopRecording: stopRecording,
        stop: stop,
      };
    });
  }

  function getCamera(deviceId) {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      var err = new Error('Camera access requires a modern browser over HTTPS.');
      err.name = 'UnsupportedError';
      return Promise.reject(err);
    }

    var videoConstraints = deviceId
      ? { deviceId: { exact: deviceId } }
      : { width: { ideal: 1280 }, height: { ideal: 720 } };

    return navigator.mediaDevices.getUserMedia({ video: videoConstraints }).then(function (stream) {
      registerStream(stream);
      var tracks = stream.getVideoTracks();
      var track = tracks[0] || null;
      var deviceLabel = track && track.label ? track.label : '';

      function getSettings() {
        if (!track || typeof track.getSettings !== 'function') return {};
        return track.getSettings() || {};
      }

      function stop() {
        stopStream(stream);
      }

      return {
        stream: stream,
        track: track,
        deviceLabel: deviceLabel,
        getSettings: getSettings,
        stop: stop,
      };
    });
  }

  function routeAndPlayContext(audioCtx, lastNode, sinkId, durationSec, onEnd) {
    var audioEl = null;

    function cleanup() {
      if (audioEl) {
        try {
          audioEl.pause();
          audioEl.srcObject = null;
        } catch (e) {
          // Ignore
        }
        activeAudioEls.delete(audioEl);
        audioEl = null;
      }
      activeAudioContexts.delete(audioCtx);
      if (audioCtx.state !== 'closed' && typeof audioCtx.close === 'function') {
        audioCtx.close().catch(function () {});
      }
      if (onEnd) onEnd();
    }

    var finishTimer = createTrackedTimer(cleanup, Math.ceil((durationSec + 0.15) * 1000));

    var useSinkRouting =
      sinkId &&
      supportsSinkId() &&
      typeof audioCtx.createMediaStreamDestination === 'function';

    if (useSinkRouting) {
      var dest = audioCtx.createMediaStreamDestination();
      lastNode.connect(dest);
      audioEl = document.createElement('audio');
      audioEl.srcObject = dest.stream;
      activeAudioEls.add(audioEl);
      audioEl
        .setSinkId(sinkId)
        .then(function () {
          return audioEl.play();
        })
        .catch(function () {
          // Fallback to default audio context destination if sink routing fails
          try {
            lastNode.connect(audioCtx.destination);
          } catch (e) {
            // Ignore
          }
        });
    } else {
      lastNode.connect(audioCtx.destination);
    }

    return {
      stop: function () {
        clearTrackedTimer(finishTimer);
        cleanup();
      },
    };
  }

  function playTone(options) {
    var opts = options || {};
    var AudioCtx = getAudioContextClass();
    if (!AudioCtx) {
      return Promise.reject(new Error('Web Audio is not supported in this browser.'));
    }

    var volume = typeof opts.volume === 'number' ? Math.max(0.02, Math.min(1, opts.volume)) : 0.6;
    var type = opts.type === 'chime' ? 'chime' : 'tone';
    var sinkId = opts.sinkId || '';

    var audioCtx = new AudioCtx();
    activeAudioContexts.add(audioCtx);

    var resumePromise =
      audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function'
        ? audioCtx.resume()
        : Promise.resolve();

    return resumePromise.then(function () {
      var now = audioCtx.currentTime;
      var masterGain = audioCtx.createGain();
      var totalDuration = 1.5;

      if (type === 'tone') {
        // 440 Hz tone, 1.5 seconds, soft fade in & out so it never clicks
        var osc = audioCtx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);

        masterGain.gain.setValueAtTime(0.0001, now);
        masterGain.gain.linearRampToValueAtTime(volume * 0.35, now + 0.04);
        masterGain.gain.setValueAtTime(volume * 0.35, now + 1.38);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 1.5);

        osc.connect(masterGain);
        osc.start(now);
        osc.stop(now + 1.52);
        totalDuration = 1.55;
      } else {
        // Gentle two-note chime (C5 -> E5) with soft fade envelopes
        var notes = [
          { freq: 523.25, start: 0, dur: 0.42 },
          { freq: 659.25, start: 0.36, dur: 0.68 },
        ];
        for (var i = 0; i < notes.length; i++) {
          var n = notes[i];
          var o = audioCtx.createOscillator();
          var g = audioCtx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(n.freq, now + n.start);

          g.gain.setValueAtTime(0.0001, now + n.start);
          g.gain.linearRampToValueAtTime(volume * 0.38, now + n.start + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

          o.connect(g);
          g.connect(masterGain);
          o.start(now + n.start);
          o.stop(now + n.start + n.dur + 0.02);
        }
        totalDuration = 1.15;
      }

      return routeAndPlayContext(audioCtx, masterGain, sinkId, totalDuration, opts.onEnd);
    });
  }

  function playPanned(options) {
    var opts = options || {};
    var AudioCtx = getAudioContextClass();
    if (!AudioCtx) {
      return Promise.reject(new Error('Web Audio is not supported in this browser.'));
    }

    var pan = typeof opts.pan === 'number' ? Math.max(-1, Math.min(1, opts.pan)) : 0;
    var volume = typeof opts.volume === 'number' ? Math.max(0.02, Math.min(1, opts.volume)) : 0.65;
    var duration = typeof opts.duration === 'number' ? opts.duration : 1.0;

    var audioCtx = new AudioCtx();
    activeAudioContexts.add(audioCtx);

    var resumePromise =
      audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function'
        ? audioCtx.resume()
        : Promise.resolve();

    return resumePromise.then(function () {
      var now = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      var freq = pan < 0 ? 440 : pan > 0 ? 523.25 : 493.88;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume * 0.36, now + 0.04);
      gain.gain.setValueAtTime(volume * 0.36, now + Math.max(0.15, duration - 0.12));
      gain.gain.linearRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);

      var finalNode = gain;
      if (typeof audioCtx.createStereoPanner === 'function') {
        var panner = audioCtx.createStereoPanner();
        panner.pan.setValueAtTime(pan, now);
        gain.connect(panner);
        finalNode = panner;
      }

      osc.start(now);
      osc.stop(now + duration + 0.03);

      return routeAndPlayContext(audioCtx, finalNode, '', duration + 0.05, opts.onEnd);
    });
  }

  function stopAll() {
    activeRafIds.forEach(function (id) {
      global.cancelAnimationFrame(id);
    });
    activeRafIds.clear();

    activeTimers.forEach(function (id) {
      global.clearTimeout(id);
    });
    activeTimers.clear();

    activeRecorders.forEach(function (rec) {
      try {
        if (rec.state === 'recording') rec.stop();
      } catch (e) {
        // Ignore
      }
    });
    activeRecorders.clear();

    activeStreams.forEach(function (stream) {
      try {
        var tracks = stream.getTracks();
        for (var i = 0; i < tracks.length; i++) {
          tracks[i].stop();
        }
      } catch (e) {
        // Ignore
      }
    });
    activeStreams.clear();

    activeAudioEls.forEach(function (el) {
      try {
        el.pause();
        el.srcObject = null;
      } catch (e) {
        // Ignore
      }
    });
    activeAudioEls.clear();

    activeAudioContexts.forEach(function (ctx) {
      try {
        if (ctx.state !== 'closed') ctx.close();
      } catch (e) {
        // Ignore
      }
    });
    activeAudioContexts.clear();

    activeBlobUrls.forEach(function (url) {
      try {
        URL.revokeObjectURL(url);
      } catch (e) {
        // Ignore
      }
    });
    activeBlobUrls.clear();
  }

  global.addEventListener('pagehide', stopAll);
  global.addEventListener('beforeunload', stopAll);

  global.CallReadyDevices = {
    getMic: getMic,
    getCamera: getCamera,
    stopAll: stopAll,
    playTone: playTone,
    playPanned: playPanned,
    listDevices: listDevices,
    supportsSinkId: supportsSinkId,
    supportsMediaRecorder: supportsMediaRecorder,
    revokeBlobUrl: revokeBlobUrl,
    trackRaf: trackRaf,
    untrackRaf: untrackRaf,
    createTrackedTimer: createTrackedTimer,
    clearTrackedTimer: clearTrackedTimer,
  };
})(window);
