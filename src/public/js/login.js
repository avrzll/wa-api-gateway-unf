/**
 * Login Page Controller Module
 */
document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) {
    lucide.createIcons();
  }
});

function togglePasswordVisibility() {
  const pwdInput = document.getElementById('password');
  const eyeIcon = document.getElementById('passwordEyeIcon');
  if (!pwdInput || !eyeIcon) return;

  if (pwdInput.type === 'password') {
    pwdInput.type = 'text';
    eyeIcon.setAttribute('data-lucide', 'eye-off');
  } else {
    pwdInput.type = 'password';
    eyeIcon.setAttribute('data-lucide', 'eye');
  }

  if (window.lucide) {
    lucide.createIcons();
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const usernameInput = document.getElementById('username').value.trim();
  const passwordInput = document.getElementById('password').value.trim();
  
  const errorAlert = document.getElementById('errorAlert');
  const errorMessage = document.getElementById('errorMessage');
  const submitBtn = document.getElementById('submitBtn');
  const btnText = document.getElementById('btnText');
  const btnIcon = document.getElementById('btnIcon');
  const btnSpinner = document.getElementById('btnSpinner');

  if (errorAlert) errorAlert.classList.add('hidden');
  if (submitBtn) submitBtn.disabled = true;
  if (btnText) btnText.textContent = 'Memproses...';
  if (btnIcon) btnIcon.classList.add('hidden');
  if (btnSpinner) btnSpinner.classList.remove('hidden');

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usernameInput, password: passwordInput })
    });

    const data = await response.json();

    if (data.status) {
      window.location.href = '/';
    } else {
      if (errorMessage) errorMessage.textContent = data.message || 'Username atau password salah!';
      if (errorAlert) errorAlert.classList.remove('hidden');
    }
  } catch (err) {
    if (errorMessage) errorMessage.textContent = 'Gagal terhubung ke server. Silakan coba lagi.';
    if (errorAlert) errorAlert.classList.remove('hidden');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
    if (btnText) btnText.textContent = 'Masuk ke Dashboard';
    if (btnIcon) btnIcon.classList.remove('hidden');
    if (btnSpinner) btnSpinner.classList.add('hidden');
  }
}
