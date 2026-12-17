
// Debug console override
(function(){
  var debugEl = document.getElementById('debug');
  var originalLog = console.log;
  var originalError = console.error;
  console.log = function(){ debugEl.style.display='block'; debugEl.textContent += '[LOG] '+Array.from(arguments).join(' ')+'\n'; originalLog.apply(console,arguments); };
  console.error = function(){ debugEl.style.display='block'; debugEl.textContent += '[ERROR] '+Array.from(arguments).join(' ')+'\n'; originalError.apply(console,arguments); };
  window.onerror = function(msg,url,line,col,err){ debugEl.style.display='block'; debugEl.textContent += '[ONERROR] '+msg+' at '+line+':'+col+'\n'; return false; };
})();
async function api(url,opts){opts=opts||{};opts.headers=Object.assign({},opts.headers||{},{'Authorization':'Bearer '+localStorage.getItem('token')});const r=await fetch(url,opts);if(r.status===401){localStorage.clear();location.href='/login.html';return;}return r.json();}
function toast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2500);}

function switchTab(t){
  document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
  event.target.classList.add('active');
  document.getElementById('tab-produtos').classList.toggle('hidden', t!=='produtos');
  document.getElementById('tab-mesas').classList.toggle('hidden', t!=='mesas');
  document.getElementById('tab-users').classList.toggle('hidden', t!=='users');
  document.getElementById('tab-config').classList.toggle('hidden', t!=='config');
  document.getElementById('tab-pedidos').classList.toggle('hidden', t!=='pedidos');
  if(t==='produtos') carregarProdutos();
  if(t==='mesas') carregarMesas();
  if(t==='users') carregarUsers();
  if(t==='config') carregarConfig();
  if(t==='pedidos') carregarPedidos();
}

