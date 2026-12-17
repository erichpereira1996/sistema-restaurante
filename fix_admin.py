raw = open('public/admin.html','rb').read()
text = raw.decode('utf-8').replace('\r\n','\n')

# Add config tab
text = text.replace(
    "<div class=\"tab\" onclick=\"switchTab('users')\">👥 Usuários</div>\n</div>",
    "<div class=\"tab\" onclick=\"switchTab('users')\">👥 Usuários</div>\n  <div class=\"tab\" onclick=\"switchTab('config')\">⚙️ Config</div>\n</div>"
)

old_close = "</div>\n\n<div class=\"toast\" id=\"toast\"></div>"
new_close = """  <!-- CONFIG -->
  <div id="tab-config" class="hidden">
    <div class="card">
      <h3>Configurações do Sistema</h3>
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:16px">
        <label style="font-weight:600">Comissão do Garçom:</label>
        <select id="comissaoSel" style="padding:10px;border:1px solid #ddd;border-radius:8px;font-size:15px">
          <option value="0">0% (sem comissão)</option>
          <option value="5">5%</option>
          <option value="10">10%</option>
        </select>
        <button class="btn btn-primary" onclick="salvarComissao()">Salvar</button>
      </div>
      <div id="comissaoInfo" style="font-size:13px;color:#666"></div>
    </div>
  </div>

</div>

<div class="toast" id="toast"></div>"""
assert old_close in text, "close not found"
text = text.replace(old_close, new_close)

# Update switchTab
text = text.replace(
    "  document.getElementById('tab-users').classList.toggle('hidden', t!=='users');\n",
    "  document.getElementById('tab-users').classList.toggle('hidden', t!=='users');\n  document.getElementById('tab-config').classList.toggle('hidden', t!=='config');\n"
)
text = text.replace(
    "  if(t==='users') carregarUsers();\n",
    "  if(t==='users') carregarUsers();\n  if(t==='config') carregarConfig();\n"
)

# Add config functions before carregarProdutos
anchor = "carregarProdutos();\n</script>"
addition = """async function carregarConfig(){
  const s = await api('/api/settings');
  document.getElementById('comissaoSel').value = s.garcom_commission || '0';
  document.getElementById('comissaoInfo').textContent = 'Comissão atual: ' + (s.garcom_commission || '0') + '%';
}
async function salvarComissao(){
  const val = document.getElementById('comissaoSel').value;
  await api('/api/settings/garcom_commission',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({value:val})});
  toast('Comissão salva: ' + val + '%');
  carregarConfig();
}

carregarProdutos();
</script>"""
assert anchor in text
text = text.replace(anchor, addition)

open('public/admin.html','w',encoding='utf-8').write(text)
print('done')