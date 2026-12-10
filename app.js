/* ============================================================
   MSTK 男丝袜 NFT — 前端逻辑
   数据源：public-apis Blockchain 分类中的公共 API
   - ethereum-rpc.publicnode.com (JSON-RPC)
   - api.blockchair.com (REST)
   ============================================================ */

const RPC_URL = 'https://ethereum-rpc.publicnode.com';
const BLOCKCHAIR_URL = 'https://api.blockchair.com/ethereum/stats';
const STYLES = [
  { name:'Midnight Black', cn:'午夜黑',  base:'#0b0f1a', accent:'#00D4FF', rarity:'COMMON'   },
  { name:'Carbon Gray',    cn:'碳纤灰',  base:'#2b2f36', accent:'#9aa5b1', rarity:'COMMON'   },
  { name:'Navy Blue',      cn:'深海蓝',  base:'#12213f', accent:'#4d8dff', rarity:'RARE'     },
  { name:'Wine Red',       cn:'酒红色',  base:'#4a1420', accent:'#ff4d6d', rarity:'RARE'     },
  { name:'Neon Cyan',      cn:'霓虹青',  base:'#062a33', accent:'#00D4FF', rarity:'EPIC'     },
  { name:'Stealth Camo',   cn:'潜行迷彩', base:'#1d2a22', accent:'#7dd87d', rarity:'LEGENDARY'},
];

let chainState = { block:0, gasWei:0, chainId:1, tx24h:0, connected:false, address:null };
let userWallet = null;

/* ---------- 通用工具 ---------- */
function $(id){ return document.getElementById(id); }
function fmt(n){ return n!=null ? Number(n).toLocaleString('en-US') : '—'; }
function toast(msg,type='info'){
  const t=$('toast'); t.textContent=msg; t.className='toast show '+type;
  clearTimeout(t._timer); t._timer=setTimeout(()=>t.className='toast',3200);
}

/* ---------- JSON-RPC 调用 ---------- */
async function rpc(method, params=[]){
  const res = await fetch(RPC_URL,{
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:Date.now(),method,params})
  });
  if(!res.ok) throw new Error('RPC HTTP '+res.status);
  const json = await res.json();
  if(json.error) throw new Error(json.error.message);
  return json.result;
}

/* ---------- 派生 DNA：FNV-1a 32位哈希（确定性，模拟 keccak 效果） ---------- */
function deriveDNA(block, ts, addr){
  const s = `${block}-${ts}-${addr||'genesis'}-MSTK`;
  let h=0x811c9dc5;
  for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193); }
  let dna=''; let x=h>>>0;
  for(let i=0;i<8;i++){ dna+=x.toString(16).padStart(8,'0'); x^=x<<13; x^=x>>>17; x^=x<<5; x>>>=0; }
  return dna;
}

/* ---------- 解析基因 ---------- */
function parseGenes(dna){
  const n = parseInt(dna.slice(0,8),16)>>>0;
  return {
    style:   n % 6,
    pattern: (n>>>3) & 7,
    glow:    (n>>>6) & 15,
    angle:   (n>>>10) % 25,
    tone:    (n>>>15) & 255,
  };
}

