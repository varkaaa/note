// Cloudflare Pages Functions: /api/mospolytech?group=241-171
// The upstream origin is fixed; this is not an open proxy.
const ORIGIN = 'https://rasp.dmami.ru';
function json(body:unknown,status=200,extra:Record<string,string>={}) {
  return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
}
export async function onRequest(context:{request:Request}):Promise<Response> {
  const {request}=context;
  if(request.method!=='GET')return json({error:'Разрешён только GET.'},405,{Allow:'GET'});
  const group=new URL(request.url).searchParams.get('group')?.trim()??'';
  if(!/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(group)||group.length>32)return json({error:'Укажите корректный номер группы, например 241-171.'},400);
  const url=new URL('/site/group',ORIGIN);url.searchParams.set('group',group);url.searchParams.set('session','0');
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);
  try {
    const upstream=await fetch(url,{headers:{Referer:`${ORIGIN}/?${encodeURIComponent(group)}`,'X-Requested-With':'XMLHttpRequest',Accept:'application/json, text/javascript, */*; q=0.01'},signal:controller.signal,redirect:'error'});
    if(upstream.status===404)return json({error:`Расписание группы ${group} не найдено.`},404);
    if(!upstream.ok)return json({error:`Сайт Политеха временно недоступен (HTTP ${upstream.status}).`},502);
    // Bound the response size even when Content-Length is missing.
    const limit=2_000_000;const reader=upstream.body?.getReader();let total=0;const decoder=new TextDecoder();let body='';
    if(reader){for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();return json({error:'Ответ сайта Политеха слишком большой.'},502);}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}
    let data:unknown;try{data=JSON.parse(body.replace(/^\uFEFF/,''));}catch{return json({error:'Политех вернул не JSON. Попробуйте позже или импортируйте JSON вручную.'},502);}
    const missing=(s:string)=>/не (?:найден|нашл|существ)|not found|unknown group/i.test(s);
    if(typeof data==='string'&&missing(data))return json({error:`Расписание группы ${group} не найдено.`},404);
    if(!data||typeof data!=='object'||Array.isArray(data))return json({error:'Неожиданный формат ответа Политеха.'},502);
    const obj=data as Record<string,unknown>;
    if(missing(String(obj.error??obj.message??obj.msg??'')))return json({error:`Расписание группы ${group} не найдено.`},404);
    if(!obj.grid||typeof obj.grid!=='object')return json({error:'Политех не вернул сетку расписания. Проверьте номер группы или попробуйте позже.'},502);
    return json(data);
  }catch{return json({error:controller.signal.aborted?'Сайт Политеха не ответил вовремя.':'Не удалось связаться с сайтом Политеха. Попробуйте позже.'},502);}finally{clearTimeout(timeout);}
}
