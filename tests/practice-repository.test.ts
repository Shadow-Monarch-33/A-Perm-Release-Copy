import 'fake-indexeddb/auto';
import {expect,it} from 'vitest';
import {newSession,answer,isSession} from '../src/practice/session';
import {createPracticeRepository} from '../src/practice/repository';
it('acknowledges transactional practice saves, refreshes and prevents stale duplicate overwrites',async()=>{
 const name=crypto.randomUUID(),repo=createPracticeRepository(name);expect(await repo.latest()).toBeNull();
 let s=newSession({mode:'recognition',collectionId:'full-pll',eligibleIds:['pll-t'],length:10});s=await repo.save({...s,revision:1},0);
 const correct=answer(s,'pll-t',123,false);const stored=await repo.save({...correct,revision:2},1);
 expect((await createPracticeRepository(name).latest())?.attempts).toEqual(stored.attempts);
 await expect(repo.save({...correct,revision:2},1)).rejects.toThrow('another tab');expect((await repo.latest())?.attempts).toHaveLength(1);
 const other=newSession({...s.config,mode:'recall'});await repo.save({...other,revision:1},0);
 const db=await new Promise<IDBDatabase>(resolve=>{const r=indexedDB.open(name,1);r.onsuccess=()=>resolve(r.result);});const rows=await new Promise<unknown[]>(resolve=>{const r=db.transaction('sessions').objectStore('sessions').getAll();r.onsuccess=()=>resolve(r.result);});expect(rows).toHaveLength(2);expect(rows.every(isSession)).toBe(true);expect([...db.objectStoreNames]).not.toContain('solves');db.close();
});
it('rejects invalid persisted data without deleting existing records',async()=>{
 const name=crypto.randomUUID(),repo=createPracticeRepository(name);await repo.latest();
 const db=await new Promise<IDBDatabase>(resolve=>{const r=indexedDB.open(name,1);r.onsuccess=()=>resolve(r.result);});
 await new Promise<void>(resolve=>{const tx=db.transaction(['sessions','meta'],'readwrite');tx.objectStore('sessions').put({id:'bad',version:99});tx.objectStore('meta').put('bad','latest');tx.oncomplete=()=>resolve();});
 await expect(repo.latest()).rejects.toThrow('invalid');db.close();
});