// PRODUTOS
async function carregarProdutos(){
  const items = await api('/api/menu?all=1');
  const tbody = document.querySelector('#prodTable tbody');
  tbody.innerHTML = '';
  items.forEach(p=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input value="${p.name}" data-field="name" data-id="${p.id}" style="border:1px solid #ddd;border-radius:6px;padding:4px 6px;width:100%"></td>
      <td><input value="${p.category}" data-field="category" data-id="${p.id}" style="border:1px solid #ddd;border-radius:6px;padding:4px 6px;width:100%"></td>
      <td><input type="number" step="0.01" value="${p.price}" data-field="price" data-id="${p.id}" style="border:1px solid #ddd;border-radius:6px;padding:4px 6px;width:80px"></td>
      <td><input type="number" value="${p.stock}" data-field="stock" data-id="${p.id}" style="border:1px solid #ddd;border-radius:6px;padding:4px 6px;width:70px"></td>
      <td><span class="badge ${p.available?'on':'off'}">${p.available?'Ativo':'Inativo'}</span></td>
      <td style="display:flex;gap:6px">
        <button class="btn btn-primary btn-sm" onclick="salvarProduto(${p.id})">Salvar</button>
        <button class="btn ${p.available?'btn-secondary':'btn-primary'} btn-sm" onclick="toggleDisp(${p.id},${p.available})">${p.available?'Desativar':'Ativar'}</button>
        <button class="btn btn-danger btn-sm" onclick="excluirProduto(${p.id})">Excluir</button>
      </td>`;
    tbody.appendChild(tr);
  });
}
async function addProduto(){
  const name = document.getElementById('pNome').value.trim();
  const category = document.getElementById('pCat').value.trim();
  const price = parseFloat(document.getElementById('pPreco').value);
  const stock = parseInt(document.getElementById('pStock').value)||0;
  const available = document.getElementById('pDisp').value === '1';
  if(!name||!category||isNaN(price)){ toast('Preencha nome, categoria e preço'); return; }
  await api('/api/menu',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,category,price,available,stock})});
  document.getElementById('pNome').value='';
  document.getElementById('pCat').value='';
  document.getElementById('pPreco').value='';
  document.getElementById('pStock').value='';
  toast('Produto adicionado!');
  carregarProdutos();
}
async function salvarProduto(id){
  const row = document.querySelector(`input[data-id="${id}"][data-field="name"]`).closest('tr');
  const name = row.querySelector('input[data-field="name"]').value.trim();
  const category = row.querySelector('input[data-field="category"]').value.trim();
  const price = parseFloat(row.querySelector('input[data-field="price"]').value);
  const stock = parseInt(row.querySelector('input[data-field="stock"]').value)||0;
  await api('/api/menu/'+id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,category,price,stock})});
  toast('Produto salvo!');
  carregarProdutos();
}
async function toggleDisp(id,cur){
  await api('/api/menu/'+id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({available:!cur})});
  toast(cur?'Produto desativado':'Produto ativado');
  carregarProdutos();
}
async function excluirProduto(id){
  if(!confirm('Excluir este produto?')) return;
  const r = await api('/api/menu/'+id,{method:'DELETE'});
  if(r.error){ toast(r.error); return; }
  toast(r.soft?'Produto desativado (já usado em pedidos)':'Produto excluído');
  carregarProdutos();
}

// MESAS
async function carregarMesas(){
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
    html += '<div style="margin-bottom:12px"><label style="font-weight:600;margin-right:8px">Forma de pagamento:</label>';
    html += '<select id="payMethod" style="padding:8px;border:1px solid #ddd;border-radius:8px;font-size:14px">';
    html += '<option value="dinheiro">Dinheiro</option>';
    html += '<option value="maquina">Maquina (cartao)</option>';
    html += '<option value="qr_code">QR Code (PIX)</option>';
    html += '</select></div>';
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
  const pm = document.getElementById('payMethod').value;
  if(!confirm('Fechar a conta desta mesa? (Pagamento: ' + pm + ')')) return;
  await api('/api/bill/'+tableId+'/close',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({payment_method:pm})});
  fecharModalConta();
  carregarMesas();
  toast('Conta fechada! Aguardando garçom confirmar pagamento.');
}
async function addMesa(){
  const num = parseInt(document.getElementById('mNum').value);
  if(isNaN(num)){ toast('Informe o número da mesa'); return; }
  const r = await api('/api/tables',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({number:num})});
  if(r.error){ toast(r.error); return; }
  document.getElementById('mNum').value='';
  toast('Mesa adicionada!');
  carregarMesas();
}
async function excluirMesa(id){
  if(!confirm('Excluir esta mesa?')) return;
  const r = await api('/api/tables/'+id,{method:'DELETE'});
  if(r.error){ toast(r.error); return; }
  toast('Mesa excluída');
  carregarMesas();
}

// USUÁRIOS
async function carregarUsers(){
  const users = await api('/api/users');
  const tbody = document.querySelector('#usersTable tbody');
  tbody.innerHTML = '';
  users.forEach(u=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${u.username}</td><td>${u.name||''}</td><td>${u.role}</td><td>${u.id===1?'':'<button class="btn btn-danger btn-sm" onclick="excluirUser('+u.id+')">Excluir</button>'}</td>`;
    tbody.appendChild(tr);
  });
}
async function addUser(){
  const username = document.getElementById('uNome').value.trim();
  const name = document.getElementById('uReal').value.trim();
  const password = document.getElementById('uPass').value;
  const role = document.getElementById('uRole').value;
  if(!username||!password){ toast('Preencha usuário e senha'); return; }
  await api('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password,role,name})});
  document.getElementById('uNome').value='';
  document.getElementById('uReal').value='';
  document.getElementById('uPass').value='';
  toast('Usuário criado!');
  carregarUsers();
}
async function excluirUser(id){
  if(!confirm('Excluir este usuário?')) return;
  await api('/api/users/'+id,{method:'DELETE'});
  toast('Usuário excluído');
  carregarUsers();
}

// CONFIG
async function carregarConfig(){
  const p = await api('/api/settings');
  document.getElementById('comissaoSel').value = s.garcom_commission || '0';
  document.getElementById('comissaoInfo').textContent = 'Comissão atual: ' + (s.garcom_commission || '0') + '%';
  document.getElementById('pixKey').value = p.pix_key || '';
  document.getElementById('pixBank').value = p.pix_bank_name || '';
  document.getElementById('pixCity').value = p.pix_city || '';
  if(p.pix_key) document.getElementById('pixInfo').textContent = 'PIX configurado: ' + p.pix_bank_name + ' • ' + p.pix_key.substring(0,20) + '...';
}
async function salvarComissao(){
  const val = document.getElementById('comissaoSel').value;
  await api('/api/settings/garcom_commission',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({value:val})});
  toast('Comissão salva: ' + val + '%');
  carregarConfig();
}
async function salvarPixConfig(){
  const pixKey = document.getElementById('pixKey').value.trim();
  const pixBank = document.getElementById('pixBank').value.trim();
  const pixCity = document.getElementById('pixCity').value.trim();
  if(!pixKey){ toast('Informe a chave PIX'); return; }
  await api('/api/settings/pix_key',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({value:pixKey})});
  await api('/api/settings/pix_bank_name',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({value:pixBank})});
  await api('/api/settings/pix_city',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({value:pixCity})});
  toast('Configuração PIX salva!');
  carregarConfig();
}

