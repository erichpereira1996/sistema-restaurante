raw = open('public/cozinha.html','rb').read()
if raw[:3] == b'\xef\xbb\xbf': raw = raw[3:]
text = raw.decode('utf-8').replace('\r\n','\n')

# Fix EventSource to include token
text = text.replace("const es=new EventSource('/api/events');", "const es=new EventSource('/api/events?token='+localStorage.getItem('token'));")

# Add timer to card head
old_head = 'let html = `<div class="head"><span>Mesa ${g.table}</span><span>#${g.order_id}</span></div>`;'
new_head = 'let html = `<div class="head"><span>Mesa ${g.table}</span><span>#${g.order_id} <span class="timer" data-order="${g.order_id}" style="font-size:12px;color:#ff9800;margin-left:6px">⏱️ 0:00</span></span></div>`;'
assert old_head in text, "head pattern not found"
text = text.replace(old_head, new_head)

# Add timer update function after setInterval(carregar, 8000);
old2 = 'setInterval(carregar, 8000);'
new2 = """setInterval(carregar, 8000);

async function updateTimers(){
  try {
    const timers = await api('/api/kitchen/timers');
    timers.forEach(t => {
      const mins = Math.floor(t.minutes);
      const secs = Math.floor((t.minutes - mins) * 60);
      const el = document.querySelector('.timer[data-order="' + t.order_id + '"]');
      if(el){
        el.textContent = '⏱️ ' + mins + ':' + (secs<10?'0':'') + secs;
        if(mins >= 15){
          el.style.color = '#f44336';
          el.style.fontWeight = 'bold';
          if(!el.dataset.alerted){
            el.dataset.alerted = '1';
            if(Notification && Notification.permission === 'granted'){
              new Notification('Pedido atrasado!', { body: 'Mesa ' + t.table_number + ' está há ' + mins + ' min na cozinha' });
            }
            if(navigator.vibrate) navigator.vibrate([300,100,300,100,300]);
            const toast = document.createElement('div');
            toast.style.cssText = 'position:fixed;top:70px;left:50%;transform:translateX(-50%);background:#f44336;color:#fff;padding:12px 20px;border-radius:8px;z-index:200;font-weight:600';
            toast.textContent = '⚠️ Mesa ' + t.table_number + ' há ' + mins + ' min na cozinha!';
            document.body.appendChild(toast);
            setTimeout(()=>toast.remove(), 6000);
          }
        } else {
          el.style.color = '#ff9800';
          el.style.fontWeight = 'normal';
          el.dataset.alerted = '';
        }
      }
    });
  } catch(e){}
}
setInterval(updateTimers, 1000);"""
assert old2 in text, "setInterval pattern not found"
text = text.replace(old2, new2, 1)

open('public/cozinha.html','w',encoding='utf-8').write(text)
print('done')