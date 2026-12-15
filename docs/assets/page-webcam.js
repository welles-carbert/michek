/* Call-ready check — standalone Webcam test page controller */
(function () {
  'use strict';

  var Devices = window.CallReadyDevices;
  var Logic = window.CallReadyLogic;
  var App = window.CallReadyApp;

  var startBtn = document.getElementById('cam-start');
  var stopBtn = document.getElementById('cam-stop');
  var mirrorBtn = document.getElementById('cam-mirror');
  var deviceSelect = document.getElementById('cam-device');
  var deviceHint = document.getElementById('cam-device-hint');
  var videoEl = document.getElementById('cam-video');
  var placeholder = document.getElementById('cam-placeholder');
  var specsEl = document.getElementById('cam-specs');
  var statusBox = document.getElementById('cam-status');
  var errorBox = document.getElementById('cam-error');

  if (!startBtn) return;

  var camHandle = null;
  var mirrored = true;

  function setStatus(state, title, subtitle) {
    statusBox.dataset.state = state;
    statusBox.innerHTML =
      App.escapeHtml(title) +
      (subtitle ? '<span class="status-sub">' + App.escapeHtml(subtitle) + '</span>' : '');
  }

  function updateMirrorUi() {
    if (videoEl) {
      videoEl.classList.toggle('is-mirrored', mirrored);
    }
    if (mirrorBtn) {
      mirrorBtn.setAttribute('aria-pressed', mirrored ? 'true' : 'false');
      mirrorBtn.textContent = mirrored ? 'Mirror: On' : 'Mirror: Off';
    }
  }

  function updateSpecs() {
    if (!camHandle) {
      specsEl.innerHTML = '<span>Resolution: <strong>-</strong></span><span>Frame rate: <strong>-</strong></span>';
      return;
    }
    var settings = camHandle.getSettings();
    var fallback = {
      width: videoEl ? videoEl.videoWidth : 0,
      height: videoEl ? videoEl.videoHeight : 0,
    };
    var info = Logic.formatCameraSpecs(settings, fallback);
    specsEl.innerHTML =
      '<span>Resolution: <strong>' + App.escapeHtml(info.resolution) + '</strong></span>' +
      '<span>Frame rate: <strong>' + App.escapeHtml(info.fps) + '</strong></span>' +
      (camHandle.deviceLabel
        ? '<span>Camera: <strong>' + App.escapeHtml(camHandle.deviceLabel) + '</strong></span>'
        : '');
  }

  function refreshDevices() {
    return Devices.listDevices('videoinput').then(function (res) {
      var info = App.populateDeviceSelect(deviceSelect, res.devices, 'Camera');
      if (deviceHint) {
        deviceHint.textContent = info.hasLabels
          ? 'Switch cameras here if you have more than one.'
          : 'Camera names appear after you allow camera access.';
      }
    });
  }

  function stopCameraSession() {
    if (camHandle) {
      camHandle.stop();
      camHandle = null;
    }
    if (videoEl) {
      videoEl.pause();
      videoEl.srcObject = null;
    }
    if (placeholder) placeholder.hidden = false;
    startBtn.hidden = false;
    stopBtn.hidden = true;
    updateSpecs();
  }

  function startCameraSession(deviceId) {
    stopCameraSession();
    App.renderErrorHelp(errorBox, null);
    setStatus('idle', 'Waiting for camera permission...', 'Tap Allow in your browser prompt.');

    Devices.getCamera(deviceId || '')
      .then(function (handle) {
        camHandle = handle;
        videoEl.srcObject = handle.stream;
        if (placeholder) placeholder.hidden = true;
        startBtn.hidden = true;
        stopBtn.hidden = false;

        var playPromise = videoEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(function () {});
        }

        setStatus(
          'pass',
          'Camera is working',
          'Tap Stop camera when finished so your camera light turns off.'
        );
        updateSpecs();

        refreshDevices().then(function () {
          var s = handle.getSettings();
          if (s && s.deviceId && deviceSelect) {
            deviceSelect.value = s.deviceId;
          }
        });
      })
      .catch(function (err) {
        var info = Logic.classifyMediaError(err);
        setStatus('problem', info.summary, 'See the steps below to fix it.');
        App.renderErrorHelp(errorBox, info, 'camera');
      });
  }

  if (videoEl) {
    videoEl.addEventListener('loadedmetadata', updateSpecs);
  }

  startBtn.addEventListener('click', function () {
    startCameraSession(deviceSelect ? deviceSelect.value : '');
  });

  stopBtn.addEventListener('click', function () {
    stopCameraSession();
    setStatus('idle', 'Camera stopped', 'All tracks closed. Your camera light should be off.');
  });

  if (mirrorBtn) {
    mirrorBtn.addEventListener('click', function () {
      mirrored = !mirrored;
      updateMirrorUi();
    });
  }

  if (deviceSelect) {
    deviceSelect.addEventListener('change', function () {
      if (camHandle) {
        startCameraSession(deviceSelect.value);
      }
    });
  }

  updateMirrorUi();
  refreshDevices();
})();
