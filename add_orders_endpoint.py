raw = open('server.js','rb').read()
text = raw.decode('utf-8')

# Find the kitchen/timers endpoint
import re
idx = text.index("app.get('/api/kitchen/timers'")
end = text.index("});", idx) + 3
anchor = text[idx:end]

new_endpoint = anchor + '''

// All orders endpoint for admin (real-time)
app.get('/api/orders/all', authRequired, roleRequired('admin'), (req, res) => {
  const orders = db.prepare("SELECT o.id, o.table_id, o.status, o.created_at, o.closed_at, t.number AS table_number, (julianday('now') - julianday(o.created_at)) * 24 * 60 AS minutes FROM orders o JOIN tables t ON t.id=o.table_id ORDER BY o.created_at DESC LIMIT 50").all();
  const result = orders.map(o => {
    const items = db.prepare("SELECT oi.id, oi.qty, oi.note, oi.status, m.name AS menu_name, m.price, (oi.qty*m.price) AS subtotal FROM order_items oi JOIN menu m ON m.id=oi.menu_id WHERE oi.order_id=?").all(o.id);
    const total = items.reduce((s,i) => s + i.subtotal, 0);
    const commissionPct = parseFloat(db.prepare("SELECT value FROM settings WHERE key='garcom_commission'").get().value || '0');
    const commission = total * (commissionPct / 100);
    const totalWithCommission = total + commission;
    return Object.assign({}, o, { items: items, total: total, commission: commission, totalWithCommission: totalWithCommission, commissionPct: commissionPct });
  });
  res.json(result);
});'''

text = text.replace(anchor, new_endpoint, 1)
open('server.js','w',encoding='utf-8').write(text)
print('done')