/* ---------- 生成男丝袜 SVG（生成艺术） ---------- */
function makeStockingSVG(dna, tokenNo){
  const g = parseGenes(dna);
  const st = STYLES[g.style];
  const strips = '';
  let stripes = '';
  const cnt = g.pattern + 1;
  for(let i=0;i<cnt;i++){
    const x = 150 + i*(100/(cnt+1));
    stripes += `<line x1="${x.toFixed(1)}" y1="30" x2="${(x+g.angle).toFixed(1)}" y2="430" stroke="${st.accent}" stroke-width="${1+(i%2)}" opacity="0.28"/>`;
  }
  const glowR = 18 + g.glow*1.6;
  const accent = st.accent;
  const base = st.base;
  const label = tokenNo ? `#${String(tokenNo).padStart(4,'0')}` : 'GENESIS';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${base}"/><stop offset="1" stop-color="#03050a"/>
      </linearGradient>
      <linearGradient id="silk" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${accent}" stop-opacity="0.95"/>
        <stop offset="0.5" stop-color="${accent}" stop-opacity="0.55"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity="0.15"/>
      </linearGradient>
      <filter id="glow"><feGaussianBlur stdDeviation="${(glowR/8).toFixed(1)}"/></filter>
      <radialGradient id="halo"><stop offset="0" stop-color="${accent}" stop-opacity="0.35"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="400" height="500" fill="url(#bg)"/>
    <circle cx="200" cy="230" r="${glowR*3}" fill="url(#halo)"/>
    <g opacity="0.5">${stripes}</g>
    <!-- 丝袜轮廓：抽象几何腿形 -->
    <path d="M150 40 Q138 210 158 350 L164 452 Q165 468 182 468 Q199 468 199 450 L199 350 Q200 210 196 40 Z" fill="url(#silk)" stroke="${accent}" stroke-width="1.5"/>
    <path d="M205 40 Q204 210 205 350 L205 450 Q205 468 222 468 Q239 468 240 452 L246 350 Q266 210 254 40 Z" fill="url(#silk)" stroke="${accent}" stroke-width="1.5" opacity="0.82"/>
    <!-- 袜口 -->
    <rect x="146" y="36" width="56" height="16" rx="4" fill="${accent}" opacity="0.7"/>
    <rect x="202" y="36" width="56" height="16" rx="4" fill="${accent}" opacity="0.55"/>
    <!-- 高光 -->
    <path d="M168 60 Q160 220 174 340" stroke="#fff" stroke-width="3" fill="none" opacity="0.25" stroke-linecap="round"/>
    <ellipse cx="200" cy="330" rx="86" ry="60" fill="${accent}" opacity="0.25" filter="url(#glow)"/>
    <!-- 文字 -->
    <text x="24" y="40" font-family="monospace" font-size="13" fill="${accent}" letter-spacing="2">MSTK // ON-CHAIN</text>
    <text x="376" y="40" font-family="monospace" font-size="13" fill="#ffffff" opacity="0.6" text-anchor="end">${st.rarity}</text>
    <text x="24" y="476" font-family="monospace" font-size="14" fill="#ffffff" opacity="0.85">${label}</text>
    <text x="376" y="476" font-family="monospace" font-size="11" fill="${accent}" opacity="0.8" text-anchor="end">${st.cn}</text>
  </svg>`;
}

/* ---------- 拉取链上数据 ---------- */
async function loadChainData(){
  try{
    const [blockHex, gasHex, idHex] = await Promise.all([
      rpc('eth_blockNumber'),
      rpc('eth_gasPrice'),
      rpc('eth_chainId'),
    ]);
    chainState.block = parseInt(blockHex,16);
    chainState.gasWei = parseInt(gasHex,16);
    chainState.chainId = parseInt(idHex,16);
    updateChainUI();

    // Blockchair 24h 统计（失败不影响主流程）
    fetch(BLOCKCHAIR_URL).then(r=>r.json()).then(j=>{
      if(j && j.data){
        chainState.tx24h = j.data.transactions_24h || 0;
        $('dcTx').textContent = fmt(chainState.tx24h);
        $('tickTx').textContent = fmt(chainState.tx24h);
      }
    }).catch(()=>{ $('dcTx').textContent='N/A'; });

    // 钱包余额
    if(userWallet){
      const bal = await rpc('eth_getBalance',[userWallet,'latest']);
      const eth = parseInt(bal,16)/1e18;
      $('dcBalance').textContent = eth.toFixed(4);
      $('dcAddr').textContent = userWallet.slice(0,6)+'...'+userWallet.slice(-4);
    }
  }catch(e){
    console.warn('链上数据获取失败',e);
    $('chainStatusText').textContent='节点暂不可用';
  }
}

/* ---------- 更新 UI ---------- */
function updateChainUI(){
  const b=chainState.block, gwei=(chainState.gasWei/1e9).toFixed(1);
  $('hsMinted').textContent = fmt(b);
  $('floatBlock').textContent = '#'+fmt(b);
  $('floatGas').textContent = gwei+' Gwei';
  $('tickBlock').textContent = '#'+fmt(b);
  $('tickGas').textContent = gwei+' Gwei';
  $('dcBlock').textContent = fmt(b);
  $('dcGas').textContent = gwei+' Gwei';
  $('chainStatus').classList.add('online');
  $('chainStatusText').textContent = chainState.chainId===1?'Ethereum 主网 · 已连接':'Chain '+chainState.chainId;

  // 用真实区块数据刷新预览
  const dna = deriveDNA(b, Date.now(), userWallet);
  $('heroNFT').innerHTML = makeStockingSVG(dna);
  if(!$('mintNFT').innerHTML.trim()) $('mintNFT').innerHTML = makeStockingSVG(dna);
  $('previewDNA').textContent = '0x'+dna;
}

/* ---------- 连接钱包 ---------- */
async function connectWallet(){
  if(typeof window.ethereum==='undefined'){
    toast('未检测到钱包插件，使用只读模式浏览链上数据','error'); return;
  }
  try{
    const accounts = await window.ethereum.request({method:'eth_requestAccounts'});
    userWallet = accounts[0];
    chainState.connected = true;
    $('connectBtn').classList.add('connected');
    $('connectBtnText').textContent = userWallet.slice(0,6)+'...'+userWallet.slice(-4);
    toast('钱包已连接','success');
    loadChainData();
  }catch(e){ toast('连接被拒绝','error'); }
}

/* ---------- 铸造 ---------- */
function mintNFT(){
  const dna = deriveDNA(chainState.block, Date.now(), userWallet);
  const g = parseGenes(dna);
  const st = STYLES[g.style];

  // 保存到本地藏品
  let owned = JSON.parse(localStorage.getItem('mstk_owned')||'[]');
  const tokenNo = 8888 - owned.length;
  owned.unshift({dna, tokenNo, style:g.style, time:Date.now()});
  localStorage.setItem('mstk_owned',JSON.stringify(owned));

  // 更新铸造预览
  $('mintNFT').innerHTML = makeStockingSVG(dna,tokenNo);
  $('previewDNA').textContent = '0x'+dna;
  renderOwned();

  toast(`铸造成功！${st.cn} · MSTK #${tokenNo}（链上数据锚定）`,'success');
}

