/* Call-ready check — shared UI helpers (no external libraries) */
(function (global) {
  'use strict';

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return fallbackCopy(text); }
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(area);
      return Boolean(ok);
    } catch (e) {
      return false;
    }
  }

  function renderErrorHelp(container, info, deviceLabel) {
    if (!container) return;
    if (!info) {
      container.hidden = true;
      container.innerHTML = '';
      return;
    }

    var label = deviceLabel || 'microphone or camera';
    var html = '';

    if (info.kind === 'blocked') {
      html =
        '<h3>Your browser blocked the ' + escapeHtml(label) + '</h3>' +
        '<p>Permission was denied or turned off in browser or system settings. Follow the steps for your setup, then try again:</p>' +
        '<ul>' +
        '<li><strong>Chrome or Edge:</strong> Click the tune or lock icon next to the web address, set ' + escapeHtml(capitalize(label)) + ' to Allow, then reload. (<a href="https://support.google.com/chrome/answer/2693767" target="_blank" rel="noopener">Chrome help</a>, <a href="https://support.microsoft.com/en-us/microsoft-edge/windows-camera-microphone-and-privacy-a83257bc-e990-d54a-d212-b5e41fbcdc85" target="_blank" rel="noopener">Edge help</a>)</li>' +
        '<li><strong>Safari (Mac):</strong> Open Safari &gt; Settings &gt; Websites &gt; ' + escapeHtml(capitalize(label)) + ', set this site to Allow, then reload. (<a href="https://support.apple.com/guide/safari/websites-ibrwe2159f50/mac" target="_blank" rel="noopener">Safari help</a>)</li>' +
        '<li><strong>Firefox:</strong> Click the crossed-out device icon in the address bar, remove the block, and try again. (<a href="https://support.mozilla.org/en-US/kb/how-manage-your-camera-and-microphone-permissions" target="_blank" rel="noopener">Firefox help</a>)</li>' +
        '<li><strong>Windows:</strong> Settings &gt; Privacy &amp; security &gt; ' + escapeHtml(capitalize(label)) + ' &gt; allow apps and your browser. (<a href="https://support.microsoft.com/en-us/windows/turn-on-app-permissions-for-your-microphone-in-windows-10-94991183-f69d-b4cf-4679-c98ca45f577a" target="_blank" rel="noopener">Windows privacy</a>)</li>' +
        '<li><strong>macOS:</strong> System Settings &gt; Privacy &amp; Security &gt; ' + escapeHtml(capitalize(label)) + ' &gt; turn on your browser. (<a href="https://support.apple.com/guide/mac-help/control-access-to-the-microphone-on-mac-mchla1b1e1fe/mac" target="_blank" rel="noopener">macOS privacy</a>)</li>' +
        '</ul>';
    } else if (info.kind === 'not-found') {
      html =
        '<h3>No ' + escapeHtml(label) + ' was found</h3>' +
        '<p>Your browser could not see a connected ' + escapeHtml(label) + '. Usual causes:</p>' +
        '<ul>' +
        '<li>The USB cable, 3.5 mm plug, or Bluetooth connection is loose or switched off.</li>' +
        '<li>A laptop hardware switch or privacy shutter disables the device at the system level.</li>' +
        '<li>A USB hub is not supplying enough power — try plugging directly into your computer.</li>' +
        '</ul>';
    } else if (info.kind === 'busy') {
      html =
        '<h3>Another app is using it</h3>' +
        '<p>Your ' + escapeHtml(label) + ' is currently locked by another program. Close apps like Zoom, Teams, Discord, or OBS (and any other browser tab running a call), then tap Start again.</p>';
    } else if (info.kind === 'unsupported') {
      html =
        '<h3>This browser cannot run this check here</h3>' +
        '<p>Make sure this page is opened over HTTPS (or localhost) in a current version of Chrome, Edge, Safari, or Firefox.</p>';
    } else {
      html =
        '<h3>Could not access your ' + escapeHtml(label) + '</h3>' +
        '<p>' + escapeHtml(info.message || 'Check that your device is plugged in, allowed in browser settings, and not used by another app.') + '</p>';
    }

    container.innerHTML = html;
    container.hidden = false;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function populateDeviceSelect(selectEl, devices, emptyLabel) {
    if (!selectEl) return { hasLabels: false, count: 0 };
    var previousValue = selectEl.value;
    selectEl.innerHTML = '';

    if (!devices || devices.length === 0) {
      var noneOpt = document.createElement('option');
      noneOpt.value = '';
      noneOpt.textContent = emptyLabel || 'Default device';
      selectEl.appendChild(noneOpt);
      return { hasLabels: false, count: 0 };
    }

    var hasLabels = false;
    for (var i = 0; i < devices.length; i++) {
      var d = devices[i];
      var opt = document.createElement('option');
      opt.value = d.deviceId || '';
      if (d.label && d.label.trim().length > 0) {
        hasLabels = true;
        opt.textContent = d.label;
      } else {
        opt.textContent = (emptyLabel || 'Device') + ' ' + (i + 1);
      }
      selectEl.appendChild(opt);
    }

    if (previousValue) {
      for (var j = 0; j < selectEl.options.length; j++) {
        if (selectEl.options[j].value === previousValue) {
          selectEl.value = previousValue;
          break;
        }
      }
    }

    return { hasLabels: hasLabels, count: devices.length };
  }

  global.CallReadyApp = {
    copyText: copyText,
    renderErrorHelp: renderErrorHelp,
    escapeHtml: escapeHtml,
    populateDeviceSelect: populateDeviceSelect,
  };
})(window);
