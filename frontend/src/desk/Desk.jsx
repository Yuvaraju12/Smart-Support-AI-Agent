import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,MessagesSquare,ShieldCheck,Activity,Sun,Moon,ArrowUpRight,ArrowUp,Clock3,Layers,RefreshCw,Plus,Package,Calculator,Check,X,Headphones,ChevronRight,Inbox} from 'lucide-react'
import './desk.css'
import './auth.css'
import {UserRound,CreditCard,Download} from 'lucide-react'
import './profile.css'

const pages=['Overview','AI assistant','Approvals','Activity','Account','Subscription']
const icons=[LayoutDashboard,MessagesSquare,ShieldCheck,Activity,UserRound,CreditCard]
// Local development keeps its existing URL. A hosted build needs an explicit API.
const localPage = ['localhost', '127.0.0.1'].includes(window.location.hostname)
const apiBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '') ||
  (localPage ? 'http://127.0.0.1:8000' : '')

function endpoint(path) {
  if (!apiBase) throw Error('Set VITE_API_URL and rebuild the dashboard.')
  const url = new URL(apiBase)
  const localApi = ['localhost', '127.0.0.1'].includes(url.hostname)
  if (url.username || url.password || url.search || url.hash ||
      (localApi && !localPage) ||
      (url.protocol !== 'https:' && !(localPage && localApi && url.protocol === 'http:'))) {
    throw Error('Check VITE_API_URL. Hosted dashboards require a public HTTPS API.')
  }
  return apiBase + path
}

