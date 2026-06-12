/* ============================================================
   SPENDTRACK — script.js
   ============================================================ */

'use strict';

/* ===== CONSTANTS ===== */
const CAT_ICONS = {
  Food:      '🍔',
  Transport: '🚗',
  Fun:       '🎮',
  Shopping:  '🛍️',
  Health:    '💊',
  Other:     '📦',
};

const CAT_COLORS = {
  Food:      '#7c3aed',
  Transport: '#06b6d4',
  Fun:       '#a78bfa',
  Shopping:  '#0891b2',
  Health:    '#5b21b6',
  Other:     '#475569',
};

const MONTHS = [
  '', 'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December',
];

const LS_USER = 'spendtrack_user';
const LS_TX   = 'spendtrack_tx';

/* ===== STATE ===== */
let userData         = { name: '', budget: 0, avatar: '' };
let transactions     = [];
let selectedCategory = 'Food';
let txPhotoData      = '';
let pieChartInstance = null;

/* ============================================================
   INIT
   ============================================================ */
function init() {
  const savedUser = localStorage.getItem(LS_USER);
  const savedTx   = localStorage.getItem(LS_TX);

  if (savedUser) {
    userData     = JSON.parse(savedUser);
    transactions = savedTx ? JSON.parse(savedTx) : [];
    showApp();
  }

  updateDateTime();
  setInterval(updateDateTime, 1000);

  // Avatar upload listener
  document.getElementById('avatarInput').addEventListener('change', handleAvatarUpload);
}

/* ============================================================
   DATE / TIME HELPERS
   ============================================================ */
function formatDate(d) {
  const day = String(d.getDate()).padStart(2, '0');
  const mon = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];
  return `${day} ${mon} ${d.getFullYear()}`;
}

function formatTime(d) {
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

function formatRp(n) {
  return 'Rp' + Number(n || 0).toLocaleString('id-ID');
}

function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function updateDateTime() {
  const now        = new Date();
  const dateStr    = formatDate(now);
  const timeStr    = formatTime(now);
  const secondStr  = String(now.getSeconds()).padStart(2, '0');
  const days       = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  const dayName    = days[now.getDay()];
  const fullStr    = `${dayName}, ${dateStr}  •  ${timeStr}:${secondStr}`;

  // Live clock di form Add Transaction
  const liveEl = document.getElementById('txDateTimeLive');
  if (liveEl) liveEl.textContent = fullStr;

  // Live clock di halaman Profile
  const clockTime = document.getElementById('profileClockTime');
  const clockDate = document.getElementById('profileClockDate');
  if (clockTime) clockTime.textContent = `${timeStr}:${secondStr}`;
  if (clockDate) clockDate.textContent = `${dayName}, ${dateStr}`;
}

/* ============================================================
   WELCOME / SETUP
   ============================================================ */
function handleAvatarUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    userData.avatar = ev.target.result;
    const preview     = document.getElementById('avatarPreview');
    const placeholder = document.getElementById('avatarPlaceholder');
    preview.src           = ev.target.result;
    preview.style.display = 'block';
    placeholder.style.display = 'none';
  };
  reader.readAsDataURL(file);
}

function startTracking() {
  const name   = document.getElementById('setupName').value.trim();
  const budget = getRawBudget('setupBudget');

  if (!name)               { showToast('⚠️ Masukkan nama kamu');          return; }
  if (!budget || budget < 1) { showToast('⚠️ Masukkan budget yang valid'); return; }

  userData.name   = name;
  userData.budget = budget;
  localStorage.setItem(LS_USER, JSON.stringify(userData));
  showApp();
}

function showApp() {
  const welcome = document.getElementById('welcomePage');

  // Animasi fade-out lalu hilangkan overlay
  welcome.classList.add('page-exit');
  setTimeout(() => {
    welcome.classList.remove('active');
    welcome.classList.remove('page-exit');
    welcome.style.display = 'none';
    updateHeaderAvatar();
    updateDashboard();
    renderHistory();
    populateYearFilter();
  }, 400);
}

function updateHeaderAvatar() {
  const el = document.getElementById('headerAvatar');
  if (userData.avatar) {
    el.innerHTML = `<img src="${userData.avatar}" alt="avatar" />`;
  } else {
    el.textContent = userData.name.charAt(0).toUpperCase();
  }
}

/* ============================================================
   NAVIGATION
   ============================================================ */
