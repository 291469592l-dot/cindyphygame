// 轻量 PWA 安装引导与 Service Worker 注册（支持 iPad/iPhone Safari + Android Chrome + 桌面 Edge/Chrome）
(function () {
  'use strict';

  var deferredPrompt = null;
  var isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;

  // 1. 注册轻量 Service Worker（仅在 http/https 环境下）
  if ('serviceWorker' in navigator && /^https?:$/i.test(location.protocol)) {
    window.addEventListener('load', function () {
      var pth = (location.pathname || '').replace(/\\/g, '/');
      var swUrl = pth.indexOf('/books/') >= 0 ? '../../sw.js'
        : pth.indexOf('/worksheets/') >= 0 ? '../sw.js'
        : './sw.js';
      navigator.serviceWorker.register(swUrl).catch(function () {});
    });
  }

  // 2. 捕获 Chrome / Edge / Android 原生安装事件
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    updateButtons();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    isStandalone = true;
    updateButtons();
  });

  function isIOS() {
    var ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function injectGuideStyles() {
    if (document.getElementById('phy-pwa-style')) return;
    var st = document.createElement('style');
    st.id = 'phy-pwa-style';
    st.textContent =
      '.pwa-ov{position:fixed;inset:0;z-index:10000;background:rgba(10,16,30,.62);backdrop-filter:blur(4px);' +
      'display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Microsoft YaHei","PingFang SC",-apple-system,sans-serif}' +
      '.pwa-box{background:#fff;color:#15202b;border-radius:18px;width:100%;max-width:440px;padding:22px 24px;' +
      'box-shadow:0 24px 60px -15px rgba(15,23,42,.5);border:1px solid #e2e8f0;text-align:left}' +
      '.pwa-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}' +
      '.pwa-head h3{margin:0;font-size:18px;color:#0f172a;display:flex;align-items:center;gap:8px}' +
      '.pwa-x{border:1px solid #e2e8f0;background:#f8fafc;color:#475569;border-radius:8px;width:30px;height:30px;font-size:16px;cursor:pointer}' +
      '.pwa-steps{margin:12px 0 16px;padding:0;list-style:none;display:flex;flex-direction:column;gap:9px}' +
      '.pwa-steps li{background:#f8fafc;border:1px solid #e2e8f0;border-radius:11px;padding:10px 12px;font-size:13.5px;line-height:1.6;color:#334155}' +
      '.pwa-steps b{color:#1d4ed8}' +
      '.pwa-tip{font-size:12.5px;color:#0f766e;background:#f0fdfa;border:1px solid #ccfbf1;border-radius:10px;padding:8px 11px;line-height:1.55}' +
      '.pwa-ok{margin-top:14px;width:100%;padding:9px;border:none;border-radius:10px;background:#112c4d;color:#fff;font-size:14px;font-weight:600;cursor:pointer}';
    document.head.appendChild(st);
  }

  function openGuideModal() {
    injectGuideStyles();
    var old = document.getElementById('phy-pwa-ov');
    if (old) old.remove();
    var ov = document.createElement('div');
    ov.id = 'phy-pwa-ov';
    ov.className = 'pwa-ov';
    var ios = isIOS();
    var stepsHtml = ios
      ? '<li><b>第 1 步：</b>使用 <strong>Safari 浏览器</strong>打开本页面，点击顶部或底部的 <strong>「分享 ⎙」</strong> 按钮（方框带向上箭头）。</li>' +
        '<li><b>第 2 步：</b>在弹出菜单中向下滑动，点击 <strong>「添加到主屏幕 ⊞」</strong>。</li>' +
        '<li><b>第 3 步：</b>点击右上角 <strong>「添加」</strong>，桌面就会出现「星墨物理」图标，点击即可全屏刷题 + 玩《星墨旅人》！</li>'
      : '<li><b>手机浏览器：</b>点击浏览器右上角 <strong>⋮ 菜单</strong> → 选择 <strong>「安装应用」</strong> 或 <strong>「添加到主屏幕」</strong>。</li>' +
        '<li><b>电脑 Edge / Chrome：</b>点击地址栏右侧的 <strong>安装图标 ⊕</strong>，即可像独立桌面软件一样全屏打开！</li>' +
        '<li><b>iPad / iPhone：</b>在 Safari 点 <strong>「分享 ⎙」</strong> → <strong>「添加到主屏幕 ⊞」</strong>。</li>';

    ov.innerHTML =
      '<div class="pwa-box" role="dialog" aria-modal="true" aria-label="添加到主屏幕指南">' +
        '<div class="pwa-head"><h3>📲 添加「星墨物理」到主屏幕</h3><button type="button" class="pwa-x" id="pwa-close">✕</button></div>' +
        '<p style="margin:0;font-size:13px;color:#64748b;line-height:1.6">添加到主屏幕后，无需每次输入网址，像独立 App 一样全屏沉浸刷题、填工作纸、玩《星墨旅人》！</p>' +
        '<ol class="pwa-steps">' + stepsHtml + '</ol>' +
        '<div class="pwa-tip">💡 提示：主屏幕 App 与原浏览器共用同一份学习记录；建议偶尔点「💾 备份 / 恢复进度」存一份 JSON 更安心。</div>' +
        '<button type="button" class="pwa-ok" id="pwa-ok">我知道了</button>' +
      '</div>';

    function close() { if (ov.parentNode) ov.remove(); }
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.body.appendChild(ov);
    ov.querySelector('#pwa-close').addEventListener('click', close);
    ov.querySelector('#pwa-ok').addEventListener('click', close);
  }

  function triggerInstall() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () {
        deferredPrompt = null;
        updateButtons();
      }).catch(function () {});
      return;
    }
    openGuideModal();
  }

  function updateButtons() {
    document.querySelectorAll('[data-pwa-install]').forEach(function (btn) {
      if (isStandalone) {
        btn.style.display = 'none';
      } else {
        btn.style.display = '';
        btn.textContent = deferredPrompt ? '📲 一键安装 App' : '📲 装到主屏幕';
      }
    });
  }

  function boot() {
    document.querySelectorAll('[data-pwa-install]').forEach(function (btn) {
      btn.addEventListener('click', triggerInstall);
    });
    updateButtons();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.PHY_PWA = { install: triggerInstall, openGuide: openGuideModal, isStandalone: function () { return isStandalone; } };
})();
