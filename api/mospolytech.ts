// Vercel Node.js serverless function. No secrets or third-party proxies required.
type Request = { method?: string; query?: Record<string, string | string[] | undefined> };
type Response = { setHeader(name:string,value:string):void; status(code:number):Response; json(body:unknown):void };
const ORIGIN = 'https://rasp.dmami.ru';
export default async function handler(req:Request,res:Response) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Разрешён только GET.'});}
  const group=typeof req.query?.group==='string'?req.query.group.trim():'';
  if(!/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(group)||group.length>32)return res.status(400).json({error:'Укажите корректный номер группы, например 241-171.'});
  const url=new URL('/site/group',ORIGIN);url.searchParams.set('group',group);url.searchParams.set('session','0');
  try {
    const upstream=await fetch(url,{headers:{Referer:`${ORIGIN}/?${encodeURIComponent(group)}`,'X-Requested-With':'XMLHttpRequest',Accept:'application/json, text/javascript, */*; q=0.01'},signal:AbortSignal.timeout(12000),redirect:'error',cache:'no-store'});
    if(upstream.status===404)return res.status(404).json({error:`Расписание группы ${group} не найдено.`});
    if(!upstream.ok)return res.status(502).json({error:`Сайт Политеха временно недоступен (HTTP ${upstream.status}).`});
    const body=await upstream.text();
    if(body.length>2_000_000)return res.status(502).json({error:'Ответ сайта Политеха слишком большой.'});
    let data:unknown;try{data=JSON.parse(body);}catch{return res.status(502).json({error:'Политех вернул не JSON. Возможно, сайт требует открытие в браузере. Попробуйте позже или импортируйте JSON вручную.'});}
    if(typeof data==='string'&&/не (?:найден|нашл|существ)|not found|unknown group/i.test(data))return res.status(404).json({error:`Расписание группы ${group} не найдено.`});
    if(!data||typeof data!=='object'||Array.isArray(data))return res.status(502).json({error:'Неожиданный формат ответа Политеха.'});
    const obj=data as Record<string,unknown>;
    const message=String(obj.error??obj.message??obj.msg??'');
    if(/не (?:найден|нашл|существ)|not found|unknown group/i.test(message))return res.status(404).json({error:`Расписание группы ${group} не найдено.`});
    if(!obj.grid||typeof obj.grid!=='object'){
      return res.status(502).json({error:'Политех не вернул сетку расписания. Проверьте номер группы или попробуйте позже.'});
    }
    return res.status(200).json(data);
  }catch(e){return res.status(502).json({error:e instanceof Error&&/timeout|abort/i.test(e.name)?'Сайт Политеха не ответил вовремя.':'Не удалось связаться с сайтом Политеха. Попробуйте позже.'});}
}
