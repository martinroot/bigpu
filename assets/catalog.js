const search = document.querySelector('#search');
const tier = document.querySelector('#tier');
const filters = [...document.querySelectorAll('[data-filter]')];
const cards = [...document.querySelectorAll('.catalog .card')];
const resultCount = document.querySelector('#result-count');
const empty = document.querySelector('#no-results');
const normalize = value => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const entries = cards.map(card => ({ card, text: normalize(card.textContent + ' ' + card.dataset.search) }));
const params = new URLSearchParams(window.location.search);
let active = filters.some(button => button.dataset.filter === params.get('group')) ? params.get('group') : 'all';
tier.value = [...tier.options].some(option => option.value === params.get('tier')) ? params.get('tier') : 'all';
search.value = params.get('q') || '';

function showResults(saveState = false) {
  const terms = normalize(search.value).split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const {card, text} of entries) {
    const matches = (active === 'all' || card.dataset.group === active)
      && (tier.value === 'all' || card.dataset.tier === tier.value)
      && terms.every(term => text.includes(term));
    card.hidden = !matches;
    if (matches) shown++;
  }
  for (const button of filters) button.setAttribute('aria-pressed', String(active === button.dataset.filter));
  resultCount.textContent = shown + ' of ' + cards.length + ' templates';
  empty.hidden = shown > 0;
  if (saveState) {
    const url = new URL(window.location.href);
    for (const [key, value] of [['group', active], ['tier', tier.value], ['q', search.value.trim()]]) {
      if (!value || value === 'all' && key !== 'q') url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    window.history.replaceState(null, '', url);
  }
}
filters.forEach(button => button.addEventListener('click', () => {
  active = button.dataset.filter;
  showResults(true);
}));
search.addEventListener('input', () => showResults(true));
tier.addEventListener('change', () => showResults(true));
document.querySelector('#reset').addEventListener('click', () => {
  active = 'all';
  search.value = '';
  tier.value = 'all';
  showResults(true);
  search.focus();
});
showResults();
