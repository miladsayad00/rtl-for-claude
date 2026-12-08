const $ = id => document.getElementById(id);
const t = k => chrome.i18n.getMessage(k);
document.querySelectorAll('[data-i18n]').forEach(el => (el.textContent = t(el.dataset.i18n)));
if (chrome.i18n.getUILanguage().startsWith('fa')) document.documentElement.dir = 'rtl';

chrome.storage.sync.get({ enabled: true, threshold: 0.3 }, v => {
  $('enabled').checked = v.enabled;
  $('threshold').value = v.threshold;
  $('tv').textContent = Math.round(v.threshold * 100) + '%';
});
$('enabled').addEventListener('change', e => chrome.storage.sync.set({ enabled: e.target.checked }));
$('threshold').addEventListener('input', e => {
  const v = Number(e.target.value);
  $('tv').textContent = Math.round(v * 100) + '%';
  chrome.storage.sync.set({ threshold: v });
});
