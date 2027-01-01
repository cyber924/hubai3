import React from 'react';
import {splitTables} from '../lib/premium-editorial';
import {ArticleSmartTags} from '../components/ArticleSmartTags';
export function PremiumNewsBody({body,title,tags=[]}:{body:string;title:string;tags?:string[]}){
 const content=String(body||'');return <><ArticleSmartTags title={title} content={content} tags={tags}/><div className="ds-article-body">{splitTables(content).map((part,i)=>'text' in part?<div key={i}>{part.text.split(/\n\s*\n/).filter(Boolean).map((block,j)=>/^#{1,4}\s/.test(block)?<h2 key={j}>{block.replace(/^#{1,4}\s+/,'')}</h2>:<p key={j} style={{whiteSpace:'pre-wrap'}}>{block}</p>)}</div>:<div key={i} className="ds-table-wrap"><table className="ds-table"><thead><tr>{part.columns.map((v,j)=><th key={j}>{v}</th>)}</tr></thead><tbody>{part.rows.map((r,j)=><tr key={j}>{r.map((v,k)=><td key={k}>{v}</td>)}</tr>)}</tbody></table></div>)}</div></>;
}
