import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "care_obs_v2";

const TIME_SLOTS = [
  "09:00","09:30","10:00","10:30","11:00","11:30",
  "12:00","12:30","13:00","13:30","14:00","14:30",
  "15:00","15:30","16:00","16:30","17:00"
];

const EMOTIONS = ["기쁨","보통","슬픔","화남","불안","피곤","흥분","혼란"];
const EMOTION_ICONS = { "기쁨":"😊","보통":"😐","슬픔":"😔","화남":"😠","불안":"😰","피곤":"😴","흥분":"😄","혼란":"🤔" };
const STATES = ["활동적","협조적","거부적","자해행동","상동행동","발화많음","발화적음","졸림","집중","산만"];

const P = {
  navy:    "#1B2A4A",
  navyMid: "#2C3F6B",
  navyLight:"#3D5490",
  cream:   "#F5F0E8",
  creamDark:"#EDE6D6",
  gold:    "#B8973A",
  goldLight:"#D4B060",
  sand:    "#C8B99A",
  textDark:"#1B2A4A",
  textMid: "#4A5568",
  textLight:"#7A8499",
  white:   "#FFFFFF",
  border:  "#D6CCB8",
  borderLight:"#E8E2D6",
  success: "#2D6A4F",
  danger:  "#8B2635",
  warn:    "#7D5A1E",
};

const USER_HUES = ["#2C3F6B","#5C4033","#2D4A3E","#4A3B6B","#5C4420","#1E4A5C"];

const LIFE_GOAL_A = ["사람","문화","목적","소속","장소","일상과 일례","삶의 리듬","기타"];
const LIFE_GOAL_B = ["건강","안전한 가치","두려움","기타"];
const SUPPORT_CATS = [
  "1. 가정생활","2. 지역사회생활","3. 평생학습 / 자기계발",
  "4. 낮활동","5. 취미와 레저","6. 건강과 안전",
  "7. 권리 옹호","8. 보조기기","9. 행동 및 특별한 지원",
];

function initStorage() {
  try {
    const r = localStorage.getItem(STORAGE_KEY);
    const d = r ? JSON.parse(r) : { users:[], observations:{}, plans:{}, aiLogs:{} };
    if (!d.aiLogs) d.aiLogs = {};
    return d;
  } catch { return { users:[], observations:{}, plans:{}, aiLogs:{} }; }
}
function saveStorage(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
}

async function askClaude(prompt, maxTokens=2000) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({
      model:"claude-sonnet-4-20250514", max_tokens:maxTokens,
      messages:[{role:"user",content:prompt}]
    })
  });
  const data = await res.json();
  return data.content?.map(b=>b.text||"").join("")||"";
}

function Avatar({ name, size=40, hue }) {
  return (
    <div style={{
      width:size,height:size,borderRadius:"50%",
      background:hue||P.navyMid,
      border:`2px solid ${P.gold}`,
      display:"flex",alignItems:"center",justifyContent:"center",
      fontSize:size*0.33,fontWeight:600,color:P.white,flexShrink:0,
      letterSpacing:"0.04em",
    }}>{(name||"?").slice(0,2)}</div>
  );
}

function Pill({ label, variant="navy" }) {
  const v = {
    navy:{bg:"#E8ECF5",color:P.navyMid,border:"#B8C4DC"},
    gold:{bg:"#F5EED8",color:P.warn,border:P.gold},
    green:{bg:"#E4F0EA",color:P.success,border:"#A8D4B8"},
    red:{bg:"#F5E4E6",color:P.danger,border:"#D4A0A8"},
    sand:{bg:P.creamDark,color:P.textMid,border:P.border},
  }[variant]||{bg:"#E8ECF5",color:P.navyMid,border:"#B8C4DC"};
  return (
    <span style={{
      background:v.bg,color:v.color,border:`1px solid ${v.border}`,
      borderRadius:4,padding:"2px 8px",fontSize:11,fontWeight:500,letterSpacing:"0.04em",
    }}>{label}</span>
  );
}

function Card({ children, style, accent }) {
  return (
    <div style={{
      background:P.white,border:`1px solid ${P.border}`,
      borderTop:accent?`3px solid ${P.gold}`:`1px solid ${P.border}`,
      borderRadius:8,padding:"1.25rem 1.5rem",...style
    }}>{children}</div>
  );
}

function SecTitle({ children }) {
  return (
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
      <div style={{width:3,height:16,background:P.gold,borderRadius:2}} />
      <h3 style={{margin:0,fontSize:15,fontWeight:600,color:P.navy,letterSpacing:"0.02em"}}>{children}</h3>
    </div>
  );
}

function Btn({ children, onClick, disabled, variant="outline", style:sx }) {
  const base = {
    padding:"8px 18px",borderRadius:5,fontSize:13,
    cursor:disabled?"not-allowed":"pointer",
    fontWeight:500,letterSpacing:"0.04em",
    transition:"all 0.15s",opacity:disabled?0.5:1,border:"1px solid",
  };
  const v = {
    outline:{background:"transparent",borderColor:P.navyMid,color:P.navy},
    primary:{background:P.navy,borderColor:P.navy,color:P.white},
    gold:{background:P.gold,borderColor:P.gold,color:P.white},
    ghost:{background:"transparent",borderColor:"transparent",color:P.textMid},
  }[variant]||{};
  return <button onClick={onClick} disabled={disabled} style={{...base,...v,...sx}}>{children}</button>;
}

function Modal({ children, onClose, title, width=560 }) {
  return (
    <div style={{
      position:"fixed",inset:0,background:"rgba(27,42,74,0.55)",
      zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem",
    }}>
      <div style={{
        background:P.white,border:`1px solid ${P.border}`,
        borderTop:`4px solid ${P.gold}`,borderRadius:10,
        width,maxWidth:"95vw",maxHeight:"88vh",overflowY:"auto",padding:"1.75rem 2rem",
      }}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
          <h2 style={{margin:0,fontSize:20,fontWeight:600,color:P.navy,letterSpacing:"0.02em"}}>{title}</h2>
          <button onClick={onClose} style={{border:"none",background:"none",fontSize:20,cursor:"pointer",color:P.textLight}}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function FL({ label, children }) {
  return (
    <div style={{marginBottom:14}}>
      <label style={{display:"block",fontSize:11,color:P.textMid,letterSpacing:"0.08em",
        textTransform:"uppercase",marginBottom:5}}>{label}</label>
      {children}
    </div>
  );
}

const inputStyle = {
  width:"100%",boxSizing:"border-box",padding:"8px 12px",fontSize:14,
  border:`1px solid ${P.border}`,borderRadius:5,background:P.cream,
  color:P.textDark,outline:"none",fontFamily:"inherit",
};

function EInput(props) { return <input {...props} style={inputStyle} />; }
function ETextarea({ rows=3, ...props }) {
  return <textarea rows={rows} {...props} style={{...inputStyle,resize:"vertical"}} />;
}
function ESelect({ children, ...props }) {
  return (
    <select {...props} style={{...inputStyle,padding:"6px 10px",fontSize:13}}>
      {children}
    </select>
  );
}

function Divider() {
  return <div style={{height:1,background:`linear-gradient(to right,${P.gold},transparent)`,margin:"1.5rem 0"}} />;
}

// ── 출력용 텍스트 생성 헬퍼 ──────────────────────────────────────
function buildPlanText(user, pl) {
  const line = (n=40) => "─".repeat(n);
  const rows = [];
  rows.push("【 개인별 지원계획서 】");
  rows.push(line());
  rows.push(`이름: ${user.name||""}    생년월일: ${user.birth||""}    작성일: ${new Date().toLocaleDateString("ko-KR")}`);
  rows.push(line());

  rows.push("\n▌ 가. 일어난 일 기록\n");
  if(!(pl.incidents||[]).length) {
    rows.push("  (기록 없음)");
  } else {
    pl.incidents.forEach((inc,i)=>{
      rows.push(`  [${i+1}] 일시: ${inc.date}  /  같이 있었던 사람: ${inc.who}  /  작성자: ${inc.writer}`);
      rows.push(`      일어난 일: ${inc.event}`);
      rows.push(`      OK 되는 것: ${inc.ok}`);
      rows.push(`      NOT OK 되는 것: ${inc.notOk}`);
      rows.push("");
    });
  }

  rows.push(line());
  rows.push("\n▌ 나. 맞춤계획\n");

  rows.push("  ① 삶의 목적");
  rows.push("  [나에게 중요한 것]");
  LIFE_GOAL_A.forEach(cat=>{
    const v=(pl.lifeGoalA||{})[cat];
    if(v) rows.push(`    · ${cat}: ${v}`);
  });
  rows.push("  [나를 위해 중요한 것]");
  LIFE_GOAL_B.forEach(cat=>{
    const v=(pl.lifeGoalB||{})[cat];
    if(v) rows.push(`    · ${cat}: ${v}`);
  });

  rows.push("\n  ② 필요 지원");
  SUPPORT_CATS.forEach(cat=>{
    const v=(pl.supports||{})[cat];
    if(v) rows.push(`    · ${cat}: ${v}`);
  });

  if(pl.outcomes) {
    rows.push(`\n  ③ 성과 목적\n    ${pl.outcomes}`);
  }

  if((pl.strategies||[]).length) {
    rows.push("\n  ④ 전략 설계");
    pl.strategies.forEach((s,i)=>{
      rows.push(`    [${i+1}] 누가: ${s.who} / 언제: ${s.when} / 어떻게: ${s.how} / 목표치: ${s.target}`);
    });
  }
  rows.push("\n"+line());
  return rows.join("\n");
}

function buildObsText(user, date, obs) {
  const line = (n=40) => "─".repeat(n);
  const rows = [];
  rows.push("【 일일 관찰 기록지 】");
  rows.push(line());
  rows.push(`이름: ${user.name||""}    날짜: ${date}    생년월일: ${user.birth||""}`);
  rows.push(line());
  rows.push("\n▌ 시간대별 관찰\n");
  const slots = Object.entries(obs.timeObs||{}).filter(([,v])=>v.emotion||v.state||v.note);
  if(!slots.length) rows.push("  (기록 없음)");
  else slots.forEach(([time,v])=>{
    rows.push(`  ${time}  감정: ${v.emotion||"-"}  상태: ${v.state||"-"}  내용: ${v.note||""}`);
  });
  if(obs.summary) { rows.push("\n▌ 하루 총 평가\n"); rows.push("  "+obs.summary); }
  if(obs.special) { rows.push("\n▌ 특이사항\n"); rows.push("  ⚠ "+obs.special); }
  if((obs.comments||[]).length) {
    rows.push("\n▌ 코멘트\n");
    obs.comments.forEach(c=>{
      rows.push(`  [${c.author}] ${new Date(c.at).toLocaleString("ko-KR")}`);
      rows.push(`  ${c.text}`);
      rows.push("");
    });
  }
  rows.push(line());
  return rows.join("\n");
}

function buildRangeSummaryText(user, obsList, periodLabel) {
  const line = (n=40) => "─".repeat(n);
  const rows = [];
  rows.push("【 기간별 관찰 요약 】");
  rows.push(line());
  rows.push(`이름: ${user.name||""}    기간: ${periodLabel}    총 ${obsList.length}일`);
  rows.push(line());
  const emotions={}, states={};
  obsList.forEach(([,v])=>Object.values(v.timeObs||{}).forEach(s=>{
    if(s.emotion) emotions[s.emotion]=(emotions[s.emotion]||0)+1;
    if(s.state) states[s.state]=(states[s.state]||0)+1;
  }));
  rows.push("\n▌ 감정 분포\n");
  Object.entries(emotions).sort((a,b)=>b[1]-a[1]).forEach(([e,c])=>rows.push(`  ${e}: ${c}회`));
  rows.push("\n▌ 상태 분포\n");
  Object.entries(states).sort((a,b)=>b[1]-a[1]).forEach(([s,c])=>rows.push(`  ${s}: ${c}회`));
  rows.push("\n▌ 일별 기록\n");
  obsList.forEach(([k,v])=>{
    const d=k.replace(user.id+"_","");
    rows.push(`  ${d}  ${v.special?"[특이]":""}  ${v.summary?v.summary.slice(0,40)+(v.summary.length>40?"...":""):"-"}`);
  });
  rows.push("\n"+line());
  return rows.join("\n");
}

function buildProfileText(user, pl, aiText) {
  const line = (n=40) => "─".repeat(n);
  const rows = [];
  rows.push("【 이용자 프로필 카드 】");
  rows.push(line());
  rows.push(`이름: ${user.name||""}    생년월일: ${user.birth||""}`);
  rows.push(`연락처: ${user.phone||""}    주소: ${user.address||""}`);
  rows.push(`비상연락처: ${user.emergency||""} ${user.emergencyPhone||""}`);
  if(user.note) rows.push(`메모: ${user.note}`);
  if(aiText) {
    rows.push("\n▌ AI 특성 파악\n");
    rows.push(aiText);
  }
  rows.push("\n"+line());
  return rows.join("\n");
}

// ── 출력/복사 모달 ────────────────────────────────────────────────
function PrintModal({ title, textContent, htmlContent, onClose }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(textContent).then(()=>{
      setCopied(true);
      setTimeout(()=>setCopied(false), 2000);
    });
  };
  const print = () => {
    const w = window.open("","_blank","width=800,height=900");
    w.document.write(`<!DOCTYPE html><html><head>
      <meta charset="utf-8"/>
      <title>${title}</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        body{font-family:'Noto Sans KR',sans-serif;color:#1B2A4A;background:#fff;padding:0;}
        @page{size:A4;margin:20mm 18mm 20mm 18mm;}
        @media print{.no-print{display:none!important;}}
        .no-print{position:fixed;top:16px;right:16px;display:flex;gap:8px;z-index:99;}
        .no-print button{padding:8px 18px;border:none;border-radius:5px;cursor:pointer;font-size:13px;font-family:inherit;}
        .btn-print{background:#1B2A4A;color:#fff;}
        .btn-close{background:#eee;color:#333;}
        .doc{max-width:680px;margin:0 auto;padding:24px;}
        .doc-header{border-bottom:3px solid #B8973A;padding-bottom:16px;margin-bottom:24px;}
        .doc-title{font-size:22px;font-weight:700;color:#1B2A4A;letter-spacing:0.02em;margin-bottom:8px;}
        .doc-meta{font-size:13px;color:#7A8499;display:flex;gap:20px;flex-wrap:wrap;}
        .doc-meta span strong{color:#1B2A4A;}
        .section{margin-bottom:24px;}
        .section-label{display:inline-block;background:#1B2A4A;color:#fff;
          font-size:11px;font-weight:600;letter-spacing:0.08em;padding:3px 10px;
          border-radius:3px;margin-bottom:12px;}
        .sub-label{font-size:11px;font-weight:600;color:#3D5490;letter-spacing:0.06em;
          text-transform:uppercase;margin-bottom:8px;display:flex;align-items:center;gap:6px;}
        .sub-label::before{content:'';display:inline-block;width:4px;height:4px;
          border-radius:50%;background:#B8973A;}
        .block{border:1px solid #E8E2D6;border-radius:6px;overflow:hidden;margin-bottom:12px;}
        .block-head{padding:7px 12px;font-size:11px;font-weight:600;color:#fff;letter-spacing:0.06em;}
        .block-body{padding:12px;display:grid;grid-template-columns:1fr 1fr;gap:10px 20px;}
        .cat-item .cat-name{font-size:10px;font-weight:600;letter-spacing:0.07em;text-transform:uppercase;
          margin-bottom:3px;color:#3D5490;}
        .cat-item .cat-val{font-size:13px;line-height:1.7;color:#4A5568;}
        .incident{background:#F5F0E8;border:1px solid #D6CCB8;border-radius:5px;
          padding:10px 12px;margin-bottom:8px;font-size:13px;}
        .incident-head{display:flex;gap:16px;margin-bottom:6px;color:#7A8499;}
        .incident-head strong{color:#1B2A4A;}
        .badge{display:inline-block;border-radius:3px;padding:2px 8px;font-size:11px;font-weight:600;}
        .badge-ok{background:#E4F0EA;color:#2D6A4F;border:1px solid #A8D4B8;}
        .badge-notok{background:#F5E4E6;color:#8B2635;border:1px solid #D4A0A8;}
        .strategy-grid{display:grid;grid-template-columns:1fr 1fr 2fr 1fr;gap:8px;
          background:#F5F0E8;border:1px solid #D6CCB8;border-radius:5px;padding:10px 12px;margin-bottom:6px;}
        .strategy-grid .s-label{font-size:10px;color:#7A8499;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:3px;}
        .strategy-grid .s-val{font-size:13px;color:#4A5568;}
        table{width:100%;border-collapse:collapse;font-size:13px;}
        th{background:#1B2A4A;color:#C8B99A;padding:7px 10px;font-size:11px;
          letter-spacing:0.06em;text-align:left;font-weight:500;text-transform:uppercase;}
        td{padding:7px 10px;border-bottom:1px solid #E8E2D6;color:#4A5568;}
        tr:nth-child(even) td{background:#F5F0E8;}
        .summary-box{background:#F5F0E8;border:1px solid #D6CCB8;border-radius:5px;
          padding:12px;font-size:14px;line-height:1.8;color:#4A5568;margin-bottom:10px;}
        .special-box{background:#FDF6E8;border:1px solid #B8973A;border-left:4px solid #B8973A;
          border-radius:5px;padding:12px;font-size:14px;line-height:1.8;color:#7D5A1E;}
        .comment-item{border-left:3px solid #B8973A;padding:8px 12px;margin-bottom:8px;
          background:#F5F0E8;border-radius:0 5px 5px 0;}
        .comment-meta{font-size:11px;color:#7A8499;margin-bottom:4px;}
        .comment-meta strong{color:#1B2A4A;}
        .comment-text{font-size:13px;line-height:1.6;color:#4A5568;}
        .profile-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 20px;margin-bottom:16px;}
        .profile-row .p-label{font-size:11px;color:#7A8499;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:3px;}
        .profile-row .p-val{font-size:14px;color:#1B2A4A;}
        .ai-box{background:#F5F0E8;border:1px solid #D6CCB8;border-radius:6px;
          padding:14px;font-size:13px;line-height:1.9;color:#4A5568;white-space:pre-wrap;}
        .footer{margin-top:32px;padding-top:12px;border-top:1px solid #D6CCB8;
          font-size:11px;color:#7A8499;display:flex;justify-content:space-between;}
        .range-stat{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;}
        .stat-card{background:#F5F0E8;border:1px solid #D6CCB8;border-radius:6px;padding:12px;}
        .stat-card-title{font-size:11px;font-weight:600;color:#3D5490;letter-spacing:0.06em;
          text-transform:uppercase;margin-bottom:10px;}
        .stat-bar-row{display:flex;align-items:center;gap:8px;margin-bottom:6px;}
        .stat-bar-label{font-size:12px;min-width:70px;color:#4A5568;}
        .stat-bar-wrap{flex:1;height:5px;background:#D6CCB8;border-radius:3px;}
        .stat-bar-fill{height:100%;background:#3D5490;border-radius:3px;}
        .stat-bar-cnt{font-size:11px;color:#7A8499;min-width:20px;}
      </style>
    </head><body>
    <div class="no-print">
      <button class="btn-print" onclick="window.print()">인쇄 / PDF 저장</button>
      <button class="btn-close" onclick="window.close()">닫기</button>
    </div>
    <div class="doc">${htmlContent}</div>
    <script>
      window.onafterprint = function(){ window.close(); }
    </script>
    </body></html>`);
    w.document.close();
  };
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(27,42,74,0.6)",
      zIndex:300,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem"}}>
      <div style={{background:P.white,border:`1px solid ${P.border}`,borderTop:`4px solid ${P.gold}`,
        borderRadius:10,width:680,maxWidth:"95vw",maxHeight:"88vh",
        display:"flex",flexDirection:"column"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",
          padding:"1.25rem 1.5rem",borderBottom:`1px solid ${P.border}`}}>
          <h2 style={{margin:0,fontSize:18,fontWeight:600,color:P.navy}}>{title}</h2>
          <button onClick={onClose} style={{border:"none",background:"none",fontSize:20,
            cursor:"pointer",color:P.textLight}}>✕</button>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:"1.25rem 1.5rem"}}>
          <iframe
            srcDoc={`<!DOCTYPE html><html><head><meta charset="utf-8"/>
              <style>
                *{box-sizing:border-box;margin:0;padding:0;}
                body{font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;
                  color:#1B2A4A;background:#fff;padding:20px;}
              </style></head>
              <body><div style="max-width:640px;margin:0 auto">${htmlContent}</div></body></html>`}
            style={{width:"100%",height:480,border:`1px solid ${P.border}`,
              borderRadius:6,background:P.white}}
            title="미리보기"
          />
        </div>
        <div style={{padding:"1rem 1.5rem",borderTop:`1px solid ${P.border}`,
          display:"flex",gap:8,justifyContent:"flex-end",background:P.cream,borderRadius:"0 0 10px 10px"}}>
          <Btn onClick={onClose} variant="ghost">닫기</Btn>
          <Btn onClick={copy} variant="outline">
            {copied ? "복사됨 ✓" : "텍스트 복사"}
          </Btn>
          <Btn onClick={print} variant="gold">인쇄 / PDF 저장</Btn>
        </div>
      </div>
    </div>
  );
}