let sessionToken=""
const api=async(path,data)=>{
 const token=sessionToken
 const res=await fetch(endpoint(path),{headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},signal:AbortSignal.timeout(data?65000:6000),...(data?{method:'POST',body:JSON.stringify(data)}:{})})
 if(res.status===401&&token&&token===sessionToken)window.dispatchEvent(new Event('session-ended'))
 const body=await res.json()
 if(!res.ok) throw Error(typeof body.detail==='string'?body.detail:'Request failed ('+res.status+')')
 return body
}
const err=e=>e.name==='TimeoutError'?'Request timed out. Check approvals before retrying.':e instanceof TypeError?'Cannot reach FastAPI. Check the API URL and allowed frontend origin.':e.message
const prompts=['Track order ORD101','Calculate 245 × 18','Request a refund for ORD102 because it arrived damaged']
const pretty=s=>s.replaceAll('_',' ')
function Gate(){
 const [user,setUser]=useState(null),[register,toggle]=useState(false),[message,note]=useState(''),[busy,wait]=useState(false)
 function clear(){sessionToken='';setUser(null);toggle(false)}
 useEffect(()=>{
  if(!user)return
  function expire(){clear();note('Session ended. Please sign in again.')}
  const timer=setTimeout(expire,user.expires_in*1000)
  window.addEventListener('session-ended',expire)
  return()=>{clearTimeout(timer);window.removeEventListener('session-ended',expire)}
 },[user])
 async function logout(){
  const request=api('/auth/logout',{})
  clear()
  try{await request}catch{note('Signed out locally. Server logout could not be confirmed.')}
 }
 async function submit(e){
  e.preventDefault()
  if(busy)return
  wait(true);note('')
  const data=Object.fromEntries(new FormData(e.currentTarget))
  try{
   if(register)await api('/auth/register',data)
   const result=await api('/auth/login',data)
   sessionToken=result.access_token
   setUser({email:result.email,role:result.role,expires_in:result.expires_in})
  }catch(error){note(err(error))}finally{wait(false)}
 }
 if(user)return <App user={user} logout={logout}/>
 return <div className="desk gate"><section className="panel">
 <i><Headphones/></i><h1>Smart Support</h1><p>{register?'Create a customer account':'Sign in to your workspace'}</p>
 <form onSubmit={submit}>
 <label>Email<input required name="email" type="email" autoComplete="username"/></label>
 <label>Password<input required type="password" name="password" minLength={12} maxLength={128} autoComplete={register?'new-password':'current-password'}/></label>
 <small>Use 12–128 characters.</small>
 {message&&<p role="alert">{message}</p>}
 <button disabled={busy} className="primary">{busy?'Please wait…':register?'Create account':'Sign in'}</button></form>
 <button className="link" disabled={busy} onClick={()=>{toggle(!register);note('')}}>{register?'Back to sign in':'Create a customer account'}</button>
 </section></div>
}
function App({user,logout}){
 const [page,go]=useState(0),[dark,theme]=useState(localStorage.deskTheme==='dark')
 const [online,health]=useState(null),[reviews,setReviews]=useState([]),[warning,warn]=useState('')
 const [events,log]=useState([]),[messages,chat]=useState([]),[input,type]=useState('')
 const [busy,wait]=useState(false),[filter,setFilter]=useState('Pending'),[error,fail]=useState('')
 const [profile,setProfile]=useState(null),[saving,setSaving]=useState(false),[notice,setNotice]=useState('')
 const [name,setName]=useState(''),[choice,choose]=useState('')
 const display=profile?.name||user.email.split('@')[0]
 const initials=display.slice(0,2).toUpperCase()
 const plan=profile?.plan
 async function update(path,data){
  setSaving(true);setNotice('')
  try{
   const value=await api('/auth/'+path,data)
   setProfile(value);setName(value.name);choose('')
   if(data)setNotice(path==='profile'?'Name saved.':value.plan+' plan active. No charge.')
  }catch(e){setNotice(err(e))}finally{setSaving(false)}
 }
 useEffect(()=>{update('profile')},[])
 function download(){
  const rows=events.map(({time,status,execution_time,tools_used})=>({time,status,execution_time,tools_used}))
  const url=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download='my-activity.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 const thread=useRef(null),bottom=useRef(null),revision=useRef(0)
 async function sync(){
  const id=++revision.current
  const [h,r]=await Promise.allSettled([api('/health'),api('/approvals')])
  if(id!==revision.current)return
  health(h.status==='fulfilled')
  if(Array.isArray(r.value)){setReviews(r.value);warn('')}
  else warn('Review queue unavailable. Showing the last known state.')
 }
 useEffect(()=>{sync();const t=setInterval(sync,12000);return()=>clearInterval(t)},[])
 useEffect(()=>{if(page===1)bottom.current?.scrollIntoView({block:'end'})},[page,messages,busy])
 const pending=reviews.filter(r=>r.status==='pending')
 const held=pending.some(r=>r.thread_id===thread.current)
 const avg=events.length? (events.reduce((v,e)=>v+e.execution_time,0)/events.length).toFixed(2)+' s':'—'
 const calls=events.flatMap(e=>e.tools_used)
 async function run(review,decision){
  if(busy)return
  const question=input.trim()
  if(!review&&(!question||held))return
  if(review&&!window.confirm((decision==='approve'?'Approve':'Reject')+' all listed actions for review '+review.approval_id.slice(0,8)+'?'))return
  wait(true);fail('')
  if(!review){chat(m=>[...m,{user:true,text:question}]);type('')}
  try{
   const data=review?await api('/approvals/'+encodeURIComponent(review.approval_id),{decision}):await api('/chat',{message:question,thread_id:thread.current})
   if(!review)thread.current=data.thread_id
   const label=review?(decision==='approve'?'Approval submitted':'Rejection submitted'):data.tools_used.map(pretty).join(', ')||'Assistant reply'
   log(old=>[{...data,label,time:new Date()},...old])
   if(data.thread_id===thread.current)chat(m=>[...m,{text:data.answer,tools:data.tools_used}])
   if(review){setFilter('All');fail(data.answer)}
  }catch(e){if(review)fail(err(e));else chat(m=>[...m,{text:err(e)}])}
  finally{wait(false);sync()}
 }
 function open(i){choose("");if(profile)setNotice("");go(i);fail('');if(i===2)setFilter('Pending')}
 function prompt(i){type(prompts[i]);open(1)}
 const recent=(list)=><section className="panel"><div className="between"><h2>{page===0?'Recent activity':'Request history'}</h2>{page===0&&<button className="link" onClick={()=>open(3)}>View all <ChevronRight/></button>}</div>
 {!list.length?<div className="empty"><Inbox/>No completed requests in this tab yet.</div>:list.map(e=><div key={e.request_id} className="line"><Activity/><b>{e.label}</b><small>{e.time.toLocaleTimeString()}</small><span>{e.execution_time}s</span><em>{pretty(e.status)}</em></div>)}</section>
 return <div className={'desk '+(dark?'dark':'')}>
 <aside><div className="brand"><i><Headphones/></i>Smart Support</div><small>WORKSPACE</small>
 <nav>{pages.map((n,i)=>{const Icon=icons[i];return <button key={n} className={page===i?'selected':''} aria-current={page===i?'page':undefined} onClick={()=>open(i)}><Icon/>{n}{i===2&&pending.length>0&&<sup>{pending.length}</sup>}</button>})}</nav>
 <button className="account identity" onClick={()=>open(4)}><i>{initials}</i><span>{display}<small>{user.role} · {plan||'…'}</small></span><ChevronRight/></button></aside>
 <main><header><span>Workspace <ChevronRight/> <b>{pages[page]}</b></span><div><button className="portrait" aria-label="My profile" onClick={()=>open(4)}>{initials}</button><button onClick={logout}>Sign out</button><em className={online?'':'muted'}>{online===null?'Checking':online?'System online':'Offline'}</em><button aria-label="Toggle theme" onClick={()=>{localStorage.deskTheme=dark?'light':'dark';theme(!dark)}}>{dark?<Sun/>:<Moon/>}</button></div></header>
 <article><div className="between head"><div><h1>{pages[page]}</h1><p>{['Support requests in this tab and the live review queue.','Ask about orders, calculations or refunds.','Review all actions before making a decision.','Completed requests since you opened this tab.','Your personal workspace settings.','Manage your demo plan. No payment details required.'][page]}</p></div>
 {page===0?<button className="primary" onClick={()=>open(1)}>Open assistant <ArrowUpRight/></button>:page===1?<button className="outline" disabled={busy} onClick={()=>{thread.current=null;chat([]);type('')}}><Plus/>New chat</button>:page===2?<button className="outline" onClick={sync}><RefreshCw/>Refresh</button>:null}</div>
 {warning&&<p role="alert">{warning}</p>}
 {page===0&&<>
 <div className="stats">{[[MessagesSquare,'Requests',events.length],[Clock3,'Avg. response',avg],[Layers,'Tool calls',calls.length],[ShieldCheck,'Pending reviews',warning||online===null?'—':pending.length]].map(([Icon,name,value],i)=><section className="panel" key={name}><div><i><Icon/></i>{name}</div><strong>{value}</strong>{i===3&&<button aria-label="Open approvals" onClick={()=>open(2)}><ArrowUpRight/></button>}</section>)}</div>
 <div className="pair"><section className="panel chart"><div className="between"><h2>Response time</h2><small>Last 12 requests</small></div>
 {events.length?<div className="bars">{events.slice(0,12).reverse().map(e=><div key={e.request_id} style={{height:Math.max(3,e.execution_time/Math.max(.01,...events.slice(0,12).map(x=>x.execution_time))*85)+'%'}}><small>{e.execution_time}s</small></div>)}</div>:<div className="empty plot"><Activity/><b>Waiting for your first response</b><button className="link" onClick={()=>prompt(0)}>Try an order lookup <ArrowUpRight/></button></div>}</section>
 <section className="panel"><h2>Quick actions</h2>{[Package,Calculator,ShieldCheck].map((Icon,i)=><button key={i} className="quick" onClick={()=>prompt(i)}><Icon/>{['Track an order','Run a calculation','Request a refund'][i]}<ChevronRight/></button>)}</section></div>
 {recent(events.slice(0,5))}</>}
 {page===1&&<section className="panel conversation"><div className="history" aria-live="polite">{!messages.length&&<div className="intro"><i><Headphones/></i><h2>How can I help?</h2>{prompts.map((q,i)=><button className="outline" key={q} onClick={()=>prompt(i)}>{q}</button>)}</div>}
 {messages.map((m,i)=><div key={i} className={m.user?'bubble mine':'bubble'}><small>{m.user?'You':'Smart Support'}</small>{m.text}{m.tools?.length>0&&<small>Tools · {m.tools.map(pretty).join(', ')}</small>}</div>)}
 {busy&&<p>Working…</p>}<div ref={bottom}/></div>
 {held?<button className="primary" onClick={()=>open(2)}>Review pending request <ChevronRight/></button>:<form onSubmit={e=>{e.preventDefault();run()}}><input aria-label="Message" maxLength={4000} value={input} placeholder="Ask Smart Support…" onChange={e=>type(e.target.value)}/><button className="primary" aria-label="Send" disabled={busy||!input.trim()}><ArrowUp/></button></form>}</section>}
 {page===2&&<><div className="tabs">{['Pending','All'].map(f=><button key={f} className={filter===f?'primary':'outline'} onClick={()=>setFilter(f)}>{f}</button>)}</div>
 {error&&<section className="panel" role="status">{error}</section>}
 {(filter==='All'?reviews:pending).slice().reverse().map(r=><section key={r.approval_id} className="panel"><div className="between"><h2>Review #{r.approval_id.slice(0,8)}</h2><em>{r.status}</em></div>
 {r.actions.map((a,i)=><div key={i} className="action"><b>{pretty(a.name)}</b>{Object.entries(a.args||{}).map(([k,v])=><p key={k}>{pretty(k)} · {typeof v==='string'?v:JSON.stringify(v)}</p>)}</div>)}
 {user.role==='admin'&&r.status==='pending'&&<div className="tabs"><button disabled={busy||!!warning||!r.actions.length} className="primary" onClick={()=>run(r,'approve')}><Check/>Approve</button><button disabled={busy||!!warning||!r.actions.length} className="outline" onClick={()=>run(r,'reject')}><X/>Reject</button></div>}</section>)}
 {!(filter==='All'?reviews:pending).length&&!warning&&<section className="panel empty"><ShieldCheck/>{online===null?'Checking queue…':filter==='All'?'No reviews yet':'No pending reviews'}</section>}</>}
 {page===3&&<>{plan==='Pro'&&<button className="outline export" disabled={!events.length} onClick={download}><Download/>Export activity (JSON)</button>}{recent(events)}</>}
 {page>=4&&notice&&<p role="status">{notice}</p>}
 {page>=4&&!profile&&<button disabled={saving} className="outline" onClick={()=>update('profile')}>{saving?'Loading…':'Retry profile'}</button>}
 {page===4&&profile&&<section className="panel profile">
 <div className="who"><i>{initials}</i><div><h2>{display}</h2><p>{profile.email}</p></div></div>
 <form onSubmit={e=>{e.preventDefault();if(!saving&&name.trim())update('profile',{name:name.trim()})}}>
 <label>Display name<input value={name} maxLength={60} placeholder="Your name" onChange={e=>setName(e.target.value)} required/></label>
 <button className="primary" disabled={saving||!name.trim()||name.trim()===profile.name}>Save name</button></form>
 <div className="line"><b>Workspace role</b><em>{profile.role}</em></div>
 <div className="line"><b>Subscription</b><em>{plan} · Demo</em><button className="link" onClick={()=>open(5)}>Manage plan <ChevronRight/></button></div>
 </section>}
 {page===5&&profile&&<>
 <section className="panel between"><div><h2>{plan} plan</h2><p>{profile.changed_at?'Updated '+new Date(profile.changed_at*1000).toLocaleDateString():'Default plan'} · No automatic renewal</p></div><em>Active · Demo</em></section>
 <div className="plans">{['Free','Pro'].map(t=><section className={'panel plan '+(plan===t?'activePlan':'')} key={t}>
 <h2>{t}</h2><p>{t==='Free'?'Everyday support':'Support with activity exports'}</p>
 <ul>{['AI assistant and calculator','Order tracking','Refund requests and status',...(t==='Pro'?['Export this tab’s activity as JSON']:[])].map(x=><li key={x}><Check/>{x}</li>)}</ul>
 <button disabled={plan===t||saving} className={plan===t?'outline':'primary'} onClick={()=>choose(t)}>{plan===t?'Current plan':t==='Pro'?'Try Pro demo':'Cancel Pro and return to Free'}</button>
 </section>)}</div>
 {choice&&<section className="panel"><h2>Switch to {choice}?</h2><p>{choice==='Free'?'Activity export will turn off immediately.':'Activity export will turn on immediately.'} Your account role stays the same. No money will be charged.</p>
 <div className="tabs"><button className="primary" disabled={saving} onClick={()=>update('demo-plan',{plan:choice})}>Confirm change</button><button disabled={saving} onClick={()=>choose('')}>Keep {plan}</button></div></section>}
 </>}
 </article></main></div>
}
createRoot(document.getElementById('root')).render(<Gate/>)

