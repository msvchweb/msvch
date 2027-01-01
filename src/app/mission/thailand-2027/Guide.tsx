"use client";
import {useEffect,useState} from "react";
import {boardRoot,teams} from "./boards/teams";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";
import {ministryNames,organizationNames,tasks,localDate} from "./data";
import s from "./guide.module.css";

type Duty={role:string;detail:string;owner:string;note:string};
type Ministry = { label: string; fields: { name: string; text: string }[] };
type RecentPost = { id: string; title: string };

function MinistryDetails({label, fields, team}: Ministry & {team?: string}) {
  const [open, setOpen] = useState(false);
  const [posts, setPosts] = useState<RecentPost[] | null>();
  const base = boardRoot + "/" + team;
  useEffect(() => {
    if (!open || !team) return;
    const controller = new AbortController();
    fetch(base + "/recent", { signal: controller.signal, cache: "no-store" })
      .then(response => response.ok && !response.redirected ? response.json() : null)
      .then(rows => { if (!controller.signal.aborted) setPosts(rows); })
      .catch(() => { if (!controller.signal.aborted) setPosts(null); });
    return () => controller.abort();
  }, [base, open, team]);

  return <details onToggle={event => {
    setOpen(event.currentTarget.open);
    if (!event.currentTarget.open) setPosts(undefined);
  }}>
    <summary>{label}</summary>
    {fields.map(field => <p key={field.name}><strong>{field.name}</strong>　{field.text}</p>)}
    {team && open && (posts === undefined ? <p>최근 글 불러오는 중…</p> :
      posts === null ? <p>최근 글을 불러오지 못했습니다.</p> :
      posts.length === 0 ? <p>아직 게시글이 없습니다.</p> : <div className={s.recent}>
        <small>최근 글</small>
        {posts.map(post => <Link key={post.id} href={base+"/"+post.id} title={post.title}>
          {post.title}
        </Link>)}
      </div>)}
  </details>;
}
type Info={ministries?:Ministry[];duties?:Duty[];days:string[][];groups:string[][];teams:string[][];contacts:string[][];rooms:string[][];officers:string[][];teamNames:string[]};
type Member={name:string;team_no:number|null;leader:boolean;manager:boolean};
const menus=["오늘","모임","준비","일정","내 팀"];
const handbook="/mission/thailand-2027/handbook";
const meetings = [
 {date:"2026-12-13",passage:"사도행전 1~3장",title:"성령의 능력으로 시작되는 선교"},
 {date:"2026-12-20",passage:"사도행전 4~6장",title:"어떤 상황에서도 전해지는 복음"},
 {date:"2026-12-27",passage:"사도행전 7~9장"},
 {date:"2027-01-03",passage:"사도행전 10~12장"},
].map(meeting=>{
 const [year,month,day]=meeting.date.split("-").map(Number);
 return {...meeting,start:Date.parse(meeting.date+"T00:00:00+09:00"),
   label:month+"월 "+day+"일",fullDate:year+". "+month+". "+day};
});
const firstPlans=["찬양과 기도 · 내가 주인 삼은","사도행전 1~3장 읽기","성령을 기다리는 제자들 → 오순절 성령 강림과 복음 전파 → 초대교회의 시작","합심기도 · 성령의 인도하심과 복음을 향한 열정, 하나님의 뜻 안에서 시작하는 선교","광고 및 사역팀별 회의"];
const prep=["여권 유효기간과 항공권 영문명 대조","개인 짐과 상비품 준비","집결 시각 및 차량 확인"];
export default function Guide({info,member,uid}:{info:Info;member:Member;uid:string}){
 // The imported weekday for 주일 may be abbreviated to 주.
 const days=info.days.map(([date,...items])=>[date.replace(/ 주(?:일)?$/, " 일"),...items]);
 const ministryRows: Ministry[] = info.ministries ?? ministryNames.map(label => ({ label, fields: [] }));
 const guest=uid==='guest';
 const [tab,setTab]=useState(0),[offset,setOffset]=useState<number|null>(null);
 const [selected,pick]=useState<number|null>(null);
 const [checks,setChecks]=useState<string[]>([]);
 const [alert,show]=useState(false),[warning,warn]=useState("");
 const [week,setWeek]=useState(1);
 const meeting=meetings[week-1],nextMeeting=meetings[week];
 const passage=meeting.passage;
 const title=meeting.title??passage;
 const nextReading=nextMeeting?nextMeeting.label+" · "+nextMeeting.passage:"";
 const plans=week===1?firstPlans:[
   week===2?"찬양 및 기도 · 나의 모습 나의 소유":"찬양 및 기도",
   passage+" 본문 읽기",
   "말씀의 큰 흐름 나눔",
   "주차별 기도제목 나눔 및 합심기도",
   "광고 및 사역팀별 회의"
 ];
 const key="thai27."+uid;
 useEffect(()=>{
   const tick=()=>{
     const now=new Date();
     setOffset(localDate(now));
     setWeek(Math.max(1,meetings.filter(m=>m.start<=now.getTime()).length));
   };
   const timer=setInterval(tick,30000);
   const start=setTimeout(()=>{tick();if(new URLSearchParams(location.search).get("tab")==="teams")setTab(4);try{setChecks(JSON.parse(localStorage.getItem(key)||"[]"))}catch{warn("기기 저장소를 사용할 수 없습니다.")}},0);
   return ()=>{clearTimeout(start);clearInterval(timer)};
 },[key]);
 const today=Math.max(0,Math.min(5,offset??0));
 const date=tab===0?today:selected??today;
 const [label,place,...items]=days[date];
 const groupNo=member.team_no ?? (info.groups.findIndex(group=>group.some(name=>name.split(" ")[0]===member.name))+1);
 const room=info.rooms.find(([,names])=>names.split(/\s+/).includes(member.name))?.[0];
 const go=(n:number)=>{setTab(n);pick(null);show(false);window.scrollTo(0,0)};
 const personal=[...prep,passage+" 읽기",...tasks.filter((_,i)=>!guest && info.teams[i].includes(member.name))];
 function check(t:string){const next=checks.includes(t)?checks.filter(v=>v!==t):[...checks,t];
   try{localStorage.setItem(key,JSON.stringify(next));setChecks(next)}catch{warn("저장하지 못했습니다. 브라우저 설정을 확인하세요.")}}
 const progress=personal.filter(v=>checks.includes(v)).length;
 const status=offset===null?"2027.02":offset<0?"D−"+(-offset):offset>5?"일정 종료":"DAY 0"+(offset+1);
 const timeline=<section><small>02 / {label}요일　·　{guest?"일정 요약":"세부 일정"} · 예정</small><h2>{place}</h2>
 {items.map(it=>{const [time,action,detail,note]=it.split("|");
   return <div className={s.line} key={it}>
     <b className={s.time}>{time||"미정"}</b>
     <div className={s.activity}><strong>{action}</strong>{detail&&<p>{detail}</p>}{note&&<small>{note}</small>}</div>
   </div>})}
 {!guest && date===4 && <p>귀국편 출발은 2월 19일 새벽입니다.</p>}
 <p>출발·도착 지역 시각 기준입니다. 귀국편은 항공권과 대조해 주세요.</p>
 {(member.manager||member.leader)&&<Roll key={date} date={date} info={info} member={member} events={items}/>}</section>;
 return <main className={s.wrap}>
 <header><div className={s.row}><small>MSVCH　 /　 LOVE THAILAND</small>{!guest&&<button aria-expanded={alert} onClick={()=>show(!alert)}>비상연락</button>}</div>
 <h1>{tab?menus[tab]:"태국 단기선교"}</h1>
 <div className={s.row}><span>2027. 2. 14 — 19　·　치앙마이</span><strong>{status}</strong></div></header>
 {!guest&&alert&&<section><h2>비상연락</h2><p>핸드북 원고 기준 · 번호 확인 필요</p>
 {info.contacts.map(([name,tel])=><div key={name} className={s.line}><div>{name}<br/><a href={"tel:"+tel.replace(/[^+0-9]/g,"")}>{tel}</a></div></div>)}<button onClick={()=>show(false)}>닫기</button></section>}
 <nav>{menus.map((m,i)=><button key={m} aria-current={i===tab?"page":undefined} onClick={()=>go(i)}>{m}</button>)}<Link href={handbook}>핸드북</Link></nav>
 {tab===0&&<>
 {offset!==null&&offset<0?<><section><small>준비 모임　/　{week}주차 · {meeting.label}</small><h2>{title}</h2>{meeting.title&&<p>{passage}</p>}{nextReading&&<p>다음 모임 · {nextReading}</p>}<button onClick={()=>go(1)}>모임 순서 보기 →</button></section>
 <section><div className={s.row}><h2>나의 준비</h2><b>{progress} / {personal.length}</b></div><progress value={progress} max={personal.length}/><button onClick={()=>go(2)}>{personal.find(v=>!checks.includes(v))||"준비 목록 확인"} →</button></section></>:offset!==null&&timeline}
 <section><small>FIELD GUIDE</small><h2>현장에서 바로 찾기</h2>{[["11","태국어 생활회화"],["16","영접기도"],["24","찬양"]].map(([p,t])=><Link key={p} href={handbook+"?p="+p}>{t} · {p}쪽 ↗</Link>)}</section></>}
 {tab===1&&<section><small>{week}주차　/　{meeting.fullDate} 주일</small><h2>{title}</h2>
 {week===2&&<><h3>{passage}</h3><ul><li>복음을 담대하게 전하는 사도들</li><li>초대교회의 믿음과 나눔</li><li>교회의 성장과 섬김</li></ul>
 <h3>기도제목</h3><ol><li>어떤 상황에서도 복음을 부끄러워하지 않는 믿음을 갖도록.</li><li>선교팀 안에 사랑과 나눔, 섬김이 넘치도록.</li><li>각자 맡은 역할을 기쁨으로 감당하도록.</li></ol></>}
 <h3>모임 진행 순서</h3>{plans.map((p,i)=><div key={p} className={s.line}><b>{i<4?"5분":"회의"}</b>{p}</div>)}<h3>매주 함께 드리는 기도</h3><p>선교팀이 한마음으로 연합하도록, 선교사님과 몽족 어린이들에게 하나님의 사랑이 전해지도록, 일정 가운데 건강과 안전을 지켜 주시고 지속적인 열매가 맺히도록 기도합니다.</p>{nextReading&&<><h3>다음 모임</h3><p>{nextReading}</p></>}</section>}
 {tab===2&&<section><small>이 기기에 저장　·　{progress} / {personal.length}</small><h2>개인·담당 사역 준비</h2>{personal.map(t=><label key={t}><input type="checkbox" checked={checks.includes(t)} onChange={()=>check(t)}/>{t}</label>)}<p role="status">{warning}</p>
 <h3>학생 출국 서류 · 확인 중</h3><p>부모님 미동행 또는 한 분 동행 여부에 따라 동의서와 가족관계 증빙, 여권 사본의 필요 여부를 담당자와 확인해 주세요. 이곳에는 서류를 올리지 않습니다.</p></section>}
 {tab===3&&<><div className={s.days}>{days.map(([d],i)=><button key={d} aria-pressed={date===i} onClick={()=>pick(i)}>{d}</button>)}</div>{timeline}</>}
 {tab===4&&<section>
   <h2>사역팀 구성</h2>
   {ministryRows.map(({label,fields}) => {
     const board = teams.find(([,name]) => name === label);
     return <div className={s.ministry} key={label}>
       {board || fields.length ? <MinistryDetails label={label} fields={fields} team={board?.[0]}/> : <strong>{label}</strong>}
       {board && <Link href={boardRoot+"/"+board[0]} aria-label={label+" 게시판"}>게시판 →</Link>}
     </div>;
   })}
 </section>}
 {tab===4&&guest&&<section><small>이동 3개 조　·　선교 조직 6개 팀</small><h2>선교 조직</h2>{organizationNames.map((team,i)=><details key={team}><summary>{team}</summary><p>{tasks[i]}</p></details>)}</section>}
 {tab===4&&!guest&&<><section><small>{member.name} 님　·　{groupNo?groupNo+"조":member.manager?"운영진":"조 미배정"}{room&&" · "+room+" (임시)"}</small><h2>이동 조 편성</h2>{info.groups.map(([lead,...rest],i)=><div className={s.line} key={lead}><b>{i+1}조</b><div><strong>조장 {lead}</strong><br/>{rest.join(" · ")}</div></div>)}</section>
 <section><h2>숙소 임시 배정</h2>
 {info.rooms.map(([number,names,remark])=><div className={s.line} key={number}>
   <b>{number}</b><div>{names}{remark&&<p>{remark}</p>}</div>
 </div>)}</section>
 {info.duties?.length ? <section><h2>사전 준비 업무 분장</h2>
 {info.duties.map(({role,detail,owner,note})=>
   <div className={s.duty} key={role}>
     <strong>{role}</strong><b>담당　{owner}</b>
     {detail && detail!=="-" && <p>{detail}</p>}
     {note && <small>비고　{note}</small>}
   </div>)}
 </section> : null}
 <section><h2>사역지에서의 업무분장</h2>
 {info.officers.map(([role,...names])=><div className={s.line} key={role}><b>{role}</b><span>{names.join(" · ")}</span></div>)}</section>
 <section><h2>선교 조직</h2>{info.teams.map(([lead,...rest],i)=><details key={i}><summary>{info.teamNames[i]}　·　팀장 {lead}</summary><p>{rest.join(" · ")}</p>{tasks[i]}</details>)}</section></>}
 </main>
}

