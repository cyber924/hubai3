import {createRoot} from 'react-dom/client';
import {lazy,Suspense} from 'react';
import './index.css';
const path=window.location.pathname.replace(/\/$/,'')||'/';
const isShop=['/','/shop','/compare','/saved','/chief','/shop-admin','/shopping-news'].includes(path)||path.startsWith('/product/')||path.startsWith('/shopping-news/');
const App=lazy(()=>isShop?import('./shop/ShopApp'):import('./App.tsx'));
createRoot(document.getElementById('root')!).render(<Suspense fallback={<div style={{padding:'24px',fontFamily:'sans-serif'}}>불러오는 중…</div>}><App/></Suspense>);
