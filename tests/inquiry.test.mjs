import {test} from 'node:test';
import {inquiryBody} from '../src/lib/inquiry-body.ts';

const payload={consent:true,requestId:'10000000-0000-4000-8000-000000000000',note:' MSDD30400 ',contact:'check@example.invalid'};
test('selection sends an empty item array and preserves the receipt key',()=>{
  const data=inquiryBody({...payload,kind:'return',order:'unwanted'});
  if(data.kind!=='selection'||data.items.length||data.requestId!==payload.requestId||'order' in data||data.note!=='MSDD30400')throw Error('Invalid selection');
});
test('purchase sends only the requested product and quantity',()=>{
  const data=inquiryBody({...payload,items:[{name:' MSDD30400 ',quantity:3,other:'drop'}]});
  if(data.kind!=='purchase'||JSON.stringify(data.items)!=='[{"name":"MSDD30400","quantity":3}]')throw Error('Invalid purchase');
});
