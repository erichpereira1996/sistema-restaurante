raw = open('server.js','rb').read()
text = raw.decode('utf-8')
# Normalize all \r to \n, then collapse multiple \n
import re
text = text.replace('\r','\n')
# Collapse 3+ newlines to single
text = re.sub(r'\n{3,}', '\n', text)

old = "app.get('/api/dashboard', authRequired, roleRequired('admin'), (req, res) => {\n  const today = new Date().toISOString().slice(0,10);"
new = "app.get('/api/dashboard', authRequired, roleRequired('admin'), (req, res) => {\n  const today = req.query.date || new Date().toISOString().slice(0,10);"
assert old in text, 'old1 not found'
text = text.replace(old, new)

old2 = "app.get('/api/dashboard', authRequired, roleRequired('admin'), (req, res) => {"
new2 = """# Reset dashboard (clear all orders/sales data)
app.post('/api/dashboard/reset', authRequired, roleRequired('admin'), (req, res) => {
  db.prepare('DELETE FROM order_items').run();
  db.prepare('DELETE FROM orders').run();
  db.prepare("UPDATE tables SET status='livre'").run();
  broadcast('dashboard_reset', {});
  res.json({ ok: true });
});

app.get('/api/dashboard', authRequired, roleRequired('admin'), (req, res) => {"""
assert old2 in text, 'old2 not found'
text = text.replace(old2, new2, 1)

old3 = "res.json({ totalHoje, pedidosHoje, mesasAtivas, ticketMedio, topProdutos, porCategoria, estoqueBaixo, date: today });"
new3 = "const payMethods = db.prepare(\"SELECT payment_method, COUNT(*) AS c, COALESCE(SUM(oi.qty*m.price),0) AS total FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id LEFT JOIN menu m ON m.id=oi.menu_id WHERE date(o.created_at)=? AND o.status='fechado' GROUP BY payment_method\").all(today);\nres.json({ totalHoje, pedidosHoje, mesasAtivas, ticketMedio, topProdutos, porCategoria, estoqueBaixo, date: today, payMethods });"
assert old3 in text, 'old3 not found'
text = text.replace(old3, new3)

open('server.js','w',encoding='utf-8').write(text)
print('done')