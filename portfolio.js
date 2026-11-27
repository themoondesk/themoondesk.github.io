const root = document.documentElement;
const themeButton = document.querySelector('#theme');
function syncThemeButton() {
  const dark = root.dataset.theme === 'dark';
  themeButton.textContent = dark ? 'Dark Espresso' : 'Creamy Latte';
  themeButton.setAttribute('aria-pressed', String(dark));
}
syncThemeButton();
themeButton.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('portfolio-theme', root.dataset.theme); } catch {}
  syncThemeButton();
});
const focusSelect = document.querySelector('#cv-focus');
if (focusSelect) {
  const panels = [...document.querySelectorAll('[data-focus]')];
  function setFocus() {
    for (const panel of panels) panel.hidden = panel.dataset.focus !== focusSelect.value;
  }
  focusSelect.addEventListener('change', setFocus);
  setFocus();
}
for (const link of document.querySelectorAll('.nav-more a')) {
  link.addEventListener('click', () => { link.closest('details').open = false; });
}
const search = document.querySelector('#site-search');
const input = document.querySelector('#query');
const results = document.querySelector('#results');
const status = document.querySelector('#search-count');
const searchIndex = [...document.querySelectorAll('main section[id], .service-grid article[id]')]
    .map(element => ({
      url: '#' + element.id,
      title: element.querySelector('h2, h3')?.textContent.trim(),
      text: element.textContent.toLowerCase()
    })).filter(record => record.title);
function renderResults() {
  const words = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  results.replaceChildren();
  if (!words.length) {
    status.textContent = 'Enter a search term.';
    return;
  }
  const matches = searchIndex.filter(record => words.every(word => record.text.includes(word)));
  status.textContent = matches.length ? matches.length + ' results' : 'No matching pages or resources.';
  for (const record of matches) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = record.url;
    link.textContent = record.title;
    link.addEventListener('click', () => search.close());
    item.append(link);
    results.append(item);
  }
}
function openSearch() {
  if (search.open) return;
  search.showModal();
  input.focus();
  renderResults();
}
document.querySelector('#search-open')?.addEventListener('click', openSearch);
if (location.hash === '#search') openSearch();
window.addEventListener('hashchange', () => {
  if (location.hash === '#search') openSearch();
});
input.addEventListener('input', renderResults);

const menuToggle = document.querySelector('.menu-toggle');
const headerInner = document.querySelector('.header-inner');
function closeMobileMenu() {
  headerInner.removeAttribute('data-menu-open');
  menuToggle.setAttribute('aria-expanded', 'false');
  const more = headerInner.querySelector('.nav-more');
  if (more) more.open = false;
}
menuToggle?.addEventListener('click', () => {
  const open = menuToggle.getAttribute('aria-expanded') !== 'true';
  headerInner.toggleAttribute('data-menu-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
});
headerInner?.querySelectorAll('nav a').forEach(link => link.addEventListener('click', closeMobileMenu));
document.querySelector('#search-open')?.addEventListener('click', closeMobileMenu);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && headerInner?.hasAttribute('data-menu-open')) {
    closeMobileMenu();
    menuToggle.focus();
  }
});
window.matchMedia('(max-width:900px)').addEventListener('change', closeMobileMenu);
