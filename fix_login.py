raw = open('public/login.html','rb').read()
if raw[:3] == b'\xef\xbb\xbf': raw = raw[3:]
text = raw.decode('utf-8').replace('\r\n','\n')

old = """  try {
    const r = await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});"""
new = """  if (location.protocol === 'file:') {
    err.textContent = 'Abra via http://localhost:3000/login.html (não abra o arquivo direto)';
    err.style.display='block';
    return;
  }
  try {
    const r = await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});"""
assert old in text
text = text.replace(old, new)

old2 = "  } catch(e){ err.textContent='Erro de conexão'; err.style.display='block'; }"
new2 = "  } catch(e){ err.textContent='Erro de conexão. Verifique se o servidor está rodando (npm start) e acesse via http://localhost:3000/login.html'; err.style.display='block'; }"
assert old2 in text
text = text.replace(old2, new2)

open('public/login.html','w',encoding='utf-8').write(text)
print('done')