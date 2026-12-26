import { isValidEmail, isValidPassword, isValidPrompt, isSameOriginRequest } from './validation.js';
import { generateCloudflare, submitHorde, pollHorde } from './providers.js';
const MODEL = '@cf/black-forest-labs/flux-1-schnell';
const enc = new TextEncoder();
const json = (v, s=200) => new Response(JSON.stringify(v), {status:s, headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const uid = () => crypto.randomUUID();
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2,'0')).join('');
async function sha(s) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
async function passwordHash(pass, saltHex) {
 const salt = saltHex ? Uint8Array.from(saltHex.match(/../g), x => parseInt(x,16)) : crypto.getRandomValues(new Uint8Array(16));
 const key = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
 const bits = await crypto.subtle.deriveBits({name:'PBKDF2', salt, iterations:210000, hash:'SHA-256'}, key, 256);
 return {hash:hex(bits), salt:hex(salt)};
}
function getToken(req) { return (req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('ia_session='))?.slice(11)||''; }
const setCookie = (t, age) => `ia_session=${t}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${age}`;
async function currentUser(req, env) {
 const t=getToken(req); if(!t) return null;
 return await env.DB.prepare('SELECT u.id,u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(await sha(t), Math.floor(Date.now()/1000)).first();
}
async function createSession(id, env) {
 const t=uid()+uid(), ttl=Number(env.SESSION_TTL_SECONDS||604800);
 await env.DB.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)').bind(await sha(t),id,Math.floor(Date.now()/1000)+ttl,new Date().toISOString()).run();
 return {t,ttl};
}

