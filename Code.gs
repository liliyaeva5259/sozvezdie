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
  money:    { name: 'Деньги', cols: ['id', 'date', 'kind', 'amount', 'project', 'note', 'goal', 'currency', 'category', 'account', 'toAccount', 'toAmount', 'created'],
              titles: ['id', 'Дата', 'in доход / out расход / transfer перевод / save отложила / expect жду', 'Сумма', 'Проект', 'Заметка', 'Мечта', 'Валюта', 'Категория', 'Счёт', 'На счёт', 'Сумма на счёт', 'Создано'] },
  accounts: { name: 'Счета', cols: ['id', 'name', 'kind', 'currency', 'order', 'active', 'note', 'created'],
              titles: ['id', 'Счёт', 'save накопления / life на жизнь', 'Валюта', 'Порядок', 'Активный', 'Заметка', 'Создано'] },
  balances: { name: 'Сверки балансов', cols: ['id', 'date', 'account', 'amount', 'note', 'created'],
              titles: ['id', 'Дата', 'Счёт', 'Сколько на счёте', 'Заметка', 'Создано'] },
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
const NUM = ['minutes', 'xpGot', 'moves', 'remind', 'xp', 'amount', 'toAmount', 'energy', 'mood', 'sleep', 'social', 'cost', 'order', 'sign', 'target', 'factMin'];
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
    { command: 'money', description: 'Мой капитал' },
    { command: 'undo', description: 'Отменить последнюю запись' },
    { command: 'stop', description: 'Не присылать сводки' },
  ] });
  chats_().forEach(function (id) { menu_(id); });
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['morning', 'evening', 'pollBot', 'weekly'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('morning').timeBased().atHour(MORNING_HOUR).nearMinute(30).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('evening').timeBased().atHour(EVENING_HOUR).nearMinute(0).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('pollBot').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('weekly').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(19).inTimezone(TZ).create();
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
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    const offset = Number(P.getProperty('TG_OFFSET') || 0);
    const upd = tg_('getUpdates', { offset: offset, timeout: 0, allowed_updates: ['message', 'callback_query'] }).result;
    upd.forEach(function (u) {
      P.setProperty('TG_OFFSET', String(u.update_id + 1));
      try { onUpdate_(u); } catch (e) { Logger.log(e); try { const cid = (u.message || (u.callback_query && u.callback_query.message) || {}).chat; if (cid) send_(cid.id, 'Не получилось записать: ' + esc_(String(e.message || e)).slice(0, 200)); } catch (e2) {} }
    });
  } finally { lock.releaseLock(); }
}

function onUpdate_(u) {
  if (u.callback_query) return onCallback_(u.callback_query);
  const m = u.message;
  if (!m || m.chat.type !== 'private') return;
  const id = m.chat.id, list = chats_(), known = list.indexOf(id) >= 0;
  if (!m.text) {
    if (known && (m.voice || m.audio)) send_(id, 'Голосовые сообщения я пока не разбираю 🙈\nНажми микрофон на клавиатуре и надиктуй — придёт текстом, его я запишу.');
    return;
  }
  const text = m.text.trim();
  if (text === '/start ' + P.getProperty('START_CODE')) {
    if (!known) { list.push(id); setChats_(list); }
    menu_(id);
    send_(id, '<b>Созвездие подключено ✦</b>\n\nКаждое утро около ' + MORNING_HOUR + ':30 пришлю сводку: фокус дня, контрольные точки, команду и Луну. Вечером в ' + EVENING_HOUR + ':00 — напомню закрыть день.\n\nПросто пиши или надиктовывай мне:\n• «кофе 45к» — расход\n• «пришло 50 000 от Летай» — доход\n• «перевела 500 $ в USDT» — перевод между своими\n• «жду 140 000 от Черники 5 января» — ожидаемое\n• «созвон с Настей завтра 30 мин» — задача', [btn_('Открыть Созвездие'), [{ text: 'Открыть в браузере', url: appUrl_() }]]);
  } else if (!known) {
    send_(id, 'Это личный бот. Чтобы подключиться, откройте личную ссылку.');
  } else if (text === '/today') {
    send_(id, morningText_(), [btn_('Открыть Созвездие')]);
  } else if (text === '/link') {
    send_(id, '<b>Твоя личная ссылка на Созвездие</b>\n\nНажми «Открыть в браузере» → в Safari «Поделиться» → «На экран „Домой“». Иконка будет сразу подключена к твоей таблице — ничего не потеряется, даже если её удалить и поставить заново.\n\nСсылку никому не пересылай.', [[{ text: 'Открыть в браузере', url: appUrl_() }], btn_('Открыть в Telegram')]);
  } else if (text === '/close') {
    send_(id, eveningText_(), [btn_('Закрыть день', 'close')]);
  } else if (text === '/money') {
    send_(id, capitalText_(), [btn_('Сверить балансы', 'recon'), btn_('Открыть Деньги', 'money')]);
  } else if (text === '/undo') {
    undo_(id);
  } else if (text === '/stop') {
    setChats_(list.filter(function (x) { return x !== id; }));
    send_(id, 'Больше не присылаю сводки. Чтобы вернуть, откройте личную ссылку ещё раз.');
  } else if (text.charAt(0) === '/') {
    send_(id, 'Такой команды нет. Можно просто написать расход, доход или задачу обычными словами.');
  } else {
    record_(id, text);
  }
}

