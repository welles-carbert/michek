/* Call-ready check — standalone Headphone Left/Right test page controller */
(function () {
  'use strict';

  var Devices = window.CallReadyDevices;
  var Logic = window.CallReadyLogic;
  var App = window.CallReadyApp;

  var seqBtn = document.getElementById('hp-sequence');
  var leftBtn = document.getElementById('hp-left');
  var rightBtn = document.getElementById('hp-right');
  var bothBtn = document.getElementById('hp-both');
  var volumeInput = document.getElementById('hp-volume');
  var volumeLabel = document.getElementById('hp-volume-value');
  var circleL = document.getElementById('hp-circle-l');
  var circleR = document.getElementById('hp-circle-r');
  var activeText = document.getElementById('hp-active-label');
  var statusBox = document.getElementById('hp-status');
  var choiceButtons = document.querySelectorAll('[data-hp-choice]');

  if (!seqBtn) return;

  var seqTimers = [];
  var activePlay = null;

  function setStatus(state, title, subtitle) {
    statusBox.dataset.state = state;
    statusBox.innerHTML =
      App.escapeHtml(title) +
      (subtitle ? '<span class="status-sub">' + App.escapeHtml(subtitle) + '</span>' : '');
  }

  function setVisual(side) {
    circleL.classList.toggle('is-active', side === 'left' || side === 'both');
    circleR.classList.toggle('is-active', side === 'right' || side === 'both');
    if (activeText) {
      if (side === 'left') activeText.textContent = 'Playing: Left ear only';
      else if (side === 'right') activeText.textContent = 'Playing: Right ear only';
      else if (side === 'both') activeText.textContent = 'Playing: Both ears';
      else activeText.textContent = 'Tap a button below to start';
    }
  }

  function cancelSequence() {
    for (var i = 0; i < seqTimers.length; i++) {
      Devices.clearTrackedTimer(seqTimers[i]);
    }
    seqTimers = [];
    if (activePlay && typeof activePlay.stop === 'function') {
      activePlay.stop();
      activePlay = null;
    }
    setVisual('none');
  }

  function getVolume() {
    return volumeInput ? Number(volumeInput.value) / 100 : 0.65;
  }

  function playSide(side, durationSec, doneCb) {
    var pan = side === 'left' ? -1 : side === 'right' ? 1 : 0;
    setVisual(side);
    Devices.playPanned({
      pan: pan,
      volume: getVolume(),
      duration: durationSec || 1.0,
      onEnd: function () {
        activePlay = null;
        setVisual('none');
        if (doneCb) doneCb();
      },
    })
      .then(function (handle) {
        activePlay = handle;
      })
      .catch(function (err) {
        setVisual('none');
        setStatus(
          'problem',
          'Could not play stereo test sound',
          err && err.message ? err.message : ''
        );
      });
  }

  seqBtn.addEventListener('click', function () {
    cancelSequence();
    setStatus('idle', 'Running left, right, then both...', 'Listen to which ear each tone comes from.');

    playSide('left', 0.95);
    seqTimers.push(
      Devices.createTrackedTimer(function () {
        playSide('right', 0.95);
      }, 1200)
    );
    seqTimers.push(
      Devices.createTrackedTimer(function () {
        playSide('both', 1.0, function () {
          setStatus('idle', 'Test finished', 'Was the sound on the matching side? Pick an answer below.');
        });
      }, 2400)
    );
  });

  leftBtn.addEventListener('click', function () {
    cancelSequence();
    playSide('left', 1.0);
  });

  rightBtn.addEventListener('click', function () {
    cancelSequence();
    playSide('right', 1.0);
  });

  bothBtn.addEventListener('click', function () {
    cancelSequence();
    playSide('both', 1.0);
  });

  if (volumeInput) {
    volumeInput.addEventListener('input', function () {
      if (volumeLabel) volumeLabel.textContent = volumeInput.value + '%';
    });
  }

  for (var i = 0; i < choiceButtons.length; i++) {
    choiceButtons[i].addEventListener('click', function (ev) {
      var btn = ev.currentTarget;
      var choice = btn.getAttribute('data-hp-choice');
      for (var j = 0; j < choiceButtons.length; j++) {
        choiceButtons[j].classList.toggle('btn-selected', choiceButtons[j] === btn);
      }
      var result = Logic.evaluateHeadphoneChoice(choice);
      setStatus(result.status, result.label + ' — ' + btn.textContent.trim(), result.message);
    });
  }
})();