async function saveGeneratedImage(env, userId, prompt, provider, model, bytes, contentType, id=uid()) {
 const ext=contentType==='image/png'?'png':contentType==='image/webp'?'webp':'jpg';
 const key=`${userId}/${id}.${ext}`;
 await env.IMAGES.put(key,bytes,{httpMetadata:{contentType}});
 await env.DB.prepare('INSERT OR IGNORE INTO generations(id,user_id,prompt,model,object_key,created_at,provider,content_type) VALUES(?,?,?,?,?,?,?,?)')
  .bind(id,userId,prompt,model,key,new Date().toISOString(),provider,contentType).run();
 return {id,url:`/api/image/${id}`};
}
async function handle(req, env) {
 const url=new URL(req.url), p=url.pathname;
 if(['POST','PUT','PATCH','DELETE'].includes(req.method) && !isSameOriginRequest(req.url,req.headers.get('Origin'),req.headers.get('Sec-Fetch-Site'))) return json({error:'درخواست از مبدأ نامعتبر پذیرفته نمی‌شود.'},403);
 if(p==='/api/health') return json({ok:true,app:'IZAD Animora AI',model:MODEL,configured:!!(env.DB&&env.IMAGES&&env.AI)});
 if(p==='/api/register' && req.method==='POST') {
  const b=await req.json().catch(()=>({})), email=String(b.email||'').trim().toLowerCase(), pass=String(b.password||'');
  if(!isValidEmail(email)||!isValidPassword(pass)) return json({error:'ایمیل معتبر و گذرواژه حداقل ۱۰ کاراکتری وارد کنید.'},400);
  const h=await passwordHash(pass), id=uid();
  try { await env.DB.prepare('INSERT INTO users(id,email,password_hash,password_salt,created_at) VALUES(?,?,?,?,?)').bind(id,email,h.hash,h.salt,new Date().toISOString()).run(); }
  catch { return json({error:'این ایمیل قبلاً ثبت شده یا ثبت‌نام ممکن نیست.'},409); }
  const s=await createSession(id,env);
  return new Response(JSON.stringify({ok:true,email}),{headers:{'content-type':'application/json','set-cookie':setCookie(s.t,s.ttl),'cache-control':'no-store'}});
 }
 if(p==='/api/login' && req.method==='POST') {
  const b=await req.json().catch(()=>({})), email=String(b.email||'').trim().toLowerCase(), pass=String(b.password||'');
  if(!isValidPassword(pass)) return json({error:'ایمیل یا گذرواژه نادرست است.'},401);
  const x=await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(email).first();
  if(!x) return json({error:'ایمیل یا گذرواژه نادرست است.'},401);
  const h=await passwordHash(pass,x.password_salt); if(h.hash!==x.password_hash) return json({error:'ایمیل یا گذرواژه نادرست است.'},401);
  const s=await createSession(x.id,env);
  return new Response(JSON.stringify({ok:true,email:x.email}),{headers:{'content-type':'application/json','set-cookie':setCookie(s.t,s.ttl),'cache-control':'no-store'}});
 }
 if(p==='/api/logout' && req.method==='POST') {
  const t=getToken(req); if(t) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha(t)).run();
  return new Response(JSON.stringify({ok:true}),{headers:{'content-type':'application/json','Set-Cookie':setCookie('',0)}});
 }
 if(p==='/api/me') { const x=await currentUser(req,env); return x?json({user:x}):json({user:null},401); }
 if(p==='/api/generate' && req.method==='POST') {
  const x=await currentUser(req,env); if(!x) return json({error:'ابتدا وارد حساب شوید.'},401);
  const b=await req.json().catch(()=>({})), prompt=String(b.prompt||'').trim();
  if(!isValidPrompt(prompt)) return json({error:'توضیح تصویر باید بین ۴ تا ۱۸۰۰ نویسه باشد.'},400);
  const now=new Date().toISOString();
  const staleBefore=new Date(Date.now()-6*60*60*1000).toISOString();
  await env.DB.prepare("UPDATE generation_jobs SET status='failed',updated_at=? WHERE user_id=? AND status='queued' AND created_at<?").bind(now,x.id,staleBefore).run();
  const day=now.slice(0,10), limit=Number(env.DAILY_IMAGE_LIMIT||5);
  const count=await env.DB.prepare("SELECT (SELECT COUNT(*) FROM generations WHERE user_id=? AND substr(created_at,1,10)=?) + (SELECT COUNT(*) FROM generation_jobs WHERE user_id=? AND substr(created_at,1,10)=? AND status='queued') AS n")
   .bind(x.id,day,x.id,day).first();
  if(Number(count?.n||0)>=limit) return json({error:`سقف روزانه ${limit} تصویر به پایان رسیده است.`},429);

  let primary;
  try { primary=await generateCloudflare(env.AI,prompt); }
  catch { primary=null; }
  if(primary) {
   try {
    const saved=await saveGeneratedImage(env,x.id,prompt,primary.provider,primary.model,primary.bytes,primary.contentType);
    return json({ok:true,...saved,provider:primary.provider});
   } catch { return json({error:'تصویر ساخته شد اما ذخیره‌سازی آن ناموفق بود. تنظیمات فضای ذخیره‌سازی را بررسی کنید.'},502); }
  }
  if(env.HORDE_ENABLED!=='true') return json({error:'سرویس اصلی تولید تصویر در دسترس نیست و سرویس جایگزین فعال نشده است.'},502);
  try {
   const submitted=await submitHorde(prompt,{apiKey:env.HORDE_API_KEY});
   const jobId=uid(), now=new Date().toISOString();
   await env.DB.prepare('INSERT INTO generation_jobs(id,user_id,prompt,provider,provider_request_id,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)')
    .bind(jobId,x.id,prompt,'ai-horde',submitted.requestId,'queued',now,now).run();
   return json({ok:true,queued:true,jobId,provider:'ai-horde'},202);
  } catch {
   return json({error:'تولید تصویر در سرویس اصلی ناموفق بود و ثبت درخواست در سرویس جایگزین نیز انجام نشد.'},502);
  }
 }
 if(p.startsWith('/api/generate/status/') && req.method==='GET') {
  const x=await currentUser(req,env); if(!x) return json({error:'ابتدا وارد حساب شوید.'},401);
  const jobId=p.split('/').pop();
  const job=await env.DB.prepare('SELECT * FROM generation_jobs WHERE id=? AND user_id=?').bind(jobId,x.id).first();
  if(!job) return json({error:'درخواست تولید پیدا نشد.'},404);
  if(job.status==='complete') return json({status:'complete',id:job.id,url:`/api/image/${job.id}`});
  if(job.status==='failed') return json({status:'failed',error:'تولید تصویر در سرویس جایگزین ناموفق بود.'},502);
  try {
   const result=await pollHorde(job.provider_request_id,{apiKey:env.HORDE_API_KEY});
   if(result.status==='pending') return json({status:'queued',waitTime:result.waitTime,queuePosition:result.queuePosition});
   const saved=await saveGeneratedImage(env,x.id,job.prompt,'ai-horde',result.model,result.bytes,result.contentType,job.id);
   await env.DB.prepare("UPDATE generation_jobs SET status='complete',updated_at=? WHERE id=? AND user_id=?")
    .bind(new Date().toISOString(),job.id,x.id).run();
   return json({status:'complete',...saved,provider:'ai-horde'});
  } catch {
   await env.DB.prepare("UPDATE generation_jobs SET status='failed',updated_at=? WHERE id=? AND user_id=?")
    .bind(new Date().toISOString(),job.id,x.id).run();
   return json({status:'failed',error:'دریافت تصویر از سرویس جایگزین ناموفق بود.'},502);
  }
 }
 if(p==='/api/jobs' && req.method==='GET') {
  const x=await currentUser(req,env); if(!x) return json({error:'Unauthorized'},401);
  const r=await env.DB.prepare("SELECT id,prompt,created_at FROM generation_jobs WHERE user_id=? AND status='queued' ORDER BY created_at DESC LIMIT 5").bind(x.id).all();
  return json({items:r.results||[]});
 }
 if(p.startsWith('/api/image/') && req.method==='GET') {
  const x=await currentUser(req,env); if(!x) return new Response('Unauthorized',{status:401});
  const id=p.split('/').pop(), row=await env.DB.prepare('SELECT object_key,content_type FROM generations WHERE id=? AND user_id=?').bind(id,x.id).first();
  if(!row) return new Response('Not found',{status:404});
  const obj=await env.IMAGES.get(row.object_key); if(!obj) return new Response('Not found',{status:404});
  return new Response(obj.body,{headers:{'content-type':row.content_type||'image/jpeg','cache-control':'private, max-age=300'}});
 }
 if(p==='/api/history') {
  const x=await currentUser(req,env); if(!x) return json({error:'Unauthorized'},401);
  const r=await env.DB.prepare('SELECT id,prompt,model,provider,created_at FROM generations WHERE user_id=? ORDER BY created_at DESC LIMIT 50').bind(x.id).all();
  return json({items:r.results.map(v=>({...v,url:`/api/image/${v.id}`})),});
 }
 if(p.startsWith('/api/delete/') && req.method==='DELETE') {
  const x=await currentUser(req,env); if(!x) return json({error:'Unauthorized'},401);
  const id=p.split('/').pop(), row=await env.DB.prepare('SELECT object_key FROM generations WHERE id=? AND user_id=?').bind(id,x.id).first();
  if(!row) return json({error:'اثر پیدا نشد.'},404);
  await env.IMAGES.delete(row.object_key); await env.DB.prepare('DELETE FROM generations WHERE id=? AND user_id=?').bind(id,x.id).run(); return json({ok:true});
 }
 return env.ASSETS.fetch(req);
}
export default {fetch:handle};
