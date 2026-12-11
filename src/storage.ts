import type { Card } from './design';
export interface Saved { id:string; card:Card; thumb:string; savedAt:number }
const DATABASE='foldlight-archive-v1';
const STORE='postcards';
const FALLBACK_PREFIX='foldlight-saved:';
let connection:Promise<IDBDatabase|null>|undefined;
/** 打开本机收藏库；不支持 IndexedDB 的页面改用逐件保存的本地存储。 */
function openArchive():Promise<IDBDatabase|null>{
  if(!connection)connection=new Promise(resolve=>{
    try{const request=indexedDB.open(DATABASE,1);
      request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'});};
      request.onerror=()=>resolve(null);request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();connection=undefined;};resolve(db);};
    }catch{resolve(null);}
  });return connection;
}
/** 在事务成功提交之后再向界面报告保存成功。 */
export async function writeCard(item:Saved):Promise<void>{
  const db=await openArchive();if(!db){localStorage.setItem(FALLBACK_PREFIX+item.id,JSON.stringify(item));return;}
  await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(item);
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??new Error('收藏写入失败。'));tx.onerror=()=>reject(tx.error);});
}
/** 按最后保存时间读取所有作品，兼容回退存储已存在的记录。 */
export async function readCards():Promise<Saved[]>{
  const all=new Map<string,Saved>();const db=await openArchive();
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(FALLBACK_PREFIX)){const v=JSON.parse(localStorage.getItem(k)!) as Saved;if(v.card&&v.thumb)all.set(v.id,v);}}}
  catch{if(!db)throw new Error('此浏览器当前无法读取收藏。');}
  if(db){const items=await new Promise<Saved[]>((resolve,reject)=>{const request=db.transaction(STORE).objectStore(STORE).getAll();request.onsuccess=()=>resolve(request.result as Saved[]);request.onerror=()=>reject(request.error);});for(const item of items)all.set(item.id,item);}
  return Array.from(all.values()).sort((a,b)=>b.savedAt-a.savedAt);
}