function showSection(name, clickedBtn) {
  // Hide all sections
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.getElementById('section-' + name).classList.add('active');

  // Deactivate all nav buttons
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.mobile-nav-btn').forEach(b => b.classList.remove('active'));

  // Activate matching buttons
  document.querySelectorAll('.nav-tab').forEach(t => {
    if (t.textContent.toLowerCase().includes(name)) t.classList.add('active');
  });
  document.querySelectorAll('.mobile-nav-btn').forEach(b => {
    if (b.dataset.section === name) b.classList.add('active');
  });

  // Section-specific actions
  if (name === 'chart')     renderChart();
  if (name === 'history')   renderHistory();
  if (name === 'dashboard') updateDashboard();
  if (name === 'profile')   renderProfile();
}

/* ============================================================
   THEME TOGGLE
   ============================================================ */
function toggleTheme() {
  const html    = document.documentElement;
  const isDark  = html.getAttribute('data-theme') === 'dark';
  html.setAttribute('data-theme', isDark ? 'light' : 'dark');
  document.getElementById('themeIcon').textContent = isDark ? '☀️' : '🌙';
  if (pieChartInstance) renderChart();
}

/* ============================================================
   CATEGORY SELECTION
   ============================================================ */
function selectCat(btn) {
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  selectedCategory = btn.dataset.cat;
}

/* ============================================================
   BUDGET INPUT FORMATTER — titik otomatis + keterangan
   ============================================================ */
function formatBudgetInput(input, hintId) {
  // Ambil hanya angka
  let raw = input.value.replace(/\D/g, '');
  // Format dengan titik ribuan
  if (raw) {
    input.value = Number(raw).toLocaleString('id-ID');
  }
  // Tampilkan keterangan
  const hint = document.getElementById(hintId);
  if (!hint) return;
  const num = parseInt(raw, 10);
  if (!raw || isNaN(num)) { hint.textContent = ''; hint.className = 'budget-input-hint'; return; }
  hint.className = 'budget-input-hint ok';
  hint.textContent = '= ' + formatAmountLabel(num);
}

function formatAmountLabel(num) {
  if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(num % 1_000_000_000 === 0 ? 0 : 1) + ' Miliar';
  if (num >= 1_000_000)     return (num / 1_000_000).toFixed(num % 1_000_000 === 0 ? 0 : 1) + ' Juta';
  if (num >= 1_000)         return (num / 1_000).toFixed(num % 1_000 === 0 ? 0 : 1) + ' Ribu';
  return num + ' Rupiah';
}

function getRawBudget(inputId) {
  const val = document.getElementById(inputId).value.replace(/\D/g, '');
  return parseInt(val, 10);
}
function parseAmount(raw) {
  if (!raw) return NaN;
  let s = raw.toString().trim().toLowerCase();

  // Hapus spasi
  s = s.replace(/\s+/g, '');

  // Deteksi suffix
  let multiplier = 1;
  if (s.endsWith('jt') || s.endsWith('juta')) {
    multiplier = 1_000_000;
    s = s.replace(/juta$|jt$/, '');
  } else if (s.endsWith('rb') || s.endsWith('ribu')) {
    multiplier = 1_000;
    s = s.replace(/ribu$|rb$/, '');
  } else if (s.endsWith('k')) {
    multiplier = 1_000;
    s = s.replace(/k$/, '');
  } else if (s.endsWith('m')) {
    multiplier = 1_000_000;
    s = s.replace(/m$/, '');
  }

  // Ganti koma desimal → titik, hapus titik ribuan
  // Contoh: "1.500" → 1500, "1,5" → 1.5
  if (s.includes(',') && s.includes('.')) {
    // Format: 1.500,00 → hapus titik, ganti koma
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  } else if (s.includes('.')) {
    // Bisa "1.500" (ribuan) atau "1.5" (desimal)
    const parts = s.split('.');
    if (parts[1] && parts[1].length === 3) {
      // Titik ribuan → hapus
      s = s.replace(/\./g, '');
    }
    // else biarkan sebagai desimal
  }

  const num = parseFloat(s);
  if (isNaN(num) || num <= 0) return NaN;
  return Math.round(num * multiplier);
}

function updateAmountHint() {
  const raw  = document.getElementById('txAmount').value;
  const hint = document.getElementById('amountHint');
  if (!hint) return;
  if (!raw.trim()) { hint.textContent = ''; return; }
  const parsed = parseAmount(raw);
  if (isNaN(parsed)) {
    hint.textContent = '⚠️ Format tidak valid';
    hint.className   = 'amount-hint error';
  } else {
    hint.textContent = '= ' + formatRp(parsed);
    hint.className   = 'amount-hint ok';
  }
}
function previewPhoto(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    txPhotoData = e.target.result;
    document.getElementById('photoPreviewImg').src = e.target.result;
    document.getElementById('photoPreview').style.display    = 'block';
    document.getElementById('photoUploadArea').style.display = 'none';
  };
  reader.readAsDataURL(file);
}

