/* Call-ready check — standalone Speaker test page controller */
(function () {
  'use strict';

  var Devices = window.CallReadyDevices;
  var App = window.CallReadyApp;

  var toneBtn = document.getElementById('spk-tone');
  var chimeBtn = document.getElementById('spk-chime');
  var volumeInput = document.getElementById('spk-volume');
  var volumeLabel = document.getElementById('spk-volume-value');
  var sinkGroup = document.getElementById('spk-sink-group');
  var sinkSelect = document.getElementById('spk-device');
  var yesBtn = document.getElementById('spk-yes');
  var noBtn = document.getElementById('spk-no');
  var statusBox = document.getElementById('spk-status');

  if (!toneBtn) return;

  var activePlay = null;

  function setStatus(state, title, subtitle) {
    statusBox.dataset.state = state;
    statusBox.innerHTML =
      App.escapeHtml(title) +
      (subtitle ? '<span class="status-sub">' + App.escapeHtml(subtitle) + '</span>' : '');
  }

  function getVolume() {
    return volumeInput ? Number(volumeInput.value) / 100 : 0.6;
  }

  function stopCurrent() {
    if (activePlay && typeof activePlay.stop === 'function') {
      activePlay.stop();
      activePlay = null;
    }
  }

  function triggerSound(type) {
    stopCurrent();
    var sinkId = sinkSelect && !sinkGroup.hidden ? sinkSelect.value : '';
    setStatus(
      'idle',
      type === 'chime' ? 'Playing two-note chime...' : 'Playing 440 Hz tone...',
      'Listen to your speakers, then answer below.'
    );

    Devices.playTone({
      type: type,
      volume: getVolume(),
      sinkId: sinkId,
      onEnd: function () {
        activePlay = null;
      },
    })
      .then(function (handle) {
        activePlay = handle;
      })
      .catch(function (err) {
        setStatus(
          'problem',
          'Could not play test sound',
          err && err.message ? err.message : 'Check your browser audio settings.'
        );
      });
  }

  toneBtn.addEventListener('click', function () {
    triggerSound('tone');
  });

  chimeBtn.addEventListener('click', function () {
    triggerSound('chime');
  });

  if (volumeInput) {
    volumeInput.addEventListener('input', function () {
      if (volumeLabel) {
        volumeLabel.textContent = volumeInput.value + '%';
      }
    });
  }

  if (yesBtn) {
    yesBtn.addEventListener('click', function () {
      yesBtn.classList.add('btn-selected');
      noBtn.classList.remove('btn-selected');
      setStatus('pass', 'Speakers passed', 'Your audio output is working for calls.');
    });
  }

  if (noBtn) {
    noBtn.addEventListener('click', function () {
      noBtn.classList.add('btn-selected');
      yesBtn.classList.remove('btn-selected');
      setStatus(
        'problem',
        'No sound heard',
        'Check the fix-it steps below for mute keys, output device, and browser tabs.'
      );
    });
  }

  // Only show output device picker when the browser supports HTMLMediaElement.setSinkId
  if (sinkGroup && sinkSelect && Devices.supportsSinkId()) {
    Devices.listDevices('audiooutput').then(function (res) {
      if (res.devices && res.devices.length > 0) {
        App.populateDeviceSelect(sinkSelect, res.devices, 'Speaker output');
        sinkGroup.hidden = false;
      }
    });
  }
})();
