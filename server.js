const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const express = require('express');
const crypto = require('crypto');
const QRCode = require('qrcode');
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
// Auth endpoints
app.post('/api/auth/login', (req,res)=>{
  const { username, password } = req.body||{};
  if(!username||!password) return res.status(400).json({error:'credenciais obrigatórias'});
  const u = db.prepare('SELECT * FROM users WHERE username=?').get(username);
  if(!u) return res.status(401).json({error:'usuário ou senha inválidos'});
  const hash = crypto.createHash('sha256').update(password+u.salt).digest('hex');
  if(hash!==u.password_hash) return res.status(401).json({error:'usuário ou senha inválidos'});
  const token = makeToken({ id:u.id, username:u.username, role:u.role, name:u.name });
  res.json({ token, user:{ id:u.id, username:u.username, role:u.role, name:u.name } });
});
app.get('/api/auth/me', authRequired, (req,res)=> res.json(req.user));
app.post('/api/auth/register', authRequired, roleRequired('admin'), (req,res)=>{
  const { username, password, role, name } = req.body||{};
  if(!username||!password) return res.status(400).json({error:'username e password obrigatórios'});
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.createHash('sha256').update(password+salt).digest('hex');
  try {
    const r = db.prepare('INSERT INTO users (username,password_hash,salt,role,name) VALUES (?,?,?,?,?)').run(username,hash,salt,role||'garcom',name||username);
    res.json({ id: r.lastInsertRowid });
  } catch(e){ res.status(400).json({error:e.message}); }
});
app.get('/api/users', authRequired, roleRequired('admin'), (req,res)=>{
  res.json(db.prepare('SELECT id,username,role,name,created_at FROM users').all());
});
app.delete('/api/users/:id', authRequired, roleRequired('admin'), (req,res)=>{
  if(parseInt(req.params.id)===req.user.id) return res.status(400).json({error:'não pode excluir a si mesmo'});
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  res.json({ok:true});
});
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'restaurante.db');
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
try { db.exec("ALTER TABLE orders ADD COLUMN payment_method TEXT"); } catch (e) {}
// Migration: add stock column if missing
try { db.exec('ALTER TABLE menu ADD COLUMN stock INTEGER NOT NULL DEFAULT 0'); } catch (e) {}
try { db.exec('ALTER TABLE order_items ADD COLUMN released INTEGER NOT NULL DEFAULT 0'); } catch (e) {}
db.exec(`
CREATE TABLE IF NOT EXISTS tables (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number INTEGER UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'livre'
);
CREATE TABLE IF NOT EXISTS menu (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL,
  available INTEGER NOT NULL DEFAULT 1,
  stock INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'aberto',
  payment_method TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  closed_at TEXT,
  FOREIGN KEY(table_id) REFERENCES tables(id)
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  menu_id INTEGER NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pendente',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FOREIGN KEY(order_id) REFERENCES orders(id),
  FOREIGN KEY(menu_id) REFERENCES menu(id)
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'garcom',
  name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT OR IGNORE INTO settings (key, value) VALUES ('garcom_commission', '10');
`);
const tableCount = db.prepare('SELECT COUNT(*) AS c FROM tables').get().c;
if (tableCount === 0) {
  const insertTable = db.prepare('INSERT INTO tables (number) VALUES (?)');
  for (let i = 1; i <= 15; i++) insertTable.run(i);
}
const menuCount = db.prepare('SELECT COUNT(*) AS c FROM menu').get().c;
if (menuCount === 0) {
  const insertMenu = db.prepare('INSERT INTO menu (name, category, price, stock) VALUES (?,?,?,?)');
  const items = [
    ['X-Burguer', 'Lanches', 18.0, 50],
    ['X-Bacon', 'Lanches', 22.0, 30],
    ['X-Salada', 'Lanches', 20.0, 40],
    ['Coca-Cola 350ml', 'Bebidas', 6.0, 100],
    ['Suco Natural', 'Bebidas', 8.0, 60],
    ['Água Mineral', 'Bebidas', 4.0, 80],
    ['Batata Frita', 'Acompanhamentos', 12.0, 40],
    ['Onion Rings', 'Acompanhamentos', 14.0, 25],
    ['Pudim', 'Sobremesas', 9.0, 20],
    ['Brownie', 'Sobremesas', 10.0, 25],
  ];
  items.forEach(([n, c, p, s]) => insertMenu.run(n, c, p, s));
  // Seed admin user
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (userCount === 0) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.createHash('sha256').update('admin123'+salt).digest('hex');
    db.prepare('INSERT INTO users (username,password_hash,salt,role,name) VALUES (?,?,?,?,?)').run('admin',hash,salt,'admin','Administrador');
  }
}
// Settings endpoints
app.get('/api/settings', authRequired, (req,res) => {
  const rows = db.prepare('SELECT * FROM settings').all();
  const obj = {};
  rows.forEach(r => obj[r.key] = r.value);
  res.json(obj);
});
app.put('/api/settings/:key', authRequired, roleRequired('admin'), (req,res) => {
  const { value } = req.body;
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?,?)').run(req.params.key, value);
  res.json({ ok: true });
});
app.get('/api/tables', authRequired, (req, res) => {
  const rows = db.prepare(`
    SELECT t.*, (SELECT COUNT(*) FROM orders o WHERE o.table_id=t.id AND o.status='aberto') AS open_orders
    FROM tables t ORDER BY t.number
  `).all();
  res.json(rows);
});
app.get('/api/menu', (req, res) => {
  const all = req.query.all === '1';
  const sql = all ? 'SELECT * FROM menu ORDER BY category, name' : 'SELECT * FROM menu WHERE available=1 ORDER BY category, name';
  res.json(db.prepare(sql).all());
});
app.get('/api/menu/categories', (req, res) => {
  res.json(db.prepare('SELECT DISTINCT category FROM menu ORDER BY category').all().map(r=>r.category));
});
app.post('/api/menu', authRequired, roleRequired('admin'), (req, res) => {
  const { name, category, price, available, stock } = req.body;
  if (!name || !category || price === undefined) return res.status(400).json({ error: 'name, category e price obrigatórios' });
  const r = db.prepare('INSERT INTO menu (name, category, price, available, stock) VALUES (?,?,?,?,?)').run(name, category, price, available===undefined?1:available?1:0, stock||0);
  res.json({ id: r.lastInsertRowid });
});
app.put('/api/menu/:id', authRequired, roleRequired('admin'), (req, res) => {
  const { name, category, price, available, stock } = req.body;
  const item = db.prepare('SELECT * FROM menu WHERE id=?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'não encontrado' });
  db.prepare('UPDATE menu SET name=?, category=?, price=?, available=?, stock=? WHERE id=?')
    .run(name ?? item.name, category ?? item.category, price ?? item.price, (available===undefined?item.available:(available?1:0)), (stock===undefined?item.stock:stock), req.params.id);
  res.json({ ok: true });
});
app.delete('/api/menu/:id', authRequired, roleRequired('admin'), (req, res) => {
  const used = db.prepare('SELECT COUNT(*) AS c FROM order_items WHERE menu_id=?').get(req.params.id).c;
  if (used) {
    // soft delete
    db.prepare('UPDATE menu SET available=0 WHERE id=?').run(req.params.id);
    return res.json({ ok: true, soft: true });
  }
  db.prepare('DELETE FROM menu WHERE id=?').run(req.params.id);
  res.json({ ok: true, soft: false });
});
app.post('/api/tables', authRequired, roleRequired('admin'), (req, res) => {
  const { number } = req.body;
  try {
    const r = db.prepare('INSERT INTO tables (number) VALUES (?)').run(number);
    res.json({ id: r.lastInsertRowid, number });
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.put('/api/tables/:id', authRequired, roleRequired('admin'), (req, res) => {
  const { number, status } = req.body;
  try {
    if (number !== undefined) db.prepare('UPDATE tables SET number=? WHERE id=?').run(number, req.params.id);
    if (status !== undefined) db.prepare('UPDATE tables SET status=? WHERE id=?').run(status, req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.delete('/api/tables/:id', authRequired, roleRequired('admin'), (req, res) => {
  const hasOpen = db.prepare("SELECT COUNT(*) AS c FROM orders WHERE table_id=? AND status='aberto'").get(req.params.id).c;
  if (hasOpen) return res.status(400).json({ error: 'mesa com conta aberta, não pode excluir' });
  const orders = db.prepare('SELECT id FROM orders WHERE table_id=?').all(req.params.id);
  for (const o of orders) {
    db.prepare('DELETE FROM order_items WHERE order_id=?').run(o.id);
  }
  db.prepare('DELETE FROM orders WHERE table_id=?').run(req.params.id);
  db.prepare('DELETE FROM tables WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});
app.get('/api/orders/open/:tableId', authRequired, (req, res) => {
  const order = db.prepare("SELECT * FROM orders WHERE table_id=? AND status='aberto' ORDER BY id DESC LIMIT 1").get(req.params.tableId);
  if (!order) return res.json(null);
  const items = db.prepare(`
    SELECT oi.*, m.name AS menu_name, m.price
    FROM order_items oi JOIN menu m ON m.id=oi.menu_id
    WHERE oi.order_id=? ORDER BY oi.id
  `).all(order.id);
  res.json({ ...order, items });
});
app.post('/api/orders', authRequired, (req, res) => {
  const { table_id } = req.body;
  if (!table_id) return res.status(400).json({ error: 'table_id obrigatório' });
  const table = db.prepare('SELECT * FROM tables WHERE id=?').get(table_id);
  if (!table) return res.status(404).json({ error: 'mesa não encontrada' });
  let order = db.prepare("SELECT * FROM orders WHERE table_id=? AND status='aberto' ORDER BY id DESC LIMIT 1").get(table_id);
  if (!order) {
    const r = db.prepare("INSERT INTO orders (table_id) VALUES (?)").run(table_id);
    order = db.prepare('SELECT * FROM orders WHERE id=?').get(r.lastInsertRowid);
    db.prepare("UPDATE tables SET status='ocupada' WHERE id=?").run(table_id);
  }
  res.json(order);
});
app.post('/api/orders/:id/items', authRequired, (req, res) => {
  const { menu_id, qty, note } = req.body;
  if (!menu_id) return res.status(400).json({ error: 'menu_id obrigatório' });
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!order || order.status !== 'aberto') return res.status(400).json({ error: 'pedido inválido' });
  const menu = db.prepare('SELECT * FROM menu WHERE id=?').get(menu_id);
  if (!menu) return res.status(404).json({ error: 'produto não encontrado' });
  const q = qty || 1;
  if (menu.stock <= 0) return res.status(400).json({ error: 'produto sem estoque' });
  if (menu.stock < q) return res.status(400).json({ error: 'estoque insuficiente ('+menu.stock+' disponível)' });
  const r = db.prepare('INSERT INTO order_items (order_id, menu_id, qty, note, status) VALUES (?,?,?,?,?)').run(order.id, menu_id, q, note || null, 'rascunho');
  // decrement stock
  if (menu.stock > 0) db.prepare('UPDATE menu SET stock = stock - ? WHERE id=?').run(q, menu_id);
  // auto-disable if stock 0
  const newStock = db.prepare('SELECT stock FROM menu WHERE id=?').get(menu_id).stock;
  if (newStock <= 0 && menu.stock > 0) {
    db.prepare('UPDATE menu SET available=0 WHERE id=?').run(menu_id);
    broadcast('menu_changed', { id: menu_id });
  }
  const item = db.prepare(`
    SELECT oi.*, m.name AS menu_name, m.price, m.stock
    FROM order_items oi JOIN menu m ON m.id=oi.menu_id WHERE oi.id=?
  `).get(r.lastInsertRowid);
  broadcast('item_draft', { item, order_id: order.id });
  res.json(item);
});
// Garçom: finalize order (rascunho -> aguardando_caixa) to send to caixa validation
app.post('/api/orders/:id/finalize', authRequired, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!order) return res.status(404).json({ error: 'pedido não encontrado' });
  const r = db.prepare("UPDATE order_items SET status='aguardando_caixa' WHERE order_id=? AND status='rascunho'").run(req.params.id);
  if (r.changes === 0) return res.status(400).json({ error: 'nenhum item para finalizar' });
  const table = db.prepare('SELECT number FROM tables WHERE id=?').get(order.table_id);
  broadcast('order_finalized', { order_id: req.params.id, table_number: table?.number, items: r.changes });
  res.json({ ok: true, finalized: r.changes });
});
// Caixa: list tables with pending items awaiting release
app.get('/api/caixa/pending', authRequired, (req, res) => {
  const rows = db.prepare(`
    SELECT t.id as table_id, t.number as table_number,
           o.id as order_id,
           COUNT(oi.id) as item_count,
           SUM(oi.qty) as qty_total,
           COALESCE(SUM(oi.qty*m.price),0) as total
    FROM tables t
    JOIN orders o ON o.table_id=t.id AND o.status='aberto'
    JOIN order_items oi ON oi.order_id=o.id AND oi.status='aguardando_caixa'
    JOIN menu m ON m.id=oi.menu_id
    GROUP BY t.id ORDER BY t.number
  `).all();
  res.json(rows);
});
// Caixa: release order to kitchen (aguardando_caixa -> pendente)
app.post('/api/caixa/release/:orderId', authRequired, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.orderId);
  if (!order) return res.status(404).json({ error: 'pedido não encontrado' });
  const released = db.prepare("UPDATE order_items SET status='pendente' WHERE order_id=? AND status='aguardando_caixa'").run(req.params.orderId);
  const items = db.prepare(`
    SELECT oi.*, m.name AS menu_name, t.number AS table_number
    FROM order_items oi JOIN menu m ON m.id=oi.menu_id
    JOIN orders o ON o.id=oi.order_id JOIN tables t ON t.id=o.table_id
    WHERE oi.order_id=? AND oi.status='pendente'
  `).all(req.params.orderId);
  broadcast('new_item', { order_id: req.params.orderId, items, table_number: items[0]?.table_number });
  res.json({ ok: true, released: released.changes, items });
});
app.get('/api/kitchen', authRequired, (req, res) => {
  const rows = db.prepare(`
    SELECT oi.id, oi.qty, oi.note, oi.status, oi.created_at,
           m.name AS menu_name, m.category,
           o.id AS order_id, t.number AS table_number
    FROM order_items oi
    JOIN orders o ON o.id=oi.order_id
    JOIN tables t ON t.id=o.table_id
    JOIN menu m ON m.id=oi.menu_id
    WHERE oi.status IN ('pendente','preparando')
    ORDER BY oi.created_at ASC
  `).all();
  res.json(rows);
});
// Timer endpoint - tempo decorrido por pedido
app.get('/api/kitchen/timers', authRequired, (req, res) => {
  const rows = db.prepare("SELECT o.id AS order_id, o.created_at, t.number AS table_number, (julianday('now') - julianday(o.created_at)) * 24 * 60 AS minutes FROM orders o JOIN tables t ON t.id=o.table_id WHERE o.status='aberto'").all();
  res.json(rows);
});
// All orders endpoint for admin (real-time)
app.get('/api/orders/all', authRequired, roleRequired('admin'), (req, res) => {
  const orders = db.prepare("SELECT o.id, o.table_id, o.status, o.payment_method, o.created_at, o.closed_at, t.number AS table_number, (julianday('now') - julianday(o.created_at)) * 24 * 60 AS minutes FROM orders o JOIN tables t ON t.id=o.table_id ORDER BY o.created_at DESC LIMIT 50").all();
  const result = orders.map(o => {
    const items = db.prepare("SELECT oi.id, oi.qty, oi.note, oi.status, m.name AS menu_name, m.price, (oi.qty*m.price) AS subtotal FROM order_items oi JOIN menu m ON m.id=oi.menu_id WHERE oi.order_id=?").all(o.id);
    const total = items.reduce((s,i) => s + i.subtotal, 0);
    const commissionPct = parseFloat(db.prepare("SELECT value FROM settings WHERE key='garcom_commission'").get().value || '0');
    const commission = total * (commissionPct / 100);
    const totalWithCommission = total + commission;
    return Object.assign({}, o, { items: items, total: total, commission: commission, totalWithCommission: totalWithCommission, commissionPct: commissionPct });
  });
  res.json(result);
});
app.delete('/api/items/:id', authRequired, (req, res) => {
  const item = db.prepare('SELECT * FROM order_items WHERE id=?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'item não encontrado' });
  // restore stock
  db.prepare('UPDATE menu SET stock = stock + ?, available = 1 WHERE id = ?').run(item.qty, item.menu_id);
  db.prepare('DELETE FROM order_items WHERE id=?').run(req.params.id);
  broadcast('item_removed', { id: req.params.id });
  broadcast('menu_changed', { id: item.menu_id });
  res.json({ ok: true });
});
app.patch('/api/items/:id/status', authRequired, (req, res) => {
  const { status } = req.body;
  const allowed = ['rascunho', 'aguardando_caixa', 'pendente', 'preparando', 'pronto', 'entregue'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'status inválido' });
  db.prepare('UPDATE order_items SET status=? WHERE id=?').run(status, req.params.id);
  const item = db.prepare('SELECT oi.*, m.name AS menu_name, t.number AS table_number FROM order_items oi JOIN menu m ON m.id=oi.menu_id JOIN orders o ON o.id=oi.order_id JOIN tables t ON t.id=o.table_id WHERE oi.id=?').get(req.params.id);
  broadcast('item_status', { item, status });
  res.json({ ok: true });
});
app.get('/api/bill/:tableId', authRequired, (req, res) => {
  const order = db.prepare("SELECT * FROM orders WHERE table_id=? AND status='aberto' ORDER BY id DESC LIMIT 1").get(req.params.tableId);
  if (!order) return res.json({ items: [], total: 0, commissionPct: 0, commission: 0, totalWithCommission: 0 });
  const items = db.prepare(`
    SELECT oi.id, oi.qty, oi.note, oi.status, m.name AS menu_name, m.price, (oi.qty*m.price) AS subtotal
    FROM order_items oi JOIN menu m ON m.id=oi.menu_id
    WHERE oi.order_id=? ORDER BY oi.id
  `).all(order.id);
  const total = items.reduce((s, i) => s + i.subtotal, 0);
  const commissionPct = parseFloat(db.prepare("SELECT value FROM settings WHERE key='garcom_commission'").get()?.value || '0');
  const commission = total * (commissionPct / 100);
  const totalWithCommission = total + commission;
  res.json({ order, items, total, commissionPct, commission, totalWithCommission });
});
// Dashboard de vendas
// Reset dashboard (clear all orders/sales data)
app.post('/api/dashboard/reset', authRequired, roleRequired('admin'), (req, res) => {
  db.prepare('DELETE FROM order_items').run();
  db.prepare('DELETE FROM orders').run();
  db.prepare("UPDATE tables SET status='livre'").run();
  broadcast('dashboard_reset', {});
  res.json({ ok: true });
});

app.get('/api/dashboard', authRequired, roleRequired('admin'), (req, res) => {
  const today = req.query.date || new Date().toISOString().slice(0,10);
  const totalHoje = db.prepare("SELECT COALESCE(SUM(oi.qty*m.price),0) AS t FROM order_items oi JOIN menu m ON m.id=oi.menu_id JOIN orders o ON o.id=oi.order_id WHERE date(o.created_at)=? AND o.status IN ('aberto','fechado')").get(today).t;
  const pedidosHoje = db.prepare("SELECT COUNT(*) AS c FROM orders WHERE date(created_at)=?").get(today).c;
  const mesasAtivas = db.prepare("SELECT COUNT(*) AS c FROM tables WHERE status='ocupada'").get().c;
  const topProdutos = db.prepare("SELECT m.name, SUM(oi.qty) AS qtd, SUM(oi.qty*m.price) AS total FROM order_items oi JOIN menu m ON m.id=oi.menu_id JOIN orders o ON o.id=oi.order_id WHERE date(o.created_at)=? GROUP BY m.id ORDER BY qtd DESC LIMIT 5").all(today);
  const porCategoria = db.prepare("SELECT m.category, SUM(oi.qty*m.price) AS total FROM order_items oi JOIN menu m ON m.id=oi.menu_id JOIN orders o ON o.id=oi.order_id WHERE date(o.created_at)=? GROUP BY m.category ORDER BY total DESC").all(today);
  const ticketMedio = pedidosHoje > 0 ? totalHoje / pedidosHoje : 0;
  const estoqueBaixo = db.prepare("SELECT name, stock FROM menu WHERE stock <= 5 AND stock >= 0 AND available=1 ORDER BY stock ASC").all();
  const payMethods = db.prepare("SELECT payment_method, COUNT(*) AS c, COALESCE(SUM(oi.qty*m.price),0) AS total FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id LEFT JOIN menu m ON m.id=oi.menu_id WHERE date(o.created_at)=? AND o.status='fechado' GROUP BY payment_method").all(today);
res.json({ totalHoje, pedidosHoje, mesasAtivas, ticketMedio, topProdutos, porCategoria, estoqueBaixo, date: today, payMethods });
});
// QR Code PIX (Chave PIX / banco configurado no Admin > Config)
function getSetting(key, def) {
  const row = db.prepare('SELECT value FROM settings WHERE key=?').get(key);
  return row && row.value ? row.value : def;
}
// Limpa acentos e deixa em maiúsculas (padrão EMV)
function emvText(txt, len) {
  let t = (txt || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 .]/g, '');
  return t.substring(0, len);
}
// Campo EMV: ID + tamanho (2 dígitos) + valor
function emv(id, val) { val = String(val); return id + String(val.length).padStart(2, '0') + val; }
// CRC16-CCITT (0xFFFF), obrigatório no PIX
function crc16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
// Monta payload PIX estático (EMV) com chave PIX do banco cadastrado
function buildPixPayload({ pixKey, merchantName, city, amount, txId }) {
  const key = String(pixKey).trim();
  const name = emvText(merchantName || 'RESTAURANTE', 25) || 'RESTAURANTE';
  const c = emvText(city || 'SAO PAULO', 15) || 'SAO PAULO';
  const tid = emvText(txId, 25).replace(/ /g, '') || 'PEDIDO';
  const merchantAccount = emv('00', 'br.gov.bcb.pix') + emv('01', key);
  let p = emv('00', '01')                      // Payload Format Indicator
        + emv('26', merchantAccount)           // Merchant Account (PIX)
        + emv('52', '0000')                   // MCC
        + emv('53', '986')                    // Moeda BRL
        + emv('54', Number(amount).toFixed(2)) // Valor
        + emv('58', 'BR')                     // País
        + emv('59', name)                     // Nome recebedor
        + emv('60', c)                        // Cidade
        + emv('62', emv('05', tid));          // Referência
  p += '6304';
  return p + crc16(p);
}
app.get('/api/bill/:tableId/qrcode', authRequired, async (req, res) => {
  const data = await getBillData(req.params.tableId);
  if (!data.items.length) return res.status(400).json({ error: 'conta vazia' });
  const pixKey = getSetting('pix_key', process.env.PIX_KEY || '');
  if (!pixKey) return res.status(400).json({ error: 'Nenhuma chave PIX cadastrada. Cadastre o banco em Admin > Config.' });
  const merchantName = getSetting('pix_bank_name', process.env.MERCHANT_NAME || 'RESTAURANTE');
  const city = getSetting('pix_city', process.env.MERCHANT_CITY || 'SAO PAULO');
  const total = data.totalWithCommission.toFixed(2);
  const txId = 'MESA' + req.params.tableId + Date.now().toString(36).toUpperCase();
  const payload = buildPixPayload({ pixKey, merchantName, city, amount: total, txId });
  const qrDataUrl = await QRCode.toDataURL(payload, { margin: 1, width: 300 });
  res.json({ qrCode: qrDataUrl, payload, total, bank: merchantName });
});
async function getBillData(tableId) {
  const order = db.prepare(`
    SELECT o.* FROM orders o
    JOIN tables t ON t.id=o.table_id
    WHERE t.id=? AND o.status IN ('aberto','conta_fechada')
    ORDER BY o.created_at DESC LIMIT 1
  `).get(tableId);
  if (!order) return { order: null, items: [], total: 0, commissionPct: 0, commission: 0, totalWithCommission: 0 };
  const items = db.prepare(`
    SELECT oi.*, m.name AS menu_name, m.price
    FROM order_items oi JOIN menu m ON m.id=oi.menu_id
    WHERE oi.order_id=?
  `).all(order.id);
  let total = 0;
  items.forEach(i => { i.subtotal = i.qty * i.price; total += i.subtotal; });
  const commissionPct = parseFloat(db.prepare("SELECT value FROM settings WHERE key='garcom_commission'").get()?.value || '0');
  const commission = total * (commissionPct / 100);
  const totalWithCommission = total + commission;
  return { order, items, total, commissionPct, commission, totalWithCommission };
}
app.get('/api/dashboard/week', authRequired, roleRequired('admin'), (req, res) => {
  const rows = db.prepare("SELECT date(created_at) AS dia, COUNT(*) AS pedidos, COALESCE(SUM((SELECT SUM(oi.qty*m.price) FROM order_items oi JOIN menu m ON m.id=oi.menu_id WHERE oi.order_id=o.id)),0) AS total FROM orders o WHERE created_at >= date('now','-6 days') GROUP BY date(created_at) ORDER BY dia").all();
  res.json(rows);
});
// Caixa: fechar conta -> conta fica 'conta_fechada' (mesa continua ocupada, aguardando pagamento do garçom)
app.post('/api/bill/:tableId/close', authRequired, roleRequired('admin','garcom'), (req, res) => {
  const { payment_method } = req.body || {};
  const pm = payment_method || 'dinheiro';
  const order = db.prepare("SELECT * FROM orders WHERE table_id=? AND status='aberto' ORDER BY id DESC LIMIT 1").get(req.params.tableId);
  if (!order) return res.status(404).json({ error: 'sem conta aberta' });

  // não permitir fechar com itens ainda em andamento na cozinha
  const emAndamento = db.prepare("SELECT COUNT(*) AS c FROM order_items WHERE order_id=? AND status IN ('rascunho','aguardando_caixa','pendente','preparando')").get(order.id).c;
  if (emAndamento > 0) return res.status(400).json({ error: 'Ainda há itens aguardando liberação/cozinha nesta mesa' });

  const items = db.prepare("SELECT oi.qty, m.price FROM order_items oi JOIN menu m ON m.id=oi.menu_id WHERE oi.order_id=?").all(order.id);
  const total = items.reduce((s, i) => s + i.qty * i.price, 0);
  const commissionPct = parseFloat(db.prepare("SELECT value FROM settings WHERE key='garcom_commission'").get()?.value || '0');
  const commission = total * (commissionPct / 100);
  const totalWithCommission = total + commission;

  db.prepare("UPDATE orders SET status='conta_fechada', payment_method=?, closed_at=datetime('now','localtime') WHERE id=?").run(pm, order.id);
  // mesa continua 'ocupada' até o garçom confirmar pagamento
  const table = db.prepare('SELECT number FROM tables WHERE id=?').get(req.params.tableId);
  broadcast('bill_closed', { table_id: req.params.tableId, table_number: table?.number, total: totalWithCommission, payment_method: pm });
  res.json({ ok: true, total, commission, totalWithCommission, payment_method: pm });
});

// Garçom: confirmar pagamento (conta_fechada -> fechado) e liberar a mesa
app.post('/api/bill/:tableId/pay', authRequired, roleRequired('admin','garcom'), (req, res) => {
  const order = db.prepare("SELECT * FROM orders WHERE table_id=? AND status='conta_fechada' ORDER BY id DESC LIMIT 1").get(req.params.tableId);
  if (!order) return res.status(404).json({ error: 'conta não está aguardando pagamento' });
  db.prepare("UPDATE orders SET status='fechado' WHERE id=?").run(order.id);
  db.prepare("UPDATE tables SET status='livre' WHERE id=?").run(req.params.tableId);
  broadcast('bill_paid', { table_id: req.params.tableId });
  res.json({ ok: true });
});
// Verificar se a conta já foi paga (para auto-detecção do QR Code)
app.get('/api/bill/:tableId/status', authRequired, (req, res) => {
  const order = db.prepare("SELECT * FROM orders WHERE table_id=? AND status='conta_fechada' ORDER BY id DESC LIMIT 1").get(req.params.tableId);
  if (!order) return res.json({ pago: true }); // não tem conta aberta = já foi pago/liberado
  res.json({ pago: false, status: order.status });
});

// Mesas com conta fechada aguardando pagamento (para o garçom)
app.get('/api/bills/awaiting-payment', authRequired, (req, res) => {
  const rows = db.prepare(`
    SELECT t.id AS table_id, t.number AS table_number, o.id AS order_id, o.payment_method,
           COALESCE(SUM(oi.qty*m.price),0) AS total
    FROM tables t
    JOIN orders o ON o.table_id=t.id AND o.status='conta_fechada'
    LEFT JOIN order_items oi ON oi.order_id=o.id
    LEFT JOIN menu m ON m.id=oi.menu_id
    GROUP BY o.id ORDER BY o.closed_at DESC
  `).all();
  const pct = parseFloat(db.prepare("SELECT value FROM settings WHERE key='garcom_commission'").get()?.value || '0');
  rows.forEach(r => { r.commissionPct = pct; r.totalWithCommission = r.total * (1 + pct/100); });
  res.json(rows);
});

// SSE auth - supports token in query param for EventSource
function sseAuth(req,res,next){
  let token = req.query.token;
  if(!token){
    const auth=req.headers.authorization||'';
    const m=auth.match(/^Bearer\s+(.+)$/i);
    if(m) token=m[1];
  }
  if(!token) return res.status(401).end();
  const payload=verifyToken(token);
  if(!payload) return res.status(401).end();
  req.user=payload;
  next();
}
const clients = new Set();
app.get('/api/events', sseAuth, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  clients.add(res);
  req.on('close', () => clients.delete(res));
});
function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) c.write(msg);
}
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
// JWT simples (HS256)
const JWT_SECRET = process.env.JWT_SECRET || 'restaurante-secret-change-me';
function makeToken(payload){ const h=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'); const p=Buffer.from(JSON.stringify(payload)).toString('base64url'); const sig=crypto.createHmac('sha256',JWT_SECRET).update(h+'.'+p).digest('base64url'); return h+'.'+p+'.'+sig; }
function verifyToken(token){ try{ const [h,p,s]=token.split('.'); const expected=crypto.createHmac('sha256',JWT_SECRET).update(h+'.'+p).digest('base64url'); if(expected!==s) return null; return JSON.parse(Buffer.from(p,'base64url').toString()); }catch(e){ return null; } }
function authRequired(req,res,next){ const auth=req.headers.authorization||req.headers.Authorization||''; const m=auth.match(/^Bearer\s+(.+)$/i); if(!m) return res.status(401).json({error:'token necessário'}); const payload=verifyToken(m[1]); if(!payload) return res.status(401).json({error:'token inválido'}); req.user=payload; next(); }
function roleRequired(...roles){ return (req,res,next)=>{ if(!roles.includes(req.user.role)) return res.status(403).json({error:'sem permissão'}); next(); }; }
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Restaurante rodando em http://localhost:${PORT}`);
  console.log(`Mobile (garcom): http://localhost:${PORT}/`);
  console.log(`Cozinha (PC):    http://localhost:${PORT}/cozinha.html`);
  console.log(`Caixa (PC):      http://localhost:${PORT}/caixa.html`);
});

