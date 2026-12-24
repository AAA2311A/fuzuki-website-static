import {base,codeLabel,label,shapes,posName,type Model} from './panel-layouts';

// Orthographic front views. All text in the exported SVG comes from the fixed layout table.
const box=(x:number,y:number,w:number,h:number,r:number,fill:string,stroke='none',sw=1)=>
  '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
const dot=(x:number,y:number,r:number,fill:string,stroke='none')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'"/>';
const group=(x:number,y:number,inside:string,angle=0,scale=1)=>'<g transform="translate('+x+' '+y+') rotate('+angle+') scale('+scale+')">'+inside+'</g>';
const repeat=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const steel='url(#steel)',white='url(#white)',rim='url(#rim)',edge='#0d1520',black='#080e14';
const gradient=(key:string,colors:string[],vertical=false)=>
  '<linearGradient id="'+key+'" x1="0" y1="0" x2="'+(vertical?0:1)+'" y2="'+(vertical?1:0)+'">'+
  colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
const defs='<defs>'+gradient('steel',['#747982','#e1e2df','#fcfcf9','#b4b5b3','#8f959c','#f1efea','#a7abb0'])+
 gradient('rim',['#e6ebec','#60646a','#282d34','#a4a7a9','#46494a'],true)+
 gradient('white',['#fff','#f5f6f5','#ebece9','#fefefe'])+
 gradient('insert',['#c3c8cb','#f1f3f4','#f9fafa','#e8e9e8','#d6dada'])+
 gradient('navy',['#101a31','#24344f','#172744','#101f39','#152139','#0c162e'])+
 gradient('shell',['#0c1017','#303c49','#171c25','#10161f','#283340','#080b0f'])+
 gradient('metal',['#aaa9a0','#e1dcd0','#f9f9f3','#c2c1ba','#dad8cf','#a9a9a2'])+
 gradient('field',['#161e26','#31373d','#171e25'])+
 gradient('bevel',['#383d43','#12161c','#222932','#040708'],true)+
 gradient('red',['#bd2828','#ef5443','#b00e17'],true)+
 '<filter id="shade" x="-30%" width="160%" y="-30%" height="170%"><feDropShadow dx="1" dy="6" stdDeviation="6" flood-color="#1d3141" flood-opacity=".25"/></filter></defs>';
