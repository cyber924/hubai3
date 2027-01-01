import React from 'react';
import {splitTables} from '../lib/premium-editorial';
import {ArticleSmartTags} from '../components/ArticleSmartTags';
export function PremiumNewsBody({body,title,tags=[]}:{body:string;title:string;tags?:string[]}){
 const content=String(body||'');
 // Match alternate phrases from real article text when the generated label combines separated nouns.
 const visible=content.replace(/^(?:키워드|상품명|제품명|브랜드명|장소명|식당명)\s*[:：].*$/gm,'');
 const known=['AI 쇼핑','쇼핑 에이전트','상품 비교','가격 비교','최종 결제 금액','배송비','신제품','할인 행사','쿠폰','반품 조건','보증 범위'];
 const phrases=content.split(/\r?\n/).flatMap(line=>{const m=line.match(/^\s*(?:키워드|제품명|상품명|브랜드명)\s*[:：]\s*(.+)$/);if(!m)return [];const words=m[1].trim().split(/\s+/);return words.slice(0,-1).map((_,i)=>words.slice(i,i+2).join(' '));});
 const grounded=[...tags,...new Set([...phrases,...known].filter(x=>x.length>=2&&visible.includes(x)))];
 return <><ArticleSmartTags title={title} content={content} tags={grounded}/><div className="ds-article-body">{splitTables(content).map((part,i)=>'text' in part?<div key={i}>{part.text.split(/\n(?=#{1,4}\s)|\n\s*\n/).filter(Boolean).map((block,j)=>{const m=block.match(/^(#{1,4})\s+([^\n]+)(?:\n([\s\S]*))?$/);return m?<section key={j}><h2>{m[2]}</h2>{m[3]&&<p style={{whiteSpace:'pre-wrap'}}>{m[3]}</p>}</section>:<p key={j} style={{whiteSpace:'pre-wrap'}}>{block}</p>})}</div>:<div key={i} className="ds-table-wrap"><table className="ds-table"><thead><tr>{part.columns.map((v,j)=><th key={j}>{v}</th>)}</tr></thead><tbody>{part.rows.map((r,j)=><tr key={j}>{r.map((v,k)=><td key={k}>{v}</td>)}</tr>)}</tbody></table></div>)}</div></>;
}
