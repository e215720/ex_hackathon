/* ===================================================
   Chat App AI Evaluation System — script.js
   =================================================== */

'use strict';

// ── State ─────────────────────────────────────────────
let selectedFiles = [];
let lastEvaluation = null;
let lastAppName = '';
let lastTeamName = '';

// ── File Input ────────────────────────────────────────
const fileInput = document.getElementById('file-input');
fileInput.addEventListener('change', () => {
  addFiles(Array.from(fileInput.files));
  fileInput.value = '';
});

function handleDrop(event) {
  event.preventDefault();
  document.getElementById('drop-zone').classList.remove('drag-over');
  const files = Array.from(event.dataTransfer.files).filter(f => f.type === 'application/pdf');
  addFiles(files);
}

function addFiles(newFiles) {
  for (const file of newFiles) {
    if (selectedFiles.length >= 5) break;
    if (!selectedFiles.find(f => f.name === file.name && f.size === file.size)) {
      selectedFiles.push(file);
    }
  }
  renderFileList();
}

function removeFile(index) {
  selectedFiles.splice(index, 1);
  renderFileList();
}

function renderFileList() {
  const list = document.getElementById('file-list');
  list.innerHTML = '';
  selectedFiles.forEach((file, i) => {
    const item = document.createElement('div');
    item.className = 'file-item';
    const sizeMB = (file.size / 1024 / 1024).toFixed(2);
    item.innerHTML = `
      <span class="file-item-icon">📄</span>
      <span class="file-item-name">${escapeHtml(file.name)}</span>
      <span class="file-item-size">${sizeMB} MB</span>
      <button class="file-remove" onclick="removeFile(${i})" aria-label="削除">✕</button>
    `;
    list.appendChild(item);
  });
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ── Evaluation ────────────────────────────────────────
async function startEvaluation() {
  const appName = document.getElementById('app-name').value.trim();
  const teamName = document.getElementById('team-name').value.trim();
  const errorEl = document.getElementById('upload-error');

  errorEl.hidden = true;

  if (selectedFiles.length === 0) {
    showError('PDFファイルを1つ以上選択してください');
    return;
  }

  lastAppName = appName;
  lastTeamName = teamName;

  showScreen('loading');
  runLoadingAnimation();

  const formData = new FormData();
  formData.append('appName', appName);
  formData.append('teamName', teamName);
  selectedFiles.forEach(file => formData.append('pdfs', file));

  try {
    const res = await fetch('/api/evaluate', {
      method: 'POST',
      body: formData,
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      throw new Error(data.error || 'サーバーエラーが発生しました');
    }

    lastEvaluation = data.evaluation;
    renderResult(data.evaluation);
    showScreen('result');
  } catch (err) {
    showScreen('upload');
    showError(err.message || '評価中にエラーが発生しました。もう一度お試しください。');
  }
}

function showError(msg) {
  const el = document.getElementById('upload-error');
  el.textContent = msg;
  el.hidden = false;
}

// ── Screen Management ─────────────────────────────────
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(`screen-${name}`).classList.add('active');
}

function resetToUpload() {
  selectedFiles = [];
  lastEvaluation = null;
  renderFileList();
  document.getElementById('app-name').value = '';
  document.getElementById('team-name').value = '';
  document.getElementById('upload-error').hidden = true;
  showScreen('upload');
}

// ── Loading Animation ─────────────────────────────────
function runLoadingAnimation() {
  const steps = ['step-1', 'step-2', 'step-3', 'step-4'];
  steps.forEach(id => {
    const el = document.getElementById(id);
    el.classList.remove('active', 'done');
  });

  let current = 0;

  function activateNext() {
    if (current > 0) {
      document.getElementById(steps[current - 1]).classList.remove('active');
      document.getElementById(steps[current - 1]).classList.add('done');
    }
    if (current < steps.length) {
      document.getElementById(steps[current]).classList.add('active');
      current++;
      setTimeout(activateNext, 2000);
    }
  }

  activateNext();
}

// ── Result Rendering ──────────────────────────────────
function renderResult(ev) {
  // Meta
  const appEl = document.getElementById('result-app-name');
  const teamEl = document.getElementById('result-team-name');
  appEl.textContent = lastAppName ? `📱 ${lastAppName}` : '';
  teamEl.textContent = lastTeamName ? `👥 ${lastTeamName}` : '';

  // Total score
  const total = (ev.convenience?.score || 0) + (ev.completeness?.score || 0) + (ev.idea?.score || 0);
  document.getElementById('total-score-num').textContent = total;

  const { grade, label } = getGrade(total);
  const badge = document.getElementById('grade-badge');
  badge.textContent = `${grade} — ${label}`;
  badge.className = `grade-badge grade-${grade}`;

  // Score bars
  setBar('convenience', ev.convenience?.score || 0);
  setBar('completeness', ev.completeness?.score || 0);
  setBar('idea', ev.idea?.score || 0);

  // Eval cards
  renderCard('convenience', ev.convenience);
  renderCard('completeness', ev.completeness);
  renderCard('idea', ev.idea);

  // Overall comment
  document.getElementById('overall-comment').textContent = ev.overall_comment || '';
}

function setBar(category, score) {
  document.getElementById(`bar-${category}`).style.width = `${(score / 5) * 100}%`;
  document.getElementById(`num-${category}`).textContent = score;
}

function renderCard(category, data) {
  if (!data) return;

  document.getElementById(`stars-${category}`).textContent = '★'.repeat(data.score) + '☆'.repeat(5 - data.score);
  document.getElementById(`score-${category}`).textContent = `${data.score}/5`;
  document.getElementById(`reasoning-${category}`).textContent = data.reasoning || '';

  const goodUl = document.getElementById(`good-${category}`);
  goodUl.innerHTML = '';
  (data.good_points || []).forEach(pt => {
    const li = document.createElement('li');
    li.textContent = pt;
    goodUl.appendChild(li);
  });

  const improveUl = document.getElementById(`improve-${category}`);
  improveUl.innerHTML = '';
  (data.improvement_points || []).forEach(pt => {
    const li = document.createElement('li');
    li.textContent = pt;
    improveUl.appendChild(li);
  });
}

function getGrade(total) {
  if (total >= 14) return { grade: 'S', label: 'Outstanding！最高水準です' };
  if (total >= 11) return { grade: 'A', label: 'Excellent！素晴らしい作品です' };
  if (total >= 8)  return { grade: 'B', label: 'Good！さらなる磨き込みで一層良くなります' };
  if (total >= 5)  return { grade: 'C', label: 'Fair — 改善の余地があります' };
  return               { grade: 'D', label: '多くの改善が必要です' };
}

// ── Copy Result ───────────────────────────────────────
function copyResult() {
  if (!lastEvaluation) return;
  const ev = lastEvaluation;
  const total = (ev.convenience?.score || 0) + (ev.completeness?.score || 0) + (ev.idea?.score || 0);
  const { grade, label } = getGrade(total);

  const lines = [
    '════════════════════════════════════════',
    '　Chat App AI 評価レポート',
    '════════════════════════════════════════',
    lastAppName  ? `アプリ名　: ${lastAppName}`  : '',
    lastTeamName ? `チーム名　: ${lastTeamName}` : '',
    '────────────────────────────────────────',
    '評価結果',
    '────────────────────────────────────────',
    `① 利便性　　: ${ev.convenience?.score || '-'} / 5点`,
    `② 完成度　　: ${ev.completeness?.score || '-'} / 5点`,
    `③ アイデア　: ${ev.idea?.score || '-'} / 5点`,
    '────────────────────────────────────────',
    `合計スコア　: ${total} / 15点`,
    `総合グレード: ${grade}  ${label}`,
    '────────────────────────────────────────',
    '',
    '【利便性】',
    ev.convenience?.reasoning || '',
    '良い点: ' + (ev.convenience?.good_points || []).join(' / '),
    '改善点: ' + (ev.convenience?.improvement_points || []).join(' / '),
    '',
    '【完成度】',
    ev.completeness?.reasoning || '',
    '良い点: ' + (ev.completeness?.good_points || []).join(' / '),
    '改善点: ' + (ev.completeness?.improvement_points || []).join(' / '),
    '',
    '【アイデア・独自性】',
    ev.idea?.reasoning || '',
    '良い点: ' + (ev.idea?.good_points || []).join(' / '),
    '改善点: ' + (ev.idea?.improvement_points || []).join(' / '),
    '',
    '【総合コメント】',
    ev.overall_comment || '',
    '════════════════════════════════════════',
  ].filter(l => l !== null).join('\n');

  navigator.clipboard.writeText(lines)
    .then(() => showToast('📋 クリップボードにコピーしました！'))
    .catch(() => showToast('コピーに失敗しました。'));
}

// ── Toast ─────────────────────────────────────────────
let toastTimer = null;

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}
