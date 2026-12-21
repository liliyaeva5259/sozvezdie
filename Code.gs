/**
 * Созвездие — серверная часть (Google Apps Script).
 * Хранит данные приложения в отдельной Google-таблице, отдаёт их приложению,
 * утром присылает в Telegram сводку дня, вечером — напоминание закрыть день.
 *
 * Первый запуск: setup() → «Развернуть» как веб-приложение (от моего имени, доступ: все)
 * → в «Свойствах скрипта» добавить BOT_TOKEN → connectTelegram().
 */

const TZ = 'Asia/Ho_Chi_Minh';
const APP_PAGE = 'https://liliyaeva5259.github.io/sozvezdie/';
const APP_NAME = 'Созвездие';
const MORNING_HOUR = 8;     // утренняя сводка
const EVENING_HOUR = 21;    // «закрой день»

const P = PropertiesService.getScriptProperties();

const SHEETS = {
  tasks:    { name: 'Задачи', cols: ['id', 'title', 'project', 'sphere', 'date', 'minutes', 'money', 'focus', 'to', 'done', 'doneAt', 'xpGot', 'moves', 'created', 'goal', 'status', 'pin', 'owner', 'factMin'],
              titles: ['id', 'Задача', 'Проект', 'Сфера', 'Дата', 'Минут', 'Денежная', 'Фокус', 'Обещала кому', 'Сделано', 'Когда сделано', '✦', 'Переносов', 'Создано', 'Мечта', 'Статус', 'Закреплено', 'Ответственный', 'Факт, мин'] },
  projects: { name: 'Проекты', cols: ['id', 'name', 'about', 'goal', 'sphere', 'color', 'active', 'order', 'kind', 'weekFocus'],
              titles: ['id', 'Проект', 'Описание', 'Цель', 'Сфера', 'Цвет', 'Активный', 'Порядок', 'Работа/личное', 'Фокус недели'] },
  cps:      { name: 'Контрольные точки', cols: ['id', 'title', 'project', 'sphere', 'rule', 'remind', 'minutes', 'person', 'checklist', 'active', 'created'],
              titles: ['id', 'Что', 'Проект', 'Сфера', 'Правило', 'Напомнить за, дн', 'Минут', 'Кто отвечает', 'Чек-лист', 'Активна', 'Создано'] },
  cpdone:   { name: 'Отметки точек', cols: ['id', 'cp', 'date', 'checks', 'done', 'doneAt', 'xp'],
              titles: ['id', 'Точка', 'Дата точки', 'Чек-лист', 'Сделано', 'Когда сделано', '✦'] },
  team:     { name: 'Команда', cols: ['id', 'person', 'title', 'project', 'due', 'status', 'doneAt', 'note', 'created'],
              titles: ['id', 'Кто', 'Поручение', 'Проект', 'Срок', 'Статус', 'Когда сделано', 'Заметка', 'Создано'] },
  money:    { name: 'Деньги', cols: ['id', 'date', 'kind', 'amount', 'project', 'note', 'goal', 'currency', 'category'],
              titles: ['id', 'Дата', 'in доход / out расход / save отложила / take взяла', 'Сумма', 'Проект', 'Заметка', 'Мечта', 'Валюта', 'Категория'] },
  checkins: { name: 'Самочувствие', cols: ['id', 'date', 'energy', 'mood', 'sleep', 'social', 'note'],
              titles: ['id', 'Дата', 'Энергия', 'Настроение', 'Сон', 'Общение', 'Заметка'] },
  closes:   { name: 'Закрытие дня', cols: ['id', 'date', 'did', 'learned', 'next'],
              titles: ['id', 'Дата', 'Что сделала', 'Что поняла', 'Главное на завтра'] },
  fears:    { name: 'Страхи', cols: ['id', 'title', 'steps', 'a0', 'a1', 'created'],
              titles: ['id', 'Страх', 'Ступени', 'Тревога в начале', 'Тревога сейчас', 'Создано'] },
  thoughts: { name: 'Дневник мыслей', cols: ['id', 'date', 'thought', 'fact', 'reframe'],
              titles: ['id', 'Дата', 'Мысль', 'Факты', 'Новый взгляд'] },
  wins:     { name: 'Победы', cols: ['id', 'date', 'text'], titles: ['id', 'Дата', 'Победа'] },
  blocks:   { name: 'Тормоза', cols: ['id', 'date', 'tag'], titles: ['id', 'Дата', 'Что тормозит'] },
  people:   { name: 'Люди', cols: ['id', 'date', 'name', 'sign'], titles: ['id', 'Дата', 'Кто', '+1 / −1'] },
  rewards:  { name: 'Награды', cols: ['id', 'title', 'cost', 'big', 'shield'], titles: ['id', 'Награда', 'Цена ✦', 'Копилка', 'Щит'] },
  redeems:  { name: 'Потрачено', cols: ['id', 'date', 'reward', 'title', 'cost'], titles: ['id', 'Дата', 'Награда id', 'Награда', '✦'] },
  wheel:    { name: 'Колесо баланса', cols: ['id', 'month', 'date', 'scores'], titles: ['id', 'Месяц', 'Дата', 'Оценки'] },
  goals:    { name: 'Мечты и цели', cols: ['id', 'title', 'why', 'sphere', 'horizon', 'kind', 'target', 'steps', 'status', 'created', 'doneAt', 'parent', 'hz'],
              titles: ['id', 'Мечта', 'Зачем', 'Сфера', 'Срок', 'Мечта/цель', 'Нужна сумма', 'Шаги', 'Статус', 'Создано', 'Сбылось', 'К мечте', 'Горизонт'] },
  reviews:  { name: 'Обзоры месяца', cols: ['id', 'month', 'goal', 'state', 'note', 'date'], titles: ['id', 'Месяц', 'Мечта/цель', 'Как', 'Заметка', 'Дата'] },
  settings: { name: 'Настройки', cols: ['key', 'value'], titles: ['Ключ', 'Значение'] },
};
const NUM = ['minutes', 'xpGot', 'moves', 'remind', 'xp', 'amount', 'energy', 'mood', 'sleep', 'social', 'cost', 'order', 'sign', 'target', 'factMin'];
const SPH_RU = { body: 'Тело', beauty: 'Красота', finance: 'Финансы', work: 'Дело', love: 'Любовь', family: 'Близкие', growth: 'Рост', rest: 'Отдых', soul: 'Душа' };

