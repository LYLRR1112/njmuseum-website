/* ============================================================
   南京博物院网站 —— 轻量后端服务（零依赖，Node.js 内置模块实现）
   功能：
     1. 托管前端静态页面（index.html / history.html / relic.html）
     2. 接口：
        GET  /api/health                      健康检查
        GET  /api/relics                      文物介绍数据（板块五）
        GET  /api/stats?date=YYYY-MM-DD       某日预约人数统计
        POST /api/reservations                提交参观预约（写入数据库）
   运行：node server.js        默认端口 8080，可用环境变量 PORT 指定
   数据：优先使用 Node 内置 SQLite（data/njm.db），低版本 Node 自动退化为 JSON 文件
   ============================================================ */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const PORT = Number(process.env.PORT) || 8080;
fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- 数据存储 ---------- */
let db = null;
let useSqlite = false;
try {
  const { DatabaseSync } = require('node:sqlite');
  db = new DatabaseSync(path.join(DATA_DIR, 'njm.db'));
  db.exec(`CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    visit_date TEXT NOT NULL,
    session TEXT NOT NULL,
    visitors INTEGER NOT NULL,
    created_at TEXT NOT NULL
  )`);
  useSqlite = true;
} catch (err) {
  console.warn('[db] 内置 SQLite 不可用，改用 data/reservations.json 存储');
}
const JSON_DB = path.join(DATA_DIR, 'reservations.json');

function readJsonDb() {
  try { return JSON.parse(fs.readFileSync(JSON_DB, 'utf8')); } catch (e) { return []; }
}
function writeJsonDb(list) {
  fs.writeFileSync(JSON_DB, JSON.stringify(list, null, 2));
}
function insertReservation(r) {
  if (useSqlite) {
    db.prepare('INSERT INTO reservations (code, name, phone, visit_date, session, visitors, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(r.code, r.name, r.phone, r.visitDate, r.session, r.visitors, r.createdAt);
  } else {
    const list = readJsonDb();
    list.push({ id: list.length + 1, ...r });
    writeJsonDb(list);
  }
}
function codeExists(code) {
  if (useSqlite) {
    return !!db.prepare('SELECT 1 FROM reservations WHERE code = ?').get(code);
  }
  return readJsonDb().some(x => x.code === code);
}
function bookedOf(date, session) {
  if (useSqlite) {
    const row = db.prepare('SELECT COALESCE(SUM(visitors), 0) AS total FROM reservations WHERE visit_date = ? AND session = ?').get(date, session);
    return Number(row.total);
  }
  return readJsonDb().filter(x => x.visitDate === date && x.session === session).reduce((s, x) => s + x.visitors, 0);
}

/* ---------- 业务数据 ---------- */
const RELICS = [
  {
    title: '错金银立鸟几何纹铜壶',
    desc: '战国（前475-前221年）1965年涟水三里墩出土。盖钮上立一飞鸟，盖周与足下均立三飞鸟，耳上作兽面，通体错银并镶嵌绿松石。',
    img: 'img/板块五_文物介绍/1错金银立鸟几何纹铜壶.png'
  },
  {
    title: '景德镇官窑青花寿山福海纹瓷香炉',
    desc: '明 造型为青铜鼎样式，盘口，方唇，束颈，圆腹，小平底。纹样以苏麻离青料绘蓝地白花寿山福海纹，青花发色浓重。',
    img: 'img/板块五_文物介绍/2景德镇官窑青花寿山福海纹瓷香炉.png'
  },
  {
    title: '明洪武釉里红三友带盖瓷梅瓶',
    desc: '明洪武 系永乐帝女安成公主之陪葬品。瓶浅足沙底，盖成铎形，釉质细腻，釉里红发色欠佳、窑变黑色。瓶身装饰有七组图案组成，颈上蕉叶纹，肩部纹饰三道（如意云、卷草、缠枝菊花）正中以岁寒三友图为主题，夹饰芭蕉、山石等。',
    img: 'img/板块五_文物介绍/3明洪武釉里红三友带盖瓷梅瓶.png'
  },
  {
    title: '汉代错银铜牛灯',
    desc: '东汉 通体错银，牛昂首瞪目，双角上耸，四足站立。牛腹中空可储水，烟尘经牛角导入腹中溶于水，以免污染室内空气，兼具实用与审美。',
    img: 'img/板块五_文物介绍/4汉代错银铜牛灯.png'
  }
];

const SESSIONS = ['上午 09:00-12:00', '下午 12:00-16:00'];
const SESSION_CAPACITY = 300;   // 每个时段每日最大预约人数
const MAX_DAYS_AHEAD = 30;      // 最多可预约未来 30 天

/* ---------- 工具函数 ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req, limit = 32 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('BODY_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function todayStr() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/* ---------- 预约校验 ---------- */
function validateReservation(b) {
  const errors = [];
  const name = String(b.name || '').trim();
  const phone = String(b.phone || '').trim();
  const date = String(b.date || '').trim();
  const session = String(b.session || '').trim();
  const visitors = Number(b.visitors);

  if (name.length < 2 || name.length > 20) errors.push('姓名需为 2-20 个字符');
  if (!/^1[3-9]\d{9}$/.test(phone)) errors.push('请输入正确的 11 位手机号');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.push('请选择参观日期');
  } else {
    const today = todayStr();
    const max = new Date();
    max.setDate(max.getDate() + MAX_DAYS_AHEAD);
    const maxStr = `${max.getFullYear()}-${String(max.getMonth() + 1).padStart(2, '0')}-${String(max.getDate()).padStart(2, '0')}`;
    if (Number.isNaN(new Date(date + 'T00:00:00').getTime())) errors.push('参观日期格式有误');
    else if (date < today) errors.push('不能预约过去的日期');
    else if (date > maxStr) errors.push(`仅可预约未来 ${MAX_DAYS_AHEAD} 天内的日期`);
  }
  if (!SESSIONS.includes(session)) errors.push('请选择参观时段');
  if (!Number.isInteger(visitors) || visitors < 1 || visitors > 5) errors.push('预约人数需为 1-5 人');

  return { errors, data: { name, phone, date, session, visitors } };
}

