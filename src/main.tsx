import {createRoot} from 'react-dom/client';
import {lazy,Suspense} from 'react';
import './index.css';
const hash=window.location.hash;
if(hash.startsWith('#/blog/')||hash.startsWith('#/webzine/')||hash.startsWith('#_webzine_')){
 const id=hash.startsWith('#_webzine_')?hash.match(/blog_[^/]+$/)?.[0]:hash.split('/').pop();
 if(id&&/^[\w-]+$/.test(id))window.history.replaceState(null,'','/blog/'+encodeURIComponent(id));
}
const path=window.location.pathname.replace(/\/$/,'')||'/';
const retired:Record<string,string>={'/history':'news','/gallery':'gallery','/dashboard':'overview'};
if(retired[path])window.history.replaceState(null,'','/shop-admin?tab='+retired[path]);
// Preserve the original authentication compatibility route and its existing login implementation.
const App=lazy(()=>path==='/studio'?import('./App.tsx'):import('./shop/ShopApp'));
createRoot(document.getElementById('root')!).render(<Suspense fallback={<div style={{padding:'24px',fontFamily:'sans-serif'}}>불러오는 중…</div>}><App/></Suspense>);