const screw=(x:number,y:number,r=6)=>group(x,y,dot(0,1,r+.8,'#11182780')+dot(0,0,r,steel,'#585e64')+dot(0,0,r*.75,'none','#e3e2de')+'<path d="M-3.5 0h7M0 -3.5v7" stroke="#31373d" stroke-width="1.7"/>',26);
function dsub(k:string,id:string){
  const n=k==='l'?13:k==='d'?5:8;
  const span=k==='l'?110:k==='d'?46:65;
  const y=span/2;
  return box(-16,-y-21,32,span+42,4,steel,'#74726b')+[-1,1].map(o=>screw(0,(y+11)*o,6.2)).join('')+
  '<path d="M-9 -'+(y+5)+' h15 l7 4 v'+(span+2)+' l-7 4 h-15 l-4 -4 v-'+(span+2)+'z" stroke="#686969" stroke-width="2" fill="'+(k==='vg'?'#2760a7':white)+'"/>'+
  repeat(k==='vg'?3:2,j=>repeat(k==='vg'?5:n-j,i=>dot(k==='vg'?(j-1)*6:(j-.5)*9,(i-((k==='vg'?5:n-j)-1)/2)*(span-8)/(k==='vg'?4:n-1),2.15,/[256]$/.test(id)?'#b38844':'#273240')));
}
function socket(k:string):string {
  const dark=k==='cnp'||k==='usp';
  const plate=box(-48,-47,96,97,4,'#060b10')+box(-47,-48,94,94,4,dark?'url(#bevel)':white,'#a4a6a4',1.2);
  const hole=(x:number,y:number,a=0,h=20)=>group(x,y,box(-3.5,-h/2,7,h,.9,'#0c0c0c','#53514b',.8)+box(-1.7,-h/2+2,3.4,5,.6,'#8e632c'),a);
  if(k==='ch')return plate+dot(-21,5,6,black)+dot(0,-11,6,black)+dot(21,5,6,black);
  if(k==='fr')return plate+dot(0,0,42,'#dededa','#a1a1a1')+dot(0,0,38,white)+dot(-18,0,6,black)+dot(18,0,6,black)+dot(0,-22,6,steel);
  if(k==='redde'||k==='yellowde')return socket('de').replaceAll(white,k==='redde'?'#cb3830':'#ebbd29');
  if(k==='de')return plate+dot(0,0,42,'#cecfc9','#979992')+dot(0,1,39,white)+dot(-18,0,6,black)+dot(18,0,6,black)+box(-6,-40,12,13,1,steel)+box(-6,27,12,13,1,steel);
  if(k==='uk')return plate+hole(0,-23)+hole(-25,14,90)+hole(25,14,90);
  if(k==='us'||k==='usp')return plate+hole(-15,-9)+hole(15,-9)+dot(0,19,6,black);
  if(k==='g'||k==='cnp'||k==='f')return plate+(k==='f'?hole(-14,-26,0,15)+hole(14,-26,0,15):'')+hole(0,k==='f'?0:-21,0,19)+hole(-23,k==='f'?26:18,-30)+hole(23,k==='f'?26:18,30);
  if(k==='p')return plate+'<text y="5" fill="#495869" font-size="14">AC</text>';
  return plate+hole(0,-25,0,28)+dot(0,-24,6,black)+hole(0,-4,0,12)+[-1,1].map(v=>group(0,0,
   '<path d="M14 25h6v-12l7 -3 3 7h8v9h-9l-3 6h-7v-6h-5Z" fill="#151413"/><path d="M24 16v10h7" fill="none" stroke="#805621" stroke-width="2"/>',0,1).replace('rotate(0)','scale('+v+' 1)')).join('')+dot(0,10,3,black);
}
function fibrePort(kind:'lc'|'sc'|'st') {
 const frame=box(-19,-30,38,60,2,steel,'#5a6369')+box(-22,-25,44,50,2,white,'#9fa6a9');
 if(kind==='st')return frame+box(-19,-15,38,30,2,steel)+
   box(-16,-3,32,6,1,'#b19b70')+dot(0,0,13,steel,'#887654')+dot(0,0,9,'#b09a70','#655640')+dot(0,0,5,black);
 const insert=frame+box(-19,-15,38,30,1,'#0067a3','#193e54');
 if(kind==='lc')return insert+[-9,9].map(x=>box(x-7,-12,14,15,1,'#0b3049')+
   dot(x,4,8,white,'#8bb0c2')+dot(x,4,4,black)).join('');
 return insert+box(-12,-11,24,22,1,'#072841')+dot(0,0,7,'#218dc4')+dot(0,0,4,black);
}
function feature(id:string):string {
 const k=base(id);
 if(k==='-'||k==='?')return box(-16,-25,32,50,4,'#5f73802a','#82909a')+'<text y="6" font-size="21" fill="#8797a1">'+(k==='-'?'+':'?')+'</text>';
 if(k==='chargeA'||k==='chargeC')return feature(k==='chargeA'?'u':'tc');
 if(k==='r'||k==='tel')return box(-23,-25,46,54,2,'#06090c')+box(-22,-26,44,51,1.4,steel,'#797775')+
   '<path d="M-17 16v-23h7v-6h4v-3h12v3h4v6h7v23z" fill="#090b0e" stroke="#434344" stroke-width="1.5"/>'+
   repeat(k==='r'?8:6,i=>box(-12+i*3.2,8,1.5,7,.4,'#b59954'))+box(-18,19,36,2,0,'#ffffff90')+
   (id==='c5'||id==='c6'?'<text y="-17" font-size="8" fill="#212c39">'+(id==='c5'?'CAT5E':'CAT6A')+'</text>':'');
 if(k==='dual')return group(0,-25,feature('u3'),0,.85)+group(0,25,feature('u3'),0,.85);
 if(k==='u'||k==='u3'||k==='b'||k==='tc'||k==='h'||k==='dp'||k==='dvi'){
  const w=k==='b'?36:k==='tc'?15:k==='dvi'?28:23, h=k==='tc'?31:k==='dvi'?74:44;
  const r=k==='tc'?9:3;
  return box(-w/2-3,-h/2-3,w+6,h+7,r+1,edge,'#77808a')+box(-w/2-1,-h/2-1,w+2,h+2,r,steel)+box(-w/2+2,-h/2+2,w-4,h-4,r-1,'#10141a')+
    (k==='dvi'?repeat(3,j=>repeat(8,i=>dot((j-1)*6,-25+6*i,1.6,'#c7c9c6')))+box(-9,23,18,3,0,white):
     k==='b'?box(-7,-10,14,20,1,white):k==='u'||k==='u3'?box(-6,-17,6,34,1,k==='u3'?'#0888c0':white)+repeat(4,i=>box(0,-13+8*i,2.5,3,0,'#936c38')):
     box(-2,-h/2+5,4,h-10,1,'#7f8082'));
 }
 if(['d','l','v','vg'].includes(k))return dsub(k,id);
 if(['g','f','de','uk','us','a','p','cnp','usp','ch','fr','yellowde','redde'].includes(id))return socket(id);
 if(['g','de','us'].includes(k))return socket(k);
 if(k==='iec')return box(-43,-30,86,60,4,'#1d2026','#666')+'<path d="M-30 17v-24l10 -10h40l10 10v24Z" fill="#050709"/>'+[-1,0,1].map(v=>box(v*16-2,v===0?-13:-4,5,13,1,steel)).join('');
 if(k==='lamp'||k==='sw')return box(-31,-37,62,74,4,black)+box(-24,-32,48,64,3,'url(#red)','#98251b')+'<text y="-6" fill="white" font-size="17">O</text><text y="22" fill="white" font-size="16">I</text>';
 if(k.startsWith('pin')){const n=Number(k.slice(3));return box(-38,-38,76,76,8,steel)+dot(0,0,32,black)+repeat(n,i=>dot(19*Math.sin(i*6.283/n),19*Math.cos(i*6.283/n),3,'#caa561'))}
 if(k==='lc'||k==='sc'||k==='st')return fibrePort(k);
 if(k==='cap'||k==='capB')return box(-18,-20,36,40,2,k==='cap'?white:black,'#7e8998');
 return dot(0,0,k==='reset'?25:17,steel,'#6f797e')+dot(0,0,k==='reset'?19:10,k==='reset'?rim:black)+dot(0,0,4,k==='reset'?rim:steel);
}

