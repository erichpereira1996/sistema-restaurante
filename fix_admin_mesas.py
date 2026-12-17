raw = open('public/admin.html','rb').read()
if raw[:3] == b'\xef\xbb\xbf': raw = raw[3:]
text = raw.decode('utf-8').replace('\r\n','\n').replace('\r','\n')

old = """async function carregarMesas(){
  const mesas = await api('/api/tables');
  const g = document.getElementById('mesasGrid');
  g.innerHTML = '';
  mesas.forEach(m=>{
    const d = document.createElement('div');
    d.className = 'mesa-card';
    d.innerHTML = `<div class="num">Mesa ${m.number}</div><div class="st">${m.status}</div>
      <button class="btn btn-danger btn-sm" style="margin-top:8px" onclick="excluirMesa(${m.id})">Excluir</button>`;
    g.appendChild(d);
  });
}"""

new = """async function carregarMesas(){
  const mesas = await api('/api/tables');
  const g = document.getElementById('mesasGrid');
  g.innerHTML = '';
  mesas.forEach(m=>{
    const d = document.createElement('div');
    d.className = 'mesa-card';
    d.style.cursor = m.status === 'ocupada' ? 'pointer' : 'default';
    let btns = '';
    if(m.status === 'ocupada'){
      btns += '<button class="btn btn-primary btn-sm" style="margin-top:8px;margin-right:4px" onclick="event.stopPropagation();verContaMesa('+m.id+','+m.number+')">Ver conta</button>';
    }
    btns += '<button class="btn btn-danger btn-sm" style="margin-top:8px" onclick="event.stopPropagation();excluirMesa('+m.id+')">Excluir</button>';
    d.innerHTML = '<div class="num">Mesa ' + m.number + '</div><div class="st">' + m.status + '</div>' + btns;
    if(m.status === 'ocupada') d.onclick = function(){ verContaMesa(m.id, m.number); };
    g.appendChild(d);
  });
}

async function verContaMesa(tableId, tableNum){
  const data = await api('/api/bill/'+tableId);
  const modal = document.getElementById('modalConta') || createModalConta();
  const content = document.getElementById('modalContaContent');
  if(!data.items || !data.items.length){
    content.innerHTML = '<div style="text-align:center;color:#999;padding:20px">Sem itens nesta mesa</div>';
  } else {
    let html = '<h3 style="margin-bottom:12px">Mesa ' + tableNum + '</h3>';
    html += '<table style="width:100%;border-collapse:collapse;margin-bottom:12px"><thead><tr><th style="text-align:left;padding:6px;border-bottom:1px solid #ddd">Item</th><th style="padding:6px;border-bottom:1px solid #ddd">Qtd</th><th style="padding:6px;border-bottom:1px solid #ddd">Unit.</th><th style="padding:6px;border-bottom:1px solid #ddd">Subtotal</th></tr></thead><tbody>';
    data.items.forEach(function(i){
      html += '<tr><td style="padding:6px;border-bottom:1px solid #eee">' + i.menu_name + (i.note?' <small>('+i.note+')</small>':'') + '</td><td style="padding:6px;border-bottom:1px solid #eee;text-align:center">' + i.qty + '</td><td style="padding:6px;border-bottom:1px solid #eee;text-align:right">R$ ' + i.price.toFixed(2) + '</td><td style="padding:6px;border-bottom:1px solid #eee;text-align:right">R$ ' + i.subtotal.toFixed(2) + '</td></tr>';
    });
    html += '</tbody></table>';
    html += '<div style="font-size:18px;font-weight:700;text-align:right;margin-bottom:4px">Subtotal: R$ ' + data.total.toFixed(2) + '</div>';
    html += '<div style="font-size:14px;color:#666;text-align:right;margin-bottom:4px">Comissao (' + data.commissionPct + '%): R$ ' + data.commission.toFixed(2) + '</div>';
    html += '<div style="font-size:20px;font-weight:700;text-align:right;color:#4527a0;margin-bottom:16px">Total: R$ ' + data.totalWithCommission.toFixed(2) + '</div>';
    html += '<div style="display:flex;gap:8px"><button class="btn btn-primary" onclick="fecharContaAdmin(' + tableId + ')" style="flex:1">Fechar conta</button><button class="btn btn-secondary" onclick="fecharModalConta()" style="flex:1">Fechar</button></div>';
    content.innerHTML = html;
  }
  modal.style.display = 'flex';
}

function createModalConta(){
  const modal = document.createElement('div');
  modal.id = 'modalConta';
  modal.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.5);display:none;align-items:center;justify-content:center;z-index:300';
  const inner = document.createElement('div');
  inner.style.cssText = 'background:#fff;border-radius:12px;padding:20px;max-width:500px;width:90%;max-height:80vh;overflow:auto';
  inner.id = 'modalContaContent';
  modal.appendChild(inner);
  modal.onclick = function(e){ if(e.target === modal) fecharModalConta(); };
  document.body.appendChild(modal);
  return modal;
}

function fecharModalConta(){
  const modal = document.getElementById('modalConta');
  if(modal) modal.style.display = 'none';
}

async function fecharContaAdmin(tableId){
  if(!confirm('Fechar a conta desta mesa?')) return;
  await api('/api/bill/'+tableId+'/close',{method:'POST'});
  fecharModalConta();
  carregarMesas();
  toast('Conta fechada! Mesa liberada.');
}'''

assert old in text, 'old not found'
text = text.replace(old, new)

open('public/admin.html','w',encoding='utf-8').write(text)
print('done')