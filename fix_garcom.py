raw = open('public/index.html','rb').read()
if raw[:3] == b'\xef\xbb\xbf': raw = raw[3:]
text = raw.decode('utf-8').replace('\r\n','\n').replace('\r','\n')

old = "async function api(url, opts){ const r = await fetch(url, opts); return r.json(); }"
new = "async function api(url, opts){ try { const r = await fetch(url, opts); if(!r.ok){ const e = await r.json().catch(lambda:({'error':'erro'})); throw new Error(e.get('error','HTTP '+str(r.status))); } return r.json(); } catch(e){ console.error('API error:', e); throw e; } }"
# Python can't have lambda in string easily, use different approach
new = "async function api(url, opts){ try { const r = await fetch(url, opts); if(!r.ok){ let e = {}; try { e = await r.json(); } catch(x){} throw new Error(e.error || 'HTTP ' + r.status); } return r.json(); } catch(e){ console.error('API error:', e); throw e; } }"
assert old in text
text = text.replace(old, new)

old2 = """async function carregarMesas(){
  const mesas = await api('/api/tables');
  const g = document.getElementById('mesasGrid');
  g.innerHTML = '';
  mesas.forEach(m => {"""
new2 = """async function carregarMesas(){
  const g = document.getElementById('mesasGrid');
  g.innerHTML = '<div style="color:#999;padding:20px;text-align:center">Carregando mesas...</div>';
  try {
    const mesas = await api('/api/tables');
    g.innerHTML = '';
    if(!Array.isArray(mesas)){ g.innerHTML = '<div style="color:#d32f2f;padding:20px;text-align:center">Erro: ' + (mesas.error||'resposta inválida') + '</div>'; return; }
    if(!mesas.length){ g.innerHTML = '<div style="color:#999;padding:20px;text-align:center">Nenhuma mesa cadastrada. Cadastre no painel Admin.</div>'; return; }
    mesas.forEach(m => {"""
assert old2 in text
text = text.replace(old2, new2)

# Find carregarMesas function and close try
idx = text.index('async function carregarMesas')
end_idx = text.index('async function selecionarMesa')
block = text[idx:end_idx]
last = block.rfind('  });\n')
block_fixed = block[:last+6] + '  } catch(e){\n    g.innerHTML = \'<div style="color:#d32f2f;padding:20px;text-align:center">Erro: \' + e.message + \'. Faça login novamente.</div>\';\n  }\n}'
text = text[:idx] + block_fixed + text[end_idx:]

# Add logout button to header
text = text.replace(
    '<a href="/admin.html" style="position:absolute;right:12px;top:14px;color:#fff;font-size:13px;text-decoration:none;opacity:.9">⚙ Admin</a>',
    '<a href="/admin.html" style="position:absolute;right:70px;top:14px;color:#fff;font-size:13px;text-decoration:none;opacity:.9">⚙ Admin</a>\n  <button onclick="logout()" style="position:absolute;right:12px;top:14px;background:rgba(255,255,255,.2);border:none;color:#fff;font-size:12px;padding:4px 8px;border-radius:6px;cursor:pointer">Sair</button>'
)

# Add logout function before goBack
text = text.replace(
    'function goBack(){',
    'function logout(){ localStorage.clear(); location.href="/login.html"; }\nfunction goBack(){'
)

open('public/index.html','w',encoding='utf-8').write(text)
print('done')