raw = open('public/index.html','rb').read()
if raw[:3] == b'\xef\xbb\xbf': raw = raw[3:]
text = raw.decode('utf-8')

# The file has double newlines. Let's collapse them for processing
# But we need to write back preserving format. Let's just do targeted replacements.

# Replace the carregarMesas start
old_start = "async function carregarMesas(){\n\n\n\n  const mesas = await api('/api/tables');\n\n\n\n  const g = document.getElementById('mesasGrid');\n\n\n\n  g.innerHTML = '';\n\n\n\n  mesas.forEach(m => {"
new_start = "async function carregarMesas(){\n  try {\n    const mesas = await api('/api/tables');\n    const g = document.getElementById('mesasGrid');\n    g.innerHTML = '';\n    if(!mesas || mesas.error){ g.innerHTML = '<div style=\"color:#d32f2f;padding:20px;text-align:center\">Erro ao carregar mesas. Faça login novamente.</div>'; return; }\n    if(!mesas.length){ g.innerHTML = '<div style=\"color:#999;padding:20px;text-align:center\">Nenhuma mesa cadastrada. Cadastre mesas no painel Admin.</div>'; return; }\n    mesas.forEach(m => {"
assert old_start in text, 'old_start not found'
text = text.replace(old_start, new_start)

# Find the closing of carregarMesas (before selecionarMesa)
idx = text.index('async function carregarMesas')
end_idx = text.index('async function selecionarMesa')
block = text[idx:end_idx]

# The block ends with "  });\n\n\n\n}\n\n\n\n" - find the last occurrence
import re
# Find the last "}\n" before selecionarMesa
last_brace = block.rfind('}')
# The structure is: ...mesas.forEach... { ... } then } (closing function)
# Find the last two braces
second_last = block.rfind('}', 0, last_brace)
# Replace from second_last to end_idx
new_block = block[:second_last+1] + '\n  } catch(e){\n    document.getElementById("mesasGrid").innerHTML = \'<div style="color:#d32f2f;padding:20px;text-align:center">Erro de conexão. Verifique se o servidor está rodando.</div>\';\n  }\n}'
text = text[:idx] + new_block + text[end_idx:]

open('public/index.html','w',encoding='utf-8').write(text)
print('done')