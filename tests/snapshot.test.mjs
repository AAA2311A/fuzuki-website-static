import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {unpack} from '../scripts/snapshot.mjs';
const bytes=readFileSync('data/public-catalog.json');
const version=JSON.parse(bytes).releaseId;
const digest=createHash('sha256').update(bytes).digest('hex');
const envelope=Buffer.concat([Buffer.from('20261216-123456-abcdef000001 '+version+' '+digest+'\n'),bytes]);
function reject(data,selection,target){
  try{unpack(data,selection,target);}catch{return;}
  throw Error('Unpinned release accepted');
}
test('deployment requires a verified envelope and cannot cross environments',()=>{
  unpack(envelope,'active','staging');
  unpack(envelope,version,'prod');
  reject(bytes,'active','prod');
  reject(Buffer.alloc(0),'active','staging');
  reject(envelope.subarray(0,envelope.length-1),'active','staging');
  reject(envelope,version,'staging');
  reject(envelope,crypto.randomUUID(),'prod');
  reject(envelope,'active','unknown');
});