function CatBlock({ title, subtitle, color, children }) {
  return (
    <div style={{border:`1px solid ${color}22`,borderRadius:8,overflow:"hidden",marginBottom:16}}>
      <div style={{background:color,padding:"8px 14px"}}>
        <div style={{fontSize:12,fontWeight:600,color:"#fff",letterSpacing:"0.06em"}}>{title}</div>
        {subtitle&&<div style={{fontSize:11,color:"rgba(255,255,255,0.75)",marginTop:2}}>{subtitle}</div>}
      </div>
      <div style={{padding:"14px",background:"#fff"}}>{children}</div>
    </div>
  );
}

export default function App() {
  const [db, setDb] = useState(initStorage);
  const [view, setView] = useState("dashboard");
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0,10));
  const [modal, setModal] = useState(null);
  const [tab, setTab] = useState("daily");
  const [aiResult, setAiResult] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMonth, setAiMonth] = useState(new Date().toISOString().slice(0,7));
  const [aiRequester, setAiRequester] = useState("");

  const save = useCallback((d)=>{ setDb(d); saveStorage(d); },[]);
  const hue = u => USER_HUES[db.users.indexOf(u)%USER_HUES.length];
  const todayStr = new Date().toLocaleDateString("ko-KR",{year:"numeric",month:"long",day:"numeric",weekday:"long"});

  function AddUserModal() {
    const [f, setF] = useState({name:"",birth:"",phone:"",address:"",emergency:"",emergencyPhone:"",note:""});
    const u = k => e => setF(p=>({...p,[k]:e.target.value}));
    const submit = () => {
      if (!f.name.trim()) return;
      save({...db,users:[...db.users,{...f,id:Date.now().toString()}]});
      setModal(null);
    };
    return (
      <Modal title="이용자 등록" onClose={()=>setModal(null)} width={520}>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
          <FL label="이름 *"><EInput value={f.name} onChange={u("name")} /></FL>
          <FL label="생년월일"><EInput type="date" value={f.birth} onChange={u("birth")} /></FL>
          <FL label="연락처"><EInput type="tel" value={f.phone} onChange={u("phone")} /></FL>
          <FL label="비상연락처 이름"><EInput value={f.emergency} onChange={u("emergency")} /></FL>
        </div>
        <FL label="주소"><EInput value={f.address} onChange={u("address")} /></FL>
        <FL label="비상연락처 번호"><EInput type="tel" value={f.emergencyPhone} onChange={u("emergencyPhone")} /></FL>
        <FL label="특이사항 / 메모"><ETextarea value={f.note} onChange={u("note")} /></FL>
        <Divider />
        <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}>
          <Btn onClick={()=>setModal(null)}>취소</Btn>
          <Btn onClick={submit} variant="gold">등록하기</Btn>
        </div>
      </Modal>
    );
  }

  function ObsModal({ user }) {
    const key = `${user.id}_${selectedDate}`;
    const ex = db.observations[key]||{timeObs:{},summary:"",special:"",comments:[],writers:[]};
    const [to, setTo] = useState(ex.timeObs);
    const [sum, setSum] = useState(ex.summary);
    const [sp, setSp] = useState(ex.special);
    const [writer, setWriter] = useState("");
    const slot = (s,f,v) => setTo(p=>({...p,[s]:{...(p[s]||{}),[f]:v}}));
    const doSave = () => {
      const newWriter = writer.trim();
      const prevWriters = ex.writers||[];
      const writerEntry = newWriter
        ? [...prevWriters.filter(w=>w.name!==newWriter),
           {name:newWriter, at:new Date().toISOString()}]
        : prevWriters;
      save({...db,observations:{...db.observations,[key]:{
        timeObs:to, summary:sum, special:sp,
        comments:ex.comments, writers:writerEntry
      }}});
      setModal(null);
    };
    return (
      <Modal title={`${user.name} — ${selectedDate} 관찰 기록`} onClose={()=>setModal(null)} width={720}>
        {/* 작성자 입력 */}
        <div style={{background:P.cream,border:`1px solid ${P.border}`,borderRadius:6,
          padding:"10px 14px",marginBottom:16,display:"flex",alignItems:"center",gap:12}}>
          <div style={{fontSize:11,color:P.textMid,letterSpacing:"0.06em",textTransform:"uppercase",
            whiteSpace:"nowrap"}}>작성자</div>
          <EInput value={writer} onChange={e=>setWriter(e.target.value)}
            placeholder="담당자 이름 입력 (저장 시 기록됩니다)" />
          {(ex.writers||[]).length>0&&(
            <div style={{fontSize:11,color:P.textLight,whiteSpace:"nowrap"}}>
              기존: {ex.writers.map(w=>w.name).join(", ")}
            </div>
          )}
        </div>
        <SecTitle>시간대별 관찰</SecTitle>
        <div style={{border:`1px solid ${P.border}`,borderRadius:6,overflow:"hidden",marginBottom:20}}>
          <table style={{width:"100%",fontSize:13,borderCollapse:"collapse"}}>
            <thead>
              <tr style={{background:P.navy}}>
                {["시간","감정","상태","관찰 내용"].map(h=>(
                  <th key={h} style={{padding:"8px 10px",color:P.sand,fontWeight:500,
                    fontSize:11,letterSpacing:"0.06em",textAlign:"left",textTransform:"uppercase"}}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TIME_SLOTS.map((s,i)=>(
                <tr key={s} style={{background:i%2===0?P.white:P.cream,borderBottom:`1px solid ${P.borderLight}`}}>
                  <td style={{padding:"5px 10px",fontWeight:600,color:P.navyMid,whiteSpace:"nowrap",width:60}}>{s}</td>
                  <td style={{padding:"4px 6px",width:130}}>
                    <ESelect value={to[s]?.emotion||""} onChange={e=>slot(s,"emotion",e.target.value)}>
                      <option value="">—</option>
                      {EMOTIONS.map(em=><option key={em} value={em}>{EMOTION_ICONS[em]} {em}</option>)}
                    </ESelect>
                  </td>
                  <td style={{padding:"4px 6px",width:110}}>
                    <ESelect value={to[s]?.state||""} onChange={e=>slot(s,"state",e.target.value)}>
                      <option value="">—</option>
                      {STATES.map(st=><option key={st} value={st}>{st}</option>)}
                    </ESelect>
                  </td>
                  <td style={{padding:"4px 6px"}}>
                    <input value={to[s]?.note||""} onChange={e=>slot(s,"note",e.target.value)}
                      placeholder="기록..." style={{width:"100%",boxSizing:"border-box",padding:"5px 8px",
                        fontSize:13,border:`1px solid ${P.borderLight}`,borderRadius:4,background:"transparent"}} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <FL label="하루 총 평가">
          <ETextarea value={sum} onChange={e=>setSum(e.target.value)} placeholder="오늘 하루 전반적인 평가..." />
        </FL>
        <FL label="특이사항">
          <ETextarea rows={2} value={sp} onChange={e=>setSp(e.target.value)} placeholder="특이사항이나 주요 사건..." />
        </FL>
        <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}>
          <Btn onClick={()=>setModal(null)}>취소</Btn>
          <Btn onClick={doSave} variant="gold">저장</Btn>
        </div>
      </Modal>
    );
  }

  function CommentModal({ user }) {
    const key = `${user.id}_${selectedDate}`;
    const ex = db.observations[key]||{timeObs:{},summary:"",special:"",comments:[]};
    const [author,setAuthor] = useState("");
    const [text,setText] = useState("");
    const add = () => {
      if(!author.trim()||!text.trim()) return;
      save({...db,observations:{...db.observations,[key]:{...ex,
        comments:[...(ex.comments||[]),{author,text,at:new Date().toISOString()}]}}});
      setAuthor(""); setText("");
    };
    const obs = db.observations[key];
    return (
      <Modal title={`코멘트 — ${user.name} (${selectedDate})`} onClose={()=>setModal(null)} width={520}>
        <div style={{marginBottom:16}}>
          {!(obs?.comments?.length) && <p style={{color:P.textLight,fontSize:14,fontStyle:"italic"}}>아직 코멘트가 없습니다.</p>}
          {(obs?.comments||[]).map((c,i)=>(
            <div key={i} style={{borderLeft:`3px solid ${P.gold}`,padding:"10px 14px",
              marginBottom:10,background:P.cream,borderRadius:"0 6px 6px 0"}}>
              <div style={{fontSize:11,color:P.textMid,marginBottom:5,letterSpacing:"0.04em"}}>
                <strong style={{color:P.navy}}>{c.author}</strong>&nbsp;·&nbsp;{new Date(c.at).toLocaleString("ko-KR")}
              </div>
              <div style={{fontSize:14,lineHeight:1.6}}>{c.text}</div>
            </div>
          ))}
        </div>
        <Divider />
        <FL label="작성자"><EInput value={author} onChange={e=>setAuthor(e.target.value)} /></FL>
        <FL label="코멘트 내용"><ETextarea value={text} onChange={e=>setText(e.target.value)} /></FL>
        <Btn onClick={add} variant="primary">코멘트 추가</Btn>
      </Modal>
    );
  }



  function PlanModal({ user }) {
    const ex = db.plans[user.id]||{
      incidents:[],
      lifeGoalA:{},
      lifeGoalB:{},
      supports:{},
      outcomes:"",
      strategies:[],
    };
    const [incidents,setIncidents] = useState(ex.incidents||[]);
    const [lifeGoalA,setLifeGoalA] = useState(ex.lifeGoalA||{});
    const [lifeGoalB,setLifeGoalB] = useState(ex.lifeGoalB||{});
    const [supports,setSupports] = useState(ex.supports||{});
    const [outcomes,setOutcomes] = useState(ex.outcomes||"");
    const [strategies,setStrategies] = useState(ex.strategies||[]);
    const [ni,setNi] = useState({date:"",event:"",who:"",ok:"",notOk:"",writer:""});
    const [ns,setNs] = useState({who:"",when:"",how:"",target:""});
    const [planSection,setPlanSection] = useState("life");

    const doSave = () => {
      save({...db,plans:{...db.plans,[user.id]:{incidents,lifeGoalA,lifeGoalB,supports,outcomes,strategies}}});
      setModal(null);
    };

    const PLAN_TABS = [{id:"life",label:"① 삶의 목적"},{id:"support",label:"② 필요 지원"},{id:"outcome",label:"③ 성과 목적"},{id:"strategy",label:"④ 전략 설계"}];

    return (
      <Modal title={`개인별 지원계획 — ${user.name}`} onClose={()=>setModal(null)} width={760}>

        <Pill label="가. 일어난 일 기록" variant="navy" />
        <div style={{marginTop:12,marginBottom:8}}>
          {incidents.map(inc=>(
            <div key={inc.id} style={{background:P.cream,border:`1px solid ${P.border}`,
              borderRadius:6,padding:"10px 14px",marginBottom:8,fontSize:13}}>
              <div style={{display:"flex",gap:16,marginBottom:6,color:P.textMid}}>
                <strong style={{color:P.navy}}>{inc.date}</strong>
                <span>같이: {inc.who}</span><span>작성: {inc.writer}</span>
              </div>
              <div style={{marginBottom:8}}>{inc.event}</div>
              <div style={{display:"flex",gap:16}}>
                <span><Pill label="OK" variant="green"/>&ensp;{inc.ok}</span>
                <span><Pill label="NOT OK" variant="red"/>&ensp;{inc.notOk}</span>
              </div>
            </div>
          ))}
        </div>
        <div style={{border:`1px dashed ${P.border}`,borderRadius:6,padding:"12px 14px",marginBottom:24,background:P.cream}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
            <FL label="일시"><EInput type="date" value={ni.date} onChange={e=>setNi(p=>({...p,date:e.target.value}))} /></FL>
            <FL label="같이 있었던 사람"><EInput value={ni.who} onChange={e=>setNi(p=>({...p,who:e.target.value}))} /></FL>
          </div>
          <FL label="일어난 일"><ETextarea rows={2} value={ni.event} onChange={e=>setNi(p=>({...p,event:e.target.value}))} /></FL>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
            <FL label="OK 되는 것"><EInput value={ni.ok} onChange={e=>setNi(p=>({...p,ok:e.target.value}))} /></FL>
            <FL label="NOT OK 되는 것"><EInput value={ni.notOk} onChange={e=>setNi(p=>({...p,notOk:e.target.value}))} /></FL>
          </div>
          <div style={{display:"flex",alignItems:"flex-end",gap:8}}>
            <div style={{flex:1}}><FL label="작성자"><EInput value={ni.writer} onChange={e=>setNi(p=>({...p,writer:e.target.value}))} /></FL></div>
            <Btn variant="outline" style={{marginBottom:14}} onClick={()=>{
              if(!ni.event.trim()) return;
              setIncidents(p=>[...p,{...ni,id:Date.now()}]);
              setNi({date:"",event:"",who:"",ok:"",notOk:"",writer:""});
            }}>+ 추가</Btn>
          </div>
        </div>

        <Pill label="나. 맞춤계획" variant="navy" />

        <div style={{display:"flex",gap:0,margin:"14px 0 20px",borderBottom:`1px solid ${P.border}`}}>
          {PLAN_TABS.map(t=>(
            <button key={t.id} onClick={()=>setPlanSection(t.id)} style={{
              padding:"7px 16px",cursor:"pointer",background:"transparent",border:"none",
              borderBottom:planSection===t.id?`2px solid ${P.gold}`:"2px solid transparent",
              color:planSection===t.id?P.navy:P.textMid,
              fontWeight:planSection===t.id?600:400,fontSize:13,marginBottom:-1,
            }}>{t.label}</button>
          ))}
        </div>

        {planSection==="life"&&(
          <div>
            <CatBlock title="나에게 중요한 것" subtitle="이용자가 소중히 여기는 것들" color={P.navyMid}>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
                {LIFE_GOAL_A.map(cat=>(
                  <div key={cat} style={{marginBottom:12}}>
                    <div style={{fontSize:11,fontWeight:600,color:P.navyLight,letterSpacing:"0.06em",
                      textTransform:"uppercase",marginBottom:5,display:"flex",alignItems:"center",gap:6}}>
                      <div style={{width:6,height:6,borderRadius:"50%",background:P.gold,flexShrink:0}}/>
                      {cat}
                    </div>
                    <ETextarea rows={2}
                      value={lifeGoalA[cat]||""}
                      onChange={e=>setLifeGoalA(p=>({...p,[cat]:e.target.value}))}
                      placeholder={`${cat}에 대해 기록...`}
                    />
                  </div>
                ))}
              </div>
            </CatBlock>

            <CatBlock title="나를 위해 중요한 것" subtitle="이용자의 건강과 안전을 위해 필요한 것들" color="#4A3B6B">
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
                {LIFE_GOAL_B.map(cat=>(
                  <div key={cat} style={{marginBottom:12}}>
                    <div style={{fontSize:11,fontWeight:600,color:"#4A3B6B",letterSpacing:"0.06em",
                      textTransform:"uppercase",marginBottom:5,display:"flex",alignItems:"center",gap:6}}>
                      <div style={{width:6,height:6,borderRadius:"50%",background:P.goldLight,flexShrink:0}}/>
                      {cat}
                    </div>
                    <ETextarea rows={2}
                      value={lifeGoalB[cat]||""}
                      onChange={e=>setLifeGoalB(p=>({...p,[cat]:e.target.value}))}
                      placeholder={`${cat}에 대해 기록...`}
                    />
                  </div>
                ))}
              </div>
            </CatBlock>
          </div>
        )}

        {planSection==="support"&&(
          <CatBlock title="필요 지원 영역" subtitle="각 생활 영역별 지원 내용을 작성하세요" color="#2D4A3E">
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
              {SUPPORT_CATS.map(cat=>(
                <div key={cat} style={{marginBottom:14}}>
                  <div style={{fontSize:11,fontWeight:600,color:"#2D4A3E",letterSpacing:"0.06em",
                    textTransform:"uppercase",marginBottom:5,display:"flex",alignItems:"center",gap:6}}>
                    <div style={{width:6,height:6,borderRadius:"50%",background:P.gold,flexShrink:0}}/>
                    {cat}
                  </div>
                  <ETextarea rows={3}
                    value={supports[cat]||""}
                    onChange={e=>setSupports(p=>({...p,[cat]:e.target.value}))}
                    placeholder={`${cat} 관련 지원 내용...`}
                  />
                </div>
              ))}
            </div>
          </CatBlock>
        )}

        {planSection==="outcome"&&(
          <div>
            <FL label="③ 성과 목적">
              <ETextarea rows={6} value={outcomes} onChange={e=>setOutcomes(e.target.value)}
                placeholder="이용자가 달성하고자 하는 구체적인 성과 목적을 작성해주세요..." />
            </FL>
          </div>
        )}

        {planSection==="strategy"&&(
          <div>
            <div style={{fontSize:11,color:P.textMid,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:12}}>④ 전략 설계</div>
            {strategies.map(s=>(
              <div key={s.id} style={{background:P.cream,border:`1px solid ${P.border}`,
                borderRadius:5,padding:"10px 14px",marginBottom:8,fontSize:13,color:P.textMid,
                display:"grid",gridTemplateColumns:"1fr 1fr 2fr 1fr",gap:8}}>
                <div><span style={{display:"block",fontSize:10,color:P.textLight,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:3}}>누가</span>{s.who}</div>
                <div><span style={{display:"block",fontSize:10,color:P.textLight,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:3}}>언제</span>{s.when}</div>
                <div><span style={{display:"block",fontSize:10,color:P.textLight,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:3}}>어떻게</span>{s.how}</div>
                <div><span style={{display:"block",fontSize:10,color:P.textLight,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:3}}>목표치</span>{s.target}</div>
              </div>
            ))}
            <div style={{border:`1px dashed ${P.border}`,borderRadius:6,padding:"14px",background:P.cream,marginTop:8}}>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 2fr 1fr auto",gap:8,alignItems:"flex-end"}}>
                {[["who","누가"],["when","언제"],["how","어떻게"],["target","목표치"]].map(([k,label])=>(
                  <div key={k}><FL label={label}><EInput value={ns[k]} onChange={e=>setNs(p=>({...p,[k]:e.target.value}))} /></FL></div>
                ))}
                <Btn variant="outline" style={{marginBottom:14}} onClick={()=>{
                  setStrategies(p=>[...p,{...ns,id:Date.now()}]);
                  setNs({who:"",when:"",how:"",target:""});
                }}>+</Btn>
              </div>
            </div>
          </div>
        )}

        <Divider />
        <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}>
          <Btn onClick={()=>setModal(null)}>취소</Btn>
          <Btn onClick={doSave} variant="gold">저장</Btn>
        </div>
      </Modal>
    );
  }

  async function genAI(user, type) {
    setAiLoading(true); setAiResult("");
    const obs = Object.entries(db.observations)
      .filter(([k])=>k.startsWith(user.id+"_"+(type==="monthly"?aiMonth:"")))
      .map(([k,v])=>({date:k.replace(user.id+"_",""),...v}))
      .slice(-30);
    const plan = db.plans[user.id];

    let prompt = "";
    if(type==="monthly") {
      prompt = `발달장애인 지원 전문가로서 ${aiMonth} 한 달 관찰 기록을 분석해주세요.\n이용자: ${user.name}\n${obs.map(o=>`[${o.date}] 총평:${o.summary||"없음"}/특이:${o.special||"없음"}`).join("\n")||"기록없음"}\n분석항목: 1.이달전반상태 2.변화경향 3.긍정성과와도전 4.다음달지원방향`;
    } else if(type==="profile") {
      prompt = `발달장애인 지원 전문 사회복지사입니다. 아래 정보로 신규 담당자용 특성 파악 보고서를 한국어로 작성하세요.\n이름:${user.name}|생년월일:${user.birth||"미기재"}|메모:${user.note||"없음"}\n최근관찰:\n${obs.map(o=>`[${o.date}] 총평:${o.summary||"없음"}/특이:${o.special||"없음"}`).join("\n")||"기록없음"}\n삶의목적:${(plan?.lifeGoalA&&Object.values(plan.lifeGoalA).join(", "))||"미작성"}\n항목: 1.전반적특성요약 2.주요감정행동패턴 3.효과적지원방법 4.주의사항 5.신규담당자권장접근법`;
    } else if(type==="plan") {
      const lifeGoalA = LIFE_GOAL_A.map(c=>`${c}: ${(plan?.lifeGoalA||{})[c]||"미작성"}`).join("\n");
      const lifeGoalB = LIFE_GOAL_B.map(c=>`${c}: ${(plan?.lifeGoalB||{})[c]||"미작성"}`).join("\n");
      const supports  = SUPPORT_CATS.map(c=>`${c}: ${(plan?.supports||{})[c]||"미작성"}`).join("\n");
      const incidents = (plan?.incidents||[]).map(inc=>`[${inc.date}] ${inc.event} / OK:${inc.ok} / NOT OK:${inc.notOk}`).join("\n");
      const strategies= (plan?.strategies||[]).map(s=>`누가:${s.who} 언제:${s.when} 어떻게:${s.how} 목표:${s.target}`).join("\n");
      const recentObs = Object.entries(db.observations)
        .filter(([k])=>k.startsWith(user.id+"_")).sort(([a],[b])=>b.localeCompare(a)).slice(0,20)
        .map(([k,v])=>`[${k.replace(user.id+"_","")}] ${v.summary||""}${v.special?" ⚠"+v.special:""}`).join("\n");

      prompt = `당신은 발달장애인 개인별 지원계획 전문 사회복지사입니다.
아래 이용자의 지원계획 전체 내용과 최근 관찰 기록을 바탕으로 종합 분석 보고서를 한국어로 작성해주세요.

이름: ${user.name} | 생년월일: ${user.birth||"미기재"}

[나에게 중요한 것]
${lifeGoalA}

[나를 위해 중요한 것]
${lifeGoalB}

[필요 지원 영역]
${supports}

[성과 목적]
${plan?.outcomes||"미작성"}

[전략 설계]
${strategies||"미작성"}

[일어난 일 기록]
${incidents||"없음"}

[최근 관찰 기록]
${recentObs||"없음"}

다음 6가지 항목으로 분석해주세요:
1. 지원계획 전반 검토 (작성 충실도 및 방향성 평가)
2. 삶의 목적 분석 (이용자가 중요시하는 가치와 욕구 해석)
3. 필요 지원 영역별 우선순위 제안
4. 관찰 기록과 지원계획의 연계성 분석 (계획과 실제 생활의 일치 여부)
5. 전략 실행 가능성 평가 및 보완 제안
6. 향후 지원계획 개선 방향`;
    }

    const result = await askClaude(prompt,
      type==="plan" ? 4000 : type==="profile" ? 2000 : 2000
    );

    // AI 분석 결과 저장
    const typeLabel = type==="profile"?"특성 파악":type==="monthly"?"월간 분석":"지원계획 분석";
    const logEntry = {
      id: Date.now().toString(),
      type,
      typeLabel,
      requester: aiRequester||"미기재",
      at: new Date().toISOString(),
      period: type==="monthly" ? aiMonth : new Date().toISOString().slice(0,10),
      result,
    };
    const userLogs = [...(db.aiLogs[user.id]||[]), logEntry];
    const newDb = {...db, aiLogs:{...db.aiLogs,[user.id]:userLogs}};
    save(newDb);

    setAiResult(result); setAiLoading(false);
  }

  function getStats(userId, month) {
    const obs = Object.entries(db.observations)
      .filter(([k])=>k.startsWith(userId+"_"+month)).map(([,v])=>v);
    const emotions={}, states={};
    obs.forEach(o=>Object.values(o.timeObs||{}).forEach(s=>{
      if(s.emotion) emotions[s.emotion]=(emotions[s.emotion]||0)+1;
      if(s.state) states[s.state]=(states[s.state]||0)+1;
    }));
    return {totalDays:obs.length,emotions,states};
  }

  function UserDetail({ user }) {
    const key = `${user.id}_${selectedDate}`;
    const obs = db.observations[key];
    const stats = getStats(user.id, aiMonth);
    const TABS = [
      {id:"daily",label:"일일 관찰"},
      {id:"monthly",label:"월간 현황"},
      {id:"plan",label:"지원계획"},
      {id:"profile",label:"기본 정보"},
      {id:"ai",label:"AI 분석"},
    ];
    return (
      <div>
        <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:24}}>
          <Btn onClick={()=>{setSelectedUser(null);setTab("daily");setAiResult("");}} variant="ghost">← 목록</Btn>
          <Avatar name={user.name} size={52} hue={hue(user)} />
          <div>
            <div style={{fontSize:22,fontWeight:600,color:P.navy}}>{user.name}</div>
            {user.birth&&<div style={{fontSize:13,color:P.textLight}}>{user.birth}</div>}
          </div>
        </div>

        <div style={{display:"flex",gap:0,marginBottom:20,borderBottom:`1px solid ${P.border}`}}>
          {TABS.map(t=>(
            <button key={t.id} onClick={()=>{setTab(t.id);setAiResult("");}} style={{
              padding:"9px 18px",cursor:"pointer",background:"transparent",border:"none",
              borderBottom:tab===t.id?`2px solid ${P.gold}`:"2px solid transparent",
              color:tab===t.id?P.navy:P.textMid,
              fontWeight:tab===t.id?600:400,fontSize:13,letterSpacing:"0.04em",marginBottom:-1,
            }}>{t.label}</button>
          ))}
        </div>

        {tab==="daily"&&(()=>{
          const [dailyView, setDailyView] = useState("record"); // "record" | "list"
          const [searchQuery, setSearchQuery] = useState("");

          // 이 이용자의 모든 관찰 기록 날짜 목록 (최신순)
          const allObsDates = Object.entries(db.observations)
            .filter(([k])=>k.startsWith(user.id+"_"))
            .sort(([a],[b])=>b.localeCompare(a));

          // 검색 필터 적용
          const filteredDates = allObsDates.filter(([k,v])=>{
            if(!searchQuery.trim()) return true;
            const d = k.replace(user.id+"_","");
            const q = searchQuery.trim().toLowerCase();
            return (
              d.includes(q) ||
              (v.summary||"").toLowerCase().includes(q) ||
              (v.special||"").toLowerCase().includes(q) ||
              Object.values(v.timeObs||{}).some(s=>
                (s.note||"").toLowerCase().includes(q)||
                (s.emotion||"").includes(q)||
                (s.state||"").includes(q)
              ) ||
              (v.comments||[]).some(c=>(c.text||"").toLowerCase().includes(q)||(c.author||"").toLowerCase().includes(q))
            );
          });

          return (
            <div>
              {/* 상단 컨트롤 */}
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:16,flexWrap:"wrap"}}>
                <div style={{display:"flex",gap:0,border:`1px solid ${P.border}`,borderRadius:5,overflow:"hidden"}}>
                  {[["record","날짜 직접 선택"],["list","기록 목록 검색"]].map(([v,l])=>(
                    <button key={v} onClick={()=>setDailyView(v)} style={{
                      padding:"7px 14px",cursor:"pointer",fontSize:13,border:"none",
                      background:dailyView===v?P.navy:P.cream,
                      color:dailyView===v?P.white:P.textMid,
                      fontWeight:dailyView===v?500:400,
                    }}>{l}</button>
                  ))}
                </div>
                {dailyView==="record"&&(
                  <>
                    <input type="date" value={selectedDate} onChange={e=>setSelectedDate(e.target.value)}
                      style={{padding:"7px 12px",border:`1px solid ${P.border}`,borderRadius:5,
                        background:P.cream,fontSize:14,flex:1,minWidth:140}} />
                    <Btn onClick={()=>setModal({type:"obs",user})} variant="primary">
                      {obs?"기록 수정":"+ 관찰 기록"}
                    </Btn>
                    <Btn onClick={()=>setModal({type:"comment",user})} variant="outline">코멘트</Btn>
                    {obs&&<Btn onClick={()=>{
                      const txt=buildObsText(user,selectedDate,obs);
                      const html=buildObsHtml(user,selectedDate,obs);
                      setModal({type:"print",title:`관찰 기록지 — ${user.name} (${selectedDate})`,text:txt,html});
                    }} variant="ghost">출력 / 복사</Btn>}
                  </>
                )}
                {dailyView==="list"&&(
                  <input
                    value={searchQuery} onChange={e=>setSearchQuery(e.target.value)}
                    placeholder="날짜, 내용, 감정, 상태, 코멘트로 검색..."
                    style={{flex:1,minWidth:200,padding:"7px 12px",border:`1px solid ${P.border}`,
                      borderRadius:5,background:P.cream,fontSize:14,outline:"none"}}
                  />
                )}
              </div>

              {/* 날짜 직접 선택 모드 */}
              {dailyView==="record"&&(
                <>
                  {!obs?(
                    <div style={{padding:"3rem",textAlign:"center",color:P.textLight,
                      fontStyle:"italic",fontSize:16,background:P.white,
                      border:`1px dashed ${P.border}`,borderRadius:8}}>
                      <div style={{marginBottom:12}}>{selectedDate} 날짜의 관찰 기록이 없습니다.</div>
                      {allObsDates.length>0&&(
                        <div style={{fontSize:13}}>
                          <span style={{color:P.textLight}}>최근 기록: </span>
                          {allObsDates.slice(0,3).map(([k])=>{
                            const d=k.replace(user.id+"_","");
                            return (
                              <button key={d} onClick={()=>setSelectedDate(d)}
                                style={{marginLeft:6,padding:"2px 10px",fontSize:13,
                                  border:`1px solid ${P.border}`,borderRadius:4,
                                  background:P.cream,cursor:"pointer",color:P.navyMid}}>
                                {d}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ):(
                    <div style={{display:"flex",flexDirection:"column",gap:16}}>

                      {/* 작성자 현황 */}
                      {(obs.writers||[]).length>0&&(
                        <div style={{background:P.cream,border:`1px solid ${P.border}`,
                          borderRadius:8,padding:"10px 16px",
                          display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
                          <div style={{fontSize:11,color:P.textLight,letterSpacing:"0.07em",
                            textTransform:"uppercase",whiteSpace:"nowrap"}}>입력 담당자</div>
                          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                            {obs.writers.map((w,i)=>(
                              <div key={i} style={{display:"flex",alignItems:"center",gap:6,
                                background:P.white,border:`1px solid ${P.border}`,
                                borderRadius:20,padding:"3px 10px"}}>
                                <div style={{width:22,height:22,borderRadius:"50%",
                                  background:USER_HUES[i%USER_HUES.length],
                                  display:"flex",alignItems:"center",justifyContent:"center",
                                  fontSize:10,fontWeight:600,color:P.white,flexShrink:0}}>
                                  {w.name.slice(0,1)}
                                </div>
                                <div>
                                  <div style={{fontSize:12,fontWeight:600,color:P.navy}}>{w.name}</div>
                                  <div style={{fontSize:10,color:P.textLight}}>
                                    {new Date(w.at).toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit"})}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                          <div style={{marginLeft:"auto",fontSize:11,color:P.textLight}}>
                            총 {obs.writers.length}명 입력
                          </div>
                        </div>
                      )}

                      <Card accent>
                        <SecTitle>시간대별 관찰 기록</SecTitle>
                        <div style={{display:"flex",flexDirection:"column",gap:6}}>
                          {TIME_SLOTS.map((s,i)=>{
                            const sl=obs.timeObs?.[s];
                            if(!sl?.emotion&&!sl?.state&&!sl?.note) return null;
                            const emotionColor = {
                              "기쁨":"#2D6A4F","보통":"#4A5568","슬픔":"#2C3F6B",
                              "화남":"#8B2635","불안":"#7D5A1E","피곤":"#5C4033",
                              "흥분":"#1E4A5C","혼란":"#4A3B6B"
                            }[sl.emotion]||P.textMid;
                            return (
                              <div key={s} style={{
                                display:"grid",
                                gridTemplateColumns:"52px auto auto 1fr",
                                gap:8, alignItems:"start",
                                padding:"8px 12px",
                                background:i%2===0?P.white:P.cream,
                                border:`1px solid ${P.borderLight}`,
                                borderRadius:6,
                              }}>
                                {/* 시간 */}
                                <div style={{fontWeight:700,fontSize:13,color:P.navyMid,
                                  paddingTop:2,whiteSpace:"nowrap"}}>{s}</div>
                                {/* 감정 */}
                                <div style={{flexShrink:0}}>
                                  {sl.emotion?(
                                    <span style={{display:"inline-flex",alignItems:"center",gap:3,
                                      background:`${emotionColor}18`,border:`1px solid ${emotionColor}44`,
                                      borderRadius:12,padding:"2px 8px",fontSize:11,
                                      fontWeight:600,color:emotionColor,whiteSpace:"nowrap"}}>
                                      {EMOTION_ICONS[sl.emotion]} {sl.emotion}
                                    </span>
                                  ):<span style={{fontSize:12,color:P.borderLight}}>—</span>}
                                </div>
                                {/* 상태 */}
                                <div style={{flexShrink:0}}>
                                  {sl.state?(
                                    <span style={{display:"inline-block",
                                      background:"#E8ECF5",border:"1px solid #B8C4DC",
                                      borderRadius:4,padding:"2px 8px",fontSize:11,
                                      fontWeight:600,color:P.navyMid,whiteSpace:"nowrap"}}>
                                      {sl.state}
                                    </span>
                                  ):<span style={{fontSize:12,color:P.borderLight}}>—</span>}
                                </div>
                                {/* 관찰 내용 */}
                                <div style={{fontSize:13,color:P.textMid,lineHeight:1.6,
                                  wordBreak:"break-word",minWidth:0}}>
                                  {sl.note||""}
                                </div>
                              </div>
                            );
                          })}
                          {!TIME_SLOTS.some(s=>obs.timeObs?.[s]?.emotion||obs.timeObs?.[s]?.state||obs.timeObs?.[s]?.note)&&(
                            <p style={{fontSize:13,color:P.textLight,fontStyle:"italic",padding:"8px 0"}}>
                              시간대별 기록이 없습니다.
                            </p>
                          )}
                        </div>
                      </Card>
                      {obs.summary&&<Card><SecTitle>하루 총 평가</SecTitle><p style={{margin:0,fontSize:15,lineHeight:1.8,color:P.textMid}}>{obs.summary}</p></Card>}
                      {obs.special&&(
                        <div style={{background:"#FDF6E8",border:`1px solid ${P.gold}`,
                          borderLeft:`4px solid ${P.gold}`,borderRadius:6,padding:"1rem 1.25rem"}}>
                          <SecTitle>특이사항</SecTitle>
                          <p style={{margin:0,fontSize:15,lineHeight:1.8,color:P.warn}}>{obs.special}</p>
                        </div>
                      )}
                      {(obs.comments||[]).length>0&&(
                        <Card>
                          <SecTitle>코멘트 ({obs.comments.length})</SecTitle>
                          {obs.comments.map((c,i)=>(
                            <div key={i} style={{borderLeft:`3px solid ${P.gold}`,padding:"10px 14px",
                              marginBottom:10,background:P.cream,borderRadius:"0 6px 6px 0"}}>
                              <div style={{fontSize:11,color:P.textMid,marginBottom:4,letterSpacing:"0.04em"}}>
                                <strong style={{color:P.navy}}>{c.author}</strong>&nbsp;·&nbsp;{new Date(c.at).toLocaleString("ko-KR")}
                              </div>
                              <div style={{fontSize:14,lineHeight:1.6}}>{c.text}</div>
                            </div>
                          ))}
                        </Card>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* 기록 목록 검색 모드 */}
              {dailyView==="list"&&(
                <div>
                  <div style={{fontSize:12,color:P.textLight,marginBottom:12,
                    fontStyle:"italic"}}>
                    전체 {allObsDates.length}건
                    {searchQuery&&` · 검색결과 ${filteredDates.length}건`}
                  </div>
                  {filteredDates.length===0&&(
                    <div style={{padding:"2rem",textAlign:"center",color:P.textLight,
                      fontStyle:"italic",background:P.white,border:`1px dashed ${P.border}`,borderRadius:8}}>
                      {searchQuery?"검색 결과가 없습니다.":"관찰 기록이 없습니다."}
                    </div>
                  )}
                  {filteredDates.map(([k,v])=>{
                    const d = k.replace(user.id+"_","");
                    const dominated = Object.values(v.timeObs||{})
                      .filter(s=>s.emotion)
                      .reduce((acc,s)=>{acc[s.emotion]=(acc[s.emotion]||0)+1;return acc;},{});
                    const topEmotion = Object.entries(dominated).sort((a,b)=>b[1]-a[1])[0]?.[0];
                    const stateSet = [...new Set(Object.values(v.timeObs||{}).filter(s=>s.state).map(s=>s.state))];
                    return (
                      <div key={k} style={{background:P.white,border:`1px solid ${P.border}`,
                        borderRadius:8,marginBottom:8,overflow:"hidden"}}>
                        {/* 헤더 행 */}
                        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",
                          padding:"10px 14px",borderBottom:v.summary||v.special?`1px solid ${P.borderLight}`:"none"}}>
                          <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
                            <span style={{fontWeight:600,fontSize:15,color:P.navy}}>{d}</span>
                            {topEmotion&&<Pill label={`${EMOTION_ICONS[topEmotion]} ${topEmotion}`} variant="sand"/>}
                            {stateSet.slice(0,2).map(st=><Pill key={st} label={st} variant="navy"/>)}
                            {v.special&&<Pill label="특이사항" variant="gold"/>}
                            {(v.comments||[]).length>0&&<Pill label={`코멘트 ${v.comments.length}`} variant="sand"/>}
                          </div>
                          <div style={{display:"flex",gap:6,flexShrink:0}}>
                            <Btn onClick={()=>{setSelectedDate(d);setDailyView("record");}} variant="outline" style={{fontSize:12,padding:"4px 10px"}}>
                              상세 보기
                            </Btn>
                            <Btn onClick={()=>{setSelectedDate(d);setModal({type:"obs",user});}} variant="ghost" style={{fontSize:12,padding:"4px 10px"}}>
                              수정
                            </Btn>
                          </div>
                        </div>
                        {/* 요약 미리보기 */}
                        {(v.summary||v.special)&&(
                          <div style={{padding:"8px 14px",background:P.cream}}>
                            {v.summary&&<div style={{fontSize:13,color:P.textMid,lineHeight:1.6,
                              overflow:"hidden",display:"-webkit-box",WebkitLineClamp:2,
                              WebkitBoxOrient:"vertical"}}>
                              {v.summary}
                            </div>}
                            {v.special&&<div style={{fontSize:12,color:P.warn,marginTop:4,
                              display:"flex",alignItems:"center",gap:4}}>
                              <span>⚠</span>{v.special.slice(0,60)}{v.special.length>60?"...":""}
                            </div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {tab==="monthly"&&(()=>{
          const [rangeMode, setRangeMode] = useState("month"); // "month" | "range"
          const [rangeStart, setRangeStart] = useState(aiMonth+"-01");
          const [rangeEnd, setRangeEnd] = useState(new Date().toISOString().slice(0,10));

          const getFilteredObs = () => {
            return Object.entries(db.observations)
              .filter(([k])=>{
                if(!k.startsWith(user.id+"_")) return false;
                const d = k.replace(user.id+"_","");
                if(rangeMode==="month") return d.startsWith(aiMonth);
                return d>=rangeStart && d<=rangeEnd;
              })
              .sort(([a],[b])=>b.localeCompare(a));
          };

          const filteredObs = getFilteredObs();

          const getRangeStats = () => {
            const emotions={}, states={};
            filteredObs.forEach(([,v])=>Object.values(v.timeObs||{}).forEach(s=>{
              if(s.emotion) emotions[s.emotion]=(emotions[s.emotion]||0)+1;
              if(s.state) states[s.state]=(states[s.state]||0)+1;
            }));
            return {totalDays:filteredObs.length, emotions, states};
          };
          const rs = getRangeStats();

          const periodLabel = rangeMode==="month"
            ? aiMonth
            : `${rangeStart} ~ ${rangeEnd}`;

          return (
            <div>
              <Card style={{marginBottom:20}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:14}}>
                  {["month","range"].map(m=>(
                    <button key={m} onClick={()=>setRangeMode(m)} style={{
                      padding:"5px 14px",borderRadius:4,cursor:"pointer",fontSize:13,
                      background:rangeMode===m?P.navy:"transparent",
                      color:rangeMode===m?P.white:P.textMid,
                      border:`1px solid ${rangeMode===m?P.navy:P.border}`,fontWeight:rangeMode===m?500:400,
                    }}>{m==="month"?"월별 조회":"기간 설정"}</button>
                  ))}
                </div>

                {rangeMode==="month" ? (
                  <div style={{display:"flex",alignItems:"center",gap:12}}>
                    <button onClick={()=>{
                      const d=new Date(aiMonth+"-01");
                      d.setMonth(d.getMonth()-1);
                      setAiMonth(d.toISOString().slice(0,7));
                    }} style={{padding:"6px 12px",border:`1px solid ${P.border}`,borderRadius:4,
                      background:P.cream,cursor:"pointer",fontSize:14,color:P.navyMid}}>←</button>
                    <input type="month" value={aiMonth} onChange={e=>setAiMonth(e.target.value)}
                      style={{padding:"7px 12px",border:`1px solid ${P.border}`,borderRadius:5,
                        background:P.cream,fontSize:14,flex:1,textAlign:"center"}} />
                    <button onClick={()=>{
                      const d=new Date(aiMonth+"-01");
                      d.setMonth(d.getMonth()+1);
                      const next=d.toISOString().slice(0,7);
                      if(next<=new Date().toISOString().slice(0,7)) setAiMonth(next);
                    }} style={{padding:"6px 12px",border:`1px solid ${P.border}`,borderRadius:4,
                      background:P.cream,cursor:"pointer",fontSize:14,color:P.navyMid}}>→</button>
                  </div>
                ) : (
                  <div style={{display:"grid",gridTemplateColumns:"1fr auto 1fr",gap:8,alignItems:"center"}}>
                    <div>
                      <div style={{fontSize:11,color:P.textLight,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:4}}>시작일</div>
                      <input type="date" value={rangeStart} onChange={e=>setRangeStart(e.target.value)}
                        style={{width:"100%",boxSizing:"border-box",padding:"7px 12px",border:`1px solid ${P.border}`,
                          borderRadius:5,background:P.cream,fontSize:14}} />
                    </div>
                    <div style={{color:P.textLight,fontSize:16,paddingTop:18}}>—</div>
                    <div>
                      <div style={{fontSize:11,color:P.textLight,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:4}}>종료일</div>
                      <input type="date" value={rangeEnd} onChange={e=>setRangeEnd(e.target.value)}
                        style={{width:"100%",boxSizing:"border-box",padding:"7px 12px",border:`1px solid ${P.border}`,
                          borderRadius:5,background:P.cream,fontSize:14}} />
                    </div>
                  </div>
                )}

                <div style={{marginTop:12,padding:"8px 12px",background:P.cream,borderRadius:5,
                  fontSize:13,color:P.textMid,display:"flex",gap:16}}>
                  <span>조회 기간: <strong style={{color:P.navy}}>{periodLabel}</strong></span>
                  <span>관찰 일수: <strong style={{color:P.navy}}>{rs.totalDays}일</strong></span>
                </div>
              </Card>

              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:20}}>
                <Card accent>
                  <SecTitle>감정 분포</SecTitle>
                  {Object.entries(rs.emotions).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([em,cnt])=>{
                    const max=Math.max(...Object.values(rs.emotions));
                    return (
                      <div key={em} style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                        <span style={{fontSize:13,minWidth:80}}>{EMOTION_ICONS[em]} {em}</span>
                        <div style={{flex:1,height:6,background:P.creamDark,borderRadius:3}}>
                          <div style={{width:`${Math.round((cnt/max)*100)}%`,height:"100%",background:P.navyLight,borderRadius:3}} />
                        </div>
                        <span style={{fontSize:12,color:P.textLight,minWidth:20}}>{cnt}</span>
                      </div>
                    );
                  })}
                  {!Object.keys(rs.emotions).length&&<p style={{fontSize:13,color:P.textLight,fontStyle:"italic"}}>데이터 없음</p>}
                </Card>
                <Card accent>
                  <SecTitle>상태 분포</SecTitle>
                  {Object.entries(rs.states).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([st,cnt])=>(
                    <div key={st} style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                      <Pill label={st} variant="sand" />
                      <span style={{fontSize:13,color:P.textMid}}>{cnt}회</span>
                    </div>
                  ))}
                  {!Object.keys(rs.states).length&&<p style={{fontSize:13,color:P.textLight,fontStyle:"italic"}}>데이터 없음</p>}
                </Card>
              </div>

              <SecTitle>관찰 일지 목록 ({filteredObs.length}건)</SecTitle>
              {filteredObs.length===0
                ? <p style={{fontSize:13,color:P.textLight,fontStyle:"italic"}}>해당 기간에 관찰 기록이 없습니다.</p>
                : filteredObs.map(([k,v])=>{
                    const d=k.replace(user.id+"_","");
                    return (
                      <div key={k} style={{display:"flex",justifyContent:"space-between",alignItems:"center",
                        padding:"10px 14px",background:P.white,border:`1px solid ${P.border}`,
                        borderRadius:6,marginBottom:6}}>
                        <div style={{display:"flex",alignItems:"center",gap:10}}>
                          <span style={{fontWeight:600,fontSize:14,color:P.navy}}>{d}</span>
                          {v.special&&<Pill label="특이사항" variant="gold"/>}
                          {(v.comments||[]).length>0&&<Pill label={`코멘트 ${v.comments.length}`} variant="navy"/>}
                        </div>
                        <Btn onClick={()=>{setSelectedDate(d);setTab("daily");}} variant="ghost">상세 →</Btn>
                      </div>
                    );
                  })
              }

              <Divider />
              <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                <Btn onClick={()=>genAI(user,"monthly")} disabled={aiLoading} variant="primary">
                  {aiLoading?"AI 분석 중...":"AI 기간 분석 생성"}
                </Btn>
                <Btn onClick={()=>{
                  const txt=buildRangeSummaryText(user,filteredObs,periodLabel);
                  const html=buildRangeSummaryHtml(user,filteredObs,periodLabel,rs);
                  setModal({type:"print",title:`기간별 관찰 요약 — ${user.name}`,text:txt,html});
                }} variant="outline">출력 / 복사</Btn>
              </div>
              {aiResult&&<Card style={{marginTop:16}}><SecTitle>AI 분석 결과 ({periodLabel})</SecTitle>
                <p style={{fontSize:14,lineHeight:1.9,whiteSpace:"pre-wrap",margin:0,color:P.textMid}}>{aiResult}</p>
              </Card>}
            </div>
          );
        })()}

        {tab==="plan"&&(
          <div>
            <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
              <Btn onClick={()=>setModal({type:"plan",user})} variant="primary">지원계획 작성 / 수정</Btn>
              {db.plans[user.id]&&<Btn onClick={()=>{
                const pl=db.plans[user.id];
                const txt=buildPlanText(user,pl);
                const html=buildPlanHtml(user,pl);
                setModal({type:"print",title:`개인별 지원계획서 — ${user.name}`,text:txt,html});
              }} variant="outline">출력 / 복사</Btn>}
            </div>
            {!db.plans[user.id]?(
              <div style={{padding:"3rem",textAlign:"center",color:P.textLight,fontStyle:"italic",fontSize:16}}>개인별 지원계획이 없습니다.</div>
            ):(()=>{
              const pl = db.plans[user.id];
              return (
                <div style={{display:"flex",flexDirection:"column",gap:16}}>
                  <Card accent>
                    <div style={{marginBottom:12}}><Pill label="가. 일어난 일 기록" variant="navy"/></div>
                    {!(pl.incidents||[]).length
                      ?<p style={{fontSize:13,color:P.textLight,fontStyle:"italic"}}>기록 없음</p>
                      :pl.incidents.map(inc=>(
                        <div key={inc.id} style={{background:P.cream,border:`1px solid ${P.border}`,borderRadius:6,padding:"10px 14px",marginBottom:8,fontSize:13}}>
                          <div style={{display:"flex",gap:16,marginBottom:6,color:P.textMid}}>
                            <strong style={{color:P.navy}}>{inc.date}</strong>
                            <span>같이: {inc.who}</span><span>작성: {inc.writer}</span>
                          </div>
                          <div style={{marginBottom:8}}>{inc.event}</div>
                          <div style={{display:"flex",gap:16}}>
                            <span><Pill label="OK" variant="green"/>&ensp;{inc.ok}</span>
                            <span><Pill label="NOT OK" variant="red"/>&ensp;{inc.notOk}</span>
                          </div>
                        </div>
                      ))
                    }
                  </Card>

                  <Card>
                    <div style={{marginBottom:14}}><Pill label="나. 맞춤계획" variant="navy"/></div>

                    <div style={{border:`1px solid ${P.navyMid}22`,borderRadius:8,overflow:"hidden",marginBottom:16}}>
                      <div style={{background:P.navyMid,padding:"8px 14px"}}>
                        <div style={{fontSize:12,fontWeight:600,color:P.white,letterSpacing:"0.06em"}}>① 삶의 목적 — 나에게 중요한 것</div>
                      </div>
                      <div style={{padding:"14px",background:P.white,display:"grid",gridTemplateColumns:"1fr 1fr",gap:"10px 20px"}}>
                        {LIFE_GOAL_A.map(cat=>{
                          const val=(pl.lifeGoalA||{})[cat];
                          if(!val) return null;
                          return (
                            <div key={cat}>
                              <div style={{fontSize:10,fontWeight:600,color:P.navyLight,letterSpacing:"0.07em",textTransform:"uppercase",marginBottom:4,display:"flex",alignItems:"center",gap:5}}>
                                <div style={{width:5,height:5,borderRadius:"50%",background:P.gold}}/>
                                {cat}
                              </div>
                              <div style={{fontSize:13,lineHeight:1.7,color:P.textMid}}>{val}</div>
                            </div>
                          );
                        })}
                        {!Object.values(pl.lifeGoalA||{}).some(Boolean)&&<p style={{fontSize:13,color:P.textLight,fontStyle:"italic",margin:0}}>미작성</p>}
                      </div>
                    </div>

                    <div style={{border:`1px solid #4A3B6B22`,borderRadius:8,overflow:"hidden",marginBottom:16}}>
                      <div style={{background:"#4A3B6B",padding:"8px 14px"}}>
                        <div style={{fontSize:12,fontWeight:600,color:P.white,letterSpacing:"0.06em"}}>① 삶의 목적 — 나를 위해 중요한 것</div>
                      </div>
                      <div style={{padding:"14px",background:P.white,display:"grid",gridTemplateColumns:"1fr 1fr",gap:"10px 20px"}}>
                        {LIFE_GOAL_B.map(cat=>{
                          const val=(pl.lifeGoalB||{})[cat];
                          if(!val) return null;
                          return (
                            <div key={cat}>
                              <div style={{fontSize:10,fontWeight:600,color:"#4A3B6B",letterSpacing:"0.07em",textTransform:"uppercase",marginBottom:4,display:"flex",alignItems:"center",gap:5}}>
                                <div style={{width:5,height:5,borderRadius:"50%",background:P.goldLight}}/>
                                {cat}
                              </div>
                              <div style={{fontSize:13,lineHeight:1.7,color:P.textMid}}>{val}</div>
                            </div>
                          );
                        })}
                        {!Object.values(pl.lifeGoalB||{}).some(Boolean)&&<p style={{fontSize:13,color:P.textLight,fontStyle:"italic",margin:0}}>미작성</p>}
                      </div>
                    </div>

                    <div style={{border:`1px solid #2D4A3E22`,borderRadius:8,overflow:"hidden",marginBottom:16}}>
                      <div style={{background:"#2D4A3E",padding:"8px 14px"}}>
                        <div style={{fontSize:12,fontWeight:600,color:P.white,letterSpacing:"0.06em"}}>② 필요 지원</div>
                      </div>
                      <div style={{padding:"14px",background:P.white,display:"grid",gridTemplateColumns:"1fr 1fr",gap:"10px 20px"}}>
                        {SUPPORT_CATS.map(cat=>{
                          const val=(pl.supports||{})[cat];
                          if(!val) return null;
                          return (
                            <div key={cat}>
                              <div style={{fontSize:10,fontWeight:600,color:"#2D4A3E",letterSpacing:"0.07em",textTransform:"uppercase",marginBottom:4,display:"flex",alignItems:"center",gap:5}}>
                                <div style={{width:5,height:5,borderRadius:"50%",background:P.gold}}/>
                                {cat}
                              </div>
                              <div style={{fontSize:13,lineHeight:1.7,color:P.textMid}}>{val}</div>
                            </div>
                          );
                        })}
                        {!Object.values(pl.supports||{}).some(Boolean)&&<p style={{fontSize:13,color:P.textLight,fontStyle:"italic",margin:0}}>미작성</p>}
                      </div>
                    </div>

                    {pl.outcomes&&(
                      <div style={{marginBottom:16}}>
                        <div style={{fontSize:11,color:P.textLight,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:6}}>③ 성과 목적</div>
                        <div style={{fontSize:14,lineHeight:1.8,color:P.textMid}}>{pl.outcomes}</div>
                      </div>
                    )}

                    {(pl.strategies||[]).length>0&&(
                      <div>
                        <div style={{fontSize:11,color:P.textLight,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:8}}>④ 전략 설계</div>
                        {pl.strategies.map(s=>(
                          <div key={s.id} style={{background:P.cream,border:`1px solid ${P.border}`,borderRadius:5,
                            padding:"10px 14px",marginBottom:6,fontSize:13,color:P.textMid,
                            display:"grid",gridTemplateColumns:"1fr 1fr 2fr 1fr",gap:8}}>
                            <div><span style={{display:"block",fontSize:10,color:P.textLight,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:2}}>누가</span>{s.who}</div>
                            <div><span style={{display:"block",fontSize:10,color:P.textLight,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:2}}>언제</span>{s.when}</div>
                            <div><span style={{display:"block",fontSize:10,color:P.textLight,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:2}}>어떻게</span>{s.how}</div>
                            <div><span style={{display:"block",fontSize:10,color:P.textLight,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:2}}>목표치</span>{s.target}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  {/* AI 지원계획 분석 */}
                  <Card style={{borderTop:`3px solid #4A3B6B`}}>
                    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
                      <div style={{display:"flex",alignItems:"center",gap:8}}>
                        <div style={{width:3,height:16,background:"#4A3B6B",borderRadius:2}}/>
                        <h3 style={{margin:0,fontSize:15,fontWeight:600,color:P.navy}}>AI 지원계획 분석</h3>
                      </div>
                      <Btn onClick={()=>genAI(user,"plan")} disabled={aiLoading} variant="primary"
                        style={{background:"#4A3B6B",borderColor:"#4A3B6B"}}>
                        {aiLoading?"분석 중...":"AI 분석 실행"}
                      </Btn>
                    </div>
                    <p style={{fontSize:13,color:P.textMid,lineHeight:1.7,marginBottom:aiResult?16:0}}>
                      지원계획 전체 내용과 최근 관찰 기록을 종합하여 계획의 충실도, 삶의 목적 해석,
                      지원 우선순위, 전략 실행 가능성 등을 AI가 분석합니다.
                    </p>
                    {aiLoading&&(
                      <div style={{padding:"1.5rem",textAlign:"center",color:P.textLight,fontSize:14}}>
                        <div style={{marginBottom:8,fontSize:20}}>⏳</div>
                        지원계획을 분석하고 있습니다...
                      </div>
                    )}
                    {aiResult&&(
                      <div>
                        <div style={{height:1,background:`linear-gradient(to right,#4A3B6B,transparent)`,margin:"0 0 14px"}}/>
                        <p style={{fontSize:14,lineHeight:1.9,whiteSpace:"pre-wrap",margin:0,color:P.textMid}}>{aiResult}</p>
                      </div>
                    )}
                  </Card>
                </div>
              );
            })()}
          </div>
        )}

        {tab==="profile"&&(()=>{
          const [editing, setEditing] = useState(false);
          const [pf, setPf] = useState({
            name:user.name||"", birth:user.birth||"", phone:user.phone||"",
            address:user.address||"", emergency:user.emergency||"",
            emergencyPhone:user.emergencyPhone||"", note:user.note||"",
          });
          const uf = k => e => setPf(p=>({...p,[k]:e.target.value}));
          const saveProfile = () => {
            const updated = db.users.map(u=>u.id===user.id?{...u,...pf}:u);
            save({...db,users:updated});
            setSelectedUser({...user,...pf});
            setEditing(false);
          };
          const cancelEdit = () => {
            setPf({name:user.name||"",birth:user.birth||"",phone:user.phone||"",
              address:user.address||"",emergency:user.emergency||"",
              emergencyPhone:user.emergencyPhone||"",note:user.note||""});
            setEditing(false);
          };
          return (
            <Card style={{maxWidth:520}} accent>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20}}>
                <div style={{display:"flex",alignItems:"center",gap:16}}>
                  <Avatar name={editing?pf.name:user.name} size={64} hue={hue(user)} />
                  <div>
                    <div style={{fontSize:22,fontWeight:600,color:P.navy}}>{editing?pf.name:user.name}</div>
                    <div style={{fontSize:12,color:P.textLight,marginTop:2}}>
                      {editing?pf.birth:user.birth||"생년월일 미입력"}
                    </div>
                  </div>
                </div>
                {!editing
                  ? <Btn onClick={()=>setEditing(true)} variant="outline">수정</Btn>
                  : <div style={{display:"flex",gap:8}}>
                      <Btn onClick={cancelEdit} variant="ghost">취소</Btn>
                      <Btn onClick={saveProfile} variant="gold">저장</Btn>
                    </div>
                }
              </div>
              <Divider />
              {editing ? (
                <div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
                    <FL label="이름 *"><EInput value={pf.name} onChange={uf("name")} /></FL>
                    <FL label="생년월일"><EInput type="date" value={pf.birth} onChange={uf("birth")} /></FL>
                    <FL label="연락처"><EInput type="tel" value={pf.phone} onChange={uf("phone")} /></FL>
                    <FL label="비상연락처 이름"><EInput value={pf.emergency} onChange={uf("emergency")} /></FL>
                  </div>
                  <FL label="주소"><EInput value={pf.address} onChange={uf("address")} /></FL>
                  <FL label="비상연락처 번호"><EInput type="tel" value={pf.emergencyPhone} onChange={uf("emergencyPhone")} /></FL>
                  <FL label="특이사항 / 메모"><ETextarea value={pf.note} onChange={uf("note")} rows={3} /></FL>
                </div>
              ) : (
                <div>
                  {[
                    ["연락처", user.phone],
                    ["주소", user.address],
                    ["비상연락처", user.emergency?`${user.emergency} (${user.emergencyPhone||""})`:null],
                  ].map(([l,v])=>v?(
                    <div key={l} style={{display:"flex",gap:16,padding:"10px 0",borderBottom:`1px solid ${P.borderLight}`}}>
                      <div style={{fontSize:11,color:P.textLight,minWidth:90,letterSpacing:"0.06em",
                        textTransform:"uppercase",paddingTop:2}}>{l}</div>
                      <div style={{fontSize:14,color:P.textMid,lineHeight:1.6}}>{v}</div>
                    </div>
                  ):null)}
                  {!user.phone&&!user.address&&!user.emergency&&(
                    <p style={{fontSize:13,color:P.textLight,fontStyle:"italic"}}>등록된 연락처 정보가 없습니다.</p>
                  )}
                  {user.note&&(
                    <div style={{marginTop:14,padding:"12px 14px",background:P.cream,
                      borderRadius:6,border:`1px solid ${P.border}`}}>
                      <div style={{fontSize:11,color:P.textLight,letterSpacing:"0.08em",
                        textTransform:"uppercase",marginBottom:6}}>특이사항 / 메모</div>
                      <div style={{fontSize:14,lineHeight:1.8,color:P.textMid}}>{user.note}</div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          );
        })()}

        {tab==="ai"&&(()=>{
          const [aiView, setAiView] = useState("new"); // "new" | "history"
          const [selectedLog, setSelectedLog] = useState(null);
          const userLogs = (db.aiLogs[user.id]||[]).slice().reverse(); // 최신순

          const TYPE_COLOR = {
            profile: P.navyMid,
            monthly: "#2D4A3E",
            plan:    "#4A3B6B",
          };
          const typeLabel = t => t==="profile"?"특성 파악":t==="monthly"?"월간 분석":"지원계획 분석";

          const buildLogText = (log) =>
            `【 AI 분석 결과 】\n${"─".repeat(40)}\n` +
            `이용자: ${user.name}  /  분석 유형: ${log.typeLabel}\n` +
            `요청자: ${log.requester}  /  분석 일시: ${new Date(log.at).toLocaleString("ko-KR")}\n` +
            `${"─".repeat(40)}\n\n${log.result}`;

          const buildLogHtml = (log) => `
            <div style="border-bottom:3px solid #B8973A;padding-bottom:14px;margin-bottom:20px">
              <div style="font-size:20px;font-weight:700;color:#1B2A4A;margin-bottom:10px">AI 분석 결과</div>
              <div style="display:flex;gap:0">
                <div style="flex:1;background:#F5F0E8;border:1px solid #D6CCB8;border-radius:6px 0 0 6px;padding:9px 14px;border-right:none">
                  <div style="font-size:10px;color:#7A8499;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:2px">이용자</div>
                  <div style="font-size:15px;font-weight:700;color:#1B2A4A">${user.name}</div>
                </div>
                <div style="flex:1;background:#F5F0E8;border:1px solid #D6CCB8;padding:9px 14px;border-right:none">
                  <div style="font-size:10px;color:#7A8499;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:2px">분석 유형</div>
                  <div style="font-size:13px;font-weight:600;color:#1B2A4A">${log.typeLabel}</div>
                </div>
                <div style="flex:1;background:#F5F0E8;border:1px solid #D6CCB8;padding:9px 14px;border-right:none">
                  <div style="font-size:10px;color:#7A8499;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:2px">요청자</div>
                  <div style="font-size:13px;font-weight:600;color:#1B2A4A">${log.requester}</div>
                </div>
                <div style="flex:1;background:#1B2A4A;border:1px solid #1B2A4A;border-radius:0 6px 6px 0;padding:9px 14px">
                  <div style="font-size:10px;color:#C8B99A;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:2px">분석 일시</div>
                  <div style="font-size:12px;font-weight:600;color:#fff">${new Date(log.at).toLocaleString("ko-KR")}</div>
                </div>
              </div>
            </div>
            <div style="background:#F5F0E8;border:1px solid #D6CCB8;border-radius:6px;padding:16px;
              font-size:14px;line-height:1.9;color:#4A5568;white-space:pre-wrap">${log.result}</div>
            <div style="margin-top:20px;padding-top:10px;border-top:1px solid #D6CCB8;
              font-size:11px;color:#7A8499;display:flex;justify-content:space-between">
              <span>돌봄 관찰 시스템</span><span>출력일: ${new Date().toLocaleDateString("ko-KR")}</span>
            </div>`;

          return (
            <div>
              {/* 상단 탭 전환 */}
              <div style={{display:"flex",gap:0,marginBottom:20,border:`1px solid ${P.border}`,borderRadius:6,overflow:"hidden",width:"fit-content"}}>
                {[["new","새 분석 요청"],["history",`분석 이력 (${userLogs.length}건)`]].map(([v,l])=>(
                  <button key={v} onClick={()=>{setAiView(v);setSelectedLog(null);}} style={{
                    padding:"7px 18px",cursor:"pointer",fontSize:13,border:"none",
                    background:aiView===v?P.navy:P.cream,
                    color:aiView===v?P.white:P.textMid,
                    fontWeight:aiView===v?500:400,
                  }}>{l}</button>
                ))}
              </div>

              {/* 새 분석 요청 */}
              {aiView==="new"&&(
                <div style={{display:"flex",flexDirection:"column",gap:16}}>
                  {/* 요청자 입력 공통 */}
                  <Card>
                    <FL label="요청자 이름 (저장 시 기록됩니다)">
                      <EInput
                        value={aiRequester}
                        onChange={e=>setAiRequester(e.target.value)}
                        placeholder="담당자 이름 입력..."
                      />
                    </FL>
                  </Card>

                  {/* 특성 파악 */}
                  <Card accent>
                    <SecTitle>이용자 특성 파악</SecTitle>
                    <p style={{fontSize:13,color:P.textMid,lineHeight:1.7,marginBottom:14}}>
                      관찰 기록과 지원계획을 바탕으로 신규 담당자를 위한 특성 파악 보고서를 생성합니다.
                    </p>
                    <Btn onClick={()=>genAI(user,"profile")} disabled={aiLoading} variant="primary">
                      {aiLoading?"분석 중...":"특성 파악 보고서 생성"}
                    </Btn>
                  </Card>

                  {/* 월간 분석 */}
                  <Card style={{borderTop:`3px solid #2D4A3E`}}>
                    <SecTitle>월간 관찰 분석</SecTitle>
                    <p style={{fontSize:13,color:P.textMid,lineHeight:1.7,marginBottom:14}}>
                      선택한 달의 관찰 기록을 종합 분석합니다.
                    </p>
                    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
                      <input type="month" value={aiMonth} onChange={e=>setAiMonth(e.target.value)}
                        style={{padding:"7px 12px",border:`1px solid ${P.border}`,borderRadius:5,
                          background:P.cream,fontSize:14}} />
                      <span style={{fontSize:13,color:P.textLight}}>{aiMonth} 기준</span>
                    </div>
                    <Btn onClick={()=>genAI(user,"monthly")} disabled={aiLoading}
                      variant="primary" style={{background:"#2D4A3E",borderColor:"#2D4A3E"}}>
                      {aiLoading?"분석 중...":"월간 분석 생성"}
                    </Btn>
                  </Card>

                  {/* 지원계획 분석 */}
                  <Card style={{borderTop:`3px solid #4A3B6B`}}>
                    <SecTitle>지원계획 종합 분석</SecTitle>
                    <p style={{fontSize:13,color:P.textMid,lineHeight:1.7,marginBottom:14}}>
                      지원계획 전체와 최근 관찰 기록을 연계하여 종합 분석합니다.
                    </p>
                    <Btn onClick={()=>genAI(user,"plan")} disabled={aiLoading}
                      variant="primary" style={{background:"#4A3B6B",borderColor:"#4A3B6B"}}>
                      {aiLoading?"분석 중...":"지원계획 분석 생성"}
                    </Btn>
                  </Card>

                  {/* 현재 세션 결과 */}
                  {aiLoading&&(
                    <div style={{padding:"2rem",textAlign:"center",color:P.textLight,
                      background:P.white,border:`1px solid ${P.border}`,borderRadius:8}}>
                      <div style={{fontSize:24,marginBottom:8}}>⏳</div>
                      AI가 분석하고 있습니다...
                    </div>
                  )}
                  {aiResult&&!aiLoading&&(
                    <Card style={{borderTop:`3px solid ${P.gold}`}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                        <SecTitle>분석 결과</SecTitle>
                        <div style={{display:"flex",gap:8}}>
                          <Btn onClick={()=>{
                            const lastLog = (db.aiLogs[user.id]||[]).slice(-1)[0];
                            if(lastLog){
                              const txt=buildLogText(lastLog);
                              const html=buildLogHtml(lastLog);
                              setModal({type:"print",title:`AI 분석 — ${user.name}`,text:txt,html});
                            }
                          }} variant="outline" style={{fontSize:12,padding:"4px 12px"}}>출력 / 복사</Btn>
                        </div>
                      </div>
                      <div style={{fontSize:11,color:P.textLight,marginBottom:12,
                        fontStyle:"italic",display:"flex",gap:12}}>
                        <span>요청자: {aiRequester||"미기재"}</span>
                        <span>저장 완료 ✓</span>
                      </div>
                      <p style={{fontSize:14,lineHeight:1.9,whiteSpace:"pre-wrap",
                        margin:0,color:P.textMid}}>{aiResult}</p>
                    </Card>
                  )}
                </div>
              )}

              {/* 분석 이력 */}
              {aiView==="history"&&(
                <div>
                  {selectedLog ? (
                    <div>
                      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
                        <Btn onClick={()=>setSelectedLog(null)} variant="ghost">← 이력 목록</Btn>
                        <Pill label={selectedLog.typeLabel}
                          variant={selectedLog.type==="profile"?"navy":selectedLog.type==="monthly"?"green":"sand"} />
                      </div>
                      <Card accent>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14}}>
                          <div style={{display:"flex",flexDirection:"column",gap:4}}>
                            <div style={{fontSize:15,fontWeight:600,color:P.navy}}>{selectedLog.typeLabel}</div>
                            <div style={{fontSize:12,color:P.textLight,display:"flex",gap:12}}>
                              <span>요청자: <strong style={{color:P.navy}}>{selectedLog.requester}</strong></span>
                              <span>분석 일시: {new Date(selectedLog.at).toLocaleString("ko-KR")}</span>
                              {selectedLog.type==="monthly"&&<span>기간: {selectedLog.period}</span>}
                            </div>
                          </div>
                          <Btn onClick={()=>{
                            const txt=buildLogText(selectedLog);
                            const html=buildLogHtml(selectedLog);
                            setModal({type:"print",title:`AI 분석 — ${user.name}`,text:txt,html});
                          }} variant="outline" style={{fontSize:12,padding:"4px 12px",flexShrink:0}}>
                            출력 / 복사
                          </Btn>
                        </div>
                        <div style={{height:1,background:`linear-gradient(to right,${P.gold},transparent)`,marginBottom:14}}/>
                        <p style={{fontSize:14,lineHeight:1.9,whiteSpace:"pre-wrap",
                          margin:0,color:P.textMid}}>{selectedLog.result}</p>
                      </Card>
                    </div>
                  ) : (
                    <div>
                      {userLogs.length===0 ? (
                        <div style={{padding:"3rem",textAlign:"center",color:P.textLight,
                          fontStyle:"italic",background:P.white,border:`1px dashed ${P.border}`,borderRadius:8}}>
                          아직 저장된 AI 분석 결과가 없습니다.
                        </div>
                      ) : userLogs.map(log=>(
                        <div key={log.id} style={{background:P.white,border:`1px solid ${P.border}`,
                          borderLeft:`4px solid ${TYPE_COLOR[log.type]||P.navyMid}`,
                          borderRadius:8,padding:"12px 16px",marginBottom:8,
                          display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                              <Pill label={log.typeLabel}
                                variant={log.type==="profile"?"navy":log.type==="monthly"?"green":"sand"} />
                              {log.type==="monthly"&&(
                                <span style={{fontSize:12,color:P.textLight}}>{log.period}</span>
                              )}
                            </div>
                            <div style={{fontSize:12,color:P.textLight,display:"flex",gap:12}}>
                              <span>요청자: <strong style={{color:P.textMid}}>{log.requester}</strong></span>
                              <span>{new Date(log.at).toLocaleString("ko-KR")}</span>
                            </div>
                            <p style={{fontSize:13,color:P.textMid,margin:"6px 0 0",
                              overflow:"hidden",display:"-webkit-box",
                              WebkitLineClamp:2,WebkitBoxOrient:"vertical",lineHeight:1.6}}>
                              {log.result}
                            </p>
                          </div>
                          <div style={{display:"flex",gap:6,marginLeft:12,flexShrink:0}}>
                            <Btn onClick={()=>setSelectedLog(log)} variant="outline"
                              style={{fontSize:12,padding:"4px 10px"}}>열람</Btn>
                            <Btn onClick={()=>{
                              const txt=buildLogText(log);
                              const html=buildLogHtml(log);
                              setModal({type:"print",title:`AI 분석 — ${user.name}`,text:txt,html});
                            }} variant="ghost" style={{fontSize:12,padding:"4px 10px"}}>출력</Btn>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    );
  }

  function Dashboard() {
    const todayKey = new Date().toISOString().slice(0,10);
    const todayObs = Object.keys(db.observations).filter(k=>k.endsWith("_"+todayKey)).length;
    return (
      <div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:28}}>
          {[["이용자 수",db.users.length+"명",P.navy],["오늘 기록",todayObs+"건",P.navyLight],["전체 누적",Object.keys(db.observations).length+"건",P.gold]].map(([l,v,c])=>(
            <div key={l} style={{background:P.white,border:`1px solid ${P.border}`,
              borderTop:`3px solid ${c}`,borderRadius:8,padding:"1.25rem 1.5rem"}}>
              <div style={{fontSize:11,color:P.textLight,letterSpacing:"0.1em",textTransform:"uppercase",marginBottom:8}}>{l}</div>
              <div style={{fontSize:28,fontWeight:600,color:P.navy}}>{v}</div>
            </div>
          ))}
        </div>

        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
          <div style={{width:3,height:18,background:P.gold,borderRadius:2}} />
          <h3 style={{margin:0,fontSize:18,fontWeight:600,color:P.navy}}>오늘의 이용자 현황</h3>
          <span style={{fontSize:12,color:P.textLight}}>{todayKey}</span>
        </div>

        {db.users.length===0?(
          <div style={{padding:"3rem",textAlign:"center",background:P.white,
            border:`1px dashed ${P.border}`,borderRadius:8}}>
            <div style={{fontSize:16,color:P.textLight,fontStyle:"italic",marginBottom:12}}>등록된 이용자가 없습니다</div>
            <Btn onClick={()=>setModal({type:"addUser"})} variant="primary">이용자 등록하기</Btn>
          </div>
        ):(
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:12}}>
            {db.users.map(u=>{
              const o = db.observations[`${u.id}_${todayKey}`];
              return (
                <div key={u.id} onClick={()=>{setSelectedUser(u);setTab("daily");}}
                  style={{cursor:"pointer",background:P.white,border:`1px solid ${P.border}`,
                    borderLeft:`4px solid ${hue(u)}`,borderRadius:8,padding:"1rem 1.25rem",
                    display:"flex",alignItems:"center",gap:14}}>
                  <Avatar name={u.name} size={44} hue={hue(u)} />
                  <div>
                    <div style={{fontWeight:600,fontSize:16,color:P.navy}}>{u.name}</div>
                    <div style={{fontSize:12,marginTop:3,display:"flex",gap:6,alignItems:"center"}}>
                      {o?<Pill label="기록 완료" variant="green"/>:<Pill label="미기록" variant="sand"/>}
                      {o?.special&&<Pill label="특이사항" variant="gold"/>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{display:"flex",minHeight:"100vh",background:P.cream,fontFamily:"'Georgia', serif",color:P.textDark}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        body { margin: 0; }
        button { font-family: 'Helvetica Neue', Arial, sans-serif; }
        input, select, textarea { font-family: 'Helvetica Neue', Arial, sans-serif; }
      `}</style>

      <div style={{width:240,background:P.navy,display:"flex",flexDirection:"column",flexShrink:0,minHeight:"100vh"}}>
        <div style={{padding:"2rem 1.5rem 1.5rem",borderBottom:"1px solid rgba(255,255,255,0.1)"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
            <div style={{width:32,height:32,borderRadius:6,background:P.gold,display:"flex",
              alignItems:"center",justifyContent:"center",fontSize:16,color:P.white,flexShrink:0}}>✦</div>
            <div>
              <div style={{fontSize:18,fontWeight:600,color:P.white,letterSpacing:"0.02em",
                fontFamily:"'Cormorant Garamond', Georgia, serif"}}>Care System</div>
              <div style={{fontSize:10,color:P.sand,letterSpacing:"0.12em",textTransform:"uppercase",
                fontFamily:"'Helvetica Neue', Arial, sans-serif"}}>발달장애인 지원</div>
            </div>
          </div>
          <div style={{fontSize:11,color:"rgba(200,185,154,0.55)",letterSpacing:"0.05em",
            fontFamily:"'Helvetica Neue', Arial, sans-serif"}}>
            {new Date().toLocaleDateString("ko-KR",{month:"long",day:"numeric",weekday:"short"})}
          </div>
        </div>

        <div style={{padding:"1rem 0",flex:1}}>
          {[{id:"dashboard",label:"대시보드",icon:"⊞"},{id:"users",label:"이용자 목록",icon:"◈"}].map(item=>(
            <div key={item.id} onClick={()=>{setView(item.id);setSelectedUser(null);setAiResult("");}}
              style={{
                display:"flex",alignItems:"center",gap:10,padding:"10px 1.5rem",cursor:"pointer",
                background:view===item.id&&!selectedUser?"rgba(184,151,58,0.18)":"transparent",
                borderLeft:view===item.id&&!selectedUser?`3px solid ${P.gold}`:"3px solid transparent",
                color:view===item.id&&!selectedUser?P.goldLight:P.sand,
                fontSize:14,fontFamily:"'Helvetica Neue', Arial, sans-serif",
                fontWeight:view===item.id&&!selectedUser?500:400,
              }}>
              <span style={{fontSize:16}}>{item.icon}</span>{item.label}
            </div>
          ))}
        </div>

        <div style={{padding:"1rem 1.5rem",borderTop:"1px solid rgba(255,255,255,0.1)"}}>
          <button onClick={()=>setModal({type:"addUser"})} style={{
            width:"100%",padding:"9px 12px",background:"transparent",
            border:`1px solid ${P.gold}`,borderRadius:6,color:P.goldLight,
            fontSize:13,cursor:"pointer",display:"flex",alignItems:"center",
            gap:6,justifyContent:"center",fontFamily:"'Helvetica Neue', Arial, sans-serif",
          }}>+ 이용자 등록</button>
        </div>
      </div>

      <div style={{flex:1,display:"flex",flexDirection:"column",overflowY:"auto"}}>
        <div style={{background:P.white,borderBottom:`1px solid ${P.border}`,
          padding:"1rem 2rem",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <h1 style={{margin:0,fontSize:22,fontWeight:600,color:P.navy,letterSpacing:"0.01em",
            fontFamily:"'Cormorant Garamond', Georgia, serif"}}>
            {selectedUser?selectedUser.name:view==="dashboard"?"대시보드":"이용자 목록"}
          </h1>
          <div style={{fontSize:13,color:P.textLight,fontFamily:"'Helvetica Neue', Arial, sans-serif"}}>{todayStr}</div>
        </div>

        <div style={{padding:"2rem",flex:1}}>
          {selectedUser?<UserDetail user={selectedUser}/>
           :view==="dashboard"?<Dashboard/>
           :(
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:14}}>
              {db.users.map(u=>(
                <div key={u.id} style={{background:P.white,border:`1px solid ${P.border}`,
                  borderTop:`3px solid ${hue(u)}`,borderRadius:8,padding:"1.25rem 1.5rem"}}>
                  <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:14}}>
                    <Avatar name={u.name} size={48} hue={hue(u)} />
                    <div>
                      <div style={{fontWeight:600,fontSize:18,color:P.navy,
                        fontFamily:"'Cormorant Garamond', Georgia, serif"}}>{u.name}</div>
                      {u.birth&&<div style={{fontSize:12,color:P.textLight,marginTop:2,
                        fontFamily:"'Helvetica Neue', Arial, sans-serif"}}>{u.birth}</div>}
                    </div>
                  </div>
                  <div style={{borderTop:`1px solid ${P.borderLight}`,paddingTop:12,display:"flex",gap:8}}>
                    <Btn onClick={()=>{setSelectedUser(u);setTab("daily");}} variant="primary" style={{flex:1}}>상세 보기</Btn>
                    <Btn onClick={()=>{setSelectedUser(u);setTab("plan");}} variant="outline">지원계획</Btn>
                  </div>
                </div>
              ))}
              {db.users.length===0&&<p style={{color:P.textLight,fontStyle:"italic"}}>이용자를 추가해주세요.</p>}
            </div>
          )}
        </div>
      </div>

      {modal?.type==="addUser"&&<AddUserModal/>}
      {modal?.type==="obs"&&<ObsModal user={modal.user}/>}
      {modal?.type==="comment"&&<CommentModal user={modal.user}/>}
      {modal?.type==="plan"&&<PlanModal user={modal.user}/>}
      {modal?.type==="print"&&<PrintModal title={modal.title} textContent={modal.text} htmlContent={modal.html} onClose={()=>setModal(null)}/>}
    </div>
  );
}

// ── HTML 출력 빌더 함수들 ──────────────────────────────────────────
function buildPlanHtml(user, pl) {
  const today = new Date().toLocaleDateString("ko-KR");
  const catItems = (cats, data, color) => cats.map(cat=>{
    const v=(data||{})[cat]; if(!v) return "";
    return `<div class="cat-item"><div class="cat-name" style="color:${color}">${cat}</div><div class="cat-val">${v}</div></div>`;
  }).join("");

  const incidents = (pl.incidents||[]).map((inc,i)=>`
    <div class="incident">
      <div class="incident-head"><strong>[${i+1}] ${inc.date}</strong><span>같이 있었던 사람: ${inc.who}</span><span>작성자: ${inc.writer}</span></div>
      <div style="margin-bottom:8px;font-size:13px;color:#1B2A4A">${inc.event}</div>
      <div style="display:flex;gap:12px"><span class="badge badge-ok">OK</span> ${inc.ok} &emsp; <span class="badge badge-notok">NOT OK</span> ${inc.notOk}</div>
    </div>`).join("");

  const strategies = (pl.strategies||[]).map((s,i)=>`
    <div class="strategy-grid">
      <div><div class="s-label">누가</div><div class="s-val">${s.who}</div></div>
      <div><div class="s-label">언제</div><div class="s-val">${s.when}</div></div>
      <div><div class="s-label">어떻게</div><div class="s-val">${s.how}</div></div>
      <div><div class="s-label">목표치</div><div class="s-val">${s.target}</div></div>
    </div>`).join("");

  return `
    <div class="doc-header">
      <div class="doc-title">개인별 지원계획서</div>
      <div class="doc-meta">
        <span>이름: <strong>${user.name||""}</strong></span>
        <span>생년월일: <strong>${user.birth||""}</strong></span>
        <span>작성일: <strong>${today}</strong></span>
      </div>
    </div>
    <div class="section">
      <div class="section-label">가. 일어난 일 기록</div>
      ${incidents||'<p style="color:#7A8499;font-style:italic;font-size:13px">기록 없음</p>'}
    </div>
    <div class="section">
      <div class="section-label">나. 맞춤계획</div>
      <div class="block">
        <div class="block-head" style="background:#2C3F6B">① 삶의 목적 — 나에게 중요한 것</div>
        <div class="block-body">${catItems(LIFE_GOAL_A,pl.lifeGoalA,"#3D5490")||'<p style="color:#7A8499;font-style:italic;font-size:13px;margin:0">미작성</p>'}</div>
      </div>
      <div class="block">
        <div class="block-head" style="background:#4A3B6B">① 삶의 목적 — 나를 위해 중요한 것</div>
        <div class="block-body">${catItems(LIFE_GOAL_B,pl.lifeGoalB,"#4A3B6B")||'<p style="color:#7A8499;font-style:italic;font-size:13px;margin:0">미작성</p>'}</div>
      </div>
      <div class="block">
        <div class="block-head" style="background:#2D4A3E">② 필요 지원</div>
        <div class="block-body">${catItems(SUPPORT_CATS,pl.supports,"#2D4A3E")||'<p style="color:#7A8499;font-style:italic;font-size:13px;margin:0">미작성</p>'}</div>
      </div>
      ${pl.outcomes?`<div style="margin-bottom:16px"><div class="sub-label">③ 성과 목적</div><div class="summary-box">${pl.outcomes}</div></div>`:""}
      ${strategies?`<div><div class="sub-label">④ 전략 설계</div>${strategies}</div>`:""}
    </div>
    <div class="footer"><span>돌봄 관찰 시스템</span><span>출력일: ${today}</span></div>`;
}

function buildObsHtml(user, date, obs) {
  const EM = {"기쁨":"😊","보통":"😐","슬픔":"😔","화남":"😠","불안":"😰","피곤":"😴","흥분":"😄","혼란":"🤔"};
  const filledSlots = TIME_SLOTS.filter(s=>{const v=obs.timeObs?.[s];return v?.emotion||v?.state||v?.note;});
  const slotRows = filledSlots.map((s,i)=>{
    const v=obs.timeObs[s];
    const bg = i%2===0?"#FFFFFF":"#F5F0E8";
    const emotionColor = {"기쁨":"#2D6A4F","보통":"#4A5568","슬픔":"#2C3F6B","화남":"#8B2635","불안":"#7D5A1E","피곤":"#5C4033","흥분":"#1E4A5C","혼란":"#4A3B6B"}[v.emotion]||"#4A5568";
    return `
      <tr style="background:${bg}">
        <td style="padding:8px 12px;font-weight:700;color:#2C3F6B;white-space:nowrap;
          border-right:2px solid #E8E2D6;width:52px">${s}</td>
        <td style="padding:8px 12px;width:110px">
          ${v.emotion?`<span style="display:inline-flex;align-items:center;gap:4px;
            background:${emotionColor}18;border:1px solid ${emotionColor}44;
            border-radius:4px;padding:2px 8px;font-size:12px;font-weight:600;color:${emotionColor}">
            ${EM[v.emotion]||""} ${v.emotion}</span>`
          :`<span style="color:#C8B99A;font-size:12px">—</span>`}
        </td>
        <td style="padding:8px 12px;width:90px">
          ${v.state?`<span style="display:inline-block;background:#E8ECF5;
            border:1px solid #B8C4DC;border-radius:4px;padding:2px 8px;
            font-size:11px;font-weight:600;color:#2C3F6B;letter-spacing:0.04em">${v.state}</span>`
          :`<span style="color:#C8B99A;font-size:12px">—</span>`}
        </td>
        <td style="padding:8px 12px;font-size:13px;color:#4A5568;line-height:1.5">${v.note||""}</td>
      </tr>`;
  }).join("");

  const comments = (obs.comments||[]).map(c=>`
    <div style="border-left:3px solid #B8973A;padding:10px 14px;margin-bottom:8px;
      background:#F5F0E8;border-radius:0 6px 6px 0">
      <div style="font-size:11px;color:#7A8499;margin-bottom:5px;letter-spacing:0.04em">
        <strong style="color:#1B2A4A">${c.author}</strong>
        &nbsp;·&nbsp;${new Date(c.at).toLocaleString("ko-KR")}
      </div>
      <div style="font-size:13px;line-height:1.6;color:#4A5568">${c.text}</div>
    </div>`).join("");

  const today = new Date().toLocaleDateString("ko-KR");

  return `
    <!-- 문서 헤더 -->
    <div style="border-bottom:3px solid #B8973A;padding-bottom:16px;margin-bottom:24px">
      <div style="display:flex;align-items:center;gap:12;margin-bottom:10px">
        <div style="width:4px;height:28px;background:#B8973A;border-radius:2px;margin-right:8px;display:inline-block"></div>
        <span style="font-size:22px;font-weight:700;color:#1B2A4A;letter-spacing:0.02em">일일 관찰 기록지</span>
      </div>
      <div style="display:flex;gap:0;margin-top:12px">
        <div style="flex:1;background:#F5F0E8;border:1px solid #D6CCB8;border-radius:6px 0 0 6px;
          padding:10px 16px;border-right:none">
          <div style="font-size:10px;color:#7A8499;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:3px">이름</div>
          <div style="font-size:16px;font-weight:700;color:#1B2A4A">${user.name||""}</div>
        </div>
        <div style="flex:1;background:#F5F0E8;border:1px solid #D6CCB8;padding:10px 16px;border-right:none">
          <div style="font-size:10px;color:#7A8499;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:3px">생년월일</div>
          <div style="font-size:14px;font-weight:600;color:#1B2A4A">${user.birth||"—"}</div>
        </div>
        <div style="flex:1;background:#1B2A4A;border:1px solid #1B2A4A;border-radius:0 6px 6px 0;
          padding:10px 16px">
          <div style="font-size:10px;color:#C8B99A;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:3px">관찰 날짜</div>
          <div style="font-size:14px;font-weight:700;color:#fff">${date}</div>
        </div>
      </div>
    </div>

    <!-- 시간대별 관찰 -->
    <div style="margin-bottom:20px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">
        <div style="width:3px;height:16px;background:#B8973A;border-radius:2px"></div>
        <span style="font-size:14px;font-weight:700;color:#1B2A4A;letter-spacing:0.02em">시간대별 관찰 기록</span>
      </div>
      <div style="border:1px solid #D6CCB8;border-radius:8px;overflow:hidden">
        <table style="width:100%;border-collapse:collapse;font-size:13px">
          <thead>
            <tr style="background:#1B2A4A">
              <th style="padding:8px 12px;color:#C8B99A;font-size:10px;letter-spacing:0.08em;
                text-align:left;font-weight:600;text-transform:uppercase;width:52px">시간</th>
              <th style="padding:8px 12px;color:#C8B99A;font-size:10px;letter-spacing:0.08em;
                text-align:left;font-weight:600;text-transform:uppercase;width:110px">감정</th>
              <th style="padding:8px 12px;color:#C8B99A;font-size:10px;letter-spacing:0.08em;
                text-align:left;font-weight:600;text-transform:uppercase;width:90px">상태</th>
              <th style="padding:8px 12px;color:#C8B99A;font-size:10px;letter-spacing:0.08em;
                text-align:left;font-weight:600;text-transform:uppercase">관찰 내용</th>
            </tr>
          </thead>
          <tbody style="border-top:none">
            ${slotRows||`<tr><td colspan="4" style="padding:16px;text-align:center;color:#7A8499;font-style:italic">기록된 관찰 내용이 없습니다</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>

    <!-- 하루 총 평가 -->
    ${obs.summary?`
    <div style="margin-bottom:16px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
        <div style="width:3px;height:16px;background:#B8973A;border-radius:2px"></div>
        <span style="font-size:14px;font-weight:700;color:#1B2A4A;letter-spacing:0.02em">하루 총 평가</span>
      </div>
      <div style="background:#F5F0E8;border:1px solid #D6CCB8;border-radius:6px;
        padding:14px 16px;font-size:14px;line-height:1.9;color:#4A5568">${obs.summary}</div>
    </div>`:""}

    <!-- 특이사항 -->
    ${obs.special?`
    <div style="margin-bottom:16px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
        <div style="width:3px;height:16px;background:#B8973A;border-radius:2px"></div>
        <span style="font-size:14px;font-weight:700;color:#1B2A4A;letter-spacing:0.02em">특이사항</span>
      </div>
      <div style="background:#FDF6E8;border:1px solid #B8973A;border-left:4px solid #B8973A;
        border-radius:0 6px 6px 0;padding:14px 16px;font-size:14px;line-height:1.8;color:#7D5A1E">
        <span style="font-weight:700;margin-right:6px">⚠</span>${obs.special}
      </div>
    </div>`:""}

    <!-- 코멘트 -->
    ${comments?`
    <div style="margin-bottom:16px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
        <div style="width:3px;height:16px;background:#B8973A;border-radius:2px"></div>
        <span style="font-size:14px;font-weight:700;color:#1B2A4A;letter-spacing:0.02em">
          코멘트 (${(obs.comments||[]).length}건)
        </span>
      </div>
      ${comments}
    </div>`:""}

    <!-- 서명란 -->
    <div style="margin-top:32px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px">
      ${["작성자","확인자","관리자"].map(label=>`
        <div style="border:1px solid #D6CCB8;border-radius:6px;padding:10px 14px;text-align:center">
          <div style="font-size:10px;color:#7A8499;letter-spacing:0.08em;
            text-transform:uppercase;margin-bottom:28px">${label}</div>
          <div style="border-top:1px solid #D6CCB8;padding-top:6px;font-size:11px;color:#C8B99A">(서명)</div>
        </div>`).join("")}
    </div>

    <!-- 푸터 -->
    <div style="margin-top:20px;padding-top:12px;border-top:1px solid #D6CCB8;
      font-size:11px;color:#7A8499;display:flex;justify-content:space-between">
      <span>돌봄 관찰 시스템</span>
      <span>출력일: ${today}</span>
    </div>`;
}

function buildRangeSummaryHtml(user, obsList, periodLabel, rs) {
  const today = new Date().toLocaleDateString("ko-KR");
  const emotionMax = Math.max(1,...Object.values(rs.emotions));
  const stateMax = Math.max(1,...Object.values(rs.states));
  const emotionBars = Object.entries(rs.emotions).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([e,c])=>`
    <div class="stat-bar-row">
      <span class="stat-bar-label">${e}</span>
      <div class="stat-bar-wrap"><div class="stat-bar-fill" style="width:${Math.round((c/emotionMax)*100)}%"></div></div>
      <span class="stat-bar-cnt">${c}</span>
    </div>`).join("");
  const stateBars = Object.entries(rs.states).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([s,c])=>`
    <div class="stat-bar-row">
      <span class="stat-bar-label">${s}</span>
      <div class="stat-bar-wrap"><div class="stat-bar-fill" style="width:${Math.round((c/stateMax)*100)}%;background:#2D4A3E"></div></div>
      <span class="stat-bar-cnt">${c}</span>
    </div>`).join("");
  const rows = obsList.map(([k,v])=>{
    const d=k.replace(user.id+"_","");
    return `<tr><td style="font-weight:600;color:#2C3F6B">${d}</td>
      <td>${v.special?'<span style="color:#7D5A1E;font-weight:600">⚠ 특이</span>':"-"}</td>
      <td>${(v.comments||[]).length}건</td>
      <td style="color:#4A5568">${(v.summary||"").slice(0,50)}${(v.summary||"").length>50?"...":""}</td></tr>`;
  }).join("");
  return `
    <div class="doc-header">
      <div class="doc-title">기간별 관찰 요약</div>
      <div class="doc-meta">
        <span>이름: <strong>${user.name||""}</strong></span>
        <span>기간: <strong>${periodLabel}</strong></span>
        <span>총 관찰 일수: <strong>${rs.totalDays}일</strong></span>
      </div>
    </div>
    <div class="section">
      <div class="section-label">통계 분포</div>
      <div class="range-stat">
        <div class="stat-card"><div class="stat-card-title">감정 분포</div>${emotionBars||'<p style="color:#7A8499;font-size:13px">데이터 없음</p>'}</div>
        <div class="stat-card"><div class="stat-card-title">상태 분포</div>${stateBars||'<p style="color:#7A8499;font-size:13px">데이터 없음</p>'}</div>
      </div>
    </div>
    <div class="section">
      <div class="section-label">일별 기록</div>
      <table><thead><tr><th>날짜</th><th>특이사항</th><th>코멘트</th><th>총 평가 요약</th></tr></thead>
      <tbody>${rows||'<tr><td colspan="4" style="color:#7A8499;font-style:italic">기록 없음</td></tr>'}</tbody></table>
    </div>
    <div class="footer"><span>돌봄 관찰 시스템</span><span>출력일: ${today}</span></div>`;
}

function buildProfileHtml(user, pl, aiText) {
  const today = new Date().toLocaleDateString("ko-KR");
  return `
    <div class="doc-header">
      <div class="doc-title">이용자 프로필 카드</div>
      <div class="doc-meta"><span>작성일: <strong>${today}</strong></span></div>
    </div>
    <div class="section">
      <div class="section-label">기본 정보</div>
      <div class="profile-grid">
        <div class="profile-row"><div class="p-label">이름</div><div class="p-val">${user.name||""}</div></div>
        <div class="profile-row"><div class="p-label">생년월일</div><div class="p-val">${user.birth||""}</div></div>
        <div class="profile-row"><div class="p-label">연락처</div><div class="p-val">${user.phone||""}</div></div>
        <div class="profile-row"><div class="p-label">주소</div><div class="p-val">${user.address||""}</div></div>
        <div class="profile-row"><div class="p-label">비상연락처</div><div class="p-val">${user.emergency||""} ${user.emergencyPhone||""}</div></div>
      </div>
      ${user.note?`<div class="summary-box">${user.note}</div>`:""}
    </div>
    ${aiText?`<div class="section"><div class="section-label">AI 특성 파악 보고서</div><div class="ai-box">${aiText}</div></div>`:""}
    <div class="footer"><span>돌봄 관찰 시스템</span><span>출력일: ${today}</span></div>`;
}