/* ---------- API 处理 ---------- */
async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;

  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, storage: useSqlite ? 'sqlite' : 'json', time: new Date().toISOString() });
  }

  if (req.method === 'GET' && pathname === '/api/relics') {
    return sendJson(res, 200, RELICS);
  }

  if (req.method === 'GET' && pathname === '/api/stats') {
    const date = urlObj.searchParams.get('date') || todayStr();
    const detail = {};
    SESSIONS.forEach(s => { detail[s] = bookedOf(date, s); });
    const total = Object.values(detail).reduce((a, b) => a + b, 0);
    return sendJson(res, 200, { date, booked: total, capacityPerSession: SESSION_CAPACITY, sessions: detail });
  }

  if (req.method === 'POST' && pathname === '/api/reservations') {
    let body;
    try {
      body = JSON.parse(await readBody(req));
    } catch (e) {
      return sendJson(res, 400, { ok: false, message: '请求数据格式错误' });
    }
    const { errors, data } = validateReservation(body || {});
    if (errors.length) {
      return sendJson(res, 400, { ok: false, message: errors[0], errors });
    }
    const already = bookedOf(data.date, data.session);
    if (already + data.visitors > SESSION_CAPACITY) {
      return sendJson(res, 409, { ok: false, message: '该时段预约名额已满，请选择其他时段或日期' });
    }
    let code = '';
    for (let i = 0; i < 10; i++) {
      const rand = String(crypto.randomInt(0, 10000)).padStart(4, '0');
      code = 'NJ' + data.date.replace(/-/g, '') + '-' + rand;
      if (!codeExists(code)) break;
    }
    const record = {
      code,
      name: data.name,
      phone: data.phone,
      visitDate: data.date,
      session: data.session,
      visitors: data.visitors,
      createdAt: new Date().toISOString()
    };
    insertReservation(record);
    return sendJson(res, 201, {
      ok: true,
      message: '预约成功',
      reservation: {
        code: record.code,
        name: record.name,
        phoneMask: record.phone.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2'),
        date: record.visitDate,
        session: record.session,
        visitors: record.visitors
      }
    });
  }

  return sendJson(res, 404, { ok: false, message: '接口不存在' });
}

/* ---------- 静态文件托管 ---------- */
function serveStatic(req, res, urlObj) {
  let pathname;
  try {
    pathname = decodeURIComponent(urlObj.pathname);
  } catch (e) {
    res.writeHead(400); return res.end('Bad Request');
  }
  if (pathname === '/') pathname = '/index.html';
  // 禁止访问隐藏文件与数据目录
  if (pathname.startsWith('/data/') || pathname.includes('..') || path.basename(pathname).startsWith('.')) {
    res.writeHead(403); return res.end('Forbidden');
  }
  const filePath = path.join(ROOT, pathname);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const isMedia = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.woff2'].includes(ext);
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': isMedia ? 'public, max-age=86400' : 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

/* ---------- 启动服务 ---------- */
const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  if (urlObj.pathname.startsWith('/api/')) {
    handleApi(req, res, urlObj).catch(err => {
      console.error('[api error]', err);
      if (!res.headersSent) sendJson(res, 500, { ok: false, message: '服务器内部错误' });
    });
    return;
  }
  serveStatic(req, res, urlObj);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('南京博物院网站已启动：');
  console.log(`  本机访问   http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`  局域网访问 http://${net.address}:${PORT}  （手机连同一 Wi-Fi 可扫码/直接访问）`);
      }
    }
  }
  console.log(`  数据存储   ${useSqlite ? 'SQLite（data/njm.db）' : 'JSON（data/reservations.json）'}`);
});