function clearPhoto() {
  txPhotoData = '';
  document.getElementById('txPhoto').value                   = '';
  document.getElementById('photoPreview').style.display      = 'none';
  document.getElementById('photoUploadArea').style.display   = 'block';
}

/* ============================================================
   ADD TRANSACTION
   ============================================================ */
function addTransaction() {
  const name   = document.getElementById('txName').value.trim();
  const raw    = document.getElementById('txAmount').value;
  const amount = parseAmount(raw);

  if (!name)               { showToast('⚠️ Please enter item name');                    return; }
  if (isNaN(amount) || amount < 1) { showToast('⚠️ Jumlah tidak valid. Contoh: 15000, 10k, 1.5jt'); return; }

  const now = new Date();
  const tx  = {
    id:        Date.now(),
    name,
    amount,
    category:  selectedCategory,
    photo:     txPhotoData,
    date:      formatDate(now),
    time:      formatTime(now),
    timestamp: now.getTime(),
  };

  transactions.unshift(tx);
  saveTransactions();

  // Refresh all views
  updateDashboard();
  renderChart();
  renderHistory();
  populateYearFilter();

  // Reset form
  document.getElementById('txName').value   = '';
  document.getElementById('txAmount').value = '';
  clearPhoto();

  showToast('✅ Transaction added!');

  // Navigate to dashboard
  showSection('dashboard', null);
}

function saveTransactions() {
  localStorage.setItem(LS_TX, JSON.stringify(transactions));
}

/* ============================================================
   DELETE TRANSACTION
   ============================================================ */
function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  saveTransactions();
  updateDashboard();
  renderChart();
  renderHistory();
  showToast('🗑️ Transaction deleted');

  // Refresh modal if it's open
  const modal = document.getElementById('historyModal');
  if (modal.classList.contains('show')) {
    const titleText = document.getElementById('modalTitle').textContent;
    const parts     = titleText.split(' ');
    const monthIdx  = MONTHS.indexOf(parts[0]);
    if (monthIdx !== -1) openMonthDetail(monthIdx, parseInt(parts[1], 10));
  }
}

/* ============================================================
   DASHBOARD
   ============================================================ */