async function carregarPedidos(){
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
          ${o.status==='fechado' ? '<span style="margin-left:8px;color:#4caf50;font-weight:600">✓ Pago (' + (o.payment_method||'dinheiro') + '): R$ ' + o.totalWithCommission.toFixed(2) + '</span>' : '<span style="margin-left:8px;font-weight:600">Total: R$ ' + o.totalWithCommission.toFixed(2) + '</span>'}
        </div>
        <div style="color:#999;font-size:11px">${o.created_at}</div>
      </div>`;
    container.appendChild(card);
  });
}

// ===== CAIXA =====
async function carregarCaixa(){
  // pedidos aguardando liberação para cozinha
  const pend = await api('/api/caixa/pending');
  const el = document.getElementById('caixaPending');
  el.innerHTML = '';
  if(!pend.length){ el.innerHTML = '<div style="color:#999;font-size:13px;margin-bottom:12px">Nenhum pedido aguardando liberação</div>'; }
  pend.forEach(m=>{
    const d = document.createElement('div');
    d.style.cssText = 'background:#fff8e1;border:1px solid #ffc107;border-radius:8px;padding:10px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:10px';
    d.innerHTML = '<div><b>Mesa ' + m.table_number + '</b> <span style="font-size:12px;color:#666">' + m.item_count + ' itens • R$ ' + m.total.toFixed(2) + '</span></div><button class="btn btn-sm" style="background:#ff9800;color:#fff" onclick="liberarCozinhaAdmin(' + m.order_id + ')">→ Enviar p/ cozinha</button>';
    el.appendChild(d);
  });
  // mesas para fechar conta
  const mesas = await api('/api/tables');
  const cm = document.getElementById('caixaMesas');
  cm.innerHTML = '';
  const ocupadas = mesas.filter(m=>m.status==='ocupada');
  if(!ocupadas.length){ cm.innerHTML = '<div style="color:#999;font-size:13px">Nenhuma mesa ocupada</div>'; }
  ocupadas.forEach(m=>{
    const d = document.createElement('div');
    d.style.cssText = 'background:#f5f5f5;border-radius:8px;padding:10px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:10px';
    d.innerHTML = '<div style="font-weight:600">Mesa ' + m.number + '</div><button class="btn btn-primary btn-sm" onclick="verContaMesa(' + m.id + ',' + m.number + ')">Ver conta / Fechar</button>';
    cm.appendChild(d);
  });
}
async function liberarCozinhaAdmin(orderId){
  if(!confirm('Liberar pedido para a cozinha?')) return;
  await api('/api/caixa/release/'+orderId,{method:'POST'});
  toast('Pedido liberado para a cozinha!');
  carregarCaixa();
}

// ===== COZINHA =====
async function carregarCozinha(){
  const items = await api('/api/kitchen');
  const grid = document.getElementById('cozinhaGrid');
  const empty = document.getElementById('cozinhaEmpty');
  grid.innerHTML = '';
  if(!items.length){ empty.style.display='block'; return; }
  empty.style.display='none';
  const groups = {};
  items.forEach(it=>{
    if(!groups[it.order_id]) groups[it.order_id]={order_id:it.order_id,table:it.table_number,items:[]};
    groups[it.order_id].items.push(it);
  });
  Object.values(groups).forEach(g=>{
    const card = document.createElement('div');
    card.style.cssText = 'background:#37474f;border-radius:12px;padding:14px;border-left:6px solid ' + (g.items.some(i=>i.status==='preparando')?'#2196f3':'#ff9800');
    let html = '<div style="display:flex;justify-content:space-between;margin-bottom:8px;font-weight:700;font-size:16px"><span style="color:#ff9800">Mesa ' + g.table + '</span><span>#' + g.order_id + '</span></div>';
    g.items.forEach(it=>{
      html += '<div style="padding:6px 0;border-bottom:1px solid #455a64;font-size:15px">' + it.qty + 'x ' + it.menu_name + (it.note?' <span style="font-size:12px;color:#b0bec5;font-style:italic">(' + it.note + ')</span>':'') + '</div>';
    });
    const ids = g.items.map(i=>i.id).join(',');
    html += '<div style="display:flex;gap:8px;margin-top:10px">';
    html += '<button style="flex:1;padding:8px;border:none;border-radius:8px;cursor:pointer;font-weight:600;background:#2196f3;color:#fff" onclick="cozinhaSetStatus(\'' + ids + '\',\'preparando\')">Preparar</button>';
    html += '<button style="flex:1;padding:8px;border:none;border-radius:8px;cursor:pointer;font-weight:600;background:#4caf50;color:#fff" onclick="cozinhaSetStatus(\'' + ids + '\',\'pronto\')">Pronto</button>';
    html += '</div>';
    card.innerHTML = html;
    grid.appendChild(card);
  });
}
async function cozinhaSetStatus(ids,status){
  for(const id of ids.split(',')){
    await api('/api/items/'+id+'/status',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});
  }
  toast(status==='pronto' ? 'Pedido pronto! Garçom avisado.' : 'Pedido em preparo.');
  carregarCozinha();
}

// SSE for real-time orders (wrapped in try/catch to avoid breaking the page)
try {
  const esAdmin = new EventSource('/api/events?token='+localStorage.getItem('token'));
  esAdmin.addEventListener('new_item', ()=>{ if(document.getElementById('tab-pedidos') && !document.getElementById('tab-pedidos').classList.contains('hidden')) carregarPedidos(); });
  esAdmin.addEventListener('item_status', ()=>{ if(document.getElementById('tab-pedidos') && !document.getElementById('tab-pedidos').classList.contains('hidden')) carregarPedidos(); });
  esAdmin.addEventListener('bill_closed', ()=>{ if(document.getElementById('tab-pedidos') && !document.getElementById('tab-pedidos').classList.contains('hidden')) carregarPedidos(); });
  setInterval(()=>{ if(document.getElementById('tab-pedidos') && !document.getElementById('tab-pedidos').classList.contains('hidden')) carregarPedidos(); }, 5000);
} catch(e) { console.log('SSE error:', e); }

function logout(){ localStorage.clear(); location.href="/login.html"; }

// Global error handler for debugging
window.onerror = function(msg, url, line, col, error) {
  console.log('ERROR:', msg, 'at', line, col, error);
  return false;
};

// Switch tab helper - also load real-time tabs when opened
function switchTab(el,name){
  const tabEl = el.closest ? el.closest('.tab') : el;
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  tabEl.classList.add('active');
  document.querySelectorAll('[id^="tab-"]').forEach(d=>d.classList.add('hidden'));
  const tab=document.getElementById('tab-'+name);
  if(tab) tab.classList.remove('hidden');
  if(name==='pedidos') carregarPedidos();
  if(name==='caixa') carregarCaixa();
  if(name==='cozinha') carregarCozinha();
}

carregarProdutos();
