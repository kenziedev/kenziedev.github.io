import {clean} from './trip.js?v=together1';

const endpoint='https://tjjmnjljhdtflzmnvvtb.supabase.co/rest/v1/rpc/andong_sync_v1';
const apikey='sb_publishable_JJpeZJ6-a3QNucBQMlBVug_ahSmSBs9';
const recentKey='andong:together:recent';
const valid=s=>/^live\.[A-Za-z0-9_-]{43}$/.test(s);
const encode=data=>btoa(Array.from(data,v=>String.fromCharCode(v)).join(''));
const decode=data=>Uint8Array.from(atob(data),v=>v.charCodeAt(0));
const offline='연결을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.';
const invalid='공동 일정을 열 수 없어요. 받은 링크를 다시 확인해 주세요.';

export function recent(){
 try{
  const token=localStorage.getItem(recentKey);
  if(valid(token))return token
 }catch{}
}
export function newToken(){
 return 'live.'+encode(crypto.getRandomValues(new Uint8Array(32))).replaceAll('+','-').replaceAll('/','_').slice(0,43)
}

// The fragment holds the key. Only a derived room ID and sealed revisions go to the API.
export async function connect(token){
 if(!valid(token))throw Error(invalid);
 if(!crypto.subtle)throw Error('보안 연결(HTTPS)에서 공동 일정을 열어 주세요.');
 const bytes=decode(token.slice(5).replaceAll('-','+').replaceAll('_','/')+'=');
 const key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 const room=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
 const cacheKey='andong:together:'+room;
 const params=(iv,v)=>({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('andong-v1:'+v)});
 async function call(version,data=null){
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),9000);
  try{
   const r=await fetch(endpoint,{method:'POST',signal:ctrl.signal,cache:'no-store',credentials:'omit',
    headers:{apikey,'Content-Type':'application/json'},
    body:JSON.stringify({p_room:room,p_version:version,p_data:data})});
   if(!r.ok)throw Error();
   return await r.json()
  }catch{throw Error(offline)}
  finally{clearTimeout(timeout)}
 }
 async function open({version,data}){
  try{
   if(!Number.isSafeInteger(version)||version<1||typeof data!=='string')throw Error();
   const envelope=decode(data);
   const raw=await crypto.subtle.decrypt(params(envelope.slice(0,12),version),key,envelope.slice(12));
   return {list:clean(JSON.parse(new TextDecoder().decode(raw))),version,data}
  }catch{throw Error(invalid)}
 }
 return {
  token,
  remember({version,data}){
   try{
    localStorage.setItem(recentKey,token);
    const last=JSON.parse(localStorage.getItem(cacheKey));
    if(!last||last.version<version)localStorage.setItem(cacheKey,JSON.stringify({version,data}))
   }catch{}
  },
  async cached(){
   try{return await open(JSON.parse(localStorage.getItem(cacheKey)))}catch{return null}
  },
  async read(version=0){
   const result=await call(version);
   if(result.missing)throw Error(invalid);
   if(result.version===version)return null;
   if(result.version<version)throw Error(offline);
   return open(result)
  },
  async write(list,version){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const raw=new TextEncoder().encode(JSON.stringify(clean(list)));
   const sealed=await crypto.subtle.encrypt(params(iv,version+1),key,raw);
   const envelope=new Uint8Array(12+sealed.byteLength);
   envelope.set(iv);envelope.set(new Uint8Array(sealed),12);
   const data=encode(envelope);
   if(data.length>524288)throw Error('일정이 너무 길어요. 메모를 조금 줄여 주세요.');
   const result=await call(version,data);
   if(result.full)throw Error('공동 일정 저장 공간이 가득 찼어요. 최근 공동 일정을 이용해 주세요.');
   if(result.conflict)throw Object.assign(Error('다른 사람이 먼저 저장했어요. 내 수정 내용은 아직 남아 있어요.'),{conflict:true});
   if(result.version!==version+1)throw Error(offline);
   return {version:result.version,data}
  }
 }
}