function updateDashboard() {
  const now    = new Date();
  const budget = userData.budget || 0;

  /* ---- Period filters ---- */
  const todayStr = formatDate(now);

  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);

  const monthTx = transactions.filter(t => {
    const d = new Date(t.timestamp);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  const todayTotal = transactions
    .filter(t => t.date === todayStr)
    .reduce((s, t) => s + t.amount, 0);

  const weekTotal = transactions
    .filter(t => t.timestamp >= weekStart.getTime())
    .reduce((s, t) => s + t.amount, 0);

  const monthTotal = monthTx.reduce((s, t) => s + t.amount, 0);

  const yearTotal = transactions
    .filter(t => new Date(t.timestamp).getFullYear() === now.getFullYear())
    .reduce((s, t) => s + t.amount, 0);

  /* ---- Hero card ---- */
  document.getElementById('heroName').textContent    = `Hello, ${userData.name} 👋`;
  document.getElementById('heroSpent').textContent   = formatRp(monthTotal);
  document.getElementById('heroBudget').textContent  = formatRp(budget);

  const remaining  = budget - monthTotal;
  const remainEl   = document.getElementById('heroRemaining');
  remainEl.textContent = formatRp(Math.abs(remaining));
  remainEl.className   = 'hero-budget-value' + (remaining < 0 ? ' danger' : '');

  /* ---- Budget bar ---- */
  const pct     = budget > 0 ? Math.min((monthTotal / budget) * 100, 100) : 0;
  const barFill = document.getElementById('budgetBarFill');
  barFill.style.width = pct + '%';
  barFill.className   = 'budget-bar-fill' + (pct >= 100 ? ' danger' : '');
  document.getElementById('budgetPct').textContent = Math.round(pct) + '%';

  /* ---- Warning banner ---- */
  const warn = document.getElementById('warningBanner');
  if (budget > 0 && monthTotal > budget) {
    const over = monthTotal - budget;
    document.getElementById('warningText').textContent =
      `⚠️ Budget exceeded by ${formatRp(over)}! Consider reducing expenses.`;
    warn.classList.add('show');
  } else if (budget > 0 && pct >= 80) {
    document.getElementById('warningText').textContent =
      `⚠️ Warning: You've used ${Math.round(pct)}% of your monthly budget!`;
    warn.classList.add('show');
  } else {
    warn.classList.remove('show');
  }

  /* ---- Stat cards ---- */
  document.getElementById('statToday').textContent = formatRp(todayTotal);
  document.getElementById('statWeek').textContent  = formatRp(weekTotal);
  document.getElementById('statMonth').textContent = formatRp(monthTotal);
  document.getElementById('statYear').textContent  = formatRp(yearTotal);

  /* ---- Recent transactions (last 10) ---- */
  renderTxList(transactions.slice(0, 10), 'recentTxList');
}

/* ============================================================
   RENDER TRANSACTION LIST
   ============================================================ */
function renderTxList(txs, containerId) {
  const container = document.getElementById(containerId);
  if (!txs.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">💸</div>
        <p>No transactions here yet.</p>
      </div>`;
    return;
  }

  container.innerHTML = txs.map(tx => `
    <div class="tx-card" id="tx-${tx.id}">
      <div class="tx-cat-icon ${escHtml(tx.category)}">${CAT_ICONS[tx.category] || '📦'}</div>
      <div class="tx-info">
        <div class="tx-name">
          ${escHtml(tx.name)}
          <span class="tx-cat-badge ${escHtml(tx.category)}">${escHtml(tx.category)}</span>
        </div>
        <div class="tx-meta">${escHtml(tx.date)} • ${escHtml(tx.time)}</div>
      </div>
      ${tx.photo
        ? `<img class="tx-photo" src="${tx.photo}" alt="receipt"
               onclick="viewPhoto('${tx.photo}')" />`
        : ''}
      <div class="tx-right">
        <span class="tx-amount">-${formatRp(tx.amount)}</span>
        <button class="btn btn-danger" onclick="deleteTransaction(${tx.id})">🗑️</button>
      </div>
    </div>
  `).join('');
}

/* ============================================================
   RENDER CHART
   ============================================================ */
function renderChart() {
  const now = new Date();
  const monthTx = transactions.filter(t => {
    const d = new Date(t.timestamp);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  const catTotals = {};
  monthTx.forEach(t => { catTotals[t.category] = (catTotals[t.category] || 0) + t.amount; });

  const cats   = Object.keys(catTotals);
  const values = cats.map(c => catTotals[c]);
  const colors = cats.map(c => CAT_COLORS[c] || '#6b7280');
  const total  = values.reduce((a, b) => a + b, 0);

  const ctx = document.getElementById('pieChart').getContext('2d');
  if (pieChartInstance) pieChartInstance.destroy();

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  if (!cats.length) {
    pieChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: { labels: ['No Data'], datasets: [{ data: [1], backgroundColor: ['rgba(255,255,255,0.1)'], borderWidth: 0 }] },
      options: { cutout: '65%', plugins: { legend: { display: false }, tooltip: { enabled: false } } }
    });
    document.getElementById('chartLegend').innerHTML =
      '<p style="color:var(--text-muted);text-align:center;font-size:14px">No transactions this month</p>';
    document.getElementById('catBreakdown').innerHTML =
      '<p style="color:var(--text-muted);font-size:14px">No data yet</p>';
    return;
  }

  pieChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: cats,
      datasets: [{ data: values, backgroundColor: colors, borderWidth: 3, borderColor: isDark ? '#0f0f1a' : '#f0f4ff', hoverOffset: 8 }]
    },
    options: {
      cutout: '65%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${formatRp(ctx.raw)} (${Math.round(ctx.raw / total * 100)}%)` } }
      },
      animation: { animateRotate: true, duration: 800 }
    }
  });

  document.getElementById('chartLegend').innerHTML = cats.map((c, i) => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${colors[i]}"></div>
      <span class="legend-label">${CAT_ICONS[c] || '📦'} ${c}</span>
      <span class="legend-value">${formatRp(values[i])}</span>
      <span class="legend-pct">${Math.round(values[i] / total * 100)}%</span>
    </div>`).join('');

  document.getElementById('catBreakdown').innerHTML = cats.map((c, i) => {
    const pct = Math.round(values[i] / total * 100);
    return `
      <div>
        <div class="breakdown-item-label">
          <span class="breakdown-item-name">${CAT_ICONS[c] || '📦'} ${c}</span>
          <span class="breakdown-item-amount">${formatRp(values[i])}</span>
        </div>
        <div class="breakdown-bar-track">
          <div class="breakdown-bar-fill" style="width:${pct}%;background:${colors[i]}"></div>
        </div>
        <div class="breakdown-pct">${pct}% of total</div>
      </div>`;
  }).join('');
}

/* ============================================================
   RENDER HISTORY
   ============================================================ */
function renderHistory() {
  const filterMonth = parseInt(document.getElementById('filterMonth').value, 10) || 0;
  const filterYear  = parseInt(document.getElementById('filterYear').value, 10)  || 0;
  const groups = {};
  transactions.forEach(t => {
    const d = new Date(t.timestamp);
    const m = d.getMonth() + 1;
    const y = d.getFullYear();
    if (filterMonth && m !== filterMonth) return;
    if (filterYear  && y !== filterYear)  return;
    const key = `${y}-${String(m).padStart(2, '0')}`;
    if (!groups[key]) groups[key] = { month: m, year: y, txs: [] };
    groups[key].txs.push(t);
  });

  const keys      = Object.keys(groups).sort((a, b) => b.localeCompare(a));
  const container = document.getElementById('monthList');

  // Update summary stats
  const filteredTx  = Object.values(groups).flatMap(g => g.txs);
  const totalSpent  = filteredTx.reduce((s, t) => s + t.amount, 0);
  const el = id => document.getElementById(id);
  if (el('hsumMonths')) el('hsumMonths').textContent = keys.length;
  if (el('hsumTx'))     el('hsumTx').textContent     = filteredTx.length;
  if (el('hsumTotal'))  el('hsumTotal').textContent  = formatRp(totalSpent);

  // Update subtitle
  const sub = el('historySubtitle');
  if (sub) {
    if (filterMonth || filterYear) {
      const mName = filterMonth ? ['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'][filterMonth] : '';
      sub.textContent = `Filter: ${mName} ${filterYear || ''}`.trim();
    } else {
      sub.textContent = 'Semua riwayat pengeluaran';
    }
  }

  if (!keys.length) {
    container.innerHTML = `
      <div class="empty-state glass" style="padding:48px 20px">
        <div class="empty-icon">📅</div>
        <p>Tidak ada riwayat untuk filter ini.</p>
      </div>`;
    return;
  }

  // Cari bulan dengan pengeluaran terbesar untuk highlight
  const maxTotal = Math.max(...keys.map(k => groups[k].txs.reduce((s,t) => s+t.amount, 0)));

  container.innerHTML = keys.map((key, idx) => {
    const g      = groups[key];
    const total  = g.txs.reduce((s, t) => s + t.amount, 0);
    const isTop  = total === maxTotal && keys.length > 1;

    // Hitung kategori terbanyak
    const catCount = {};
    g.txs.forEach(t => { catCount[t.category] = (catCount[t.category] || 0) + 1; });
    const topCat = Object.entries(catCount).sort((a,b) => b[1]-a[1])[0];

    // Progress bar relatif terhadap bulan terbesar
    const pct = maxTotal > 0 ? Math.round((total / maxTotal) * 100) : 0;

    return `
      <div class="month-card glass" onclick="openMonthDetail(${g.month}, ${g.year})">
        ${isTop ? '<div class="month-card-top-badge">🔥 Terbesar</div>' : ''}
        <div class="month-card-inner">
          <div class="month-card-left">
            <div class="month-card-icon"
              style="background:${getMonthGradient(idx)}">
              ${getMonthEmoji(g.month)}
            </div>
            <div class="month-card-info">
              <div class="month-card-name">${MONTHS[g.month]} ${g.year}</div>
              <div class="month-card-meta">
                <span class="month-card-count">📋 ${g.txs.length} transaksi</span>
                ${topCat ? `<span class="month-card-cat">${CAT_ICONS[topCat[0]] || '📦'} ${topCat[0]}</span>` : ''}
              </div>
              <div class="month-card-bar-track">
                <div class="month-card-bar-fill" style="width:${pct}%;background:${getMonthColor(idx)}"></div>
              </div>
            </div>
          </div>
          <div class="month-card-right">
            <div class="month-card-amount">${formatRp(total)}</div>
            <div class="month-card-arrow">›</div>
          </div>
        </div>
      </div>`;
  }).join('');
}

function getMonthGradient(idx) {
  const grads = [
    'linear-gradient(135deg,#7c3aed,#06b6d4)',
    'linear-gradient(135deg,#5b21b6,#7c3aed)',
    'linear-gradient(135deg,#06b6d4,#a78bfa)',
    'linear-gradient(135deg,#4c1d95,#06b6d4)',
    'linear-gradient(135deg,#7c3aed,#a78bfa)',
    'linear-gradient(135deg,#0891b2,#7c3aed)',
  ];
  return grads[idx % grads.length];
}

function getMonthColor(idx) {
  const colors = ['#a78bfa','#67e8f9','#c4b5fd','#06b6d4','#ddd6fe','#a78bfa'];
  return colors[idx % colors.length];
}

function getMonthEmoji(month) {
  const emojis = ['','❄️','💝','🌸','🌼','☀️','🌊','🏖️','🍂','🍁','🎃','❄️','🎄'];
  return emojis[month] || '📅';
}

function resetHistoryFilter() {
  document.getElementById('filterMonth').value = '';
  document.getElementById('filterYear').value  = '';
  // Reset custom dropdown display
  document.getElementById('cdMonthText').textContent = 'Semua Bulan';
  document.getElementById('cdYearText').textContent  = 'Semua Tahun';
  // Reset selected state
  document.querySelectorAll('#cdMonth .cd-item').forEach(i => {
    i.classList.toggle('cd-selected', i.dataset.val === '');
  });
  document.querySelectorAll('#cdYear .cd-item').forEach(i => {
    i.classList.toggle('cd-selected', i.dataset.val === '');
  });
  renderHistory();
}

/* ---- Custom Dropdown — Portal Pattern (panel di body, bukan di dalam glass) ---- */

let activeDropdownId = null;

function toggleDropdown(id) {
  if (activeDropdownId === id) {
    closeAllDropdowns();
    return;
  }
  closeAllDropdowns();
  openDropdown(id);
}

function openDropdown(cdId) {
  const cd      = document.getElementById(cdId);
  const trigger = cd.querySelector('.cd-trigger');
  const panel   = cd.querySelector('.cd-panel');

  // Clone panel ke body agar tidak ter-clip oleh backdrop-filter
  const clone = panel.cloneNode(true);
  clone.id = 'portal-' + cdId;
  clone.style.display = 'block';
  clone.style.position = 'fixed';
  clone.style.zIndex   = '99999';

  // Posisi berdasarkan trigger
  const rect = trigger.getBoundingClientRect();
  clone.style.top  = (rect.bottom + 6) + 'px';
  clone.style.left = rect.left + 'px';
  clone.style.minWidth = Math.max(rect.width, 200) + 'px';

  // Pasang click handler di clone
  clone.querySelectorAll('.cd-item').forEach(item => {
    item.addEventListener('click', function(e) {
      e.stopPropagation();
      const val   = item.dataset.val;
      const label = item.textContent.trim();
      selectDropdown(cdId, val, label);
    });
  });

  // Tandai dark/light untuk CSS
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  if (isDark) clone.style.background = '#1e1e1e';
  else clone.style.background = '#ffffff';
  if (isDark) clone.style.border = '1px solid rgba(255,255,255,0.10)';
  else clone.style.border = '1px solid rgba(0,0,0,0.10)';
  if (isDark) clone.style.boxShadow = '0 12px 40px rgba(0,0,0,0.70)';
  else clone.style.boxShadow = '0 12px 40px rgba(0,0,0,0.22)';
  // Item colors
  clone.querySelectorAll('.cd-item').forEach(item => {
    item.style.color = isDark ? '#f0f0f0' : '#111111';
  });
  clone.querySelectorAll('.cd-item.cd-selected').forEach(item => {
    item.style.background = isDark ? 'rgba(124,58,237,0.18)' : 'rgba(0,0,0,0.05)';
    item.style.color = isDark ? '#a78bfa' : '#111111';
  });
  clone.querySelectorAll('.cd-group-label').forEach(el => {
    el.style.color = isDark ? 'rgba(255,255,255,0.35)' : '#aaaaaa';
  });

  // Append ke body (portal — keluar dari stacking context glass)
  document.body.appendChild(clone);

  cd.classList.add('cd-open');
  activeDropdownId = cdId;

  // Cek apakah panel keluar layar bawah, kalau ya tampilkan ke atas
  requestAnimationFrame(() => {
    const cloneRect = clone.getBoundingClientRect();
    if (cloneRect.bottom > window.innerHeight - 8) {
      clone.style.top  = (rect.top - cloneRect.height - 6) + 'px';
    }
    // Cek keluar kanan layar
    if (cloneRect.right > window.innerWidth - 8) {
      clone.style.left = (rect.right - cloneRect.width) + 'px';
    }
  });
}

function closeAllDropdowns() {
  // Hapus semua portal clone
  document.querySelectorAll('[id^="portal-cd"]').forEach(el => el.remove());
  document.querySelectorAll('.cd.cd-open').forEach(el => el.classList.remove('cd-open'));
  activeDropdownId = null;
}

function selectDropdown(cdId, val, label) {
  const inputId = cdId === 'cdMonth' ? 'filterMonth' : 'filterYear';
  document.getElementById(inputId).value = val;
  document.getElementById(cdId + 'Text').textContent = label;

  // Update selected state di panel ASLI (bukan clone)
  const cd = document.getElementById(cdId);
  cd.querySelectorAll('.cd-item').forEach(i => {
    i.classList.toggle('cd-selected', i.dataset.val === val);
  });

  closeAllDropdowns();
  renderHistory();
}

// Tutup saat klik di luar
document.addEventListener('click', function(e) {
  if (!e.target.closest('.cd') && !e.target.closest('[id^="portal-cd"]')) {
    closeAllDropdowns();
  }
});

// Update posisi portal saat scroll/resize
window.addEventListener('scroll', function(e) {
  if (e.target && e.target.closest && e.target.closest('[id^="portal-cd"]')) return;
  closeAllDropdowns();
}, true);
window.addEventListener('resize', function() { closeAllDropdowns(); });

function populateYearFilter() {
  const years = [...new Set(transactions.map(t => new Date(t.timestamp).getFullYear()))].sort((a, b) => b - a);
  // Update custom dropdown year list
  const list = document.getElementById('cdYearList');
  if (!list) return;
  // Keep "Semua Tahun" item, rebuild rest
  const curVal = document.getElementById('filterYear').value;
  list.innerHTML = `<li class="cd-item ${curVal === '' ? 'cd-selected' : ''}" data-val="" onclick="selectDropdown('cdYear','','Semua Tahun')">Semua Tahun</li>`;
  years.forEach(y => {
    const sel = String(y) === curVal ? 'cd-selected' : '';
    list.innerHTML += `<li class="cd-item ${sel}" data-val="${y}" onclick="selectDropdown('cdYear','${y}','${y}')">${y}</li>`;
  });
  // Update trigger text if value set
  if (curVal) {
    const el = document.getElementById('cdYearText');
    if (el) el.textContent = curVal;
  }
}

/* ============================================================
   HISTORY DETAIL MODAL
   ============================================================ */
function openMonthDetail(month, year) {
  const txs = transactions.filter(t => {
    const d = new Date(t.timestamp);
    return d.getMonth() + 1 === month && d.getFullYear() === year;
  });

  const total     = txs.reduce((s, t) => s + t.amount, 0);
  const catTotals = {};
  txs.forEach(t => { catTotals[t.category] = (catTotals[t.category] || 0) + t.amount; });
  const topCat = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];

  document.getElementById('modalTitle').textContent = `${MONTHS[month]} ${year}`;
  document.getElementById('modalStats').innerHTML = `
    <div class="modal-stat">
      <div class="modal-stat-label">Total Spent</div>
      <div class="modal-stat-value" style="color:#a78bfa">${formatRp(total)}</div>
    </div>
    <div class="modal-stat">
      <div class="modal-stat-label">Transactions</div>
      <div class="modal-stat-value" style="color:#67e8f9">${txs.length}</div>
    </div>
    <div class="modal-stat">
      <div class="modal-stat-label">Top Category</div>
      <div class="modal-stat-value" style="color:#fcd34d">
        ${topCat ? (CAT_ICONS[topCat[0]] || '📦') + ' ' + topCat[0] : '—'}
      </div>
    </div>`;

  renderTxList(txs, 'modalTxList');
  document.getElementById('historyModal').classList.add('show');
}

function closeModal(e) {
  if (e.target === document.getElementById('historyModal')) closeModalDirect();
}
function closeModalDirect() {
  document.getElementById('historyModal').classList.remove('show');
}

/* ============================================================
   PROFILE
   ============================================================ */
function renderProfile() {
  const bigAvatar = document.getElementById('profileAvatarBig');
  if (bigAvatar) {
    if (userData.avatar) {
      bigAvatar.innerHTML = `<img src="${userData.avatar}" alt="avatar" />`;
    } else {
      bigAvatar.textContent = userData.name.charAt(0).toUpperCase();
    }
  }

  const oldest = transactions.length
    ? new Date(Math.min(...transactions.map(t => t.timestamp)))
    : new Date();

  const el = (id) => document.getElementById(id);
  if (el('profileHeroName'))   el('profileHeroName').textContent   = userData.name || 'User';
  if (el('profileHeroSince'))  el('profileHeroSince').textContent  = `Member since ${MONTHS[oldest.getMonth() + 1]} ${oldest.getFullYear()}`;
  if (el('profileHeroBudget')) el('profileHeroBudget').textContent = `Budget: ${formatRp(userData.budget)} / month`;

  const allTotal = transactions.reduce((s, t) => s + t.amount, 0);
  const biggest  = transactions.length ? Math.max(...transactions.map(t => t.amount)) : 0;
  const avg      = transactions.length ? Math.round(allTotal / transactions.length) : 0;

  if (el('pstatTotal'))   el('pstatTotal').textContent   = transactions.length;
  if (el('pstatSpent'))   el('pstatSpent').textContent   = formatRp(allTotal);
  if (el('pstatBiggest')) el('pstatBiggest').textContent = formatRp(biggest);
  if (el('pstatAvg'))     el('pstatAvg').textContent     = formatRp(avg);

  if (el('profileName'))   el('profileName').value   = userData.name;

  // Budget info card
  const now      = new Date();
  const monthTx  = transactions.filter(t => {
    const d = new Date(t.timestamp);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const usedThisMonth = monthTx.reduce((s, t) => s + t.amount, 0);
  const remain        = userData.budget - usedThisMonth;

  if (el('budgetInfoCurrent')) el('budgetInfoCurrent').textContent = formatRp(userData.budget);
  if (el('budgetInfoUsed'))    el('budgetInfoUsed').textContent    = formatRp(usedThisMonth);
  if (el('budgetInfoRemain')) {
    el('budgetInfoRemain').textContent = formatRp(Math.abs(remain));
    el('budgetInfoRemain').className   = 'budget-info-stat-val ' + (remain < 0 ? 'danger' : 'success');
  }
}

function handleProfileAvatarChange(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    userData.avatar = e.target.result;
    localStorage.setItem(LS_USER, JSON.stringify(userData));
    updateHeaderAvatar();
    renderProfile();
    showToast('✅ Profile photo updated!');
  };
  reader.readAsDataURL(file);
}

function saveProfile() {
  const name = document.getElementById('profileName').value.trim();
  if (!name) { showToast('⚠️ Nama tidak boleh kosong'); return; }

  userData.name = name;
  localStorage.setItem(LS_USER, JSON.stringify(userData));
  updateHeaderAvatar();
  updateDashboard();
  renderProfile();
  showToast('✅ Nama berhasil disimpan!');
}

function addBudget() {
  const raw = document.getElementById('budgetAddAmount').value.replace(/\D/g, '');
  const add = parseInt(raw, 10);
  if (!add || add < 1) { showToast('⚠️ Masukkan jumlah yang valid'); return; }

  const oldBudget = userData.budget;
  userData.budget += add;
  localStorage.setItem(LS_USER, JSON.stringify(userData));

  // Reset input
  document.getElementById('budgetAddAmount').value = '';
  document.getElementById('budgetAddHint').textContent = '';

  updateDashboard();
  renderProfile();
  showToast(`✅ Budget ditambah ${formatRp(add)} → ${formatRp(userData.budget)}`);
}

function changeBudget() {
  const raw = document.getElementById('budgetNewAmount').value.replace(/\D/g, '');
  const val = parseInt(raw, 10);
  if (!val || val < 1) { showToast('⚠️ Masukkan jumlah yang valid'); return; }

  userData.budget = val;
  localStorage.setItem(LS_USER, JSON.stringify(userData));

  // Reset input
  document.getElementById('budgetNewAmount').value = '';
  document.getElementById('budgetNewHint').textContent = '';

  updateDashboard();
  renderProfile();
  showToast(`✅ Budget diubah menjadi ${formatRp(val)}`);
}

function confirmResetData() {
  document.getElementById('confirmModal').classList.add('show');
}

function closeConfirmModal(e) {
  if (e.target === document.getElementById('confirmModal')) closeConfirmModalDirect();
}

function closeConfirmModalDirect() {
  document.getElementById('confirmModal').classList.remove('show');
}

function executeResetData() {
  transactions = [];
  localStorage.removeItem(LS_TX);
  closeConfirmModalDirect();
  updateDashboard();
  renderChart();
  renderHistory();
  renderProfile();
  populateYearFilter();
  showToast('🗑️ Semua data telah dihapus');
}

/* ============================================================
   VIEW PHOTO LIGHTBOX
   ============================================================ */
function viewPhoto(src) {
  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.innerHTML = `<img src="${src}" alt="receipt" />`;
  overlay.onclick   = () => document.body.removeChild(overlay);
  document.body.appendChild(overlay);
}

/* ============================================================
   TOAST
   ============================================================ */
function showToast(msg) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const t = document.createElement('div');
  t.className   = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => {
    t.style.opacity    = '0';
    t.style.transition = 'opacity 0.3s';
    setTimeout(() => t.remove(), 300);
  }, 2500);
}

/* ============================================================
   START
   ============================================================ */
init();