/* ================= настройка ================= */

function setup() {
  let ss = getSS_(true);
  if (!ss) {
    ss = SpreadsheetApp.create(APP_NAME);
    ss.setSpreadsheetTimeZone(TZ);
    P.setProperty('SHEET_ID', ss.getId());
  }
  Object.keys(SHEETS).forEach(function (k) { ensureSheet_(ss, k); });
  const first = ss.getSheets()[0];
  if (first.getName() === 'Sheet1' || first.getName() === 'Лист1') ss.deleteSheet(first);
  if (!P.getProperty('APP_KEY')) P.setProperty('APP_KEY', Utilities.getUuid().replace(/-/g, ''));
  if (!P.getProperty('START_CODE')) P.setProperty('START_CODE', Utilities.getUuid().replace(/-/g, '').slice(0, 16));
  Logger.log('Таблица: ' + ss.getUrl());
  Logger.log('Готово. Дальше: «Развернуть» → «Новое развертывание» → Веб-приложение.');
}

function connectTelegram() {
  if (!P.getProperty('BOT_TOKEN')) throw new Error('Добавьте BOT_TOKEN в «Настройки проекта» → «Свойства скрипта».');
  const me = tg_('getMe', {});
  P.setProperty('BOT_USERNAME', me.result.username);
  tg_('deleteWebhook', {});
  tg_('setMyCommands', { commands: [
    { command: 'today', description: 'Сводка дня' },
    { command: 'close', description: 'Закрыть день' },
    { command: 'link', description: 'Ссылка, чтобы поставить приложение на экран «Домой»' },
    { command: 'stop', description: 'Не присылать сводки' },
  ] });
  chats_().forEach(function (id) { menu_(id); });
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['morning', 'evening', 'pollBot'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('morning').timeBased().atHour(MORNING_HOUR).nearMinute(30).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('evening').timeBased().atHour(EVENING_HOUR).nearMinute(0).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('pollBot').timeBased().everyMinutes(5).create();
  Logger.log('Личная ссылка на бота: ' + startLink());
  Logger.log('Ссылка на приложение: ' + appUrl_());
}

function startLink() { return 'https://t.me/' + P.getProperty('BOT_USERNAME') + '?start=' + P.getProperty('START_CODE'); }
function sendTestMorning() { pollBot(); morning(); }

/* ================= API ================= */

function doGet() { return ContentService.createTextOutput('ok'); }

function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    if (!req.k || req.k !== P.getProperty('APP_KEY')) throw new Error('auth');
    const lock = LockService.getScriptLock();
    lock.waitLock(25000);
    try { out = handle_(req.action, req.data || {}); } finally { lock.releaseLock(); }
    out.ok = true;
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle_(action, d) {
  if (action === 'load') {
    const out = {};
    Object.keys(SHEETS).forEach(function (k) { if (k !== 'settings') out[k] = readAll_(k); });
    out.settings = readSettings_();
    out.fresh = !out.projects.length && !Object.keys(out.settings).length;
    return out;
  }
  if (action === 'batch') {
    const cache = {};
    (d.ops || []).forEach(function (o) {
      if (o.op === 'set') return setSetting_(String(o.key), o.value);
      if (!SHEETS[o.t] || o.t === 'settings') throw new Error('bad table ' + o.t);
      if (o.op === 'put') upsert_(o.t, o.item || {}, cache);
      else if (o.op === 'del') del_(o.t, o.id, cache);
    });
    return {};
  }
  throw new Error('unknown action');
}

/* ================= таблица ================= */

function getSS_(quiet) {
  const id = P.getProperty('SHEET_ID');
  if (!id) { if (quiet) return null; throw new Error('Сначала запустите setup()'); }
  return SpreadsheetApp.openById(id);
}

function ensureSheet_(ss, key) {
  const def = SHEETS[key];
  let sh = ss.getSheetByName(def.name);
  if (!sh) sh = ss.insertSheet(def.name);
  sh.getRange(1, 1, 1, def.titles.length).setValues([def.titles]).setFontWeight('bold').setBackground('#E3EAFC').setFontColor('#1F2A44');
  sh.setFrozenRows(1);
  sh.getRange(1, 1, sh.getMaxRows(), def.cols.length).setNumberFormat('@');
  def.cols.forEach(function (c, i) { if (NUM.indexOf(c) >= 0) sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('#,##0'); });
  if (key !== 'settings') sh.hideColumns(1);
  sh.setColumnWidth(2, 220);
  return sh;
}

function sheet_(key) {
  const ss = getSS_();
  return ss.getSheetByName(SHEETS[key].name) || ensureSheet_(ss, key);
}

function cell_(v, col) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, col === 'date' || col === 'due' || col === 'horizon' ? 'yyyy-MM-dd' : "yyyy-MM-dd'T'HH:mm:ss");
  if (NUM.indexOf(col) >= 0) return v === '' ? '' : Number(v) || 0;
  if (v === true || v === false) return v;
  if (v === 'TRUE' || v === 'true') return true;
  if (v === 'FALSE' || v === 'false') return false;
  return v === null || v === undefined ? '' : String(v);
}

