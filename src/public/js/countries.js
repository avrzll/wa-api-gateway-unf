/**
 * Country Selector Module using country-codes-list API
 */
let countries = [
  { code: '+62', flag: '🇮🇩', name: 'Indonesia', iso: 'ID' }
];

let selectedCountry = countries[0];

async function fetchCountries() {
  try {
    const res = await fetch('/api/countries');
    const resData = await res.json();
    if (resData.status && resData.data && resData.data.length > 0) {
      countries = resData.data;
      renderCountryList(countries);
    }
  } catch (err) {
    console.error('Failed to load countries:', err);
  }
}

function renderCountryList(list) {
  const container = document.getElementById('countryList');
  if (!container) return;

  if (list.length === 0) {
    container.innerHTML = '<div class="p-3 text-center text-xs text-brand-subtext">Negara tidak ditemukan</div>';
    return;
  }

  container.innerHTML = list.map(c => `
    <button type="button" onclick="selectCountry('${c.code}')" 
      class="w-full px-3 py-2 text-left hover:bg-slate-50 rounded-lg text-xs flex items-center justify-between transition-colors">
      <span class="flex items-center gap-2">
        <span>${c.flag}</span>
        <span class="font-bold text-brand-dark">${c.name}</span>
      </span>
      <span class="font-mono text-brand-subtext">${c.code}</span>
    </button>
  `).join('');
}

function toggleCountryDropdown() {
  const menu = document.getElementById('countryDropdownMenu');
  if (!menu) return;
  menu.classList.toggle('hidden');
  if (!menu.classList.contains('hidden')) {
    const searchInput = document.getElementById('countrySearchInput');
    if (searchInput) searchInput.focus();
  }
}

function filterCountries() {
  const searchInput = document.getElementById('countrySearchInput');
  if (!searchInput) return;
  const query = searchInput.value.toLowerCase().trim();
  const filtered = countries.filter(c =>
    c.name.toLowerCase().includes(query) ||
    c.code.includes(query)
  );
  renderCountryList(filtered);
}

function selectCountry(code) {
  const country = countries.find(c => c.code === code);
  if (country) {
    selectedCountry = country;
    const targetText = document.getElementById('selectedCountryText');
    if (targetText) {
      targetText.innerHTML = `
        <span>${country.flag}</span>
        <span class="font-mono font-bold">${country.code}</span>
        <span class="text-brand-subtext truncate">(${country.name})</span>
      `;
    }
  }
  const menu = document.getElementById('countryDropdownMenu');
  if (menu) menu.classList.add('hidden');
}
