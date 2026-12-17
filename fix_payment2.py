raw = open('server.js','rb').read()
text = raw.decode('utf-8')

old_start = "app.post('/api/bill/:tableId/close', authRequired, roleRequired('admin','garcom'), (req, res) => {"
idx = text.index(old_start)
end = text.index('});', idx) + 3
old_block = text[idx:end]

new_block = """app.post('/api/bill/:tableId/close', authRequired, roleRequired('admin','garcom'), (req, res) => {
  const { payment_method } = req.body || {};
  const pm = payment_method || 'dinheiro';
  const order = db.prepare("SELECT * FROM orders WHERE table_id=? AND status='aberto' ORDER BY id DESC LIMIT 1").get(req.params.tableId);
  if (!order) return res.status(404).json({ error: 'sem conta aberta' });
  const items = db.prepare(`
    SELECT oi.qty, m.price FROM order_items oi JOIN menu m ON m.id=oi.menu_id WHERE oi.order_id=?
  `).all(order.id);
  const total = items.reduce((s, i) => s + i.qty * i.price, 0);
  const commissionPct = parseFloat(db.prepare("SELECT value FROM settings WHERE key='garcom_commission'").get().value || '0');
  const commission = total * (commissionPct / 100);
  const totalWithCommission = total + commission;
  db.prepare("UPDATE orders SET status='fechado', payment_method=?, closed_at=datetime('now','localtime') WHERE id=?").run(pm, order.id);
  db.prepare("UPDATE tables SET status='livre' WHERE id=?").run(req.params.tableId);
  broadcast('bill_closed', { table_id: req.params.tableId, total: totalWithCommission, payment_method: pm });
  res.json({ ok: true, total, commission, totalWithCommission, payment_method: pm });
});"""

text = text.replace(old_block, new_block)

# Update /api/orders/all to include payment_method
text = text.replace(
    "SELECT o.id, o.table_id, o.status, o.created_at, o.closed_at,",
    "SELECT o.id, o.table_id, o.status, o.payment_method, o.created_at, o.closed_at,"
)

open('server.js','w',encoding='utf-8').write(text)
print('done')