function readAll_(key) {
  const sh = sheet_(key), cols = SHEETS[key].cols, n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, cols.length).getValues()
    .filter(function (r) { return r[0] !== ''; })
    .map(function (r) { const o = {}; cols.forEach(function (c, i) { o[c] = cell_(r[i], c); }); return o; });
}

function readSettings_() {
  const o = {};
  readAll_('settings').forEach(function (r) { if (r.key) o[r.key] = String(r.value); });
  return o;
}

function toRow_(key, d) {
  return SHEETS[key].cols.map(function (c) {
    const v = d[c];
    if (NUM.indexOf(c) >= 0) return v === '' || v === undefined || v === null ? '' : Number(v) || 0;
    if (v === true) return 'true';
    if (v === false) return 'false';
    if (v !== null && typeof v === 'object') return JSON.stringify(v);
    return v === undefined || v === null ? '' : String(v).slice(0, 5000);
  });
}

function ids_(key, sh, cache) {
  if (!cache[key]) {
    const n = sh.getLastRow() - 1;
    cache[key] = n > 0 ? sh.getRange(2, 1, n, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  }
  return cache[key];
}

function upsert_(key, d, cache) {
  if (!d.id) throw new Error('no id');
  const sh = sheet_(key), row = toRow_(key, d), ids = ids_(key, sh, cache), i = ids.indexOf(String(d.id));
  if (i >= 0) sh.getRange(i + 2, 1, 1, row.length).setValues([row]);
  else { sh.getRange(ids.length + 2, 1, 1, row.length).setValues([row]); ids.push(String(d.id)); }
}

function del_(key, id, cache) {
  const sh = sheet_(key), ids = ids_(key, sh, cache), i = ids.indexOf(String(id));
  if (i >= 0) { sh.deleteRow(i + 2); ids.splice(i, 1); }
}

function setSetting_(k, v) {
  const sh = sheet_('settings'), n = sh.getLastRow() - 1;
  const keys = n > 0 ? sh.getRange(2, 1, n, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  const i = keys.indexOf(k), val = String(v == null ? '' : v).slice(0, 5000);
  if (i >= 0) sh.getRange(i + 2, 2).setValue(val);
  else sh.getRange(keys.length + 2, 1, 1, 2).setValues([[k, val]]);
}

/* ================= логика для сводок ================= */

function ymd_(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function addD_(s, n) { const p = s.split('-').map(Number); const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return d.toISOString().slice(0, 10); }
function dow_(s) { const p = s.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay(); }
function diff_(a, b) { const pa = a.split('-').map(Number), pb = b.split('-').map(Number); return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 864e5); }
function yes_(v) { return v === true || v === 'true'; }

function occ_(cp, from, to) {
  const p = String(cp.rule || '').split(':'), out = [];
  if (p[0] === 'once') { if (p[1] >= from && p[1] <= to) out.push(p[1]); return out; }
  if (p[0] === 'every') {
    const n = Math.max(1, Number(p[1]) || 1), st = p[2] || cp.created || from;
    let k = Math.ceil(diff_(st, from) / n); if (k < 0) k = 0;
    for (let d = addD_(st, k * n); d <= to; d = addD_(d, n)) if (d >= from) out.push(d);
    return out;
  }
  for (let d = from; d <= to; d = addD_(d, 1)) {
    if (p[0] === 'week' && dow_(d) === Number(p[1]) % 7) out.push(d);
    if (p[0] === 'month') {
      const q = d.split('-').map(Number), last = new Date(Date.UTC(q[0], q[1], 0)).getUTCDate();
      if (q[2] === Math.min(Number(p[1]) || 1, last)) out.push(d);
    }
  }
  return out;
}

function cpDue_(t) {
  const cps = readAll_('cps').filter(function (c) { return c.active !== false; });
  const done = {}; readAll_('cpdone').forEach(function (r) { if (yes_(r.done)) done[r.id] = true; });
  const out = [];
  cps.forEach(function (cp) {
    const from = cp.created && cp.created > addD_(t, -30) ? cp.created : addD_(t, -30);
    occ_(cp, from, addD_(t, 14)).forEach(function (d) {
      if (done[cp.id + '|' + d]) return;
      const n = diff_(t, d), rem = Math.max(Number(cp.remind) || 0, 0);
      if (n <= rem) out.push({ cp: cp, date: d, n: n });
    });
  });
  const seen = {};
  return out.sort(function (a, b) { return a.date < b.date ? -1 : 1; })
    .filter(function (o) { if (seen[o.cp.id] && o.n > 0) return false; seen[o.cp.id] = 1; return true; });
}

function moon_(t) {
  const p = t.split('-').map(Number), jd = Date.UTC(p[0], p[1] - 1, p[2], 5) / 864e5 + 2440587.5;
  const age = (((jd - 2451550.26) / 29.530588853) % 1 + 1) % 1 * 29.53;
  if (age < 1.8 || age > 27.8) return ['Новолуние', 'загадай намерение на месяц и не перегружай себя'];
  if (age < 13.8) return ['Растущая Луна', 'хорошее время начинать и договариваться'];
  if (age < 15.8) return ['Полнолуние', 'подведи итоги, без резких решений'];
  return ['Убывающая Луна', 'доделывай хвосты и отпускай лишнее'];
}

function nameOf_(projects, id) { const p = projects.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; }

function morningText_() {
  const t = ymd_(new Date()), st = readSettings_(), projects = readAll_('projects');
  const tasks = readAll_('tasks'), open = tasks.filter(function (x) { return !yes_(x.done) && x.date && x.date <= t; });
  const late = open.filter(function (x) { return x.date < t; });
  const focus = open.filter(function (x) { return yes_(x.focus) && x.date === t; })[0] || open.filter(function (x) { return yes_(x.money); })[0] || open[0];
  let s = '☀️ <b>Доброе утро, ' + esc_(st.name || 'Лилия') + '</b> · ' + dayRu_(t) + '\n\n';
  if (focus) s += '🎯 <b>Фокус дня:</b> ' + esc_(focus.title) + (nameOf_(projects, focus.project) ? ' · ' + esc_(nameOf_(projects, focus.project)) : '') + '\n';
  s += '📋 Задач на сегодня: ' + open.length + (late.length ? ' (из них перенесённых: ' + late.length + ')' : '') + '\n';
  const cps = cpDue_(t);
  if (cps.length) {
    s += '\n🗓 <b>Контрольные точки</b>\n';
    cps.slice(0, 8).forEach(function (o) {
      const when = o.n < 0 ? '⚠️ просрочено ' + (-o.n) + ' дн.' : o.n === 0 ? 'сегодня' : o.n === 1 ? 'завтра' : 'через ' + o.n + ' дн.';
      s += '• ' + esc_(o.cp.title) + (nameOf_(projects, o.cp.project) ? ' · ' + esc_(nameOf_(projects, o.cp.project)) : '') + ' — ' + when + '\n';
    });
  }
  const team = readAll_('team').filter(function (x) { return x.status !== 'done' && x.due && x.due <= t; });
  if (team.length) {
    s += '\n👥 <b>Команда: срок сегодня или прошёл</b>\n';
    team.slice(0, 8).forEach(function (x) { s += '• ' + esc_(x.person || '—') + ': ' + esc_(x.title) + (x.due < t ? ' (просрочено)' : '') + '\n'; });
  }
  const wk = addD_(t, -6), cnt = {}; Object.keys(SPH_RU).forEach(function (k) { cnt[k] = 0; });
  tasks.forEach(function (x) { if (yes_(x.done) && String(x.doneAt).slice(0, 10) >= wk && cnt[x.sphere] !== undefined) cnt[x.sphere]++; });
  const used = Object.keys(cnt).filter(function (k) { return tasks.some(function (x) { return x.sphere === k; }); });
  if (used.length >= 3) {
    const low = Object.keys(cnt).sort(function (a, b) { return cnt[a] - cnt[b]; })[0];
    s += '\n🌱 Голодная сфера недели — <b>' + SPH_RU[low] + '</b>: любой шаг в ней даёт ✦ ×2\n';
  }
  const m = moon_(t);
  s += '\n🌙 ' + m[0] + ': ' + m[1];
  return s;
}

function eveningText_() {
  const t = ymd_(new Date()), tasks = readAll_('tasks');
  const done = tasks.filter(function (x) { return yes_(x.done) && String(x.doneAt).slice(0, 10) === t; });
  const xp = done.reduce(function (s, x) { return s + (Number(x.xpGot) || 0); }, 0);
  let s = '🌙 <b>Вечер · ' + dayRu_(t) + '</b>\n\n';
  s += done.length ? 'Сегодня сделано: ' + done.length + ' · +' + xp + ' ✦\n' : 'Сегодня отметок ещё нет — даже маленький шаг считается.\n';
  const tom = tasks.filter(function (x) { return !yes_(x.done) && x.date === addD_(t, 1); });
  if (tom.length) s += 'На завтра запланировано: ' + tom.length + '\n';
  const cps = cpDue_(t).filter(function (o) { return o.n === 1; });
  if (cps.length) s += '🗓 Завтра: ' + cps.map(function (o) { return esc_(o.cp.title); }).join(', ') + '\n';
  s += '\nЗакрой день за минуту: что сделала, что поняла, главное на завтра. +10 ✦';
  return s;
}

/* ================= Telegram ================= */

function appUrl_(go) {
  const exec = P.getProperty('WEBAPP_URL') || ScriptApp.getService().getUrl();
  return APP_PAGE + '#api=' + encodeURIComponent(exec) + '&k=' + P.getProperty('APP_KEY') + (go ? '&go=' + go : '');
}
function tg_(method, payload) {
  const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + P.getProperty('BOT_TOKEN') + '/' + method, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true,
  });
  const j = JSON.parse(res.getContentText());
  if (!j.ok) throw new Error('Telegram ' + method + ': ' + j.description);
  return j;
}
function chats_() { return JSON.parse(P.getProperty('CHAT_IDS') || '[]'); }
function setChats_(a) { P.setProperty('CHAT_IDS', JSON.stringify(a)); }
function menu_(id) { tg_('setChatMenuButton', { chat_id: id, menu_button: { type: 'web_app', text: 'Созвездие', web_app: { url: appUrl_() } } }); }
function send_(chatId, html, rows) {
  const p = { chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true };
  if (rows) p.reply_markup = { inline_keyboard: rows };
  return tg_('sendMessage', p);
}
function btn_(text, go) { return [{ text: text, web_app: { url: appUrl_(go) } }]; }

