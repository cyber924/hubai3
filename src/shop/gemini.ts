import { GoogleGenAI } from '@google/genai';
export function shouldFallback(error:any) {
  const code=Number(error?.status??error?.code??error?.error?.code);
  const msg=String(error?.message||'');
  return [401,403,404,408,429,500,502,503,504].includes(code)||/RESOURCE_EXHAUSTED|QUOTA|RATE_LIMIT|API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAVAILABLE|TIMEOUT|TIMED OUT|ABORTED/i.test(msg)||['AbortError','TimeoutError'].includes(String(error?.name));
}
// Same model, prompt, and config; only select the credential.
export async function generateFreeFirst(paid:GoogleGenAI, request:Parameters<GoogleGenAI['models']['generateContent']>[0]) {
  const key=process.env.GEMINI_FREE_KEY?.trim();
  if(key && key!==process.env.GEMINI_API_KEY?.trim()){
    try {console.info('[DOWNNARA_GEMINI] free attempt');const result=await new GoogleGenAI({apiKey:key,httpOptions:{headers:{'User-Agent':'aistudio-build'},timeout:25000,retryOptions:{attempts:1}}}).models.generateContent(request);console.info('[DOWNNARA_GEMINI] free success');return result;}
    catch(error){if(!shouldFallback(error))throw error;console.warn('[DOWNNARA_GEMINI] free unavailable; using existing paid key');}
  }
  const result=await paid.models.generateContent(request);console.info('[DOWNNARA_GEMINI] paid success');return result;
}
