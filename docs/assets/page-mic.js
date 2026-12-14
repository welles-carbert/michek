/* Call-ready check — standalone Mic test page controller */
(function () {
  'use strict';

  var Devices = window.CallReadyDevices;
  var Logic = window.CallReadyLogic;
  var App = window.CallReadyApp;

  var startBtn = document.getElementById('mic-start');
  var stopBtn = document.getElementById('mic-stop');
  var recordBtn = document.getElementById('mic-record');
  var deviceSelect = document.getElementById('mic-device');
  var deviceHint = document.getElementById('mic-device-hint');
  var meterFill = document.getElementById('mic-meter-fill');
  var meterValue = document.getElementById('mic-meter-value');
  var statusBox = document.getElementById('mic-status');
  var errorBox = document.getElementById('mic-error');
  var playbackBox = document.getElementById('mic-playback');
  var playbackAudio = document.getElementById('mic-audio');
  var discardBtn = document.getElementById('mic-discard');

  if (!startBtn) return;

  var micHandle = null;
  var rafId = null;
  var lastFrameTime = 0;
  var holdState = { heard: false, heldMs: 0 };
  var currentBlobUrl = null;
  var isRecording = false;

  function setStatus(state, title, subtitle) {
    statusBox.dataset.state = state;
    statusBox.innerHTML =
      App.escapeHtml(title) +
      (subtitle ? '<span class="status-sub">' + App.escapeHtml(subtitle) + '</span>' : '');
  }

  function clearPlayback() {
    if (playbackAudio) {
      playbackAudio.pause();
      playbackAudio.removeAttribute('src');
      playbackAudio.load();
    }
    if (currentBlobUrl) {
      Devices.revokeBlobUrl(currentBlobUrl);
      currentBlobUrl = null;
    }
    if (playbackBox) playbackBox.hidden = true;
  }

  function refreshDevices() {
    return Devices.listDevices('audioinput').then(function (res) {
      var info = App.populateDeviceSelect(deviceSelect, res.devices, 'Microphone');
      if (deviceHint) {
        deviceHint.textContent = info.hasLabels
          ? 'Select a microphone to switch inputs.'
          : 'Device names appear after you allow microphone access.';
      }
    });
  }

  function stopMicSession() {
    if (rafId !== null) {
      Devices.untrackRaf(rafId);
      rafId = null;
    }
    if (micHandle) {
      micHandle.stop();
      micHandle = null;
    }
    isRecording = false;
    meterFill.style.transform = 'scaleX(0)';
    meterFill.dataset.heard = 'false';
    meterValue.textContent = '0%';
    startBtn.hidden = false;
    stopBtn.hidden = true;
    recordBtn.disabled = true;
    recordBtn.textContent = 'Record 5 seconds';
  }

  function meterLoop(now) {
    if (!micHandle) return;
    var dt = lastFrameTime ? now - lastFrameTime : 16;
    lastFrameTime = now;

    var level = micHandle.readLevel();
    meterFill.style.transform = 'scaleX(' + (level / 100).toFixed(3) + ')';
    meterValue.textContent = level + '%';

    var prevHeard = holdState.heard;
    holdState = Logic.updateSpeechHold(holdState, level, dt);

    if (holdState.heard && !prevHeard) {
      meterFill.dataset.heard = 'true';
      setStatus(
        'pass',
        'Heard you — your microphone is working',
        micHandle.deviceLabel ? 'Active input: ' + micHandle.deviceLabel : 'Input signal detected.'
      );
    }

    rafId = Devices.trackRaf(window.requestAnimationFrame(meterLoop));
  }

  function startMicSession(deviceId) {
    stopMicSession();
    clearPlayback();
    App.renderErrorHelp(errorBox, null);
    holdState = { heard: false, heldMs: 0 };
    lastFrameTime = 0;
    setStatus('idle', 'Waiting for microphone permission...', 'Tap Allow in your browser prompt.');

    Devices.getMic(deviceId || '')
      .then(function (handle) {
        micHandle = handle;
        startBtn.hidden = true;
        stopBtn.hidden = false;
        recordBtn.disabled = !Devices.supportsMediaRecorder();
        if (!Devices.supportsMediaRecorder()) {
          recordBtn.textContent = 'Recording unavailable in this browser';
        }
        setStatus(
          'idle',
          'No sound detected yet',
          'Speak at your normal volume for a second or two.'
        );
        refreshDevices().then(function () {
          if (handle.track && handle.track.getSettings) {
            var s = handle.track.getSettings();
            if (s && s.deviceId && deviceSelect) {
              deviceSelect.value = s.deviceId;
            }
          }
        });
        rafId = Devices.trackRaf(window.requestAnimationFrame(meterLoop));
      })
      .catch(function (err) {
        var info = Logic.classifyMediaError(err);
        setStatus('problem', info.summary, 'See the steps below to fix it.');
        App.renderErrorHelp(errorBox, info, 'microphone');
      });
  }

  startBtn.addEventListener('click', function () {
    startMicSession(deviceSelect ? deviceSelect.value : '');
  });

  stopBtn.addEventListener('click', function () {
    stopMicSession();
    clearPlayback();
    setStatus('idle', 'Microphone stopped', 'Tap Start mic test to check again.');
  });

  if (deviceSelect) {
    deviceSelect.addEventListener('change', function () {
      if (micHandle) {
        startMicSession(deviceSelect.value);
      }
    });
  }

  recordBtn.addEventListener('click', function () {
    if (!micHandle || isRecording) return;
    clearPlayback();
    isRecording = true;
    recordBtn.disabled = true;

    micHandle.startRecording(
      5000,
      function (remainingMs) {
        var secs = Math.ceil(remainingMs / 1000);
        recordBtn.textContent = 'Recording... ' + secs + 's';
      },
      function (blobUrl) {
        isRecording = false;
        recordBtn.disabled = !micHandle;
        recordBtn.textContent = 'Record 5 seconds';
        currentBlobUrl = blobUrl;
        playbackAudio.src = blobUrl;
        playbackBox.hidden = false;
      },
      function (err) {
        isRecording = false;
        recordBtn.disabled = !micHandle;
        recordBtn.textContent = 'Record 5 seconds';
        setStatus('problem', 'Could not record playback clip', err && err.message ? err.message : '');
      }
    );
  });

  if (playbackAudio) {
    playbackAudio.addEventListener('ended', function () {
      // Throw away the clip once playback completes, keeping memory clean
      Devices.createTrackedTimer(function () {
        if (playbackAudio.ended) {
          clearPlayback();
        }
      }, 1500);
    });
  }

  if (discardBtn) {
    discardBtn.addEventListener('click', clearPlayback);
  }

  refreshDevices();
})();
