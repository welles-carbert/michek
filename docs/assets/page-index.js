/* Call-ready check — all-in-one 4-step check (index.html) */
(function () {
  'use strict';

  var Devices = window.CallReadyDevices;
  var Logic = window.CallReadyLogic;
  var App = window.CallReadyApp;

  var root = document.getElementById('check-app');
  if (!root) return;

  var views = {
    intro: document.getElementById('view-intro'),
    mic: document.getElementById('view-mic'),
    camera: document.getElementById('view-camera'),
    speakers: document.getElementById('view-speakers'),
    headphones: document.getElementById('view-headphones'),
    results: document.getElementById('view-results'),
  };

  var stepBar = document.getElementById('step-bar');
  var stepItems = {
    mic: document.getElementById('step-ind-mic'),
    camera: document.getElementById('step-ind-camera'),
    speakers: document.getElementById('step-ind-speakers'),
    headphones: document.getElementById('step-ind-headphones'),
  };

  var state = {
    step: 'intro',
    results: {
      mic: { status: 'skipped', deviceName: '', errorKind: '' },
      camera: { status: 'skipped', deviceName: '', errorKind: '' },
      speakers: { status: 'skipped', deviceName: '', errorKind: '' },
      headphones: { status: 'skipped', deviceName: '', errorKind: '' },
    },
  };

  var micHandle = null;
  var micRafId = null;
  var micLastTime = 0;
  var micHold = { heard: false, heldMs: 0 };

  var camHandle = null;
  var camMirrored = true;

  var hpTimers = [];
  var activeAudio = null;

  function resetResults() {
    state.results = {
      mic: { status: 'skipped', deviceName: '', errorKind: '' },
      camera: { status: 'skipped', deviceName: '', errorKind: '' },
      speakers: { status: 'skipped', deviceName: '', errorKind: '' },
      headphones: { status: 'skipped', deviceName: '', errorKind: '' },
    };
  }

  function cleanupActiveStep() {
    if (micRafId !== null) {
      Devices.untrackRaf(micRafId);
      micRafId = null;
    }
    if (micHandle) {
      micHandle.stop();
      micHandle = null;
    }
    if (camHandle) {
      camHandle.stop();
      camHandle = null;
    }
    var video = document.getElementById('idx-cam-video');
    if (video) {
      video.pause();
      video.srcObject = null;
    }
    var ph = document.getElementById('idx-cam-placeholder');
    if (ph) ph.hidden = false;

    for (var i = 0; i < hpTimers.length; i++) {
      Devices.clearTrackedTimer(hpTimers[i]);
    }
    hpTimers = [];
    if (activeAudio && typeof activeAudio.stop === 'function') {
      activeAudio.stop();
      activeAudio = null;
    }
    setHpCircles('none');
  }

  function updateStepBar() {
    var inSteps =
      state.step === 'mic' ||
      state.step === 'camera' ||
      state.step === 'speakers' ||
      state.step === 'headphones';
    stepBar.hidden = !inSteps;

    var keys = ['mic', 'camera', 'speakers', 'headphones'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var el = stepItems[k];
      if (!el) continue;
      el.dataset.current = state.step === k ? 'true' : 'false';
      el.dataset.status = state.results[k].status;
    }
  }

  function showStep(stepName, skipScroll) {
    cleanupActiveStep();
    state.step = stepName;

    var keys = Object.keys(views);
    for (var i = 0; i < keys.length; i++) {
      if (views[keys[i]]) {
        views[keys[i]].hidden = keys[i] !== stepName;
      }
    }

    updateStepBar();

    if (stepName === 'results') {
      renderResults();
    }

    if (!skipScroll && typeof root.scrollIntoView === 'function') {
      root.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }

  // --- Step 1: Mic ---
  var micStartBtn = document.getElementById('idx-mic-start');
  var micStopBtn = document.getElementById('idx-mic-stop');
  var micSelect = document.getElementById('idx-mic-device');
  var micMeterFill = document.getElementById('idx-mic-fill');
  var micMeterVal = document.getElementById('idx-mic-val');
  var micStatus = document.getElementById('idx-mic-status');
  var micError = document.getElementById('idx-mic-error');

  function setBoxStatus(box, statusType, title, sub) {
    box.dataset.state = statusType;
    box.innerHTML =
      App.escapeHtml(title) +
      (sub ? '<span class="status-sub">' + App.escapeHtml(sub) + '</span>' : '');
  }

  function micLoop(now) {
    if (!micHandle) return;
    var dt = micLastTime ? now - micLastTime : 16;
    micLastTime = now;

    var level = micHandle.readLevel();
    micMeterFill.style.transform = 'scaleX(' + (level / 100).toFixed(3) + ')';
    micMeterVal.textContent = level + '%';

    var wasHeard = micHold.heard;
    micHold = Logic.updateSpeechHold(micHold, level, dt);
    if (micHold.heard && !wasHeard) {
      micMeterFill.dataset.heard = 'true';
      state.results.mic = {
        status: 'pass',
        deviceName: micHandle.deviceLabel || '',
        errorKind: '',
      };
      setBoxStatus(
        micStatus,
        'pass',
        'Heard you — mic passed',
        micHandle.deviceLabel ? 'Input: ' + micHandle.deviceLabel : 'Tap Next to check your camera.'
      );
      updateStepBar();
    }
    micRafId = Devices.trackRaf(window.requestAnimationFrame(micLoop));
  }

  function startIndexMic(deviceId) {
    if (micRafId !== null) {
      Devices.untrackRaf(micRafId);
      micRafId = null;
    }
    if (micHandle) {
      micHandle.stop();
      micHandle = null;
    }
    App.renderErrorHelp(micError, null);
    micHold = { heard: false, heldMs: 0 };
    micLastTime = 0;
    micMeterFill.style.transform = 'scaleX(0)';
    micMeterFill.dataset.heard = 'false';
    micMeterVal.textContent = '0%';
    setBoxStatus(micStatus, 'idle', 'Waiting for microphone permission...', 'Tap Allow in your browser.');

    Devices.getMic(deviceId || '')
      .then(function (handle) {
        micHandle = handle;
        micStartBtn.hidden = true;
        micStopBtn.hidden = false;
        state.results.mic = {
          status: 'problem',
          deviceName: handle.deviceLabel || '',
          errorKind: 'quiet',
        };
        setBoxStatus(micStatus, 'idle', 'No sound detected yet', 'Say a few words at normal volume.');

        Devices.listDevices('audioinput').then(function (res) {
          App.populateDeviceSelect(micSelect, res.devices, 'Microphone');
          if (handle.track && handle.track.getSettings) {
            var s = handle.track.getSettings();
            if (s && s.deviceId) micSelect.value = s.deviceId;
          }
        });
        micRafId = Devices.trackRaf(window.requestAnimationFrame(micLoop));
      })
      .catch(function (err) {
        var info = Logic.classifyMediaError(err);
        state.results.mic = {
          status: 'problem',
          deviceName: '',
          errorKind: info.kind,
        };
        setBoxStatus(micStatus, 'problem', info.summary, 'You can fix it now or tap Next to continue.');
        App.renderErrorHelp(micError, info, 'microphone');
        updateStepBar();
      });
  }

  micStartBtn.addEventListener('click', function () {
    startIndexMic(micSelect ? micSelect.value : '');
  });

  micStopBtn.addEventListener('click', function () {
    if (micRafId !== null) {
      Devices.untrackRaf(micRafId);
      micRafId = null;
    }
    if (micHandle) {
      micHandle.stop();
      micHandle = null;
    }
    micStartBtn.hidden = false;
    micStopBtn.hidden = true;
    micMeterFill.style.transform = 'scaleX(0)';
    micMeterVal.textContent = '0%';
  });

  if (micSelect) {
    micSelect.addEventListener('change', function () {
      if (micHandle) startIndexMic(micSelect.value);
    });
  }

  document.getElementById('idx-mic-next').addEventListener('click', function () {
    showStep('camera');
  });

  document.getElementById('idx-mic-skip').addEventListener('click', function () {
    state.results.mic = { status: 'skipped', deviceName: '', errorKind: '' };
    showStep('camera');
  });

  // --- Step 2: Camera ---
  var camStartBtn = document.getElementById('idx-cam-start');
  var camStopBtn = document.getElementById('idx-cam-stop');
  var camMirrorBtn = document.getElementById('idx-cam-mirror');
  var camSelect = document.getElementById('idx-cam-device');
  var camVideo = document.getElementById('idx-cam-video');
  var camPlaceholder = document.getElementById('idx-cam-placeholder');
  var camSpecs = document.getElementById('idx-cam-specs');
  var camStatus = document.getElementById('idx-cam-status');
  var camError = document.getElementById('idx-cam-error');

  function updateCamSpecs() {
    if (!camHandle) {
      camSpecs.textContent = '';
      return;
    }
    var info = Logic.formatCameraSpecs(camHandle.getSettings(), {
      width: camVideo.videoWidth,
      height: camVideo.videoHeight,
    });
    camSpecs.textContent = info.text;
  }

  function startIndexCamera(deviceId) {
    if (camHandle) {
      camHandle.stop();
      camHandle = null;
    }
    App.renderErrorHelp(camError, null);
    setBoxStatus(camStatus, 'idle', 'Waiting for camera permission...', 'Tap Allow in your browser.');

    Devices.getCamera(deviceId || '')
      .then(function (handle) {
        camHandle = handle;
        camVideo.srcObject = handle.stream;
        camVideo.classList.toggle('is-mirrored', camMirrored);
        camPlaceholder.hidden = true;
        camStartBtn.hidden = true;
        camStopBtn.hidden = false;

        var p = camVideo.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});

        state.results.camera = {
          status: 'pass',
          deviceName: handle.deviceLabel || '',
          errorKind: '',
        };
        setBoxStatus(
          camStatus,
          'pass',
          'Camera is working',
          handle.deviceLabel ? 'Active camera: ' + handle.deviceLabel : 'Tap Next when ready — the camera turns off automatically.'
        );
        updateCamSpecs();
        updateStepBar();

        Devices.listDevices('videoinput').then(function (res) {
          App.populateDeviceSelect(camSelect, res.devices, 'Camera');
          var s = handle.getSettings();
          if (s && s.deviceId) camSelect.value = s.deviceId;
        });
      })
      .catch(function (err) {
        var info = Logic.classifyMediaError(err);
        state.results.camera = {
          status: 'problem',
          deviceName: '',
          errorKind: info.kind,
        };
        setBoxStatus(camStatus, 'problem', info.summary, 'You can fix it now or tap Next to continue.');
        App.renderErrorHelp(camError, info, 'camera');
        updateStepBar();
      });
  }

  camVideo.addEventListener('loadedmetadata', updateCamSpecs);

  camStartBtn.addEventListener('click', function () {
    startIndexCamera(camSelect ? camSelect.value : '');
  });

  camStopBtn.addEventListener('click', function () {
    if (camHandle) {
      camHandle.stop();
      camHandle = null;
    }
    camVideo.pause();
    camVideo.srcObject = null;
    camPlaceholder.hidden = false;
    camStartBtn.hidden = false;
    camStopBtn.hidden = true;
    camSpecs.textContent = '';
  });

  camMirrorBtn.addEventListener('click', function () {
    camMirrored = !camMirrored;
    camVideo.classList.toggle('is-mirrored', camMirrored);
    camMirrorBtn.setAttribute('aria-pressed', camMirrored ? 'true' : 'false');
    camMirrorBtn.textContent = camMirrored ? 'Mirror: On' : 'Mirror: Off';
  });

  if (camSelect) {
    camSelect.addEventListener('change', function () {
      if (camHandle) startIndexCamera(camSelect.value);
    });
  }

  document.getElementById('idx-cam-next').addEventListener('click', function () {
    showStep('speakers');
  });

  document.getElementById('idx-cam-skip').addEventListener('click', function () {
    state.results.camera = { status: 'skipped', deviceName: '', errorKind: '' };
    showStep('speakers');
  });

  // --- Step 3: Speakers ---
  var spkToneBtn = document.getElementById('idx-spk-tone');
  var spkChimeBtn = document.getElementById('idx-spk-chime');
  var spkVolume = document.getElementById('idx-spk-volume');
  var spkVolumeVal = document.getElementById('idx-spk-volume-val');
  var spkYesBtn = document.getElementById('idx-spk-yes');
  var spkNoBtn = document.getElementById('idx-spk-no');
  var spkStatus = document.getElementById('idx-spk-status');

  function playIndexSpeaker(type) {
    if (activeAudio && typeof activeAudio.stop === 'function') {
      activeAudio.stop();
      activeAudio = null;
    }
    setBoxStatus(
      spkStatus,
      'idle',
      type === 'chime' ? 'Playing chime...' : 'Playing 440 Hz tone...',
      'Did you hear it?'
    );
    Devices.playTone({
      type: type,
      volume: Number(spkVolume.value) / 100,
      onEnd: function () {
        activeAudio = null;
      },
    }).then(function (h) {
      activeAudio = h;
    });
  }

  spkToneBtn.addEventListener('click', function () {
    playIndexSpeaker('tone');
  });

  spkChimeBtn.addEventListener('click', function () {
    playIndexSpeaker('chime');
  });

  spkVolume.addEventListener('input', function () {
    spkVolumeVal.textContent = spkVolume.value + '%';
  });

  spkYesBtn.addEventListener('click', function () {
    spkYesBtn.classList.add('btn-selected');
    spkNoBtn.classList.remove('btn-selected');
    state.results.speakers = { status: 'pass', deviceName: '', errorKind: '' };
    setBoxStatus(spkStatus, 'pass', 'Speakers passed', 'Tap Next to test left and right headphones.');
    updateStepBar();
  });

  spkNoBtn.addEventListener('click', function () {
    spkNoBtn.classList.add('btn-selected');
    spkYesBtn.classList.remove('btn-selected');
    state.results.speakers = { status: 'problem', deviceName: '', errorKind: 'no-sound' };
    setBoxStatus(spkStatus, 'problem', 'Speakers had a problem', 'A Fix it link will appear on your result card.');
    updateStepBar();
  });

  document.getElementById('idx-spk-next').addEventListener('click', function () {
    showStep('headphones');
  });

  document.getElementById('idx-spk-skip').addEventListener('click', function () {
    state.results.speakers = { status: 'skipped', deviceName: '', errorKind: '' };
    showStep('headphones');
  });

  // --- Step 4: Headphones ---
  var hpSeqBtn = document.getElementById('idx-hp-seq');
  var hpLeftBtn = document.getElementById('idx-hp-left');
  var hpRightBtn = document.getElementById('idx-hp-right');
  var hpBothBtn = document.getElementById('idx-hp-both');
  var hpCircleL = document.getElementById('idx-hp-l');
  var hpCircleR = document.getElementById('idx-hp-r');
  var hpStatus = document.getElementById('idx-hp-status');
  var hpChoices = document.querySelectorAll('[data-idx-hp-choice]');

  function setHpCircles(side) {
    if (!hpCircleL || !hpCircleR) return;
    hpCircleL.classList.toggle('is-active', side === 'left' || side === 'both');
    hpCircleR.classList.toggle('is-active', side === 'right' || side === 'both');
  }

  function stopHpSequence() {
    for (var i = 0; i < hpTimers.length; i++) {
      Devices.clearTrackedTimer(hpTimers[i]);
    }
    hpTimers = [];
    if (activeAudio && typeof activeAudio.stop === 'function') {
      activeAudio.stop();
      activeAudio = null;
    }
    setHpCircles('none');
  }

  function playHpSide(side, dur, cb) {
    var pan = side === 'left' ? -1 : side === 'right' ? 1 : 0;
    setHpCircles(side);
    Devices.playPanned({
      pan: pan,
      volume: 0.65,
      duration: dur || 0.9,
      onEnd: function () {
        activeAudio = null;
        setHpCircles('none');
        if (cb) cb();
      },
    }).then(function (h) {
      activeAudio = h;
    });
  }

  hpSeqBtn.addEventListener('click', function () {
    stopHpSequence();
    setBoxStatus(hpStatus, 'idle', 'Playing left, right, then both...', 'Listen to which side plays.');
    playHpSide('left', 0.9);
    hpTimers.push(
      Devices.createTrackedTimer(function () {
        playHpSide('right', 0.9);
      }, 1150)
    );
    hpTimers.push(
      Devices.createTrackedTimer(function () {
        playHpSide('both', 0.9, function () {
          setBoxStatus(hpStatus, 'idle', 'Finished playing', 'Was each sound on the right side?');
        });
      }, 2300)
    );
  });

  hpLeftBtn.addEventListener('click', function () {
    stopHpSequence();
    playHpSide('left', 0.9);
  });

  hpRightBtn.addEventListener('click', function () {
    stopHpSequence();
    playHpSide('right', 0.9);
  });

  hpBothBtn.addEventListener('click', function () {
    stopHpSequence();
    playHpSide('both', 0.9);
  });

  for (var c = 0; c < hpChoices.length; c++) {
    hpChoices[c].addEventListener('click', function (ev) {
      var btn = ev.currentTarget;
      var choice = btn.getAttribute('data-idx-hp-choice');
      for (var k = 0; k < hpChoices.length; k++) {
        hpChoices[k].classList.toggle('btn-selected', hpChoices[k] === btn);
      }
      var res = Logic.evaluateHeadphoneChoice(choice);
      state.results.headphones = {
        status: res.status,
        deviceName: '',
        errorKind: choice === 'swapped' ? 'swapped' : choice === 'one-side' ? 'one-side' : '',
      };
      setBoxStatus(hpStatus, res.status, res.label, res.message);
      updateStepBar();
    });
  }

  document.getElementById('idx-hp-finish').addEventListener('click', function () {
    showStep('results');
  });

  document.getElementById('idx-hp-skip').addEventListener('click', function () {
    state.results.headphones = { status: 'skipped', deviceName: '', errorKind: '' };
    showStep('results');
  });

  // --- Results Card ---
  var resultBody = document.getElementById('result-rows');
  var copyBtn = document.getElementById('btn-copy-result');
  var copyFeedback = document.getElementById('copy-feedback');
  var restartBtn = document.getElementById('btn-restart-check');

  function renderResults() {
    var rows = [
      { key: 'mic', label: 'Microphone', testUrl: 'mic-test.html' },
      { key: 'camera', label: 'Camera', testUrl: 'webcam-test.html' },
      { key: 'speakers', label: 'Speakers', testUrl: 'speaker-test.html' },
      { key: 'headphones', label: 'Headphones', testUrl: 'headphone-test.html' },
    ];

    var html = '';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var item = state.results[r.key];
      var mark = item.status === 'pass' ? '✓' : item.status === 'problem' ? '×' : '—';
      var word = item.status === 'pass' ? 'Pass' : item.status === 'problem' ? 'Problem' : 'Skipped';

      var actionHtml = '';
      if (item.status === 'problem') {
        var fixHref = Logic.getFixUrl(r.key, item.errorKind);
        actionHtml = '<a href="' + App.escapeHtml(fixHref) + '">Fix it</a>';
      } else if (item.status === 'skipped') {
        actionHtml = '<a href="' + App.escapeHtml(r.testUrl) + '">Run test</a>';
      } else {
        actionHtml = '<span class="muted">Ready</span>';
      }

      html +=
        '<tr>' +
        '<td><strong>' + App.escapeHtml(r.label) + '</strong>' +
        (item.deviceName ? '<span class="result-device-name">' + App.escapeHtml(item.deviceName) + '</span>' : '') +
        '</td>' +
        '<td><span class="verdict-mark" data-status="' + App.escapeHtml(item.status) + '"><span aria-hidden="true">' + mark + '</span> ' + word + '</span></td>' +
        '<td>' + actionHtml + '</td>' +
        '</tr>';
    }

    resultBody.innerHTML = html;
    copyFeedback.textContent = '';
  }

  copyBtn.addEventListener('click', function () {
    var text = Logic.formatResultSummary(state.results);
    App.copyText(text).then(function (ok) {
      copyFeedback.textContent = ok ? 'Copied: ' + text : text;
    });
  });

  restartBtn.addEventListener('click', function () {
    resetResults();
    micStartBtn.hidden = false;
    micStopBtn.hidden = true;
    camStartBtn.hidden = false;
    camStopBtn.hidden = true;
    spkYesBtn.classList.remove('btn-selected');
    spkNoBtn.classList.remove('btn-selected');
    for (var k = 0; k < hpChoices.length; k++) {
      hpChoices[k].classList.remove('btn-selected');
    }
    App.renderErrorHelp(micError, null);
    App.renderErrorHelp(camError, null);
    setBoxStatus(micStatus, 'idle', 'Ready to test microphone', 'Tap Start microphone and speak a sentence.');
    setBoxStatus(camStatus, 'idle', 'Ready to test camera', 'Tap Start camera to see your live preview.');
    setBoxStatus(spkStatus, 'idle', 'Ready to test speakers', 'Tap Play tone or Play chime.');
    setBoxStatus(hpStatus, 'idle', 'Ready to test headphones', 'Tap Play left, right, then both.');
    showStep('mic');
  });

  // --- Intro Start ---
  document.getElementById('btn-start-check').addEventListener('click', function () {
    resetResults();
    showStep('mic');
  });

  // Support ?autostart=1 to land directly on Step 1 UI without auto-requesting permission or audio
  if (window.location.search.indexOf('autostart=1') !== -1) {
    showStep('mic', true);
  }
})();
