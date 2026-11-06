import {readFile,writeFile,mkdir,lstat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const config=JSON.parse(await readFile('data/imports/sources.json','utf8'));
const sources={logiqx:{repo:'Logiqx/cubing-algs',files:['LICENSE',...['f2l','cmll','coll','oll','pll'].map(f=>`data/${f}.js`)]},tao:{repo:'tao-yu/Alg-Trainer',files:['LICENSE','js/alg_list.js']},moishy:{repo:'moishy-r/moishy-cubing',files:['LICENSE','packages/algsets/src/f2l/index.ts']}};
for(const dir of ['work','work/bulk']){try{const stat=await lstat(dir);if(stat.isSymbolicLink()||!stat.isDirectory())throw new Error('Unsafe source path');}catch(e){if(e.code!=='ENOENT')throw e;await mkdir(dir);}}
for(const [id,s] of Object.entries(sources)){
 const c=config[id],root=resolve(c.root),allowed=resolve('work/bulk')+'/';
 if(!root.startsWith(allowed)||!/^\w{40}$/.test(c.revision)||c.url!==`https://github.com/${s.repo}`)throw new Error('Unsupported source configuration');
 for(const file of s.files){
  const r=await fetch(`https://raw.githubusercontent.com/${s.repo}/${c.revision}/${file}`,{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw new Error(`Source unavailable: ${id}/${file}`);
  const text=await r.text();if(text.length>5_000_000)throw new Error('Oversized source');
  const path=join(root,file);
  const parts=path.slice(resolve('work/bulk').length+1).split('/');let parent=resolve('work/bulk');
  await mkdir(parent,{recursive:true});
  for(const part of parts.slice(0,-1)){parent=join(parent,part);try{const stat=await lstat(parent);if(stat.isSymbolicLink()||!stat.isDirectory())throw new Error('Unsafe source path');}catch(e){if(e.code!=='ENOENT')throw e;await mkdir(parent);}}
  try{const stat=await lstat(path);if(stat.isSymbolicLink()||!stat.isFile()||await readFile(path,'utf8')!==text)throw new Error('Existing source differs; choose a fresh reviewed work directory');}catch(e){if(e.code!=='ENOENT')throw e;await writeFile(path,text,{flag:'wx'});}
 }
}
console.log('Pinned data snapshots fetched. No source module was executed.');
