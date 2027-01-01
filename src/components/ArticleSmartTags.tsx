import {smartTags} from '../lib/premium-editorial';
export function ArticleSmartTags({content,title,tags=[]}:{content:string;title?:string;tags?:readonly string[]}){
 const items=smartTags(content,title,tags);if(!items.length)return null;
 return <aside data-milo-smart-ignore="" aria-label="스마트 태그" style={{border:'1px solid rgba(128,128,128,.28)',borderRadius:12,padding:14,margin:'18px 0'}}><h3 style={{fontSize:15,fontWeight:700,margin:'0 0 10px'}}>스마트 태그</h3><div style={{display:'flex',flexWrap:'wrap',gap:8}}>{items.map(t=><span className="milo-smart-tag" key={t.name} role="group" aria-label={t.name+' 관련 검색'}><span className="milo-smart-tag-name">{t.name}</span><a href={t.url} target="_blank" rel="noopener noreferrer">{t.label}</a></span>)}</div><small style={{display:'block',marginTop:9,opacity:.75}}>검색 결과와 실제 이용 조건은 확인 후 이용해 주세요.</small></aside>;
}
export function EditorialTable({columns,rows}:{columns:string[];rows:string[][]}){
 return <div style={{maxWidth:'100%',overflowX:'auto',margin:'14px 0'}} role="region" aria-label="비교표" tabIndex={0}><table style={{width:'100%',borderCollapse:'collapse',minWidth:300,fontSize:14}}><thead><tr>{columns.map((c,i)=><th scope="col" key={i} style={{textAlign:'left',padding:10,border:'1px solid rgba(128,128,128,.35)',background:'rgba(128,128,128,.12)'}}>{c}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j} style={{padding:10,border:'1px solid rgba(128,128,128,.35)',verticalAlign:'top',overflowWrap:'anywhere'}}>{c}</td>)}</tr>)}</tbody></table></div>;
}
