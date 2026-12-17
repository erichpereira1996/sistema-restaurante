// ===== BENDITA SAIDEIRA — Som do Sistema =====
// Usa Web Audio API para gerar sons sem arquivos externos

const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function getAudioContext(){
  if(!audioCtx){
    audioCtx = new AudioContext();
  }
  return audioCtx;
}

// Gerar tom (bip) com frequência e duração
function playTone(freq, durationMs, type='sine', volume=0.1){
  try{
    const ctx = getAudioContext();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + durationMs/1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + durationMs/1000);
  }catch(e){ console.log('Som não disponível:', e); }
}

// Sons do sistema
const sound = {
  // Novo pedido chegou (garçom finalizou) — caixa
  newOrder(){ playTone(880, 120); playTone(1046, 120); },

  // Item pronto na cozinha — garçom
  itemReady(){ playTone(659, 150); playTone(784, 150); playTone(1046, 200); },

  // Conta fechada / pagamento — sucesso
  paymentDone(){ playTone(523, 120); playTone(659, 120); playTone(784, 120); playTone(1046, 200); },

  // Alerta / erro
  alert(){ playTone(300, 200); playTone(250, 200); },

  // Botão / clique suave
  click(){ playTone(900, 60, 'sine', 0.05); },

  // Mesa liberada
  tableFree(){ playTone(740, 100); playTone(932, 150); playTone(1175, 250); },
};

// Ativar áudio na primeira interação do usuário
function initAudio(){
  try{
    const ctx = getAudioContext();
    if(ctx.state === 'suspended') ctx.resume();
  }catch(e){}
}
document.addEventListener('click', initAudio, {once:true});
document.addEventListener('keydown', initAudio, {once:true});