function Roll({date,info,member,events}:{date:number;info:Info;member:Member;events:string[]}){
 const [group,select]=useState(member.team_no && info.groups[member.team_no-1] ? member.team_no : 1),[event,choose]=useState(0);
 const [rows,update]=useState<Record<string,string>>({}),[msg,setMsg]=useState("조회 중"),[busy,lock]=useState(false);
 const stop=date+"-"+event;
 useEffect(()=>{let live=true;const db=createClient();
 db.from("thai27_roll").select("person,state").eq("team_no",group).eq("stop",stop).then(({data,error})=>{
 if(live){update(Object.fromEntries((data||[]).map(r=>[r.person,r.state])));setMsg(error?"조회 실패 · 새로고침해 주세요":"")}})
 return ()=>{live=false}},[group,stop]);
 async function save(person:string,state:string){
 lock(true);const {error}=await createClient().from("thai27_roll").upsert({stop,team_no:group,person,state},{onConflict:"stop,team_no,person"});
 if(error)setMsg("저장 실패 · 새로고침해 주세요");else update({...rows,[person]:state});lock(false)}
 return <details><summary>집결 인원 확인</summary>
 <select aria-label="집결 순서" disabled={busy} value={event} onChange={e=>{setMsg("조회 중");choose(+e.target.value)}}>{events.map((v,i)=><option key={v} value={i}>{v.split("|").slice(0,2).join(" ")}</option>)}</select>
 {member.manager&&<select aria-label="조 선택" disabled={busy} value={group} onChange={e=>{setMsg("조회 중");select(+e.target.value)}}>{info.groups.map((_,i)=><option key={i} value={i+1}>{i+1}조</option>)}</select>}
 {msg||info.groups[group-1].map(name=><div className={s.row} key={name}>{name}<select aria-label={name} disabled={busy} value={rows[name]||"미확인"} onChange={e=>save(name,e.target.value)}>{["미확인","확인","확인 필요"].map(t=><option key={t}>{t}</option>)}</select></div>)}</details>
}
