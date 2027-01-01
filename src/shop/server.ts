import type {Express,Request} from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {collection,getDocs,query,where,doc,getDoc,type Firestore} from 'firebase/firestore';
import {hasReadableArticleBody} from '../lib/public-article';
import {dailyKinds,dailyKindsFor,shopPremiumGuide,shopPremiumReady,completeShopPremium} from './premium-news';
import {catalog,SHOP_URL,adminEmails,newsImage,type News,type Product,offers,lookup,won,dayKey} from './catalog';

const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const unxml=(s:string)=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#(\d+);/g,(_,n)=>{const x=Number(n);return x<=0x10ffff?String.fromCodePoint(x):'';}).replace(/<[^>]*>/g,'').trim();
const feeds:Record<string,string>={'쇼핑뉴스':'쇼핑 소비자 신제품','신제품':'가전 디지털 신제품 출시','특가':'쇼핑 할인 행사 특가'};
const pathFor=(db:Firestore)=>collection(db,'downshopContent');
const SHOP_NAMESPACE='downnara-shop';
const shopDocId=(id:string)=>'dnshop-'+id;
type Model=(m:string,c:any,config:any)=>Promise<any>;
async function newsFromGoogle(kind:string):Promise<News[]>{
 const search=feeds[kind]||feeds['쇼핑뉴스'];
 const u='https://news.google.com/rss/search?q='+encodeURIComponent(search+' when:7d')+'&hl=ko&gl=KR&ceid=KR:ko';
 const r=await fetch(u,{signal:AbortSignal.timeout(10000),headers:{'User-Agent':'DOWNNARA-SHOP/1.0'}});
 if(!r.ok)throw new Error('Google News RSS '+r.status);
 const xml=await r.text();
 return Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g)).slice(0,12).map(m=>{
 const get=(tag:string)=>unxml(m[1].match(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+tag+'>'))?.[1]||'');
 const title=get('title'),url=get('link'),source=get('source'),date=get('pubDate');
 return {id:'dnnews-'+createHash('sha256').update(url||title).digest('hex').slice(0,24),title,summary:'',source,url,sourceDate:Number.isFinite(Date.parse(date))?new Date(date).toISOString():'',tags:[kind],published:false};
 }).filter(n=>n.title&&n.source&&/^https:\/\/news\.google\.com\//.test(n.url)&&n.sourceDate);
}
async function verified(req:Request,config:any,admin=false){
 const idToken=req.headers.authorization?.replace(/^Bearer /i,'');
 if(!idToken||idToken.length>5000)return null;
 try{
 const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(config.apiKey),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({idToken}),signal:AbortSignal.timeout(8000)});
 if(!response.ok)return null;
 const user=(await response.json()).users?.[0];
 if(!user?.localId||user.disabled||!user.email|| (admin&&!adminEmails.includes(user.email)))return null;
 if(admin)console.info('[DOWNNARA_DB] verified existing administrator',user.localId=== '7iLRc6oDjuPcxRqZTqe3RcoUarF2'?'console UID':'verified email session');
 return user;
 }catch{return null;}
}
const rate=new Map<string,{time:number,count:number}>();
function allowed(uid:string){const n=Date.now(),r=rate.get(uid);if(!r||n-r.time>60000){if(rate.size>5000)rate.clear();rate.set(uid,{time:n,count:1});return true;}if(r.count>=5)return false;r.count++;return true;}
let cached:{at:number;data:any[];ok:boolean}|null=null;
async function publicDocs(db:Firestore,fresh=false){
 if(!fresh&&cached&&Date.now()-cached.at<4000)return cached;
 try{const snapshot=await getDocs(query(pathFor(db),where('status','==','published'),where('visibility','==','public')));return cached={at:Date.now(),data:snapshot.docs.filter(d=>d.id.startsWith('dnshop-')&&d.data().shopNamespace===SHOP_NAMESPACE).map(d=>({id:d.id.slice(7),...d.data()})),ok:true};}
 catch{return {at:Date.now(),data:[],ok:false};}
}
async function allNews(db:Firestore){return (await publicDocs(db)).data.filter(safeNews).sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||'')) as News[];}
async function publicCatalog(db:Firestore){
 const records=await publicDocs(db);
 const map=new Map(records.data.filter(d=>d.kind==='product').map(d=>[d.id,d]));
 const products=catalog.map(p=>{const d=map.get(p.id);if(!d)return p;const merged:Product={...p,details:typeof d.details==='string'?d.details.slice(0,20000):'',image:typeof d.image==='string'&&(/^https:\/\//.test(d.image)||/^\/api\/images\/[\w-]+\/public$/.test(d.image))?d.image:p.image,offers:Array.isArray(d.offers)?d.offers:[],history:Array.isArray(d.history)?d.history:[],updatedAt:typeof d.updatedAt==='string'?d.updatedAt:undefined};merged.offers=offers(merged);merged.history=offers({...merged,offers:merged.history});return merged;});
 return {count:products.length,products,storedCount:map.size,dataSource:records.ok?'firebase+catalog':'catalog',pricePolicy:'관리자가 확인한 시점의 판매처 가격이며 실시간 재고·가격은 판매처에서 확인하세요.'};
}
function safeNews(n:any){return n&&n.kind==='news'&&n.shopNamespace===SHOP_NAMESPACE&&n.status==='published'&&n.visibility==='public'&&typeof n.title==='string'&&typeof n.summary==='string'&&/^https:\/\/news\.google\.com\//.test(n.url);}
// Firebase REST with the same signed-in user's ID token; security rules remain authoritative.
function fireValue(v:any):any {
 if(v===null)return {nullValue:null};
 if(typeof v==='string')return {stringValue:v};
 if(typeof v==='boolean')return {booleanValue:v};
 if(typeof v==='number'&&Number.isFinite(v))return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};
 if(Array.isArray(v))return {arrayValue:{values:v.filter(x=>x!==undefined).map(fireValue)}};
 if(v&&typeof v==='object')return {mapValue:{fields:fireFields(v)}};
 return {nullValue:null};
}
function fireFields(v:Record<string,any>):Record<string,any>{return Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined).map(([k,x])=>[k,fireValue(x)]));}
// Use the same verified Firebase user and Firestore createDocument endpoint. Each document has a
// stable ID, so retries cannot overwrite existing data. No service account or new auth is used.
async function writeShopRecords(req:Request,config:any,records:any[]){
 const token=req.headers.authorization?.replace(/^Bearer /i,'');
 if(!token)throw Error('기존 관리자 로그인 필요');
 const dbId=config.firestoreDatabaseId||'(default)';
 const base='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(config.projectId)+'/databases/'+encodeURIComponent(dbId)+'/documents/downshopContent';
 let created=0,existing=0;
 async function create(record:any){
  const id=shopDocId(record.id);
  const response=await fetch(base+'?documentId='+encodeURIComponent(id),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({fields:fireFields(record)}),cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(response.ok){created++;return;}
  let code='';try{code=String((await response.json()).error?.status||'');}catch{}
  if(response.status===409||code==='ALREADY_EXISTS'){existing++;return;}
  console.warn('[DOWNNARA_DB] createDocument rejected',response.status,code,record.kind);
  throw Error(response.status===403?'Firebase 보안 규칙이 기존 관리자 쓰기를 거부했습니다.':response.status===401?'관리자 인증이 만료되었습니다. 기존 계정으로 다시 로그인하세요.':'Firebase 문서 저장 실패 ('+response.status+')');
 }
 try{for(let i=0;i<records.length;i+=5){const settled=await Promise.allSettled(records.slice(i,i+5).map(create));const failed=settled.find(x=>x.status==='rejected');if(failed&&failed.status==='rejected')throw failed.reason;}}finally{cached=null;}
 console.info('[DOWNNARA_DB] createDocument confirmed',created,existing);
 return {created,existing};
}

function kstHour(){return Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hourCycle:'h23'}).format(new Date()));}
function dailyNewsId(day:string,kind:string){return 'dnnews-'+createHash('sha256').update('daily:'+day+':'+kind).digest('hex').slice(0,24);}
function newsRecord(n:any,ownerId:string,id=n.id){return {id,title:n.title.slice(0,180),summary:n.summary.slice(0,400),body:n.body.slice(0,12000),source:String(n.source||'').slice(0,150),url:n.url,sourceDate:String(n.sourceDate||''),image:newsImage(String(n.tags?.[0]||'쇼핑뉴스')),createdAt:new Date().toISOString(),tags:Array.isArray(n.tags)?n.tags.filter((t:any)=>typeof t==='string').slice(0,10):[],kind:'news',status:'published',visibility:'public',shopNamespace:SHOP_NAMESPACE,ownerId,day:dayKey(),sections:[]};}
async function generateBrief(n:News,generate:Model,premium=false){
 const r=await generate('gemini-3.5-flash-lite','Google 뉴스 RSS의 다음 제목과 매체, 발행일만 참고해 새로운 소비자 관점의 '+(premium?'고급':'짧은')+' 뉴스 브리핑을 작성하세요. 원문은 제공되지 않았으므로 제목에서 확인할 수 없는 사실, 수치, 인용, 가격을 만들지 마세요. 기사 요약은 헤드라인 범위, 이어 구매 체크포인트를 분리하세요. JSON으로 title, summary, body(문자열)를 반환하세요.\n'+(premium?shopPremiumGuide+'\n':'')+JSON.stringify(n),{responseMimeType:'application/json'});
 const data=JSON.parse(r.text||'{}');
 if(typeof data.title!=='string'||typeof data.summary!=='string'||typeof data.body!=='string'||!data.title.trim()||!data.body.trim())throw Error('Invalid generated news');
 if(premium&&!shopPremiumReady(data.body))data.body=completeShopPremium(data.body,String(n.tags[0]||'쇼핑뉴스'));
 if(premium&&!shopPremiumReady(data.body))throw Error('고급 기사 비교표, 체크리스트, FAQ 또는 본문 분량이 부족해 발행하지 않았습니다.');
 return {...n,image:newsImage(String(n.tags[0]||'쇼핑뉴스')),title:data.title.slice(0,180),summary:data.summary.slice(0,400),body:data.body.slice(0,12000),createdAt:new Date().toISOString(),published:true};
}
export function registerShop(app:Express,db:Firestore,config:any,generate:Model,indexFile:string){
 app.get(['/history','/gallery','/dashboard'],(req,res)=>{const tabs:Record<string,string>={'/history':'news','/gallery':'gallery','/dashboard':'overview'};res.set('X-Robots-Tag','noindex, follow').redirect(302,'/shop-admin?tab='+tabs[req.path]);});
 app.get('/api/downshop/catalog',async(_req,res)=>res.json(await publicCatalog(db)));
 app.get('/shop-preview',(req,res)=>{
  const selected=String(req.query.view||'home');
  const views:Record<string,string>={home:'/',catalog:'/shop',detail:'/product/dn-1-01',chief:'/chief',news:'/shopping-news',content:'/webzine'};
  const url=views[selected]||'/';
  res.type('html').send('<!doctype html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>생활다운샵 모바일 미리보기</title><style>body{font-family:Arial,sans-serif;background:#edf2ee;color:#193b32;padding:18px;margin:0}header{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:14px}a{color:#176b5b}main{display:flex;gap:12px;overflow-x:auto;align-items:flex-start}section{flex:none}h1{font-size:20px}h2{font-size:13px}iframe{border:1px solid #aabab5;border-radius:12px;display:block;background:#fff;height:760px}</style></head><body><header><h1>생활다운샵 모바일 미리보기</h1><a href="/shop-preview">홈</a><a href="/shop-preview?view=catalog">상품</a><a href="/shop-preview?view=detail">상세</a><a href="/shop-preview?view=chief">마일로 치프</a><a href="/shop-preview?view=news">뉴스</a><a href="/shop-preview?view=content">콘텐츠</a><a href="/shop-admin">관리자</a></header><main>'+[360,390,430].map(w=>'<section><h2>'+w+'px</h2><iframe title="'+w+'px" width="'+w+'" src="'+url+'"></iframe></section>').join('')+'</main></body></html>');
 });
 app.get('/api/downshop/status',(_req,res)=>res.json({service:'DOWNNARA SHOP',catalog:catalog.length,freeKeyConfigured:!!process.env.GEMINI_FREE_KEY,paidKeyConfigured:!!process.env.GEMINI_API_KEY,publication:'admin-session-daily-08-kst'}));
 app.get('/api/downshop/feed',async(req,res)=>{try{res.json({items:await newsFromGoogle(String(req.query.kind||'쇼핑뉴스'))});}catch{res.status(503).json({error:'Google 뉴스 피드를 가져오지 못했습니다. 잠시 후 다시 시도하세요.'});}});
 app.post('/api/downshop/identity',async(req,res)=>{const u=await verified(req,config,true);if(!u)return res.status(403).json({error:'기존 관리자 로그인 필요'});res.json({uid:u.localId,email:u.email,project:config.projectId});});
 app.post('/api/downshop/seed',async(req,res)=>{
  const u=await verified(req,config,true);if(!u)return res.status(403).json({error:'기존 관리자 로그인 필요'});
  try{const existing=await publicDocs(db,true);if(!existing.ok)return res.status(503).json({error:'기존 상품 조회 실패. 덮어쓰지 않도록 등록을 중지했습니다.'});
   const ids=new Set(existing.data.filter(d=>d.kind==='product').map(d=>d.id));
   const records=catalog.filter(p=>!ids.has(p.id)).slice(0,20).map(p=>({...p,kind:'product',shopNamespace:SHOP_NAMESPACE,status:'published',visibility:'public',ownerId:u.localId,offers:[],history:[],sections:[],updatedAt:new Date().toISOString()}));
   const result=records.length?await writeShopRecords(req,config,records):{created:0,existing:0};res.json({...result,done:ids.size+result.created+result.existing>=catalog.length,total:catalog.length});
  }catch(e:any){res.status(403).json({error:String(e.message||'Firebase 저장 실패')});}
 });
 app.post('/api/downshop/publish',async(req,res)=>{
  const u=await verified(req,config,true);if(!u)return res.status(403).json({error:'기존 관리자 로그인 필요'});
  const n=req.body?.item;
  if(!n||typeof n.url!=='string'||!/^https:\/\/news\.google\.com\//.test(n.url)||n.id!=='dnnews-'+createHash('sha256').update(n.url).digest('hex').slice(0,24)||typeof n.title!=='string'||typeof n.summary!=='string'||typeof n.body!=='string'||!n.title.trim()||!n.body.trim())return res.status(400).json({error:'유효한 Google 뉴스 브리핑이 필요합니다.'});
  try{const result=await writeShopRecords(req,config,[newsRecord(n,u.localId)]);res.json({published:true,id:n.id,already:result.existing>0});}
  catch(e:any){res.status(403).json({error:String(e.message||'Firebase 발행 실패')});}
 });
 // The same authenticated administrator triggers the due daily slot; deterministic slots and
 // Firestore create preconditions prevent duplicate articles on reload or concurrent sessions.
 app.post('/api/downshop/daily-run',async(req,res)=>{
  const u=await verified(req,config,true);if(!u)return res.status(403).json({error:'기존 관리자 로그인 필요'});
  const day=dayKey();const kind=String(req.body?.kind||'');
  if(!dailyKinds.includes(kind as any))return res.status(400).json({error:'올바른 발행 분류가 필요합니다.'});
  if(kstHour()<8)return res.json({status:'not_due',day,kind});
  try{
   const current=await publicDocs(db,true);if(!current.ok)return res.status(503).json({error:'기존 발행 기록 확인 실패. 중복 방지를 위해 중지했습니다.'});
   const news=current.data.filter(safeNews);const today=news.filter(n=>n.day===day);
   const done=today.find(n=>Array.isArray(n.tags)&&n.tags.includes(kind));
   if(done)return res.json({status:'published',already:true,id:done.id,day,kind,count:today.length});
   if(today.length>=2||!dailyKindsFor(day,today.flatMap(n=>n.tags||[])).includes(kind as any))return res.json({status:'complete',day,kind,count:today.length});
   if(!allowed(u.localId))return res.status(429).json({error:'잠시 후 다시 시도하세요.'});
   const pool=await newsFromGoogle(kind);const knownUrls=new Set(news.map(n=>n.url));
   const candidate=pool.find(n=>!knownUrls.has(n.url));
   if(!candidate)return res.status(409).json({error:'중복되지 않는 최신 뉴스 후보가 없습니다.'});
   const brief=await generateBrief(candidate,generate,true);
   const latest=await publicDocs(db,true);if(!latest.ok)return res.status(503).json({error:'발행 기록 확인 실패'});
   const recent=latest.data.filter(safeNews);const todayLatest=recent.filter(n=>n.day===day);
   if(recent.some(n=>n.url===candidate.url))return res.status(409).json({error:'이미 발행된 원문입니다. 다음 실행에서 새 기사를 찾습니다.'});
   if(todayLatest.length>=2||!dailyKindsFor(day,todayLatest.flatMap(n=>n.tags||[])).includes(kind as any)||todayLatest.some(n=>Array.isArray(n.tags)&&n.tags.includes(kind)))return res.json({status:'complete',day,kind,count:todayLatest.length});
   const record=newsRecord(brief,u.localId,dailyNewsId(day,kind));
   if(record.day!==day)return res.status(409).json({error:'날짜가 변경되어 다음 실행에서 발행합니다.'});
   const result=await writeShopRecords(req,config,[record]);
   return res.json({status:'published',id:record.id,already:result.existing>0,day,kind,count:todayLatest.length+1});
  }catch(e:any){return res.status(502).json({error:String(e.message||'자동 발행 실패. 다음 실행에서 다시 시도합니다.')});}
 });
 app.get('/api/downshop/news',async(_req,res)=>res.json({items:await allNews(db)}));
 app.post('/api/downshop/ask',async(req,res)=>{
  const u=await verified(req,config);if(!u)return res.status(401).json({error:'기존 계정으로 로그인해 주세요.'});
  if(!allowed(u.localId))return res.status(429).json({error:'잠시 후 다시 요청해 주세요.'});
  const question=String(req.body?.question||'').trim().slice(0,1600);
  const selected=catalog.filter(x=>Array.isArray(req.body?.ids)&&req.body.ids.slice(0,5).includes(x.id));
  if(!question)return res.status(400).json({error:'질문을 입력하세요.'});
  try{
   const r=await generate('gemini-3.5-flash-lite',question+'\n\n참고 상품(모델 후보, 실시간 가격·재고 미확인): '+JSON.stringify(selected),{systemInstruction:'사용자의 질문을 자유롭게 추론하고 한국어로 답하세요. 확정되지 않은 가격, 사양, 리뷰, 재고는 추측하여 사실로 표시하지 마세요. 사실 확인이 필요한 부분과 구매 판단 기준을 명확히 구분하세요.'});
   res.json({answer:r.text||'응답이 없습니다.'});
  }catch{res.status(502).json({error:'AI 호출 실패. 잠시 후 다시 시도해 주세요.'});}
 });
 app.post('/api/downshop/generate-news',async(req,res)=>{
  const u=await verified(req,config,true);if(!u)return res.status(403).json({error:'기존 관리자 계정으로 로그인해 주세요.'});
  if(!allowed(u.localId))return res.status(429).json({error:'잠시 후 다시 요청해 주세요.'});
  try{
   const pool=await newsFromGoogle(String(req.body?.kind||'쇼핑뉴스'));
   const existing=Array.isArray(req.body?.exclude)?req.body.exclude.slice(0,500):[];
   const n=pool.find(x=>x.id===req.body?.id&&!existing.includes(x.id))||pool.find(x=>!existing.includes(x.id));
   if(!n)return res.status(409).json({error:'새로운 기사 후보가 없습니다.'});
   res.json({item:await generateBrief(n,generate,req.body?.premium===true)});
  }catch(e){console.warn('[DOWNNARA_NEWS] premium preview failed',e instanceof Error&&/고급 기사|Invalid generated news/.test(e.message)?e.message:'RSS or model response');res.status(502).json({error:'RSS 또는 Gemini 기사 생성 실패. 미발행 상태를 유지합니다.'});}
 });
 function render(res:any,title:string,desc:string,url:string,body:string,schema:any,noindex=false,status=200){
  if(!fs.existsSync(indexFile))return false;
  let t=fs.readFileSync(indexFile,'utf8').replace(/<script id="downshop-static-schema"[^>]*>[\s\S]*?<\/script>/g,'').replace(/<noscript id="downshop-static-navigation"[^>]*>[\s\S]*?<\/noscript>/g,'').replace(/<title>[^<]*<\/title>/gi,'').replace(/<meta\s+(?:name="(?:description|robots|twitter:[^"]+)"|property="og:[^"]+")[^>]*>/gi,'').replace(/<link\s+rel="canonical"[^>]*>/gi,'');
  const assetsDir=path.join(path.dirname(indexFile),'assets');const heroFile=fs.existsSync(assetsDir)?fs.readdirSync(assetsDir).find(n=>n.startsWith('product_minimal_leather_1790918654979-')):null;
  const ogImage=heroFile?'<meta property="og:image" content="'+SHOP_URL+'/assets/'+esc(heroFile)+'">':'';
  const meta=ogImage+'<title>'+esc(title)+'</title><meta name="description" content="'+esc(desc)+'"><link rel="canonical" href="'+esc(url)+'"><meta property="og:type" content="website"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:url" content="'+esc(url)+'">'+(noindex?'<meta name="robots" content="noindex, follow">':'')+'<script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>';
  t=t.replace('<head>','<head>'+meta).replace('<div id="root"></div>','<div id="root">'+body+'</div>');
  res.status(status).type('html').send(t);return true;
 }
 const org={'@context':'https://schema.org','@type':'WebSite',name:'DOWNNARA SHOP',url:SHOP_URL};
 const menu='<nav><a href="/">홈</a> · <a href="/shop">생활다운샵</a> · <a href="/shopping-news">쇼핑뉴스</a> · <a href="/webzine">콘텐츠</a> · <a href="/chief">마일로 치프</a></nav>';
 app.get(['/','/shop','/product/:id','/shopping-news','/shopping-news/:id','/compare','/saved','/chief','/shop-admin'],async(req,res,next)=>{
  if(!fs.existsSync(indexFile))return next();
  const p=req.path.startsWith('/product/')?(await publicCatalog(db)).products.find(p=>p.id===req.params.id):undefined;
  if(req.path.startsWith('/product/')&&!p){render(res,'상품을 찾을 수 없습니다 | DOWNNARA SHOP','존재하지 않는 상품',SHOP_URL+req.path,menu+'<h1>상품을 찾을 수 없습니다</h1>',org,true,404);return;}
  if(req.path.startsWith('/shopping-news/')){
   try{const snap=await getDoc(doc(pathFor(db),shopDocId(req.params.id)));const n=snap.data();if(n&&safeNews(n)){render(res,n.title+' | DOWNNARA SHOP',n.summary,SHOP_URL+req.path,menu+'<main><h1>'+esc(n.title)+'</h1><p>'+esc(n.summary)+'</p><p>'+esc(n.body)+'</p><a href="'+esc(n.url)+'">원문 확인</a></main>',{'@context':'https://schema.org','@type':'NewsArticle',headline:n.title,description:n.summary,datePublished:n.createdAt,mainEntityOfPage:SHOP_URL+req.path,publisher:{'@type':'Organization',name:'DOWNNARA SHOP'},citation:n.url});return;}}catch{}
   render(res,'뉴스를 찾을 수 없습니다 | DOWNNARA SHOP','뉴스를 찾을 수 없습니다',SHOP_URL+req.path,menu+'<h1>뉴스를 찾을 수 없습니다</h1>',org,true,404);return;
  }
  if(p){render(res,p.brand+' '+p.title+' 가격 비교 | DOWNNARA SHOP',p.type+' 구매 전 확인할 사항과 판매처 검색',SHOP_URL+req.path,menu+'<main><h1>'+esc(p.brand+' '+p.title)+'</h1><p>'+(offers(p).length?'확인 가격 '+won(offers(p)[0].price):'판매가 및 재고 확인 필요')+'</p><p>'+esc(p.details||'')+'</p><ul>'+offers(p).map(o=>'<li>'+esc(o.seller)+' '+won(o.price)+' · 확인 '+esc(o.checkedAt)+' <a href="'+esc(o.url)+'">판매처</a></li>').join('')+'</ul><a href="'+esc(lookup(p))+'">판매처 검색</a></main>',{'@context':'https://schema.org','@type':'Product',name:p.brand+' '+p.title,brand:{'@type':'Brand',name:p.brand},category:p.type,url:SHOP_URL+req.path,...(offers(p).length?{offers:offers(p).map(o=>({'@type':'Offer',priceCurrency:'KRW',price:o.price,url:o.url,seller:{'@type':'Organization',name:o.seller}}))}:{})});return;}
  if(req.path==='/shopping-news'){const ns=await allNews(db);render(res,'최신 쇼핑뉴스 | DOWNNARA SHOP','신제품 및 소비자 뉴스 브리핑',SHOP_URL+req.path,menu+'<h1>최신 쇼핑뉴스</h1>'+ns.map(n=>'<article><a href="/shopping-news/'+esc(n.id)+'">'+esc(n.title)+'</a><p>'+esc(n.summary)+'</p></article>').join(''),org);return;}
  const privatePage=['/chief','/saved','/compare','/shop-admin'].includes(req.path);
  render(res,(req.path==='/shop'?'생활다운샵 상품 비교':'DOWNNARA SHOP – 쇼핑과 구매의 기준'),'디지털·가전·주방·생활·뷰티·아웃도어 100개 상품 카탈로그와 쇼핑뉴스',SHOP_URL+(req.path==='/'?'':req.path),menu+'<main><h1>나에게 맞는 쇼핑의 기준</h1><p>6개 카테고리 · 100개 상품 모델 카탈로그</p><ul>'+catalog.map(p=>'<li><a href="/product/'+p.id+'">'+esc(p.brand+' '+p.title)+'</a></li>').join('')+'</ul></main>',org,privatePage);
 });
 // Keep legacy sitemap and robots on the original host; custom domain uses dedicated sitemap.
 app.get('/robots.txt',(req,res,next)=>{if(!String(req.headers.host).includes('downnara.shop'))return next();res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /shop-admin\nDisallow: /api/\nSitemap: '+SHOP_URL+'/sitemap.xml\n');});
 app.get('/sitemap.xml',async(req,res,next)=>{if(!String(req.headers.host).includes('downnara.shop'))return next();const ns=await allNews(db);let legacyPaths:string[]=[];try{const docs=await getDocs(query(collection(db,'publishedContents'),where('status','==','published'),where('visibility','==','public')));legacyPaths=docs.docs.filter(d=>{const a=d.data();return a.title&&hasReadableArticleBody(a)&&a.sections.some((x:any)=>x.imageId||x.imageUrl||x.image)&&!(new Date(a.updatedAt||a.createdAt||Date.now())>new Date());}).map(d=>'/blog/'+encodeURIComponent(d.id));}catch{res.status(503).type('text/plain').send('Sitemap temporarily unavailable');return;}const urls=['/','/shop','/shopping-news','/webzine',...catalog.map(p=>'/product/'+p.id),...ns.map(n=>'/shopping-news/'+n.id),...legacyPaths];res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(p=>'<url><loc>'+esc(SHOP_URL+p)+'</loc></url>').join('')+'</urlset>');});
}
