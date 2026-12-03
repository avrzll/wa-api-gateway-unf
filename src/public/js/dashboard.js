/**
 * Admin Dashboard Management Module
 */
let currentSessionState = null;
let pollInterval = null;

// Initialize UI on page load
document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) {
    lucide.createIcons();
  }
  
  if (typeof renderCountryList === 'function') {
    renderCountryList(countries);
  }
  
  if (typeof fetchCountries === 'function') {
    fetchCountries();
  }

  fetchSessionStatus();
  pollInterval = setInterval(fetchSessionStatus, 3000);

  // Close country dropdown if clicked outside
  document.addEventListener('click', (e) => {
    const btn = document.getElementById('countryDropdownBtn');
    const menu = document.getElementById('countryDropdownMenu');
    if (btn && menu && !btn.contains(e.target) && !menu.contains(e.target)) {
      menu.classList.add('hidden');
    }
  });
});

// Fetch and Update Session Status
async function fetchSessionStatus() {
  try {
    const response = await fetch('/api/session/status');
    if (response.status === 401) {
      window.location.href = '/login';
      return;
    }

    const resData = await response.json();
    if (resData.status) {
      updateUIState(resData.data);
    }
  } catch (err) {
    console.error('Failed to fetch status:', err);
  }
}

function updateUIState(data) {
  currentSessionState = data;
  const { connectionStatus, phoneNumber, pairingCode, hasSession, updatedAt } = data;

  // Update Header Status Badge
  const statusBadge = document.getElementById('statusBadge');
  const statusDot = document.getElementById('statusDot');
  const statusDotPulse = document.getElementById('statusDotPulse');
  const statusText = document.getElementById('statusText');

  if (statusBadge && statusDot && statusDotPulse && statusText) {
    if (connectionStatus === 'CONNECTED') {
      statusBadge.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold';
      statusDot.className = 'relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500';
      statusDotPulse.className = 'animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75';
      statusDotPulse.classList.remove('hidden');
      statusText.textContent = 'CONNECTED';
    } else if (connectionStatus === 'CONNECTING') {
      statusBadge.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold';
      statusDot.className = 'relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500';
      statusDotPulse.className = 'animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75';
      statusDotPulse.classList.remove('hidden');
      statusText.textContent = 'CONNECTING...';
    } else {
      statusBadge.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold';
      statusDot.className = 'relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500';
      statusDotPulse.classList.add('hidden');
      statusText.textContent = 'DISCONNECTED';
    }
  }

  // Update Overview Banner Active Number
  const activePhoneNumber = document.getElementById('activePhoneNumber');
  const activePhoneStatus = document.getElementById('activePhoneStatus');
  if (activePhoneNumber && activePhoneStatus) {
    if (phoneNumber) {
      activePhoneNumber.textContent = '+' + phoneNumber;
      activePhoneStatus.textContent = connectionStatus === 'CONNECTED' ? 'Terhubung & Aktif' : 'Sesi tersimpan (Menunggu)';
    } else {
      activePhoneNumber.textContent = '-';
      activePhoneStatus.textContent = 'Belum ada nomor terhubung';
    }
  }

  // Update Pairing Code
  const pairingCodeDisplay = document.getElementById('pairingCodeDisplay');
  const copyCodeBtn = document.getElementById('copyCodeBtn');

  if (pairingCodeDisplay && copyCodeBtn) {
    if (pairingCode) {
      pairingCodeDisplay.textContent = pairingCode;
      copyCodeBtn.disabled = (connectionStatus === 'CONNECTED');
    } else {
      pairingCodeDisplay.textContent = '--- - ---';
      copyCodeBtn.disabled = true;
    }
  }

  // Input field locked rule
  const phoneInput = document.getElementById('phoneInput');
  const countryDropdownBtn = document.getElementById('countryDropdownBtn');
  const isInputDisabled = (connectionStatus === 'CONNECTED' || connectionStatus === 'CONNECTING');

  if (phoneInput) phoneInput.disabled = isInputDisabled;
  if (countryDropdownBtn) countryDropdownBtn.disabled = isInputDisabled;

  // Button State Rules
  const startBtn = document.getElementById('startBtn');
  const restartBtn = document.getElementById('restartBtn');
  const stopBtn = document.getElementById('stopBtn');
  const deleteBtn = document.getElementById('deleteBtn');
  const isStarted = (connectionStatus === 'CONNECTED' || connectionStatus === 'CONNECTING');

  if (startBtn) startBtn.disabled = isStarted;
  if (deleteBtn) deleteBtn.disabled = isStarted; // Must stop first!
  if (restartBtn) restartBtn.disabled = !isStarted;
  if (stopBtn) stopBtn.disabled = !isStarted;

  // Update Header Last Updated Text
  const lastUpdatedText = document.getElementById('lastUpdatedText');
  if (lastUpdatedText) {
    lastUpdatedText.textContent = new Date().toLocaleTimeString('id-ID');
  }
}

