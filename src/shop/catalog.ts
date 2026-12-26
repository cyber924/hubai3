export const categories = ['디지털','생활가전','주방','생활','뷰티','아웃도어'] as const;
export type Category = typeof categories[number];
export type Offer = {seller:string; price:number; url:string; checkedAt:string};
export type Product = {id:string; category:Category; title:string; brand:string; type:string; tags:string[]; image?:string; offers?:Offer[]; history?:Offer[]; details?:string; updatedAt?:string};
export const SHOP_URL = 'https://downnara.shop';
export const CHIEF_URL = 'https://milochief.vercel.app/';
const models:Record<Category,string[]> = {
'디지털':[
'Apple|MacBook Air 13|노트북','Apple|MacBook Pro 14|노트북','Apple|iPad Air|태블릿','Apple|iPad mini|태블릿','Apple|AirPods Pro|이어폰','Apple|Apple Watch SE|스마트워치','삼성전자|Galaxy Book4 Pro|노트북','삼성전자|Galaxy Tab S10+|태블릿','삼성전자|Galaxy Buds3 Pro|이어폰','삼성전자|Galaxy Watch7|스마트워치','LG전자|LG gram 16|노트북','Sony|WH-1000XM5|헤드폰','Sony|WF-1000XM5|이어폰','Logitech|MX Master 3S|마우스','Logitech|MX Keys S|키보드','Logitech|C920 HD Pro|웹캠','Anker|Soundcore Motion+|스피커','JBL|Flip 6|스피커','SanDisk|Extreme Portable SSD|외장 SSD','Samsung|T7 Shield|외장 SSD'],
'생활가전':[
'삼성전자|BESPOKE 제트|무선 청소기','LG전자|코드제로 A9|무선 청소기','Dyson|V12 Detect Slim|무선 청소기','Dyson|V15 Detect|무선 청소기','Roborock|S8 MaxV Ultra|로봇청소기','Roborock|Q Revo|로봇청소기','iRobot|Roomba Combo j9+|로봇청소기','샤오미|Smart Air Purifier 4|공기청정기','LG전자|퓨리케어 360°|공기청정기','삼성전자|비스포크 큐브 Air|공기청정기','LG전자|휘센 오브제컬렉션 제습기|제습기','위닉스|뽀송 제습기|제습기','Dyson|Supersonic|헤어드라이어','Philips|Series 5000|전기면도기','Braun|Series 9 Pro|전기면도기','Oral-B|iO Series 6|전동칫솔','Philips|Sonicare ProtectiveClean 4300|전동칫솔','LG전자|트롬 워시타워|세탁건조기','삼성전자|BESPOKE 그랑데 AI|세탁기','발뮤다|The GreenFan|선풍기'],
'주방':[
'쿠쿠|트윈프레셔|전기밥솥','쿠첸|브레인 밥솥|전기밥솥','Nespresso|Essenza Mini|커피머신','Nespresso|Vertuo Pop|커피머신','DeLonghi|Dedica EC685|커피머신','DeLonghi|Magnifica S|커피머신','Philips|Airfryer XXL|에어프라이어','Tefal|Easy Fry & Grill|에어프라이어','발뮤다|The Toaster|토스터','발뮤다|The Pot|전기주전자','KitchenAid|Artisan Stand Mixer|반죽기','Vitamix|Explorian E310|블렌더','Ninja|Foodi Power Nutri|블렌더','Zwilling|Enfinigy 전기주전자|전기주전자','Le Creuset|Signature Round Dutch Oven|냄비','Staub|Round Cocotte|냄비','Tefal|Ingenio|프라이팬','OXO|Good Grips Salad Spinner|샐러드 스피너','Hario|V60 Dripper|커피 드리퍼','LocknLock|비스프리 모듈러|밀폐용기'],
'생활':[
'Stanley|Quencher H2.0 FlowState|텀블러','Hydro Flask|Wide Mouth|보온병','Thermos|JNL|보온병','Klean Kanteen|TKWide|텀블러','MUJI|폴리프로필렌 파일박스|수납','IKEA|KALLAX|수납 선반','IKEA|SKUBB|수납함','IKEA|RÅSKOG|카트','IKEA|BEKVÄM|스텝 스툴','3M|Scotch-Brite 스펀지 수세미|청소','Vileda|Turbo Spin Mop|밀대','P&G|Swiffer Sweeper|청소 도구','Joseph Joseph|Nest Lock|밀폐용기','Brabantia|Bo Touch Bin|휴지통','Yamazaki|Tower 자석 수납 랙|수납','Umbra|Trigg 벽걸이 수납|수납','Kärcher|WV 2|유리창 청소기','Leifheit|Clean Twist|밀대','IKEA|HEMNES|서랍장','IKEA|NORDLI|서랍장'],
'뷰티':[
'La Roche-Posay|Cicaplast Baume B5+|보습','CeraVe|Moisturizing Cream|보습','The Ordinary|Niacinamide 10% + Zinc 1%|세럼','COSRX|Advanced Snail 96 Mucin Power Essence|에센스','Beauty of Joseon|Relief Sun|선케어','Round Lab|1025 독도 토너|토너','Torriden|Dive-In Serum|세럼','Laneige|Lip Sleeping Mask|립케어','Innisfree|Green Tea Seed Hyaluronic Serum|세럼','닥터자르트|Ceramidin Skin Barrier Moisturizing Cream|보습'],
'아웃도어':[
'Helinox|Chair One|캠핑 의자','Helinox|Table One|캠핑 테이블','Snow Peak|Amenity Dome M|텐트','Snow Peak|Takibi Fire & Grill|화로','Coleman|Tough Wide Dome|텐트','Coleman|Quad Multi Panel Lantern|랜턴','Naturehike|Cloud Up 2|텐트','Black Diamond|Spot 400|헤드램프','Osprey|Talon 22|배낭','Deuter|Futura 27|배낭']
};
export const catalog:Product[]=categories.flatMap(category=>models[category].map((s,i)=>{
const [brand,title,type]=s.split('|');return {id: 'dn-'+(categories.indexOf(category)+1)+'-'+String(i+1).padStart(2,'0'),category,title,brand,type,tags:[category,type,brand]};}));
export function parseOffer(o:any):Offer|null {if(!o||typeof o.seller!=='string'||!o.seller.trim()||!Number.isFinite(o.price)||o.price<=0||!/^https:\/\//i.test(o.url)||!Number.isFinite(Date.parse(o.checkedAt)))return null;return {seller:o.seller.slice(0,80),price:o.price,url:o.url,checkedAt:o.checkedAt};}
export function offers(p:Product){return (p.offers||[]).map(parseOffer).filter((x):x is Offer=>!!x).sort((a,b)=>a.price-b.price);}
export function price(p:Product){return offers(p)[0]?.price??null;}
export function lookup(p:Product){return 'https://search.shopping.naver.com/search/all?query='+encodeURIComponent(p.brand+' '+p.title);}
export const won=(n:number)=>n.toLocaleString('ko-KR')+'원';
export function searchProducts(q:string, items:Product[]=catalog){const terms=q.toLowerCase().trim().split(/\s+/).filter(Boolean);return items.filter(p=>terms.every(t=>[p.title,p.brand,p.category,p.type,...p.tags].join(' ').toLowerCase().includes(t)));}
export type News={id:string; title:string; summary:string; body?:string; source:string; url:string; sourceDate:string; createdAt?:string; tags:string[]; image?:string; published?:boolean};
export function dayKey(now=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function eligibleHour(now=new Date()){return Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hourCycle:'h23'}).format(now))>=8;}
export const adminEmails=['cyber924@naver.com','sbpark0613@gmail.com'];
