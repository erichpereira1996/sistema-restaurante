raw = open('server.js','rb').read()
text = raw.decode('utf-8')

# Update close endpoint to accept payment_method
old = '''app.post('/api/bill/:tableId/close', authRequired, roleRequired('admin','garcom'), (req, res) => {
  const order = db.prepare("SELECT * FROM orders WHERE table_id=? AND status='aberto' ORDER BY id DESC LIMIT 1\").get(req.params.tableId);
  if (!order) return res.status(404).json({ error: 'sem conta aberta' });
  const items = db.prepare(\\`
    SELECT oi.qty, m.price FROM order_items oi JOIN menu m ON m.id=oi.menu_id WHERE oi.order_id=?
  \\`).all(order.id);
  const total = items.reduce((s, i) => s + i.qty * i.price, 0);
  const commissionPct = parseFloat(db.prepare(\"SELECT value FROM settings WHERE key='garcom_commission'\").get()?.value || '0');
  const commission = total * (commissionPct / 100);
  const totalWithCommission = total + commission;
  db.prepare(\"UPDATE orders SET status='fechado', closed_at=datetime('now','localtime') WHERE id=?\").run(order.id);
  db.prepare(\"UPDATE tables SET status='livre' WHERE id=?\").run(req.params.tableId);
  broadcast('bill_closed', { table_id: req.params.tableId, total: totalWithCommission });
  res.json({ ok: true, total, commission, totalWithCommission });
});'''

new = '''app.post('/api/bill/:tableId/close', authRequired, roleRequired('admin','garcom'), (req, res) => {
  const { payment_method } = req.body || {};
  const pm = payment_method || 'dinheiro';
  const order = db.prepare(\"SELECT * FROM orders WHERE table_id=? AND status='aberto' ORDER BY id DESC LIMIT 1\").get(req.params.tableId);
  if (!order) return res.status(404).json({ error: 'sem conta aberta' });
  const items = db.prepare(\\`
    SELECT oi.qty, m.price FROM order_items oi JOIN menu m ON m.id=oi.menu_id WHERE oi.order_id=?
  \\`).all(order.id);
  const total = items.reduce((s, i) => s + i.qty * i.price, 0);
  const commissionPct = parseFloat(db.prepare(\"SELECT value FROM settings WHERE key='garcom_commission'\").get()?.value || '0');
  const commission = total * (commissionPct / 100);
  const totalWithCommission = total + commission;
  db.prepare(\"UPDATE orders SET status='fechado', payment_method=?, closed_at=datetime('now','localtime') WHERE id=?\").run(pm, order.id);
  db.prepare(\"UPDATE tables SET status='livre' WHERE id=?\").run(req.params.tableId);
  broadcast('bill_closed', { table_id: req.params.tableId, total: totalWithCommission, payment_method: pm });
  res.json({ ok: true, total, commission, totalWithCommission, payment_method: pm });
});'''

assert old in text
text = text.replace(old, new)

# Update /api/orders/all to include payment_method
text = text.replace(
    "SELECT o.id, o.table_id, o.status, o.created_at, o.closed_at,\n",
    "SELECT o.id, o.table_id, o.status, o.payment_method, o.created_at, o.closed_at,\n"
)

# Update /api/bill/:tableId to include payment_method
old2 = "SELECT * FROM orders WHERE table_id=? AND status='aberto' ORDER BY id DESC LIMIT 1\").get(req.params.tableId);\\n  // payment_method available in order object"
new2 = "SELECT * FROM orders WHERE table_id=? AND status='aberto' ORDER BY id DESC LIMIT 1\").get(req.params.tableId);\\n  // payment_method available in order object"
# The payment_method column is now available

# Update dashboard endpoint to include payment_method
text = text.replace(
    "const totalHoje = db.prepare(\"SELECT COALESCE(SUM(oi.qty*m.price),0) AS t FROM order_items oi JOIN menu m ON m.id=oi.menu_id JOIN orders o ON o.id=oi.order_id WHERE date(o.created_at)=? AND o.status IN ('aberto','fechado')\").get(today).t;",
    "const totalHoje = db.prepare(\"SELECT COALESCE(SUM(oi.qty*m.price),0) AS t, COALESCE(SUM(CASE WHEN o.payment_method IS NOT NULL AND o.payment_method='dinheiro' THEN oi.qty*m.price ELSE 0 END),0) AS dinheiro, COALESCE(SUM(CASE WHEN o.payment_method IS NOT NULL AND o.payment_method='qr_code' THEN oi.qty*m.price ELSE 0 END),0) AS qrcode FROM order_items oi JOIN menu m ON m.id=oi.menu_id JOIN orders o ON o.id=oi.order_id WHERE date(o.created_at)=? AND o.status IN ('aberto','fechado')\").get(today);"
)

open('server.js','w',encoding='utf-8').write(text)
print('done')