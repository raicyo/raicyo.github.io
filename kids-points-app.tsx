import { useState, useEffect, useCallback, useRef } from "react";

const PALETTE = [
  { main:"#FF6B9D", light:"#FFE8F3", dark:"#C94B7B" },
  { main:"#4FC3F7", light:"#E1F5FE", dark:"#0288D1" },
  { main:"#81C784", light:"#E8F5E9", dark:"#388E3C" },
  { main:"#FFB74D", light:"#FFF3E0", dark:"#E65100" },
  { main:"#CE93D8", light:"#F3E5F5", dark:"#7B1FA2" },
  { main:"#4DD0E1", light:"#E0F7FA", dark:"#00838F" },
];
const AVATARS   = ["🐱","🐶","🐰","🦊","🐸","🐼","🦁","🐨","🦄","🐙","🐯","🦋"];
const DEEDS     = ["お手伝い","宿題","片付け","着替え","学校/園","早寝/早起き","歯磨き","やさしく","あいさつ","準備"];
const BADGES    = [
  { pts:100, icon:"⭐", label:"スター" },
  { pts:500, icon:"🏆", label:"チャンピオン" },
  { pts:800, icon:"👑", label:"キング" },
  { pts:1000,icon:"💎", label:"ダイヤ" },
  { pts:5000,icon:"‼️", label:"すごい" },
  { pts:10000,icon:"💰", label:"神" }

];
const getBadge = p => [...BADGES].reverse().find(b => p >= b.pts) ?? null;
const getNext  = p => BADGES.find(b => p < b.pts) ?? null;
const KEY = "kidspoints-v4";

async function load() {
  try { const r = await window.storage.get(KEY,true); return r?JSON.parse(r.value):null; }
  catch { return null; }
}
async function persist(data) {
  try { await window.storage.set(KEY,JSON.stringify(data),true); } catch {}
}

const seed = () => [
  { id:"1", name:"はると", avatar:"🐱", ci:0, points:14,
    history:[{id:"h1",deed:"宿題",pts:1,ts:Date.now()-3600000}] },
  { id:"2", name:"さくら", avatar:"🦊", ci:3, points:27,
    history:[{id:"h2",deed:"お手伝い",pts:1,ts:Date.now()-7200000}] },
];

/* ── Ring chart ──────────────────────────────────────────────────────────── */
function Ring({ value, max, color, size=80, stroke=8 }) {
  const r = (size-stroke)/2, circ = 2*Math.PI*r;
  const pct = Math.min(value/Math.max(max,1),1);
  return (
    <svg width={size} height={size} style={{transform:"rotate(-90deg)",display:"block",flexShrink:0}}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#f0f0f0" strokeWidth={stroke}/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeLinecap="round" strokeDasharray={`${circ*pct} ${circ}`}
        style={{transition:"stroke-dasharray .7s cubic-bezier(.4,0,.2,1)"}}/>
    </svg>
  );
}

/* ── Toast ───────────────────────────────────────────────────────────────── */
function Toast({msg,color}) {
  return (
    <div style={{position:"fixed",bottom:24,left:"50%",transform:"translateX(-50%)",
      background:"white",border:`3px solid ${color}`,borderRadius:99,
      padding:"10px 24px",fontWeight:900,fontSize:16,color,
      boxShadow:`0 5px 0 ${color}`,zIndex:999,whiteSpace:"nowrap",
      animation:"toastIn .3s cubic-bezier(.34,1.56,.64,1) both"}}>
      {msg}
    </div>
  );
}