// Handlers for Session Actions
async function handleStartSession() {
  const phoneInput = document.getElementById('phoneInput');
  if (!phoneInput) return;

  const rawNum = phoneInput.value.replace(/\D/g, '');
  if (!rawNum) {
    showToast('Silakan masukkan nomor telepon terlebih dahulu!', 'warning');
    return;
  }

  let cleanLocal = rawNum;
  if (cleanLocal.startsWith('0')) {
    cleanLocal = cleanLocal.substring(1);
  }

  const countryPrefix = selectedCountry.code.replace('+', '');
  const fullPhoneNumber = countryPrefix + cleanLocal;

  const startBtn = document.getElementById('startBtn');
  if (startBtn) startBtn.disabled = true;

  showToast('Memulai sesi & meminta Kode Tautan...', 'info');

  try {
    const res = await fetch('/api/session/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: fullPhoneNumber })
    });
    const resData = await res.json();
    
    if (resData.status) {
      showToast(resData.message || 'Sesi berhasil dijalankan!', 'success');
      fetchSessionStatus();
    } else {
      showToast(resData.message || 'Gagal memulai sesi.', 'error');
    }
  } catch (err) {
    showToast('Terjadi kesalahan koneksi server.', 'error');
  }
}

async function handleRestartSession() {
  showToast('Memuat ulang koneksi WhatsApp...', 'info');
  try {
    const res = await fetch('/api/session/restart', { method: 'POST' });
    const resData = await res.json();
    if (resData.status) {
      showToast(resData.message || 'Sesi berhasil dimuat ulang!', 'success');
      fetchSessionStatus();
    } else {
      showToast(resData.message || 'Gagal memuat ulang sesi.', 'error');
    }
  } catch (err) {
    showToast('Terjadi kesalahan koneksi server.', 'error');
  }
}

async function handleStopSession() {
  showToast('Menghentikan sesi WhatsApp...', 'info');
  try {
    const res = await fetch('/api/session/stop', { method: 'POST' });
    const resData = await res.json();
    if (resData.status) {
      showToast(resData.message || 'Sesi berhasil dihentikan!', 'success');
      fetchSessionStatus();
    } else {
      showToast(resData.message || 'Gagal menghentikan sesi.', 'error');
    }
  } catch (err) {
    showToast('Terjadi kesalahan koneksi server.', 'error');
  }
}

// Modal Control for Delete Session
function openDeleteModal() {
  if (currentSessionState && (currentSessionState.connectionStatus === 'CONNECTED' || currentSessionState.connectionStatus === 'CONNECTING')) {
    showToast('Gagal! Anda harus menghentikan sesi (Stop) terlebih dahulu sebelum menghapus.', 'error');
    return;
  }
  const modal = document.getElementById('deleteModal');
  if (modal) modal.classList.remove('hidden');
}

function closeDeleteModal() {
  const modal = document.getElementById('deleteModal');
  if (modal) modal.classList.add('hidden');
}

async function confirmDeleteSession() {
  closeDeleteModal();
  showToast('Menghapus berkas sesi WhatsApp...', 'info');
  try {
    const res = await fetch('/api/session/delete', { method: 'POST' });
    const resData = await res.json();
    if (resData.status) {
      showToast(resData.message || 'Sesi berhasil dihapus!', 'success');
      fetchSessionStatus();
    } else {
      showToast(resData.message || 'Gagal menghapus sesi.', 'error');
    }
  } catch (err) {
    showToast('Terjadi kesalahan server saat menghapus sesi.', 'error');
  }
}

// Copy Pairing Code Function
function copyPairingCode() {
  const codeDisplay = document.getElementById('pairingCodeDisplay');
  if (!codeDisplay) return;
  const textVal = codeDisplay.textContent.trim();
  if (!textVal || textVal === '--- - ---') return;

  navigator.clipboard.writeText(textVal).then(() => {
    const copyBtnText = document.getElementById('copyBtnText');
    if (copyBtnText) copyBtnText.textContent = 'Tersalin!';
    showToast('Kode tautan berhasil disalin ke clipboard!', 'success');

    setTimeout(() => {
      if (copyBtnText) copyBtnText.textContent = 'Salin Kode';
    }, 2000);
  }).catch(() => {
    showToast('Gagal menyalin kode.', 'error');
  });
}

// Logout Function
async function logout() {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  } catch (err) {
    window.location.href = '/login';
  }
}
