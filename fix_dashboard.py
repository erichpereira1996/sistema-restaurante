raw = open('server.js','rb').read()
text = raw.decode('utf-8')

old = "app.get('/api/dashboard', authRequired, roleRequired('admin'), (req, res) => {\n  const today = new Date().toISOString().slice(0,10);"
new = "app.get('/api/dashboard', authRequired, roleRequired('admin'), (req, res) => {\n  const today = req.query.date || new Date().toISOString().slice(0,10);"
assert old in text, 'old1 not found'
text = text.replace(old, new)

old2 = 'app.get(\'/api/dashboard/week\', authRequired, roleRequired(\'admin\'), (req, res) => {\n  const rows = db.prepare("SELECT date(created_at) AS dia, COUNT(*) AS pedidos, COALESCE(SUM((SELECT SUM(oi.qty*m.price) FROM order_items oi JOIN menu m ON m.id=oi.menu_id WHERE oi.order_id=o.id)),0) AS total FROM orders o WHERE created_at >= date(\'now\',\'-6 days\') GROUP BY date(created_at) ORDER BY dia").all();'
new2 = "app.get('/api/dashboard/week', authRequired, roleRequired('admin'), (req, res) => {\n  const endDate = req.query.date || new Date().toISOString().slice(0,10);\n  const rows = db.prepare(\"SELECT date(created_at) AS dia, COUNT(*) AS pedidos, COALESCE(SUM((SELECT SUM(oi.qty*m.price) FROM order_items oi JOIN menu m ON m.id=oi.menu_id WHERE oi.order_id=o.id)),0) AS total FROM orders o WHERE date(created_at) <= ? AND created_at >= date(?, '-6 days') GROUP BY date(created_at) ORDER BY dia\").all(endDate, endDate);"
assert old2 in text, 'old2 not found'
text = text.replace(old2, new2)

old3 = "app.get('/api/dashboard', authRequired, roleRequired('admin'), (req, res) => {"
new3 = """// Reset dashboard (clear all orders/sales data)
app.post('/api/dashboard/reset', authRequired, roleRequired('admin'), (req, res) => {
  db.prepare('DELETE FROM order_items').run();
  db.prepare('DELETE FROM orders').run();
  db.prepare("UPDATE tables SET status='livre'").run();
  broadcast('dashboard_reset', {});
  res.json({ ok: true });
});

app.get('/api/dashboard', authRequired, roleRequired('admin'), (req, res) => {"""
assert old3 in text, 'old3 not found'
text = text.replace(old3, new3, 1)

open('server.js','w',encoding='utf-8').write(text)
print('done')