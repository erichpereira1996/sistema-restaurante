raw = open('public/index.html','rb').read()
if raw[:3] == b'\xef\xbb\xbf': raw = raw[3:]
text = raw.decode('utf-8').replace('\r\n','\n').replace('\r','\n')

old = """async function carregarMesas(){
  const mesas = await api('/api/tables');
  const g = document.getElementById('mesasGrid');
  g.innerHTML = '';
  mesas.forEach(m => {"""
new = """async function carregarMesas(){
  try {
    const mesas = await api('/api/tables');
    const g = document.getElementById('mesasGrid');
    g.innerHTML = '';
    if(!mesas || mesas.error){ g.innerHTML = '<div style="color:#d32f2f;padding:20px;text-align:center">Erro ao carregar mesas. Faça login novamente.</div>'; return; }
    if(!mesas.length){ g.innerHTML = '<div style="color:#999;padding:20px;text-align:center">Nenhuma mesa cadastrada. Cadastre mesas no painel Admin.</div>'; return; }
    mesas.forEach(m => {"""
assert old in text, 'old not found'
text = text.replace(old, new)

# Find the carregarMesas function and add catch
idx = text.index('async function carregarMesas')
end_idx = text.index('async function selecionarMesa')
block = text[idx:end_idx]
# Find last "  });\n}" in block
last_close = block.rfind('  });\n}')
block_fixed = block[:last_close] + '  });\n  } catch(e){\n    document.getElementById("mesasGrid").innerHTML = \'<div style="color:#d32f2f;padding:20px;text-align:center">Erro de conexão. Verifique se o servidor está rodando.</div>\';\n  }\n}'
text = text[:idx] + block_fixed + text[end_idx:]

open('public/index.html','w',encoding='utf-8').write(text)
print('done')