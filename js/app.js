import { db } from './db.js';
import { todayStr } from './dateUtils.js';
import { openModal } from './modal.js';
import { renderHome } from './pages/home.js';
import { renderEntries } from './pages/entries.js';
import { renderCalendar } from './pages/calendarPage.js';
import { renderCompare } from './pages/comparePage.js';
import { renderSettings } from './pages/settingsPage.js';

const view = document.getElementById('view');
const navButtons = document.querySelectorAll('.bottom-nav button');

const ROUTES = {
  home: renderHome,
  entries: renderEntries,
  calendar: renderCalendar,
  compare: renderCompare,
  settings: renderSettings
};

let currentRoute = 'home';

function navigate(route, params = {}) {
  currentRoute = route;
  navButtons.forEach((b) => b.classList.toggle('active', b.dataset.route === route));
  const renderFn = ROUTES[route];
  view.innerHTML = '';
  renderFn(view, navigate, params);
}

navButtons.forEach((btn) => {
  btn.addEventListener('click', () => navigate(btn.dataset.route));
});

async function ensureOnboarding() {
  const startDate = await db.getStartDate();
  if (startDate) return;

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <p>Willkommen bei Skini! Wähle dein Startdatum (Day 1) für deinen Skincare-Tracker.</p>
    <div class="field">
      <label>Startdatum</label>
      <input type="date" id="onboarding-date" value="${todayStr()}">
    </div>
    <button class="btn btn-primary btn-block btn-large" id="onboarding-save">Los geht's</button>
  `;
  await new Promise((resolve) => {
    const { close } = openModal('Willkommen', wrap, { dismissable: false });
    wrap.querySelector('#onboarding-save').addEventListener('click', async () => {
      const date = wrap.querySelector('#onboarding-date').value || todayStr();
      await db.setStartDate(date);
      close();
      resolve();
    });
  });
}

async function init() {
  await ensureOnboarding();
  navigate('home');

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((err) => console.error('SW registration failed', err));
    });
  }
}

init();
