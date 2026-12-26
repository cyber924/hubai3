import {createRoot} from 'react-dom/client';
import {lazy,Suspense} from 'react';
import './index.css';
const path=window.location.pathname.replace(/\/$/,'')||'/';
const isShop=['/','/shop','/compare','/saved','/chief','/shop-admin','/shopping-news'].includes(path)||path.startsWith('/product/')||path.startsWith('/shopping-news/');
if(!isShop && !path.startsWith('/blog/')){document.title='허브스튜디오 3 — 멀티 테넌트 비주얼 콘텐츠 워크숍';}
const App=lazy(()=>isShop?import('./shop/ShopApp'):import('./App.tsx'));
createRoot(document.getElementById('root')!).render(<Suspense fallback={<div style={{padding:'24px',fontFamily:'sans-serif'}}>불러오는 중…</div>}><App/></Suspense>);