const outline=(x:number,y:number,w:number,h:number,r:number)=>box(x,y,w,h,r,'#ffffff00','#00000055',2);
export function plate(m:Model,slots:string[],active=-1,en=false,annotated=false,custom=false) {
 const f=m.family;
 const metal=f==='KJ'||f==='AJ'||f==='MJ', wide=f==='W',modulePlate=wide||f==='KJ'||f==='K'||f==='DK';
 const mini=f==='M'||f==='MJ';
 const half=mini?101:wide?115:f==='KJ'?85:91;
 const left=280-half;
 const shell=metal?'url(#metal)':f==='A'?'url(#navy)':'url(#shell)';
 const field=modulePlate?'url(#insert)':metal?'url(#metal)':f==='A'?'url(#navy)':m.code.endsWith('-M')?'url(#metal)':'url(#field)';
 let body='<g filter="url(#shade)">'+box(left-2,21,half*2+4,321,metal?12:7,shell,'#121b26',1.6)+'</g>'+
   box(left,23,half*2,314,metal?11:6,shell,metal?'#f4f4ed':'#3b4451',1.4);
 const pad=modulePlate?11:7;
 body+=box(left+pad-4,43,half*2-2*pad+8,269,8,edge,'#777f84',1.4)+
   box(left+pad,47,half*2-2*pad,261,5,field,metal?'#777872':'#404a5c',1.6)+
   outline(left+pad+2,49,half*2-2*pad-4,257,4);
 if(m.shape==='frame')body+=box(left+pad+4,51,half*2-2*pad-8,253,4,'#eef2f4','#898d90');
 body+=box(left+6,16,half*2-12,20,5,rim,'#101822')+repeat(3,i=>box(left+9+i*(half*2-18)/3,15,(half*2-18)/3-3,21,4,metal?steel:rim,edge))+
   box(left+6,17,half*2-12,2,1,'#eeeeee88');
 if(metal)body+=dot(280,323,12,steel,'#383c41')+dot(280,323,8,edge)+group(280,323,box(-7,-2,14,4,1,white),-28);
 else body+=box(250,331,60,9,1,black)+box(254,335,52,3,1,rim);
 if(!modulePlate){
   for(const x of [left+31,560-left-31])body+=dot(x,68,11,'url(#bevel)','#03081266')+dot(x,67,9,'#ffffff09');
   body+=screw(280,68,6)+dot(280,292,7,'url(#bevel)');
 }else if(!m.accessory)body+=box(244,286,72,10,1,'#ffffff99','#c1c5c5')+box(279,287,2,8,0,'#c9cdce');
 if(mini){
   body=group(0,35,body,0,1).replace('rotate(0) scale(1)','scale(1 .81)');
 }else if(f==='DK'){
   body=[152,282].map(x=>group(x,66,
      box(0,0,126,224,6,'url(#shell)',edge,2)+box(6,16,114,192,4,'url(#insert)','#252931',2)+
      box(4,-2,118,13,4,rim,edge)+box(43,215,40,6,1,black)+screw(63,25,4)+screw(63,198,4)
   )).join('');
 }
 const positions=shapes[m.shape]!;
 let lines='';
 positions.forEach((point,i)=>{
   const id=slots[i]!,k=base(id),sel=i===active;
   const normalLong=['A','A90','P','AP','AR','PW','AJ'].includes(m.shape)&&i===3;
   const x=point.x, y=point.y+(normalLong&&k!=='l'&&k!=='dual'?17:0);
   const power=['cnp','usp','g','a','f','uk','de','us','p','ch','fr'].includes(k);
   const long=['d','v','vg','l','dvi','dual'].includes(k);
   const horizontal=['KJU','KU3'].includes(m.shape)||(['M3','MJ3'].includes(m.shape)&&i===0)||(['PW','A90'].includes(m.shape)&&i===0)||m.code==='MSDD20200';
   const fw=power?99:long?40:49, fh=power?100:k==='l'?160:long?112:63;
   const w=horizontal?fh:fw, h=horizontal?fw:fh;
   const scale=(point.scale||1)*(modulePlate&&k==='l'?.82:1)*(m.shape==='KJ4'&&long?.78:1);
   const screwPlate=!horizontal&&(modulePlate||m.family==='AP'||m.family==='AR')&&['u','u3','b','tc','h','dp'].includes(k);
   const accent=sel?box(-w/2-5,-h/2-4,w+10,h+8,8,'#31d5a11e','#07bd84',3):'';
   let fit=normalLong?box(-17,-80-y+point.y,34,160,4,'#0b172622','#68727890',1.2):'';
   if(screwPlate)fit+=box(-16,-38,32,76,4,'#ffffff28','#80868b',1)+screw(0,-30,4)+screw(0,30,4);
   if(!modulePlate&&!mini&&['u','u3'].includes(k)&&!screwPlate)fit+=screw(0,30,4.5);
   body+=group(x,y,fit+accent+group(0,0,feature(id),horizontal?90:0),0,scale);
   if(!annotated&&active===-2)return;
   const edgeX=point.side?425:135;
   const middle=(m.shape==='W6'||m.shape==='W4')&&(i===1||i===4&&m.shape==='W6');
   const crossBay=m.shape==='X3'&&i===1;
   const anchorX=middle||crossBay?x:x+(point.side?1:-1)*(w/2+4)*scale;
   const anchorY=crossBay?y-h/2*scale-2:middle?(i===1?y+h/2*scale+2:y-h/2*scale-2):y;
   const bend=point.side?407:153;
   const color=sel?'#00895e':'#778e94';
   const path='M'+anchorX+' '+anchorY+(crossBay?' V108 H407':middle?' V'+(i===1?171:179)+' H'+bend:'')+' L'+bend+' '+point.line+' H'+edgeX;
   lines+='<path d="'+path+'" stroke="'+color+'" stroke-width="'+(sel?2:1.35)+'" fill="none"/>'+dot(anchorX,anchorY,3.6,sel?'#00bd87':'#536f7a','#fff');
   if(annotated)lines+=group(point.side?490:70,point.line,box(-63,-25,126,50,7,'white','#b5c2cb')+
    '<text y="-5" font-size="12" fill="#576777">'+(i+1)+' · '+posName(point,en)+'</text><text y="14" font-size="13" font-weight="700" fill="#122e36">'+label(id,en)+'</text>');
 });
 const caption=custom?f+(en?' / Custom · verify model':' / 定制 · 型号待核'):codeLabel(m,en);
 const exportText=annotated?'<text x="280" y="382" font-size="16" font-weight="700" fill="#203641">FUZUKI   /   '+caption+'</text><text x="280" y="405" font-size="13" fill="#415664">'+(en?'Layout request only · not to scale':'定制需求示意 · 不按比例 · 非加工图')+'</text>':'';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 '+(annotated?'424':'360')+'" text-anchor="middle" font-family="Arial, Microsoft YaHei, sans-serif">'+defs+(annotated?box(0,0,560,424,0,'#f7fafb'):'')+body+lines+exportText+'</svg>';
}
export const svgURL=(svg:string)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