/* ══ APP ════════════════════════════════════════════════════════════════════ */
export default function App() {
  const [members,  setMembers]  = useState(null);
  const [screen,   setScreen]   = useState("home");   // home | detail | addMember
  const [detailId, setDetailId] = useState(null);
  const [toast,    setToast]    = useState(null);
  const [syncing,  setSyncing]  = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const timer = useRef(null);

  /* Load & poll */
  useEffect(() => {
    load().then(d => { setMembers(d?.members ?? seed()); setLastSync(new Date()); });
    const id = setInterval(async () => {
      const d = await load();
      if (d?.members) { setMembers(d.members); setLastSync(new Date()); }
    }, 8000);
    return () => clearInterval(id);
  }, []);

  /* Persist on change */
  useEffect(() => {
    if (!members) return;
    setSyncing(true);
    persist({members, at:Date.now()}).then(() => { setSyncing(false); setLastSync(new Date()); });
  }, [members]);

  const showToast = (msg, color) => {
    clearTimeout(timer.current);
    setToast({msg,color});
    timer.current = setTimeout(() => setToast(null), 1800);
  };

  const changePoints = (id, delta, deed) => {
    setMembers(prev => prev.map(m => {
      if (m.id !== id) return m;
      const newPts = Math.max(0, m.points + delta);
      const actual = newPts - m.points;
      return { ...m, points: newPts,
        history: [{id:String(Date.now()),deed,pts:actual,ts:Date.now()}, ...m.history].slice(0,40) };
    }));
    const c = PALETTE[(members?.find(m=>m.id===id)?.ci ?? 0) % PALETTE.length];
    showToast(delta > 0 ? `+${delta}pt ⭐` : `${delta}pt 💦`, delta > 0 ? c.main : "#FF6B6B");
  };

  const addMember = (name, avatar, ci) => {
    setMembers(prev => [...prev, {id:String(Date.now()),name,avatar,ci,points:0,history:[]}]);
    setScreen("home");
  };

  const deleteMember = (id) => {
    setMembers(prev => prev.filter(m => m.id !== id));
    setScreen("home"); setDetailId(null);
  };

  if (!members) return (
    <div style={{display:"flex",height:"100vh",alignItems:"center",justifyContent:"center",
      background:"#FFFBF0",fontFamily:"'Nunito',sans-serif"}}>
      <div style={{textAlign:"center"}}>
        <div style={{fontSize:52,animation:"spin 1.2s linear infinite",display:"inline-block"}}>⭐</div>
        <div style={{fontSize:15,color:"#bbb",fontWeight:700,marginTop:10}}>よみこみちゅう…</div>
      </div>
    </div>
  );

  const detail  = members.find(m => m.id === detailId);
  const sorted  = [...members].sort((a,b) => b.points - a.points);
  const maxPts  = Math.max(...members.map(m=>m.points), 1);

  return (
    <div style={{minHeight:"100vh",maxWidth:440,margin:"0 auto",background:"#FFFBF0",
      fontFamily:"'Nunito','Hiragino Maru Gothic ProN',sans-serif",position:"relative"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka+One&family=Nunito:wght@600;700;800;900&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        @keyframes toastIn{from{opacity:0;transform:translateX(-50%) translateY(12px) scale(.88)}to{opacity:1;transform:translateX(-50%) scale(1)}}
        @keyframes cardIn{from{opacity:0;transform:translateY(16px) scale(.97)}to{opacity:1;transform:none}}
        @keyframes slideIn{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:none}}
        @keyframes spin{to{transform:rotate(360deg)}}
        .card-in{animation:cardIn .32s cubic-bezier(.34,1.3,.64,1) both}
        .slide-in{animation:slideIn .26s cubic-bezier(.34,1.3,.64,1) both}
        button{cursor:pointer;transition:transform .1s,box-shadow .1s}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:#ddd;border-radius:4px}
      `}</style>

      {/* Header */}
      <header style={{background:"white",padding:"13px 16px 11px",
        borderBottom:"3px solid #FFE0EF",position:"sticky",top:0,zIndex:100,
        display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        {screen !== "home"
          ? <button onClick={() => {setScreen("home");setDetailId(null);}}
              style={{background:"#FFE8F3",border:"2px solid #FF6B9D",borderRadius:99,
                width:36,height:36,fontSize:18,display:"flex",alignItems:"center",justifyContent:"center"}}>←</button>
          : <div style={{width:36}}/>}

        <div style={{textAlign:"center"}}>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:21,color:"#FF6B9D",letterSpacing:.5}}>
            ⭐ がんばったね！
          </div>
          <div style={{fontSize:10,color:"#bbb",fontWeight:700,display:"flex",alignItems:"center",
            justifyContent:"center",gap:3,marginTop:1}}>
            {syncing
              ? <span style={{animation:"spin .8s linear infinite",display:"inline-block"}}>🔄</span>
              : "✅"}
            共有中
            {lastSync && <span style={{color:"#ddd"}}>
              · {lastSync.getHours()}:{String(lastSync.getMinutes()).padStart(2,"0")}更新
            </span>}
          </div>
        </div>

        <button onClick={() => setScreen("addMember")}
          style={{background:"#FF6B9D",border:"2.5px solid #C94B7B",borderRadius:99,
            width:36,height:36,color:"white",fontSize:20,fontWeight:900,
            display:"flex",alignItems:"center",justifyContent:"center",
            boxShadow:"0 3px 0 #C94B7B"}}>＋</button>
      </header>

      <div style={{padding:"16px 14px 32px",overflowX:"hidden"}}>

        {/* ══ HOME ══════════════════════════════════════════════════════════ */}
        {screen === "home" && <>
          {/* Bar chart ranking */}
          <div className="card-in" style={{background:"white",borderRadius:22,
            padding:"18px 16px",border:"2.5px solid #FFE0EF",
            boxShadow:"0 4px 0 #FFE0EF",marginBottom:14}}>
            <div style={{fontFamily:"'Fredoka One',cursive",fontSize:17,
              color:"#FF6B9D",marginBottom:13}}>📊 ランキング</div>
            {sorted.map((m,i) => {
              const c = PALETTE[m.ci%PALETTE.length];
              return (
                <div key={m.id} style={{marginBottom:12,cursor:"pointer"}}
                  onClick={() => {setDetailId(m.id);setScreen("detail");}}>
                  <div style={{display:"flex",alignItems:"center",marginBottom:4}}>
                    <span style={{fontSize:15,marginRight:5}}>
                      {["🥇","🥈","🥉"][i] ?? "▸"}
                    </span>
                    <span style={{fontSize:19,marginRight:6}}>{m.avatar}</span>
                    <span style={{fontWeight:800,fontSize:14,flex:1,color:"#333"}}>{m.name}</span>
                    {getBadge(m.points) && <span style={{fontSize:14,marginRight:4}}>{getBadge(m.points).icon}</span>}
                    <span style={{fontFamily:"'Fredoka One',cursive",fontSize:18,color:c.main}}>{m.points}</span>
                    <span style={{fontSize:11,color:"#bbb",marginLeft:2}}>pt</span>
                  </div>
                  <div style={{height:13,background:"#f5f5f5",borderRadius:99,overflow:"hidden",border:"2px solid #eee"}}>
                    <div style={{height:"100%",width:`${(m.points/maxPts)*100}%`,borderRadius:99,
                      background:`linear-gradient(90deg,${c.light},${c.main})`,
                      transition:"width .8s cubic-bezier(.4,0,.2,1)"}}/>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Member cards */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:11}}>
            {members.map((m,i) => {
              const c = PALETTE[m.ci%PALETTE.length];
              const bdg = getBadge(m.points), nxt = getNext(m.points);
              const prev = bdg?.pts ?? 0;
              const prog = nxt ? (m.points-prev)/(nxt.pts-prev) : 1;
              return (
                <div key={m.id} className="card-in" style={{
                  background:"white",borderRadius:22,padding:"16px 12px 14px",
                  border:`2.5px solid ${c.light}`,boxShadow:`0 4px 0 ${c.light}`,
                  cursor:"pointer",position:"relative",overflow:"hidden",
                  animationDelay:`${i*.07}s`}}
                  onClick={() => {setDetailId(m.id);setScreen("detail");}}>
                  <div style={{position:"absolute",top:-22,right:-22,width:68,height:68,
                    borderRadius:"50%",background:c.light,opacity:.65}}/>
                  <div style={{fontSize:42,textAlign:"center",marginBottom:6,position:"relative"}}>{m.avatar}</div>
                  <div style={{textAlign:"center",fontWeight:900,fontSize:15,color:"#333",marginBottom:9}}>{m.name}</div>
                  <div style={{display:"flex",justifyContent:"center",position:"relative",marginBottom:5}}>
                    <Ring value={m.points} max={nxt?.pts ?? m.points+1} color={c.main} size={66} stroke={7}/>
                    <div style={{position:"absolute",top:"50%",left:"50%",
                      transform:"translate(-50%,-50%)",textAlign:"center"}}>
                      <div style={{fontFamily:"'Fredoka One',cursive",fontSize:16,color:c.main}}>{m.points}</div>
                      <div style={{fontSize:9,color:"#bbb"}}>pt</div>
                    </div>
                  </div>
                  <div style={{textAlign:"center",fontSize:11,fontWeight:800,color:c.dark}}>
                    {bdg ? `${bdg.icon} ${bdg.label}` : "ためよう！"}
                  </div>
                  {nxt && <div style={{textAlign:"center",fontSize:10,color:"#bbb"}}>
                    あと{nxt.pts-m.points}ptで{nxt.icon}
                  </div>}
                </div>
              );
            })}
          </div>

          <div style={{marginTop:16,padding:"12px 16px",borderRadius:18,
            background:"linear-gradient(135deg,#E8F5FE,#F0FFF4)",
            border:"2px solid #B3E5FC",fontSize:12,color:"#0277BD",
            display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:22}}>🌐</span>
            <div>
              <div style={{fontWeight:800,marginBottom:1}}>家族みんなで共有中！</div>
              <div style={{color:"#555"}}>同じURLを開けばリアルタイム同期。8秒ごとに自動更新。</div>
            </div>
          </div>
        </>}

        {/* ══ DETAIL ════════════════════════════════════════════════════════ */}
        {screen === "detail" && detail &&
          <DetailView member={detail}
            onChange={(delta,deed) => changePoints(detail.id,delta,deed)}
            onDelete={() => deleteMember(detail.id)}/>}

        {/* ══ ADD MEMBER ════════════════════════════════════════════════════ */}
        {screen === "addMember" &&
          <AddMemberView onAdd={addMember} onCancel={() => setScreen("home")}/>}
      </div>

      {toast && <Toast msg={toast.msg} color={toast.color}/>}
    </div>
  );
}

/* ══ DETAIL ═════════════════════════════════════════════════════════════════ */
function DetailView({ member, onChange, onDelete }) {
  const c = PALETTE[member.ci%PALETTE.length];
  const bdg = getBadge(member.points), nxt = getNext(member.points);
  const prev = bdg?.pts ?? 0;
  const prog = nxt ? Math.min((member.points-prev)/(nxt.pts-prev),1) : 1;
  const [mode, setMode]       = useState("add");   // add | deduct
  const [custom, setCustom]   = useState("");
  const [amt, setAmt]         = useState(1);
  const [reason, setReason]   = useState("");
  const [confirm, setConfirm] = useState(false);
  const fmt = ts => { const d=new Date(ts); return `${d.getMonth()+1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2,"0")}`; };

  return (
    <div className="slide-in">
      {/* Hero */}
      <div style={{background:`linear-gradient(135deg,${c.main},${c.dark})`,
        borderRadius:26,padding:"26px 18px 22px",textAlign:"center",color:"white",
        marginBottom:14,position:"relative",overflow:"hidden",
        border:`3px solid ${c.dark}`,boxShadow:`0 6px 0 ${c.dark}`}}>
        <div style={{position:"absolute",top:-28,right:-28,width:100,height:100,
          borderRadius:"50%",background:"rgba(255,255,255,.13)"}}/>
        <div style={{fontSize:56,marginBottom:4}}>{member.avatar}</div>
        <div style={{fontFamily:"'Fredoka One',cursive",fontSize:20,marginBottom:2}}>{member.name}</div>
        <div style={{fontFamily:"'Fredoka One',cursive",fontSize:50,lineHeight:1.1,
          textShadow:"0 2px 10px rgba(0,0,0,.2)"}}>
          {member.points}<span style={{fontSize:18,opacity:.8}}> pt</span>
        </div>
        <div style={{display:"flex",justifyContent:"center",gap:10,marginTop:10}}>
          {BADGES.map(b => (
            <span key={b.pts} style={{fontSize:22,opacity:member.points>=b.pts?1:.25,
              transition:"opacity .3s",transform:member.points>=b.pts?"scale(1)":"scale(.8)",display:"inline-block"}}>{b.icon}</span>
          ))}
        </div>
        {nxt && <div style={{marginTop:12,padding:"0 6px"}}>
          <div style={{height:8,background:"rgba(255,255,255,.25)",borderRadius:99,overflow:"hidden"}}>
            <div style={{height:"100%",width:`${prog*100}%`,background:"white",borderRadius:99,transition:"width .6s ease"}}/>
          </div>
          <div style={{fontSize:11,marginTop:4,opacity:.85,fontWeight:700}}>
            次のバッジまであと {nxt.pts-member.points}pt
          </div>
        </div>}
      </div>

      {/* Mode tab */}
      <div style={{display:"flex",background:"white",borderRadius:16,padding:4,
        marginBottom:13,border:`2.5px solid ${c.light}`,gap:4}}>
        {[["add",`⭐ あげる`],["deduct","💦 へらす"]].map(([key,label]) => (
          <button key={key} onClick={() => {setMode(key);setConfirm(false);}} style={{
            flex:1,padding:"10px 0",borderRadius:12,border:"none",
            fontFamily:"inherit",fontWeight:800,fontSize:13,
            background:mode===key?(key==="add"?c.main:"#FF6B6B"):"transparent",
            color:mode===key?"white":"#bbb",transition:"all .2s"}}>
            {label}
          </button>
        ))}
      </div>

      {/* ── ADD ── */}
      {mode === "add" && (
        <div style={{background:"white",borderRadius:22,padding:"16px 13px",
          border:`2.5px solid ${c.light}`,boxShadow:`0 4px 0 ${c.light}`,marginBottom:13}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:11}}>
            {DEEDS.map(deed => (
              <button key={deed} onClick={() => onChange(1, deed)} style={{
                background:c.light,border:`2px solid ${c.main}`,borderRadius:13,
                padding:"10px 6px",fontSize:13,fontWeight:800,color:c.dark,
                fontFamily:"inherit",boxShadow:`0 3px 0 ${c.main}44`}}
                onMouseDown={e=>{e.currentTarget.style.transform="translateY(2px)";e.currentTarget.style.boxShadow="none"}}
                onMouseUp={e=>{e.currentTarget.style.transform="";e.currentTarget.style.boxShadow=`0 3px 0 ${c.main}44`}}
                onMouseLeave={e=>{e.currentTarget.style.transform="";e.currentTarget.style.boxShadow=`0 3px 0 ${c.main}44`}}
              >{deed}</button>
            ))}
          </div>
          <div style={{display:"flex",gap:8}}>
            <input value={custom} onChange={e=>setCustom(e.target.value)}
              placeholder="その他（自由入力）"
              onKeyDown={e=>{if(e.key==="Enter"&&custom.trim()){onChange(1,custom.trim());setCustom("");}}}
              style={{flex:1,padding:"10px 13px",borderRadius:13,border:"2px solid #eee",
                fontSize:13,fontFamily:"inherit",outline:"none",background:"#fafafa"}}/>
            <button onClick={()=>{if(custom.trim()){onChange(1,custom.trim());setCustom("");}}}
              style={{background:c.main,border:"none",borderRadius:13,padding:"10px 15px",
                color:"white",fontWeight:900,fontSize:14,fontFamily:"inherit",
                boxShadow:`0 3px 0 ${c.dark}`}}>＋1</button>
          </div>
        </div>
      )}

      {/* ── DEDUCT ── */}
      {mode === "deduct" && (
        <div style={{background:"white",borderRadius:22,padding:"18px 14px",
          border:"2.5px solid #FFD0D0",boxShadow:"0 4px 0 #FFD0D0",marginBottom:13}}>

          {/* Stepper */}
          <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:18,marginBottom:15}}>
            <button onClick={()=>setAmt(a=>Math.max(1,a-1))} disabled={amt<=1}
              style={{width:48,height:48,borderRadius:14,fontSize:24,fontWeight:900,
                background:amt>1?"#FFD0D0":"#f5f5f5",
                border:`2.5px solid ${amt>1?"#FF6B6B":"#ddd"}`,
                color:amt>1?"#FF6B6B":"#ccc",
                boxShadow:amt>1?"0 3px 0 #FF6B6B55":"none",
                cursor:amt>1?"pointer":"not-allowed"}}>−</button>
            <div style={{textAlign:"center",minWidth:90}}>
              <div style={{fontFamily:"'Fredoka One',cursive",fontSize:48,color:"#FF6B6B",lineHeight:1}}>{amt}</div>
              <div style={{fontSize:11,color:"#bbb",fontWeight:700}}>pt へらす</div>
            </div>
            <button onClick={()=>setAmt(a=>Math.min(member.points,a+1))} disabled={amt>=member.points}
              style={{width:48,height:48,borderRadius:14,fontSize:24,fontWeight:900,
                background:amt<member.points?"#FFD0D0":"#f5f5f5",
                border:`2.5px solid ${amt<member.points?"#FF6B6B":"#ddd"}`,
                color:amt<member.points?"#FF6B6B":"#ccc",
                boxShadow:amt<member.points?"0 3px 0 #FF6B6B55":"none",
                cursor:amt<member.points?"pointer":"not-allowed"}}>＋</button>
          </div>

          {/* Quick presets */}
          <div style={{display:"flex",gap:7,marginBottom:13,justifyContent:"center"}}>
            {[1,3,5,10].map(n => (
              <button key={n} onClick={()=>setAmt(Math.min(n,member.points))}
                disabled={member.points<n}
                style={{flex:1,padding:"8px 0",borderRadius:11,
                  border:"2px solid #FF6B6B",
                  background:amt===n?"#FF6B6B":"#FFD0D0",
                  color:amt===n?"white":"#FF6B6B",
                  fontWeight:800,fontSize:13,fontFamily:"inherit",
                  opacity:member.points<n?0.35:1,
                  cursor:member.points<n?"not-allowed":"pointer"}}>−{n}</button>
            ))}
          </div>

          <input value={reason} onChange={e=>setReason(e.target.value)}
            placeholder="理由（任意）"
            style={{width:"100%",padding:"10px 13px",borderRadius:13,
              border:"2px solid #FFD0D0",fontSize:13,fontFamily:"inherit",
              outline:"none",marginBottom:13,background:"#FFF8F8"}}/>

          {!confirm ? (
            <button onClick={()=>setConfirm(true)} disabled={member.points===0}
              style={{width:"100%",padding:"13px",borderRadius:15,
                background:member.points>0?"#FF6B6B":"#eee",
                border:`2.5px solid ${member.points>0?"#C94B4B":"#ddd"}`,
                color:"white",fontWeight:900,fontSize:15,fontFamily:"inherit",
                boxShadow:member.points>0?"0 4px 0 #C94B4B":"none",
                cursor:member.points>0?"pointer":"not-allowed"}}>
              💦 {amt}pt へらす
            </button>
          ) : (
            <div style={{background:"#FFF0F0",borderRadius:15,padding:"14px",
              border:"2px solid #FFB3B3",textAlign:"center"}}>
              <div style={{fontWeight:800,fontSize:14,color:"#C94B4B",marginBottom:4}}>
                本当に {amt}pt へらしますか？
              </div>
              <div style={{fontSize:12,color:"#999",marginBottom:12}}>
                {member.name} のポイントが {Math.max(0,member.points-amt)}pt になります
              </div>
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>setConfirm(false)} style={{flex:1,padding:"10px",
                  borderRadius:11,background:"white",border:"2px solid #ddd",
                  fontWeight:800,fontSize:13,fontFamily:"inherit"}}>やめる</button>
                <button onClick={()=>{onChange(-amt,reason.trim()||"ポイント減算");setReason("");setAmt(1);setConfirm(false);}}
                  style={{flex:1,padding:"10px",borderRadius:11,
                    background:"#FF6B6B",border:"2px solid #C94B4B",
                    color:"white",fontWeight:900,fontSize:13,fontFamily:"inherit"}}>へらす</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* History */}
      {member.history.length > 0 && (
        <div style={{background:"white",borderRadius:22,padding:"16px 13px",
          border:`2.5px solid ${c.light}`,boxShadow:`0 4px 0 ${c.light}`,marginBottom:13}}>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:16,color:"#555",marginBottom:11}}>
            📋 きろく
          </div>
          {member.history.map((h,i) => (
            <div key={h.id} style={{display:"flex",alignItems:"center",padding:"8px 0",
              borderBottom:i<member.history.length-1?`1.5px solid ${c.light}`:"none"}}>
              <div style={{width:34,height:34,borderRadius:"50%",
                background:h.pts<0?"#FFD0D0":c.light,
                display:"flex",alignItems:"center",justifyContent:"center",
                fontSize:16,marginRight:10,flexShrink:0}}>
                {h.pts<0?"💦":"⭐"}
              </div>
              <div style={{flex:1}}>
                <div style={{fontWeight:700,fontSize:13,color:"#333"}}>{h.deed}</div>
                <div style={{fontSize:11,color:"#bbb"}}>{fmt(h.ts)}</div>
              </div>
              <div style={{fontFamily:"'Fredoka One',cursive",fontSize:15,
                color:h.pts<0?"#FF6B6B":c.main}}>
                {h.pts>=0?"+":""}{h.pts}pt
              </div>
            </div>
          ))}
        </div>
      )}

      <button onClick={()=>{if(window.confirm(`${member.name}を削除しますか？`))onDelete();}}
        style={{width:"100%",padding:"12px",borderRadius:17,
          background:"none",border:"2px solid #FFD0D0",
          color:"#FF6B6B",fontSize:14,fontWeight:800,fontFamily:"inherit"}}>
        🗑 {member.name}を削除する
      </button>
    </div>
  );
}

/* ══ ADD MEMBER ═════════════════════════════════════════════════════════════ */
function AddMemberView({ onAdd, onCancel }) {
  const [name,   setName]   = useState("");
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [ci,     setCi]     = useState(0);
  const c = PALETTE[ci];

  return (
    <div className="slide-in" style={{background:"white",borderRadius:24,
      padding:"22px 17px",border:`2.5px solid ${c.light}`,
      boxShadow:`0 5px 0 ${c.light}`}}>
      <div style={{fontFamily:"'Fredoka One',cursive",fontSize:21,
        color:"#FF6B9D",textAlign:"center",marginBottom:16}}>🌟 メンバーを追加</div>

      <div style={{textAlign:"center",marginBottom:16}}>
        <div style={{display:"inline-flex",width:84,height:84,borderRadius:"50%",
          background:`linear-gradient(135deg,${c.main},${c.dark})`,
          alignItems:"center",justifyContent:"center",fontSize:44,
          border:`3px solid ${c.dark}`,boxShadow:`0 4px 0 ${c.dark}`}}>{avatar}</div>
        {name && <div style={{marginTop:9,fontWeight:900,fontSize:17,color:"#333"}}>{name}</div>}
      </div>

      <div style={{marginBottom:14}}>
        <div style={{fontWeight:800,fontSize:12,color:"#aaa",marginBottom:6}}>なまえ</div>
        <input value={name} onChange={e=>setName(e.target.value)} placeholder="なまえを入力してね"
          style={{width:"100%",padding:"11px 15px",borderRadius:15,
            border:`2.5px solid ${c.light}`,fontSize:15,fontFamily:"inherit",
            outline:"none",background:"#FAFAFA"}}/>
      </div>

      <div style={{marginBottom:14}}>
        <div style={{fontWeight:800,fontSize:12,color:"#aaa",marginBottom:7}}>キャラクター</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:7}}>
          {AVATARS.map(a => (
            <button key={a} onClick={()=>setAvatar(a)} style={{
              width:44,height:44,borderRadius:11,fontSize:22,
              border:`2.5px solid ${avatar===a?c.main:"#eee"}`,
              background:avatar===a?c.light:"#f8f8f8",
              boxShadow:avatar===a?`0 3px 0 ${c.main}`:""}}>{a}</button>
          ))}
        </div>
      </div>

      <div style={{marginBottom:20}}>
        <div style={{fontWeight:800,fontSize:12,color:"#aaa",marginBottom:7}}>カラー</div>
        <div style={{display:"flex",gap:10}}>
          {PALETTE.map((p,i) => (
            <button key={i} onClick={()=>setCi(i)} style={{
              width:34,height:34,borderRadius:"50%",background:p.main,
              border:`3px solid ${ci===i?"#333":"transparent"}`,
              boxShadow:ci===i?`0 3px 0 ${p.dark}`:"",transition:"all .15s"}}/>
          ))}
        </div>
      </div>

      <div style={{display:"flex",gap:9}}>
        <button onClick={onCancel} style={{flex:1,padding:"12px",borderRadius:15,
          background:"white",border:"2.5px solid #eee",
          fontWeight:800,fontSize:14,fontFamily:"inherit",color:"#aaa"}}>キャンセル</button>
        <button onClick={()=>{if(name.trim())onAdd(name.trim(),avatar,ci);}}
          disabled={!name.trim()}
          style={{flex:2,padding:"12px",borderRadius:15,
            background:name.trim()?`linear-gradient(135deg,${c.main},${c.dark})`:"#eee",
            border:`2.5px solid ${name.trim()?c.dark:"#ddd"}`,
            color:"white",fontWeight:900,fontSize:15,fontFamily:"inherit",
            boxShadow:name.trim()?`0 4px 0 ${c.dark}`:"none",
            cursor:name.trim()?"pointer":"not-allowed"}}>✨ ついかする</button>
      </div>
    </div>
  );
}
