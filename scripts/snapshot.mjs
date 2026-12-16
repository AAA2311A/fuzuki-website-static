import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {acceptPreview} from './import-staging.mjs';
import {validateData} from './validate-data.mjs';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function requireMatch(ok){
  if(!ok)throw Error('Missing, stale or unapproved catalog snapshot');
}
export function unpack(bytes,selection,target){
  const end=bytes.indexOf(10);
  requireMatch(['staging','prod'].includes(target)&&end>0&&end<200&&bytes.length<=12*1024*1024+200);
  const fields=bytes.subarray(0,end).toString('ascii').split(' ');
  const [head,version,sha]=fields;
  requireMatch(fields.length===3&&/^\d{8}-\d{6}-[a-f0-9]{12}$/.test(head)
    &&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(version));
  requireMatch(selection==='active'||(target==='prod'&&selection===version));
  const raw=bytes.subarray(end+1);
  requireMatch(digest(raw)===sha);
  const record=JSON.parse(raw.toString('utf8'));
  requireMatch(record.releaseId===version);
  return {head,version,sha,raw,record};
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [input,selection,target,output]=process.argv.slice(2);
  const {head,version,sha,raw,record}=unpack(readFileSync(input),selection,target);
  const seed=readFileSync('data/public-catalog.json');
  requireMatch(digest(seed)==='31a946b1a4c7229c34e32ba0e06b4c17d742daa39b7afa79fa4a5f9c57cea4c5');
  const refs=JSON.parse(readFileSync('src/data/site-references.json','utf8'));
  if(digest(seed)===sha){
    requireMatch(target==='prod'&&selection==='active');
    validateData(record);
  }else{
    const next=acceptPreview(record,JSON.parse(seed.toString()),refs,target);
    writeFileSync('src/data/site-references.json',JSON.stringify(next));
    writeFileSync('data/catalog-sha256.json',JSON.stringify(record.catalogs));
  }
  writeFileSync('data/public-catalog.json',raw);
  writeFileSync(output,head+' '+sha+'\n',{flag:'wx'});
  console.log('Pinned catalog',target,version,sha,'previous build',head);
}