function pollBot() {
  if (!P.getProperty('BOT_TOKEN')) return;
  const offset = Number(P.getProperty('TG_OFFSET') || 0);
  const upd = tg_('getUpdates', { offset: offset, timeout: 0, allowed_updates: ['message'] }).result;
  upd.forEach(function (u) {
    P.setProperty('TG_OFFSET', String(u.update_id + 1));
    const m = u.message;
    if (!m || !m.text || m.chat.type !== 'private') return;
    const id = m.chat.id, text = m.text.trim(), list = chats_(), known = list.indexOf(id) >= 0;
    if (text === '/start ' + P.getProperty('START_CODE')) {
      if (!known) { list.push(id); setChats_(list); }
      menu_(id);
      send_(id, '<b>Созвездие подключено ✦</b>\n\nКаждое утро около ' + MORNING_HOUR + ':30 пришлю сводку: фокус дня, контрольные точки, команду и Луну. Вечером в ' + EVENING_HOUR + ':00 — напомню закрыть день.\n\nОткрой приложение кнопкой ниже. Чтобы оно было иконкой на телефоне: открой его в Safari или Chrome по кнопке «Открыть в браузере» и выбери «На экран „Домой“».', [btn_('Открыть Созвездие'), [{ text: 'Открыть в браузере', url: appUrl_() }]]);
    } else if (!known) {
      send_(id, 'Это личный бот. Чтобы подключиться, откройте личную ссылку.');
    } else if (text === '/today') {
      send_(id, morningText_(), [btn_('Открыть Созвездие')]);
    } else if (text === '/link') {
      send_(id, '<b>Твоя личная ссылка на Созвездие</b>\n\nНажми «Открыть в браузере» → в Safari «Поделиться» → «На экран „Домой“». Иконка будет сразу подключена к твоей таблице — ничего не потеряется, даже если её удалить и поставить заново.\n\nСсылку никому не пересылай.', [[{ text: 'Открыть в браузере', url: appUrl_() }], btn_('Открыть в Telegram')]);
    } else if (text === '/close') {
      send_(id, eveningText_(), [btn_('Закрыть день', 'close')]);
    } else if (text === '/stop') {
      setChats_(list.filter(function (x) { return x !== id; }));
      send_(id, 'Больше не присылаю сводки. Чтобы вернуть, откройте личную ссылку ещё раз.');
    }
  });
}

function morning() {
  const list = chats_(); if (!list.length) return;
  const text = morningText_();
  list.forEach(function (id) { try { send_(id, text, [btn_('Открыть Созвездие'), btn_('Как я сегодня?', 'checkin')]); } catch (e) { Logger.log(e); } });
}
function evening() {
  const list = chats_(); if (!list.length) return;
  const t = ymd_(new Date());
  if (readAll_('closes').some(function (c) { return c.date === t; })) return;
  const text = eveningText_();
  list.forEach(function (id) { try { send_(id, text, [btn_('Закрыть день', 'close')]); } catch (e) { Logger.log(e); } });
}

function dayRu_(s) {
  const wd = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const mg = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const p = s.split('-').map(Number);
  return wd[dow_(s)] + ', ' + p[2] + ' ' + mg[p[1] - 1];
}
function esc_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
