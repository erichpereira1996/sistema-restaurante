raw = open('public/admin.html','rb').read()
text = raw.decode('utf-8').replace('\r\n','\n')

# Add pedidos tab
text = text.replace(
    "<div class=\"tab\" onclick=\"switchTab('config')\">⚙️ Config</div>\n</div>",
    "<div class=\"tab\" onclick=\"switchTab('config')\">⚙️ Config</div>\n  <div class=\"tab\" onclick=\"switchTab('pedidos')\">📋 Pedidos</div>\n</div>"
)

# Add pedidos tab content before closing container
old_close = "</div>\n\n<div class=\"toast\" id=\"toast\"></div>"
new_close = """  <!-- PEDIDOS -->
  <div id="tab-pedidos" class="hidden">
    <div class="card">
      <h3>Pedidos em Tempo Real</h3>
      <div id="pedidosList" style="display:grid;gap:12px"></div>
    </div>
  </div>

</div>

<div class="toast" id="toast"></div>"""
assert old_close in text, "close not found"
text = text.replace(old_close, new_close)

# Update switchTab
text = text.replace(
    "  document.getElementById('tab-config').classList.toggle('hidden', t!=='config');\n",
    "  document.getElementById('tab-config').classList.toggle('hidden', t!=='config');\n  document.getElementById('tab-pedidos').classList.toggle('hidden', t!=='pedidos');\n"
)
text = text.replace(
    "  if(t==='config') carregarConfig();\n",
    "  if(t==='config') carregarConfig();\n  if(t==='pedidos') carregarPedidos();\n"
)

# Add pedidos functions before carregarProdutos
anchor = "carregarProdutos();\n</script>"
addition = """async function carregarPedidos(){
  const orders = await api('/api/orders/all');
  const container = document.getElementById('pedidosList');
  container.innerHTML = '';
  if(!orders.length){ container.innerHTML = '<div style="color:#999;padding:20px;text-align:center">Nenhum pedido</div>'; return; }
  orders.forEach(o => {
    const card = document.createElement('div');
    card.style.cssText = 'background:#f9f9f9;border-radius:10px;padding:14px;border-left:4px solid ' + (o.status==='aberto'?'#ff9800':o.status==='fechado'?'#4caf50':'#999');
    const mins = Math.floor(o.minutes);
    const secs = Math.floor((o.minutes - mins) * 60);
    const timerColor = mins >= 15 ? '#f44336' : mins >= 10 ? '#ff9800' : '#4caf50';
    let itemsHtml = o.items.map(i => `<div style="font-size:13px;padding:2px 0">${i.qty}x ${i.menu_name} - R$ ${i.subtotal.toFixed(2)} <span style="color:#999;font-size:11px">(${i.status})</span></div>`).join('');
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <div style="font-weight:700;font-size:16px">Mesa ${o.table_number} <span style="color:#666;font-size:13px">#${o.id}</span></div>
        <div style="font-size:12px;color:${timerColor};font-weight:600">⏱️ ${mins}:${secs<10?'0':''}${secs}</div>
      </div>
      <div style="margin-bottom:8px">${itemsHtml}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px">
        <div>
          <span style="background:${o.status==='aberto'?'#fff3e0':o.status==='fechado'?'#e8f5e9':'#eee'};color:${o.status==='aberto'?'#e65100':o.status==='fechado'?'#2e7d32':'#666'};padding:2px 8px;border-radius:10px;font-size:11px">${o.status}</span>
          ${o.status==='fechado' ? '<span style="margin-left:8px;color:#4caf50;font-weight:600">✓ Pago: R$ ' + o.totalWithCommission.toFixed(2) + '</span>' : '<span style="margin-left:8px;font-weight:600">Total: R$ ' + o.totalWithCommission.toFixed(2) + '</span>'}
        </div>
        <div style="color:#999;font-size:11px">${o.created_at}</div>
      </div>`;
    container.appendChild(card);
  });
}

// SSE for real-time orders
const esAdmin = new EventSource('/api/events?token='+localStorage.getItem('token'));
esAdmin.addEventListener('new_item', ()=>{ if(document.getElementById('tab-pedidos') && !document.getElementById('tab-pedidos').classList.contains('hidden')) carregarPedidos(); });
esAdmin.addEventListener('item_status', ()=>{ if(document.getElementById('tab-pedidos') && !document.getElementById('tab-pedidos').classList.contains('hidden')) carregarPedidos(); });
esAdmin.addEventListener('bill_closed', ()=>{ if(document.getElementById('tab-pedidos') && !document.getElementById('tab-pedidos').classList.contains('hidden')) carregarPedidos(); });
setInterval(()=>{ if(document.getElementById('tab-pedidos') && !document.getElementById('tab-pedidos').classList.contains('hidden')) carregarPedidos(); }, 5000);

carregarProdutos();
</script>"""
assert anchor in text
text = text.replace(anchor, addition)

open('public/admin.html','w',encoding='utf-8').write(text)
print('done')