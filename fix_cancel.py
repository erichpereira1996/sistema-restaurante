raw = open('public/index.html','rb').read()
if raw[:3] == b'\xef\xbb\xbf': raw = raw[3:]
text = raw.decode('utf-8').replace('\r\n','\n').replace('\r','\n')

old = """async function cancelarMesa(){
  if(!confirm('Cancelar pedido e liberar a mesa?')) return;
  try {
    await api('/api/bill/'+mesaAtual.id+'/close', {method:'POST'});
    alert('Mesa liberada!');
  } catch(e){ alert('Erro: ' + e.message); }
  goBack();
}"""

new = """async function cancelarMesa(){
  if(!confirm('Cancelar pedido e liberar a mesa? (Itens enviados à cozinha serão removidos)')) return;
  try {
    const open = await api('/api/orders/open/'+mesaAtual.id);
    if(open && open.items){
      for(const item of open.items){
        try { await api('/api/items/'+item.id, {method:'DELETE'}); } catch(e){}
      }
    }
    await api('/api/bill/'+mesaAtual.id+'/close', {method:'POST'});
    alert('Mesa liberada!');
  } catch(e){ alert('Erro: ' + e.message); }
  goBack();
}"""

assert old in text, 'old not found'
text = text.replace(old, new)
open('public/index.html','w',encoding='utf-8').write(text)
print('done')