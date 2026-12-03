/**
 * Toast Notification System Module
 */
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  
  let bgClass = 'bg-slate-800 text-white';
  let icon = 'info';

  if (type === 'success') {
    bgClass = 'bg-brand-dark text-white border border-brand-light/30 shadow-lg';
    icon = 'check-circle';
  } else if (type === 'error') {
    bgClass = 'bg-rose-700 text-white shadow-lg';
    icon = 'alert-circle';
  } else if (type === 'warning') {
    bgClass = 'bg-amber-600 text-white shadow-lg';
    icon = 'alert-triangle';
  }

  toast.className = `pointer-events-auto px-4 py-3 rounded-xl ${bgClass} text-xs font-semibold flex items-center gap-2.5 transition-all transform translate-y-2 opacity-0 shadow-xl max-w-sm`;
  toast.innerHTML = `
    <i data-lucide="${icon}" class="w-4 h-4 flex-shrink-0"></i>
    <span>${message}</span>
  `;
  
  container.appendChild(toast);
  if (window.lucide) {
    lucide.createIcons();
  }

  setTimeout(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  }, 10);

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
