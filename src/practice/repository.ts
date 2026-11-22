import { isSession, type Session } from './session';
export function createPracticeRepository(name='cubelab-practice'){
 let database:Promise<IDBDatabase>|undefined;
 function open(){return database??=new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open(name,1);
  request.onupgradeneeded=()=>{request.result.createObjectStore('sessions',{keyPath:'id'});request.result.createObjectStore('meta');};
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();database=undefined;};resolve(db);};
  request.onerror=()=>{database=undefined;reject(request.error);};request.onblocked=()=>{database=undefined;reject(new Error('Practice storage blocked'));};
 });}
 return {
  async latest():Promise<Session|null>{
   const db=await open();
   return new Promise((resolve,reject)=>{
    const tx=db.transaction(['sessions','meta'],'readonly');let result:Session|null=null;let invalid=false;
    const pointer=tx.objectStore('meta').get('latest');pointer.onsuccess=()=>{
     if(pointer.result===undefined)return;
     if(typeof pointer.result!=='string'){invalid=true;return;}
     const row=tx.objectStore('sessions').get(pointer.result);row.onsuccess=()=>{if(isSession(row.result))result=row.result;else invalid=true;};
    };
    tx.oncomplete=()=>invalid?reject(new Error('Stored practice data is invalid')):resolve(result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
   });
  },
  async listAll():Promise<{sessions:Session[];latestId:string|null}>{
   const db=await open();
   return new Promise((resolve,reject)=>{
    const tx=db.transaction(['sessions','meta'],'readonly');
    const allReq=tx.objectStore('sessions').getAll();
    const latestReq=tx.objectStore('meta').get('latest');
    let sessions:Session[]=[];
    let latestId:string|null=null;
    allReq.onsuccess=()=>{sessions=((allReq.result as unknown[])??[]).filter(isSession);};
    latestReq.onsuccess=()=>{latestId=typeof latestReq.result==='string'?latestReq.result:null;};
    tx.oncomplete=()=>resolve({sessions,latestId});
    tx.onabort=()=>reject(tx.error??new Error('Practice storage aborted'));
    tx.onerror=()=>reject(tx.error??new Error('Practice read failed'));
   });
  },
  async importSessions(sessions:readonly Session[],latestId?:string|null):Promise<void>{
   if(!sessions.length&&!latestId)return;
   for(const s of sessions){if(!isSession(s))throw new Error('Invalid practice record');}
   const db=await open();
   return new Promise((resolve,reject)=>{
    const tx=db.transaction(['sessions','meta'],'readwrite');
    const store=tx.objectStore('sessions');
    try{
     for(const s of sessions)store.put(s);
     if(latestId)tx.objectStore('meta').put(latestId,'latest');
    }catch(err){tx.abort();reject(err);return;}
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error??new Error('Practice import aborted'));
    tx.onerror=()=>reject(tx.error??new Error('Practice import failed'));
   });
  },
  async save(next:Session,expectedRevision:number):Promise<Session>{
   if(!isSession(next)||next.revision!==expectedRevision+1)throw new Error('Invalid practice record');
   const db=await open();
   return new Promise((resolve,reject)=>{
    const tx=db.transaction(['sessions','meta'],'readwrite'),store=tx.objectStore('sessions');let conflict=false;
    const old=store.get(next.id);old.onsuccess=()=>{
     if(old.result===undefined?expectedRevision!==0:!isSession(old.result)||old.result.revision!==expectedRevision){conflict=true;tx.abort();return;}
     try{store.put(next);tx.objectStore('meta').put(next.id,'latest');}catch{tx.abort();}
    };
    tx.oncomplete=()=>resolve(next);tx.onabort=()=>reject(new Error(conflict?'Practice changed in another tab. Reload to continue.':'Practice could not be saved.'));tx.onerror=()=>reject(tx.error);
   });
  },
  async clear():Promise<void>{
   const db=await open();
   return new Promise((resolve,reject)=>{
    const tx=db.transaction(['sessions','meta'],'readwrite');
    try{tx.objectStore('sessions').clear();tx.objectStore('meta').clear();}catch(err){tx.abort();reject(err);return;}
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??new Error('Practice clear failed'));tx.onerror=()=>reject(tx.error);
   });
  },
 };
}
export const practiceRepository=createPracticeRepository();