/* ---------- запись из сообщения ---------- */
function uidS_(p) { return p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function ctx_() {
  const st = readSettings_();
  return { today: ymd_(new Date()), accounts: readAll_('accounts').filter(function (a) { return a.active !== false; }), money: readAll_('money'), projects: readAll_('projects'), settings: st };
}
const CUR_S = { RUB: '₽', VND: '₫', USD: '$', USDT: 'USDT' };
const KIND_S = { out: 'Расход', in: 'Доход', transfer: 'Перевод между своими', save: 'Отложила', expect: 'Жду поступление' };
function money_(n) { const v = Math.round((Number(n) || 0) * 100) / 100; const p = String(Math.abs(v)).split('.'); return (v < 0 ? '−' : '') + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (p[1] ? ',' + p[1] : ''); }
function setLast_(o) { P.setProperty('LAST_BOT', JSON.stringify(o)); }

function record_(chat, text) {
  const c = ctx_(), lo = text.toLowerCase();
  const isTask = /^(задача|задачу|напомни|надо|нужно|сделать)(?![а-яё])/i.test(text) || !SZP.isMoneyText(text);
  const o = isTask ? null : SZP.parseMoney(text, c);
  if (!o || !o.amount) return recordTask_(chat, text, c);
  const r = rates_(c.settings);
  const rec = { id: uidS_('m'), date: o.date, kind: o.kind, amount: o.amount, project: o.project || '', note: text.slice(0, 300), goal: '', currency: o.currency, category: o.category || '', account: o.account || '', toAccount: o.toAccount || '', toAmount: o.toAmount || '', created: new Date().toISOString() };
  const ta = c.accounts.filter(function (a) { return a.id === rec.toAccount; })[0], fa = c.accounts.filter(function (a) { return a.id === rec.account; })[0];
  if ((rec.kind === 'transfer' || rec.kind === 'save') && ta && !rec.toAmount) rec.toAmount = ta.currency === rec.currency ? rec.amount : Math.round(conv_(rec.amount, rec.currency, ta.currency, r) * 100) / 100;
  upsert_('money', rec, {});
  setLast_({ chat: chat, items: [['money', rec.id]], what: KIND_S[rec.kind] + ' ' + money_(rec.amount) + ' ' + (CUR_S[rec.currency] || rec.currency) });
  const base = c.settings.money_base || 'RUB';
  let s = '✓ <b>' + KIND_S[rec.kind] + ':</b> ' + money_(rec.amount) + ' ' + (CUR_S[rec.currency] || rec.currency);
  if (rec.currency !== base) s += ' <i>(≈ ' + money_(Math.round(conv_(rec.amount, rec.currency, base, r))) + ' ' + CUR_S[base] + ')</i>';
  if (rec.kind === 'transfer' || rec.kind === 'save') s += '\n' + (fa ? esc_(fa.name) : 'счёт не указан') + ' → ' + (ta ? esc_(ta.name) + (ta.currency !== rec.currency ? ' (' + money_(rec.toAmount) + ' ' + CUR_S[ta.currency] + ')' : '') : 'копилка');
  else {
    const pr = c.projects.filter(function (p) { return p.id === rec.project; })[0];
    s += '\n' + [rec.category, pr ? pr.name : '', fa ? 'счёт «' + esc_(fa.name) + '»' : ''].filter(String).join(' · ');
  }
  if (rec.date !== c.today) s += '\n📅 ' + dayRu_(rec.date);
  if (o.curGuess) s += '\n<i>Валюту я угадала. Если не так — /undo и напиши с валютой.</i>';
  if (rec.kind === 'transfer') s += '\n<i>Это не доход и не расход.</i>';
  if (rec.kind === 'expect') s += '\n<i>В капитал не входит, пока не придёт.</i>';
  s += '\n\nОтменить — /undo';
  let rows = null;
  if (rec.kind === 'in') {
    const pct = Number(c.settings.save_pct) || 10, part = Math.round(rec.amount * pct / 100);
    s += '\n\n<b>Отложить сразу?</b>';
    rows = [[{ text: 'Отложить ' + pct + '% (' + money_(part) + ')', callback_data: 'sv:' + rec.id + ':' + pct }], [{ text: 'Отложить всё', callback_data: 'sv:' + rec.id + ':100' }, { text: 'Не сейчас', callback_data: 'sv:' + rec.id + ':0' }]];
  } else if (rec.kind === 'expect') {
    rows = [[{ text: 'Уже пришло', callback_data: 'got:' + rec.id }]];
  }
  sendRaw_(chat, s, rows);
}

function recordTask_(chat, text, c) {
  const o = SZP.parseQuick(text, c);
  if (!o.title) { send_(chat, 'Не поняла, что записать. Напиши расход («кофе 45к») или задачу («созвон завтра»).'); return; }
  const pid = o.project || 'p_me', pr = c.projects.filter(function (p) { return p.id === pid; })[0];
  const t = { id: uidS_('t'), title: o.title, project: pid, sphere: pr ? pr.sphere : 'work', date: o.date, minutes: o.minutes || '', money: false, focus: false, to: '', done: o.done, doneAt: o.done ? new Date().toISOString().slice(0, 19) : '', xpGot: '', moves: 0, created: new Date().toISOString(), goal: '', status: o.done ? 'done' : 'next', pin: false, owner: o.owner || '', factMin: o.factMin || '' };
  upsert_('tasks', t, {});
  setLast_({ chat: chat, items: [['tasks', t.id]], what: 'задача «' + t.title + '»' });
  let s = '✓ <b>' + (o.done ? 'Сделано' : 'Задача') + ':</b> ' + esc_(t.title) + '\n' + [pr ? esc_(pr.name) : '', t.date ? (t.date === c.today ? 'сегодня' : dayRu_(t.date)) : 'без срока', t.minutes ? t.minutes + ' мин' : '', t.owner ? 'отв.: ' + esc_(t.owner) : '', o.factMin ? 'факт ' + o.factMin + ' мин' : ''].filter(String).join(' · ');
  s += '\n\nОтменить — /undo';
  sendRaw_(chat, s, [[{ text: '☆ В фокус дня', callback_data: 'pin:' + t.id }]]);
}

function undo_(chat) {
  const l = JSON.parse(P.getProperty('LAST_BOT') || 'null');
  if (!l || l.chat !== chat || !l.items || !l.items.length) { send_(chat, 'Отменять нечего.'); return; }
  const cache = {};
  l.items.forEach(function (it) { del_(it[0], it[1], cache); });
  P.deleteProperty('LAST_BOT');
  send_(chat, 'Отменила: ' + esc_(l.what || 'последнюю запись') + '.');
}

function onCallback_(q) {
  const chat = q.message && q.message.chat && q.message.chat.id;
  if (!chat || chats_().indexOf(chat) < 0) return;
  const parts = String(q.data || '').split(':'), act = parts[0], id = parts[1];
  const done = function (txt) { try { tg_('answerCallbackQuery', { callback_query_id: q.id, text: txt || '' }); } catch (e) {} try { tg_('editMessageReplyMarkup', { chat_id: chat, message_id: q.message.message_id, reply_markup: { inline_keyboard: [] } }); } catch (e) {} };
  if (act === 'pin') {
    const t = readAll_('tasks').filter(function (x) { return x.id === id; })[0];
    if (!t) return done('Задача не найдена');
    const n = readAll_('tasks').filter(function (x) { return !yes_(x.done) && (yes_(x.pin) || yes_(x.focus)); }).length;
    if (n >= 3) { done(); return send_(chat, 'В фокусе уже 3 задачи — сначала сними одну в приложении.'); }
    t.pin = true; upsert_('tasks', t, {}); done('В фокусе'); return send_(chat, '★ В фокусе: ' + esc_(t.title));
  }
  const c = ctx_(), m = c.money.filter(function (x) { return x.id === id; })[0];
  if (!m) return done('Запись не найдена');
  if (act === 'got') {
    m.kind = 'in'; m.date = c.today; m.created = new Date().toISOString(); upsert_('money', m, {});
    done('Записала доход');
    const pct = Number(c.settings.save_pct) || 10;
    return sendRaw_(chat, '✓ <b>Доход:</b> ' + money_(m.amount) + ' ' + (CUR_S[m.currency] || m.currency) + '\n\n<b>Отложить сразу?</b>', [[{ text: 'Отложить ' + pct + '% (' + money_(Math.round(m.amount * pct / 100)) + ')', callback_data: 'sv:' + m.id + ':' + pct }], [{ text: 'Отложить всё', callback_data: 'sv:' + m.id + ':100' }, { text: 'Не сейчас', callback_data: 'sv:' + m.id + ':0' }]]);
  }
  if (act === 'sv') {
    const pct = Number(parts[2]) || 0;
    if (!pct) { done('Хорошо'); return; }
    const saves = c.accounts.filter(function (a) { return a.kind === 'save'; });
    const to = saves.filter(function (a) { return a.currency === m.currency; })[0] || saves[0];
    const amt = Math.round(m.amount * pct / 100 * 100) / 100, r = rates_(c.settings);
    const rec = { id: uidS_('m'), date: m.date, kind: 'save', amount: amt, project: '', note: 'Отложила с дохода' + (m.note ? ': ' + String(m.note).slice(0, 80) : ''), goal: '', currency: m.currency, category: '', account: m.account || '', toAccount: to ? to.id : '', toAmount: to ? (to.currency === m.currency ? amt : Math.round(conv_(amt, m.currency, to.currency, r) * 100) / 100) : amt, created: new Date().toISOString() };
    upsert_('money', rec, {});
    setLast_({ chat: chat, items: [['money', rec.id]], what: 'отложено ' + money_(amt) + ' ' + (CUR_S[m.currency] || '') });
    done('Отложено');
    return send_(chat, '💰 Отложено ' + money_(amt) + ' ' + (CUR_S[m.currency] || m.currency) + (to ? ' → ' + esc_(to.name) + (to.currency !== m.currency ? ' (' + money_(rec.toAmount) + ' ' + CUR_S[to.currency] + ')' : '') : '') + (to ? '' : '\n<i>Счета накоплений ещё не настроены — открой «Деньги» в приложении.</i>') + '\nОтменить — /undo');
  }
  done();
}

/* ---------- капитал на сервере ---------- */
function rates_(st) {
  const r = { USD: 1, USDT: 1, RUB: 80, VND: 26000 };
  let x = JSON.parse(P.getProperty('RATES') || 'null');
  if (!x || x.d !== ymd_(new Date())) {
    try { const j = JSON.parse(UrlFetchApp.fetch('https://open.er-api.com/v6/latest/USD', { muteHttpExceptions: true }).getContentText()); if (j && j.rates && j.rates.RUB) { x = { d: ymd_(new Date()), r: { RUB: j.rates.RUB, VND: j.rates.VND } }; P.setProperty('RATES', JSON.stringify(x)); } } catch (e) {}
  }
  if (x && x.r) { r.RUB = x.r.RUB || r.RUB; r.VND = x.r.VND || r.VND; }
  st = st || {};
  if (Number(st.rate_RUB)) r.RUB = Number(st.rate_RUB);
  if (Number(st.rate_VND)) r.VND = Number(st.rate_VND);
  return r;
}
function conv_(a, from, to, r) { return (Number(a) || 0) / (r[from || 'RUB'] || 1) * (r[to || 'RUB'] || 1); }
function capital_() {
  const st = readSettings_(), r = rates_(st), b = st.money_base || 'RUB';
  const accs = readAll_('accounts').filter(function (a) { return a.active !== false; }), bals = readAll_('balances'), money = readAll_('money');
  let save = 0, life = 0;
  accs.forEach(function (a) {
    const sn = bals.filter(function (x) { return x.account === a.id; }).sort(function (x, y) { return (x.date + x.created) < (y.date + y.created) ? 1 : -1; })[0];
    let v = sn ? Number(sn.amount) || 0 : 0;
    money.forEach(function (m) {
      if (m.kind === 'expect') return;
      if (sn && !(m.date > sn.date || (m.date === sn.date && String(m.created || '') > String(sn.created || '')))) return;
      const amt = Number(m.amount) || 0;
      if (m.account === a.id) { if (m.kind === 'in') v += amt; else if (m.kind === 'out' || m.kind === 'transfer' || m.kind === 'save') v -= amt; }
      if (m.toAccount === a.id && (m.kind === 'transfer' || m.kind === 'save')) v += Number(m.toAmount) || (m.currency === a.currency ? amt : conv_(amt, m.currency, a.currency, r));
    });
    const vb = conv_(v, a.currency, b, r); if (a.kind === 'save') save += vb; else life += vb;
  });
  const exp = money.filter(function (m) { return m.kind === 'expect'; }).reduce(function (s, m) { return s + conv_(m.amount, m.currency, b, r); }, 0);
  const mand = Number(st.mandatory_month) ? conv_(st.mandatory_month, st.mandatory_cur || 'RUB', b, r) : 0, months = Number(st.cushion_months) || 6;
  const last = bals.map(function (x) { return x.date; }).sort().pop() || '';
  return { n: accs.length, save: save, life: life, total: save + life, exp: exp, goal: mand * months, months: months, last: last, b: b, r: r };
}
function capitalText_() {
  const c = capital_(), sg = CUR_S[c.b];
  if (!c.n) return '💰 <b>Мой капитал</b>\n\nСчета ещё не настроены. Открой «Деньги» в приложении → «Настроить счета» — это минута.';
  let s = '💰 <b>Мой капитал ≈ ' + money_(Math.round(c.total)) + ' ' + sg + '</b>\n';
  s += 'Накопления ≈ ' + money_(Math.round(c.save)) + ' ' + sg + '\nНа жизнь ≈ ' + money_(Math.round(c.life)) + ' ' + sg + '\n';
  if (c.goal) s += '\n🛟 Подушка ' + c.months + ' мес.: <b>' + Math.round(c.save / c.goal * 100) + '%</b> (' + money_(Math.round(c.save)) + ' из ' + money_(Math.round(c.goal)) + ' ' + sg + ')\n';
  else s += '\n🛟 Укажи в приложении обязательные расходы в месяц — посчитаю подушку.\n';
  if (c.exp) s += '⏳ Ожидается ≈ ' + money_(Math.round(c.exp)) + ' ' + sg + ' — не считается, пока не придёт\n';
  s += '\n' + (c.last ? 'Последняя сверка: ' + dayRu_(c.last) : 'Балансы ещё не сверены') + '\n<i>Курс: 1 $ = ' + money_(Math.round(c.r.RUB * 100) / 100) + ' ₽ · ' + money_(Math.round(c.r.VND)) + ' ₫</i>';
  return s;
}
function weekly() {
  const list = chats_(); if (!list.length) return;
  const text = capitalText_() + '\n\nВоскресенье — время сверить балансы: открой банк и кошельки и впиши, сколько на каждом счёте. 2 минуты.';
  list.forEach(function (id) { try { send_(id, text, [btn_('Сверить балансы', 'recon')]); } catch (e) { Logger.log(e); } });
}
function sendRaw_(chatId, html, rows) {
  const p = { chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true };
  if (rows) p.reply_markup = { inline_keyboard: rows };
  return tg_('sendMessage', p);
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

/* ===== SZP: общий разбор фраз — одинаковый в приложении и в Telegram-боте ===== */
var SZP = (function () {
  var NUMW = { 'ноль': 0, 'один': 1, 'одна': 1, 'одну': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4, 'пять': 5, 'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10, 'одиннадцать': 11, 'двенадцать': 12, 'тринадцать': 13, 'четырнадцать': 14, 'пятнадцать': 15, 'шестнадцать': 16, 'семнадцать': 17, 'восемнадцать': 18, 'девятнадцать': 19, 'двадцать': 20, 'тридцать': 30, 'сорок': 40, 'пятьдесят': 50, 'шестьдесят': 60, 'семьдесят': 70, 'восемьдесят': 80, 'девяносто': 90, 'сто': 100, 'двести': 200, 'триста': 300, 'четыреста': 400, 'пятьсот': 500, 'шестьсот': 600, 'семьсот': 700, 'восемьсот': 800, 'девятьсот': 900, 'полтора': 1.5, 'полторы': 1.5 };
  var MULT = [[/^тыс(яча|ячи|яч|\.)?$|^тыщ\S*$|^к$/, 1e3], [/^миллион(а|ов)?$|^млн\.?$|^лям\S*$/, 1e6]];
  var CATS = ['Работа и доход', 'Еда', 'Транспорт', 'Жильё', 'Красота', 'Спорт', 'Здоровье', 'Одежда', 'Связь и сервисы', 'Подарки', 'Путешествия', 'Обучение', 'Дом', 'Другое'];
  var CAT_RE = [[/такси|grab|грэб|гр[эе]б|bolt|uber|бензин|байк|транспорт|автобус|самол|билет/i, 'Транспорт'], [/кафе|ресторан|еда|еду|кофе|продукт|обед|ужин|завтрак|доставк|супермаркет|магазин/i, 'Еда'], [/аренд|квартир|жиль|отел|комнат|электричеств|коммунал/i, 'Жильё'], [/ногт|маникюр|бров|ресниц|ботокс|массаж|салон|косметолог|эпиляц|стрижк|окрашив/i, 'Красота'], [/спорт|йог|зал|фитнес|тренир|бег/i, 'Спорт'], [/врач|аптек|анализ|лекарств|стоматолог|клиник/i, 'Здоровье'], [/одежд|плать|обув|джинс|куртк/i, 'Одежда'], [/связь|интернет|подписк|сим|телефон|сервер|хостинг|зум/i, 'Связь и сервисы'], [/подар/i, 'Подарки'], [/путешеств|перел[её]т|виз[аыу]/i, 'Путешествия'], [/курс|обучен|книг|урок/i, 'Обучение'], [/посуд|мебел|для дома|хозтовар/i, 'Дом'], [/зарплат|зп|аванс|аудит|консалт|процент|гонорар|сайт|за рекоменд|оплатили|заказ|франшиз|продаж/i, 'Работа и доход']];
  var PROJ_ALIAS = [[/черник|chernika/i, 'p_chernika'], [/летай/i, 'p_letai'], [/партн[её]р/i, 'p_partner'], [/сбудется/i, 'p_sbud'], [/подруг|даш[аеи]|насте|насти|саш[аеи]|брейд/i, 'p_friends'], [/личн/i, 'p_me']];
  var WDN = { 'понедельник': 1, 'вторник': 2, 'среду': 3, 'среда': 3, 'четверг': 4, 'пятницу': 5, 'пятница': 5, 'субботу': 6, 'суббота': 6, 'воскресенье': 0 };
  var MONTHS = { 'январ': 1, 'феврал': 2, 'март': 3, 'апрел': 4, 'ма[йя]': 5, 'июн': 6, 'июл': 7, 'август': 8, 'сентябр': 9, 'октябр': 10, 'ноябр': 11, 'декабр': 12 };
  function pad(n) { return ('0' + n).slice(-2); }
  function pD(s) { var p = s.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])); }
  function fD(d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function addD(s, n) { var d = pD(s); d.setUTCDate(d.getUTCDate() + n); return fD(d); }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function parseDateWords(s, t) {
    var m;
    if (/послезавтра/i.test(s)) return { d: addD(t, 2), re: /послезавтра/i };
    if (/позавчера/i.test(s)) return { d: addD(t, -2), re: /позавчера/i };
    if (/завтра/i.test(s)) return { d: addD(t, 1), re: /завтра/i };
    if (/вчера/i.test(s)) return { d: addD(t, -1), re: /вчера/i };
    if (/сегодня/i.test(s)) return { d: t, re: /сегодня/i };
    if ((m = s.match(/(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?/))) {
      var y = m[3] ? Number(m[3].length === 2 ? '20' + m[3] : m[3]) : Number(t.slice(0, 4)), d = y + '-' + pad(m[2]) + '-' + pad(m[1]);
      if (!m[3] && d < addD(t, -60)) d = (y + 1) + d.slice(4);
      return { d: d, re: new RegExp(esc(m[0])) };
    }
    for (var k in MONTHS) {
      var re = new RegExp('(?:^|\\s)(\\d{1,2})\\s+' + k + '[а-яё]*(?:\\s+(\\d{4}))?', 'i');
      if ((m = s.match(re))) {
        var yy = m[2] ? Number(m[2]) : Number(t.slice(0, 4)), dd = yy + '-' + pad(MONTHS[k]) + '-' + pad(m[1]);
        if (!m[2] && dd < addD(t, -60)) dd = (yy + 1) + dd.slice(4);
        return { d: dd, re: new RegExp(esc(m[0])) };
      }
    }
    if ((m = s.match(/(?:^|\s)(?:(?:в|во|до|к)\s+)?(понедельник|вторник|среду|среда|четверг|пятницу|пятница|субботу|суббота|воскресенье)(?![а-яё])/i))) {
      var w = WDN[m[1].toLowerCase()], n = (w - pD(t).getUTCDay() + 7) % 7; if (n === 0) n = 7;
      return { d: addD(t, n), re: new RegExp(esc(m[0])) };
    }
    return null;
  }

  function parseAmount(s) {
    var toks = s.toLowerCase().replace(/(\d)\s+(?=\d{3}(?!\d))/g, '$1').replace(/(\d)\s?([кk])(?=\s|$|[.,])/g, '$1 к').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').split(/\s+/);
    var total = 0, cur = 0, found = false;
    for (var i = 0; i < toks.length; i++) {
      var w = toks[i].replace(/[^0-9a-zа-яё.,]/gi, '').replace(/[.,]$/, ''); if (!w) { if (found) break; continue; }
      var mult = null; for (var j = 0; j < MULT.length; j++) if (MULT[j][0].test(w)) mult = MULT[j];
      if (/^\d+([.,]\d+)?$/.test(w)) { cur += parseFloat(w.replace(',', '.')); found = true; continue; }
      if (NUMW[w] !== undefined) { cur += NUMW[w]; found = true; continue; }
      if (mult && found) { total += (cur || 1) * mult[1]; cur = 0; continue; }
      if (found) break;
    }
    return found ? { v: Math.round((total + cur) * 100) / 100 } : null;
  }

  // какие валюты упомянуты и в каком порядке
  var CUR_RE = [['USDT', /usdt|юсдт|тезер|тетер|tether/i], ['VND', /донг|vnd|₫|dong/i], ['USD', /доллар|бакс|\$|usd(?!t)/i], ['RUB', /руб|₽|rub|(?:^|\s|\d)р(?:\s|$|\.)/i]];
  function currencies(lo) {
    var out = [];
    CUR_RE.forEach(function (c) { var m = lo.match(c[1]); if (m) out.push([c[0], m.index]); });
    return out.sort(function (a, b) { return a[1] - b[1]; }).map(function (x) { return x[0]; });
  }
  function words(name) { return String(name || '').toLowerCase().split(/[^а-яёa-z0-9]+/).filter(function (w) { return w.length >= 4; }); }
  // найти счёт по словам фразы
  function findAcc(lo, accs, opt) {
    opt = opt || {};
    var list = accs.filter(function (a) { return !opt.kind || a.kind === opt.kind; });
    var best = null, bs = 0;
    list.forEach(function (a) {
      var n = 0; words(a.name).forEach(function (w) { if (w === 'счёт' || w === 'счет') return; if (lo.indexOf(w.slice(0, Math.max(4, w.length - 2))) >= 0) n++; });
      if (!n) return; var sc = n * 2 + (opt.cur && a.currency === opt.cur ? 3 : 0) - (opt.cur && a.currency !== opt.cur ? 2 : 0);
      if (sc > bs) { bs = sc; best = a; }
    });
    if (best) return best;
    if (/налич|кэш|cash|наликом/.test(lo)) { var n2 = list.filter(function (a) { return /налич|кэш|cash/i.test(a.name); }); var nc = n2.filter(function (a) { return !opt.cur || a.currency === opt.cur; }); if (nc.length) return nc[0]; if (n2.length) return n2[0]; }
    if (opt.cur === 'USDT' || (/usdt|юсдт|тезер|крипт/.test(lo) && opt.allowUsdt)) { var u = list.filter(function (a) { return a.currency === 'USDT'; }); if (u.length) return u[0]; }
    return null;
  }
  function defAcc(accs, kind, cur) {
    var l = accs.filter(function (a) { return a.kind === kind; });
    return l.filter(function (a) { return a.currency === cur; })[0] || null;
  }

  function isOwnTransfer(lo, accs) {
    if (/между (своими )?сч[её]тами|перевод между|обменял|поменял|купил[аи]?\s+(usdt|юсдт|тезер|доллар)|конверт|снял[аи]?\s+(налич|с карты|в банкомате|\d)|снял[аи]? .*налич/.test(lo)) return true;
    if (!/перев[её]л|перекинул|закинул|перевод/.test(lo)) return false;
    if (/себе|на свою|на свой|на сво[ия]|в копилку/.test(lo)) return true;
    var tail = lo.split(/\s(?:в|на)\s/).slice(1).join(' ');
    if (!tail) return false;
    if (/usdt|юсдт|тезер|крипт|сч[её]т|налич|накоп|копилк|подушк/.test(tail)) return true;
    return !!findAcc(tail, accs, {});
  }
  function isMoneyText(text) {
    var lo = text.toLowerCase();
    if (!parseAmount(lo.replace(/\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?/g, ' ').replace(/\d+\s*(мин|минут|час|ч)(?![а-яё])/g, ' '))) return false;
    return /потрат|купил|заплат|оплатил|расход|стоил|отдал|пришл|получил|заработал|поступил|доход|перевел|перевёл|перевели|скинул|отложил|копилк|подушк|жду|ожида|должн[ыа]|обменял|поменял|зп|зарплат|аванс|руб|₽|донг|₫|доллар|\$|usd|юсдт|тезер|бакс|\d\s?к(?:\s|$)|тыс|млн|лям|кофе|такси|grab|грэб|продукт|кафе|обед|ужин|аренд|маникюр|массаж/.test(lo);
  }

  // c = { today, accounts:[{id,name,kind,currency}], money:[...], projects:[{id}], settings:{} }
  function parseMoney(text, c) {
    var s = text.trim(), lo = s.toLowerCase(), t = c.today, accs = (c.accounts || []).filter(function (a) { return a.active !== false && a.active !== 'false'; });
    var o = { kind: 'out', amount: 0, currency: '', category: 'Другое', project: '', date: t, note: s, account: '', toAccount: '', toAmount: '', curGuess: false };
    if (/жду|ожида|должн[ыа]\s+(прислать|перевести|заплатить|оплатить|отдать)|обещал[аи]?\s+(прислать|перевести|заплатить)|пришлют|переведут|заплатят|придут деньги/.test(lo)) o.kind = 'expect';
    else if (isOwnTransfer(lo, accs)) o.kind = 'transfer';
    else if (/отложил|в копилку|на накоплен|в подушку|на подушку|в накоплени/.test(lo)) o.kind = 'save';
    else if (/пришл|получил|заработал|поступил|доход|оплатил[аи]? мне|перевели мне|скинули мне|мне скинули|мне перевели|мне заплатили|зп|зарплат|аванс|гонорар|продал/.test(lo)) o.kind = 'in';
    var a = parseAmount(s.replace(/\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?/g, ' ').replace(/(?:^|\s)\d{1,2}\s+(январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-яё]*/gi, ' ')); if (a) o.amount = a.v;
    var curs = currencies(lo);
    if (o.kind === 'transfer' || o.kind === 'save') {
      // источник — первая валюта, цель — вторая (или счёт по словам)
      o.currency = curs[0] || '';
      var toCur = curs.length > 1 ? curs[1] : '';
      var toA = null;
      var tail = lo.split(/\s(?:в|на)\s/).slice(1).join(' ').split(/\sс(?:о)?\s/)[0];
      var fromPart = (lo.match(/\sс(?:о)?\s(.+)$/) || ['', ''])[1];
      if (tail) toA = findAcc(tail, accs, { cur: toCur || currencies(tail)[0] || null, allowUsdt: true });
      if (!toA && toCur) toA = accs.filter(function (x) { return x.currency === toCur; })[0] || null;
      if (/снял/.test(lo)) { var cash = accs.filter(function (x) { return /налич|кэш|cash/i.test(x.name) && (!o.currency || x.currency === o.currency); })[0]; if (cash) { toA = cash; tail = ''; } }
      if (!toA && o.kind === 'save') toA = defAcc(accs, 'save', o.currency) || accs.filter(function (x) { return x.kind === 'save'; })[0] || null;
      if (toA) { o.toAccount = toA.id; if (!o.currency && curs.length === 1 && curs[0] === toA.currency && !/usdt|юсдт|тезер/.test(lo.split(/\s(?:в|на)\s/)[0])) o.currency = toA.currency; }
      var head = lo.split(/\s(?:в|на)\s/)[0];
      var fromA = /снял/.test(lo) ? null : (fromPart && findAcc(fromPart, accs.filter(function (x) { return !toA || x.id !== toA.id; }), { cur: o.currency || null })) || findAcc(head.replace(/перев[её]л[аи]?|отложил[аи]?/g, ''), accs.filter(function (x) { return !toA || x.id !== toA.id; }), { cur: o.currency || null });
      if (!fromA) fromA = accs.filter(function (x) { return x.kind === 'life' && (!toA || x.id !== toA.id) && (!o.currency || x.currency === o.currency) && !(/снял/.test(lo) && /налич|кэш|cash/i.test(x.name)); })[0] || accs.filter(function (x) { return (!toA || x.id !== toA.id) && (!o.currency || x.currency === o.currency); })[0] || null;
      if (fromA) { o.account = fromA.id; if (!o.currency) o.currency = fromA.currency; }
      if (toA && o.currency && toA.currency === o.currency) o.toAmount = o.amount;
      o.category = '';
    } else {
      o.currency = curs[0] || '';
      if (o.currency === 'USDT' && o.kind !== 'in') o.currency = 'USDT';
      var acc = findAcc(lo, accs, { cur: o.currency || null });
      if (!o.currency && acc) o.currency = acc.currency;
    }
    var dw = parseDateWords(s, t); if (dw) o.date = dw.d;
    if (o.kind === 'out' || o.kind === 'in' || o.kind === 'expect') {
      for (var i = 0; i < CAT_RE.length; i++) if (CAT_RE[i][0].test(lo)) { o.category = CAT_RE[i][1]; break; }
      if ((o.kind === 'in' || o.kind === 'expect') && (o.category === 'Другое' || o.kind === 'in')) o.category = 'Работа и доход';
      for (var j = 0; j < PROJ_ALIAS.length; j++) if (PROJ_ALIAS[j][0].test(lo) && (c.projects || []).some(function (p) { return p.id === PROJ_ALIAS[j][1]; })) { o.project = PROJ_ALIAS[j][1] === 'p_me' ? '' : PROJ_ALIAS[j][1]; break; }
      if (!o.currency && o.project) { var last = (c.money || []).filter(function (m) { return m.project === o.project && (m.kind === 'in' || m.kind === 'expect') && m.currency; }).sort(function (x, y) { return x.date < y.date ? 1 : -1; })[0]; if (last) { o.currency = last.currency; o.curGuess = true; } }
      if (!o.currency) { o.currency = o.kind === 'out' ? ((c.settings && c.settings.cur_default) || (o.amount >= 10000 ? 'VND' : 'RUB')) : 'RUB'; o.curGuess = true; }
      if (!o.account) { var ac = findAcc(lo, accs, { cur: o.currency }) || defAcc(accs, 'life', o.currency); if (ac) o.account = ac.id; }
    }
    if (!o.currency) { o.currency = 'RUB'; o.curGuess = true; }
    return o;
  }

  // задача из фразы. c = { today, projects:[{id}] }
  function parseQuick(text, c) {
    var s = ' ' + text.trim() + ' ', t = c.today, m;
    var o = { title: '', project: '', date: t, minutes: 0, factMin: 0, owner: '', done: false };
    s = s.replace(/^\s*(задача|задачу|напомни(?:\s+мне)?|надо|нужно)\s*:?\s*/i, ' ');
    var dw = parseDateWords(s, t); if (dw) { o.date = dw.d; s = s.replace(dw.re, ' '); }
    if (/без даты|когда-нибудь|во входящие|без срока/i.test(s)) { o.date = ''; s = s.replace(/без даты|когда-нибудь|во входящие|без срока/i, ' '); }
    var fact = s.match(/(?:сделала|сделал|потратила|ушло|заняло|потрачено)\s+(\d+(?:[.,]\d+)?)\s*(час[аов]*|ч|минут[аы]?|мин|м)(?![а-яёa-z])/i);
    if (!fact && /сделал/i.test(s)) { var f2 = s.match(/за\s+(\d+(?:[.,]\d+)?)\s*(час[аов]*|ч|минут[аы]?|мин|м)(?![а-яёa-z])/i); if (f2) { fact = f2; s = s.replace(/сделала?\s*/i, ' '); fact.isDone = true; } }
    if (fact) { var v = parseFloat(fact[1].replace(',', '.')); o.factMin = /^ч|час/i.test(fact[2]) ? Math.round(v * 60) : Math.round(v); o.done = !!fact.isDone || /сделал/i.test(fact[0]); s = s.replace(fact[0], ' '); }
    if (/полчаса/i.test(s)) { o.minutes = 30; s = s.replace(/полчаса/i, ' '); }
    if ((m = s.match(/(\d+(?:[.,]\d+)?)\s*(час[аов]*|ч)(?![а-яёa-z])/i))) { o.minutes = Math.round(parseFloat(m[1].replace(',', '.')) * 60); s = s.replace(m[0], ' '); }
    if ((m = s.match(/(\d+)\s*(минут[аы]?|мин|м)(?![а-яёa-z])\.?/i))) { o.minutes = Number(m[1]); s = s.replace(m[0], ' '); }
    if ((m = s.match(/(?:поручить|поручи|отв\.?|ответственн\S*|делает)\s*:?\s*([А-ЯЁA-Z][а-яёa-z]+(?:\s+[А-ЯЁA-Z][а-яёa-z]+)?)/))) { o.owner = m[1]; s = s.replace(m[0], ' '); }
    for (var i = 0; i < PROJ_ALIAS.length; i++) {
      var re = PROJ_ALIAS[i][0], id = PROJ_ALIAS[i][1];
      var mm = s.match(new RegExp('(?:#|в проект[е]?\\s+|проект\\s+)?(?:' + re.source + ')\\S*', 'i'));
      if (mm && (c.projects || []).some(function (p) { return p.id === id; })) {
        o.project = id; var tr = s.trim();
        if (/^#|проект/i.test(mm[0]) || tr.slice(-mm[0].trim().length) === mm[0].trim() || tr.indexOf(mm[0].trim()) === 0) s = s.replace(mm[0], ' ');
        break;
      }
    }
    if (o.done && !o.factMin) o.factMin = o.minutes;
    o.title = s.replace(/\s+/g, ' ').replace(/^[\s,.:;–-]+|[\s,.:;–-]+$/g, '').trim();
    o.title = o.title.replace(/\s+(для|в|во|по|на|к|про)$/i, '').trim();
    o.title = o.title.charAt(0).toUpperCase() + o.title.slice(1);
    return o;
  }
  return { parseMoney: parseMoney, parseQuick: parseQuick, parseDateWords: parseDateWords, parseAmount: parseAmount, isMoneyText: isMoneyText, CATS: CATS, CAT_RE: CAT_RE, PROJ_ALIAS: PROJ_ALIAS, addD: addD };
})();