function renderOwned(){
  const owned = JSON.parse(localStorage.getItem('mstk_owned')||'[]');
  if(!owned.length) return;
  $('ownedArea').style.display='block';
  $('ownedCount').textContent=owned.length;
  $('ownedGrid').innerHTML = owned.slice(0,12).map(o=>
    `<div class="owned-item" title="MSTK #${o.tokenNo}">${makeStockingSVG(o.dna,o.tokenNo)}</div>`
  ).join('');
}

/* ---------- 初始化合集 ---------- */
function initCollection(){
  $('collectionGrid').innerHTML = STYLES.map((s,i)=>{
    // 用固定种子为该款式生成代表性作品
    const dna = deriveDNA(chainState.block + i*7919, 1700000000000+i, 'collection');
    return `<div class="collect-card" onclick="previewStyle(${i})">
      <div class="collect-art">${makeStockingSVG(dna, 1000+i)}</div>
      <div class="collect-info">
        <div class="collect-name">${s.cn}<span class="collect-rarity">${s.rarity}</span></div>
        <div class="collect-traits"><span>款式 <b>${s.name}</b></span><span>代号 <b>0${i+1}</b></span></div>
      </div>
    </div>`;
  }).join('');
}

function previewStyle(i){
  const dna = deriveDNA(chainState.block + i*7919, 1700000000000+i, 'collection');
  $('mintNFT').innerHTML = makeStockingSVG(dna,1000+i);
  $('previewDNA').textContent='0x'+dna;
  $('mint').scrollIntoView({behavior:'smooth'});
}

/* ---------- 启动 ---------- */
async function init(){
  initCollection();
  await loadChainData();
  renderOwned();
  // 每 12 秒刷新链上数据
  setInterval(loadChainData, 12000);
  // 监听钱包切换
  if(window.ethereum && window.ethereum.on){
    window.ethereum.on('accountsChanged',(acc)=>{
      userWallet=acc[0]||null;
      if(!userWallet){ chainState.connected=false; $('connectBtn').classList.remove('connected'); $('connectBtnText').textContent='连接钱包'; }
      else { $('connectBtnText').textContent=userWallet.slice(0,6)+'...'+userWallet.slice(-4); }
      loadChainData();
    });
  }
}
document.addEventListener('DOMContentLoaded',init);
