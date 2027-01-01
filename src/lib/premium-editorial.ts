// Shared editorial logic: no AI model, key, authentication or storage changes.
export const premiumMarkdownGuide = `새 자동 원고의 품질 기준: 구체적인 한국어 제목(검색 의도 중심), 도입과 독립 소제목 3~5개, 실용적인 사례와 실행 방법. 공백 포함 2000~3000자 목표. 반드시 '한눈에 비교하기' 비교표(표준 마크다운 파이프 표: 헤더, 구분선, 2~5행), '이용 전 체크리스트' 3~5개, '자주 묻는 질문' 2~4개와 구체적인 답변을 포함한다. 검색 대상이 본문에 실제 등장하면 별도 줄에 정확히 '식당명: 상호 지점명', '장소명: 장소', '제품명: 제품', '브랜드명: 브랜드', '키워드: 구체적 검색어' 중 해당 유형으로 한 줄에 하나씩 3~6개 기록한다. 검색어는 본문에도 자연스럽게 포함하며 URL이나 전화번호를 넣지 않는다. 외부 검색·취재가 확인되지 않았으면 사실로 단정하지 않고 변동 가능한 가격·영업·서비스는 확인 필요로 표시한다. 직접 방문이나 가짜 출처를 꾸미지 않는다.`;
export const premiumHtmlGuide = `한국어 전문 웹진 글 2000~3000자 목표. 독자가 검색하는 구체적인 제목, 도입, 독립 소제목 3~5개와 충분한 단락, 실천 사례를 작성한다. <h2>한눈에 비교하기</h2> 다음에 <table><thead><tr><th>항목</th></tr></thead><tbody><tr><td>내용</td></tr></tbody></table> 형식의 실제 비교표(2~4열, 2~5행), <h2>이용 전 체크리스트</h2>와 <ul><li>항목</li></ul> 3~5개, <h2>자주 묻는 질문</h2>과 질문 답변 2~4개를 반드시 포함한다. 본문에 실제 등장하는 검색 대상은 <p>식당명: 정확한 상호와 지점명</p>, <p>장소명: 장소</p>, <p>제품명: 제품</p>, <p>브랜드명: 브랜드</p>, <p>키워드: 검색어</p> 중 맞는 유형으로 한 문단에 하나씩 3~6개 기록한다. URL은 만들지 않는다. 실시간 확인하지 않은 가격·영업·효능 및 직접 경험을 꾸미지 말고 확인이 필요한 정보는 명시한다. 사용 HTML은 h2,h3,p,ul,ol,li,strong,blockquote,br,table,thead,tbody,tr,th,td만 허용한다. 속성·이미지·링크·스크립트 금지.`;
export function dayOrdinal(day:string){const n=Date.parse(day+'T00:00:00Z');return Number.isFinite(n)?Math.floor(n/86400000):0;}
const mod=(n:number,d:number)=>((n%d)+d)%d;
export function dailySlots(day:string):number[]{const sets=[[0,1],[1,2],[2,0]];return sets[mod(dayOrdinal(day),3)];}
export type SmartTag={name:string;kind:'place'|'product'|'brand'|'keyword';url:string;label:string};
const compact=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const safeName=(s:string)=>s.trim().length>=2&&s.trim().length<=60&&!/[<>\r\n@]|https?:|www\.|\d{2,4}[- .]\d{3,4}[- .]\d{4}/iu.test(s);
const labelRE=/^(식당명|상호명|카페명|관광지명|장소명|호텔명|지역명|제품명|상품명|브랜드명|키워드)\s*[:：]\s*(.+)$/u;
export function smartTags(content:string,title='',fallback:readonly string[]=[]):SmartTag[]{
 const lines=String(content||'').replace(/<\/(?:p|h[1-6]|li|div|td|th)>|<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,' ').split(/\r?\n/).map(s=>s.trim().replace(/^[-*•]\s*/,'').replace(/\*\*/g,'').trim());
 const body=compact(title+' '+lines.filter(s=>!labelRE.test(s)).join(' '));const out:SmartTag[]=[];const seen=new Set<string>();
 const add=(name:string,kind:SmartTag['kind'])=>{name=name.trim().replace(/^#+/,'').trim();const key=compact(name);if(!safeName(name)||key.length<2||seen.has(key)||!body.includes(key))return;const q=encodeURIComponent(name);seen.add(key);out.push({name,kind,url:kind==='place'?'https://map.naver.com/p/search/'+q:kind==='product'?'https://search.shopping.naver.com/search/all?query='+q:'https://search.naver.com/search.naver?query='+q,label:kind==='place'?'지도 검색':kind==='product'?'상품 검색':kind==='brand'?'브랜드 검색':'검색'});};
 for(const line of lines){const m=line.match(labelRE);if(m)add(m[2],/식당|상호|카페|관광지|장소|호텔|지역/.test(m[1])?'place':/제품|상품/.test(m[1])?'product':m[1]==='브랜드명'?'brand':'keyword');}
 for(const name of fallback)if(typeof name==='string')add(name,'keyword');
 return out.slice(0,8);
}
export function premiumTextReady(text:string){const t=String(text||'');return t.replace(/<[^>]*>/g,'').trim().length>=1200&&/한눈에\s*비교/.test(t)&&/체크리스트/.test(t)&&/자주\s*묻는\s*질문/.test(t)&&(/<table>/i.test(t)||/\|\s*:?-{3,}/.test(t));}
export type TablePart={text:string}|{columns:string[];rows:string[][]};
export function splitTables(text:string):TablePart[]{
 const lines=String(text||'').split(/\r?\n/);const result:TablePart[]=[];let chunk:string[]=[];
 const row=(line:string)=>line.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
 const flush=()=>{if(chunk.length){result.push({text:chunk.join('\n')});chunk=[];}};
 for(let i=0;i<lines.length;i++){
  const cols=row(lines[i]),next=lines[i+1]||'';
  if(lines[i].includes('|')&&cols.length>=2&&cols.length<=6&&row(next).length===cols.length&&row(next).every(x=>/^:?-{3,}:?$/.test(x))){
   let end=i+2;const rows:string[][]=[];while(end<lines.length&&lines[end].includes('|')&&row(lines[end]).length===cols.length&&rows.length<30){rows.push(row(lines[end++]));}
   if(rows.length){flush();result.push({columns:cols,rows});i=end-1;continue;}
  }
  chunk.push(lines[i]);
 }
 flush();return result;
}

// Stable category IDs; rotate pairs rather than renumbering legacy jobs.
export function selectedSlots(day:string,count:number,existing:number[]=[]):number[]{const p=mod(dayOrdinal(day)*2,count);const chosen=[...new Set(existing.filter(i=>Number.isInteger(i)&&i>=0&&i<count))];for(let j=0;j<count&&chosen.length<2;j++){const i=(p+j)%count;if(!chosen.includes(i))chosen.push(i);}return chosen;}
