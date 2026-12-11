import { drawMotif } from './art';
import { makeLabel } from './label';
import { randomFrom, type Card, type Palette, type Typeface, type ReferenceInfo } from './design';
export const WIDTH = 700;
export const HEIGHT = 987;
const TYPES:Record<Typeface,string>={serif:'"Songti SC","Noto Serif CJK SC","SimSun",Georgia,serif',sans:'"PingFang SC","Microsoft YaHei","Arial Black",sans-serif',mono:'"SFMono-Regular",Consolas,"PingFang SC","Microsoft YaHei",monospace'};
type Rect = [number,number,number,number];
export interface Frame { canvas:HTMLCanvasElement; rect:Rect; paintArt?: (ctx:CanvasRenderingContext2D,phase:number)=>void }
const IMAGE_CACHE=new Map<string,Promise<HTMLImageElement>>();
declare const SAMPLE_IMAGE:string;
/** 建立按物理像素绘制、以固定名义尺寸排版的画布。 */
function surface(w:number,h:number,scale=1):{canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D} {
  const canvas=document.createElement('canvas');canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const ctx=canvas.getContext('2d')!;ctx.scale(canvas.width/w,canvas.height/h);return {canvas,ctx};
}
/** 解码在本机读取或随应用附带的图片。 */
export async function loadImage(url:string):Promise<HTMLImageElement> {
  let loading=IMAGE_CACHE.get(url);if(!loading){
    loading=new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('图片解码失败，请选用其他图片。'));img.src=url;});
    if(IMAGE_CACHE.size>5)IMAGE_CACHE.delete(IMAGE_CACHE.keys().next().value!);
    IMAGE_CACHE.set(url,loading);
  }return loading;
}
/** 返回限制长度的已解码参考图，避免把大文件写入收藏。 */
export async function readReference(file:File):Promise<string> {
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('请使用 JPEG、PNG 或 WebP 图片。');
  if(file.size>24*1024*1024)throw new Error('请选择 24 MB 以内的参考图。');
  const url=URL.createObjectURL(file);
  try{const img=await loadImage(url);const ratio=Math.min(1,1000/Math.max(img.width,img.height));const {canvas,ctx}=surface(Math.max(1,Math.round(img.width*ratio)),Math.max(1,Math.round(img.height*ratio)));
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.86);
  }finally{URL.revokeObjectURL(url);IMAGE_CACHE.delete(url);}
}
/** 采样中等亮度的彩色像素，根据主色相和画幅提出用墨及布局依据。 */
export async function inspectReference(url:string):Promise<ReferenceInfo>{
  const img=await loadImage(url);const {ctx}=surface(64,64);ctx.drawImage(img,0,0,64,64);
  const data=ctx.getImageData(0,0,64,64).data;const votes=[0,0,0,0,0],tones:number[]=[];
  const hues=[281,9,153,214,43];
  for(let i=0;i<data.length;i+=4){
    const r=data[i]/255,g=data[i+1]/255,b=data[i+2]/255,max=Math.max(r,g,b),min=Math.min(r,g,b),c=max-min;
    tones.push(.26*r+.60*g+.14*b);if(c<.085||max<.14)continue;
    const hue=(((max===r?(g-b)/c:max===g?(b-r)/c+2:(r-g)/c+4)*60)%360+360)%360;
    let best=0,nearest=361;for(let j=0;j<hues.length;j++){const d=Math.abs(hues[j]-hue);const gap=Math.min(d,360-d);if(gap<nearest){best=j;nearest=gap;}}
    votes[best]+=c*c*(1-Math.abs(max-.52)*.7);
  }
  tones.sort((a,b)=>a-b);return {paletteIndex:votes.indexOf(Math.max(...votes)),ratio:img.width/img.height,contrast:tones[3800]-tones[290]};
}
/** 把色值解析为三通道数组。 */
function rgb(hex:string):number[]{return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));}
/** 用原图的明暗和有序网点，制作可以随所选油墨重新着色的图版。 */
function inkPhoto(image:HTMLImageElement,card:Card):HTMLCanvasElement {
  const ratio=Math.min(1,870/Math.max(image.width,image.height));const {canvas,ctx}=surface(Math.max(1,Math.round(image.width*ratio)),Math.max(1,Math.round(image.height*ratio)));
  ctx.drawImage(image,0,0,canvas.width,canvas.height);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);const data=pixels.data;
  const colors=[rgb(card.palette.ink),rgb(card.palette.accent),rgb(card.palette.paper)];const example=card.plate==='sample';
  const sampleHues=[[40,32,32],[108,56,133],[253,227,184]];
  const phase=card.seed%9;
  let floor=0,spread=1;
  if(!example){const levels:number[]=[];for(let j=0;j<data.length;j+=4*53)levels.push((.262*data[j]+.601*data[j+1]+.137*data[j+2])/255);
    levels.sort((a,b)=>a-b);floor=levels[Math.floor(levels.length*.035)];spread=Math.max(.19,levels[Math.floor(levels.length*.965)]-floor);
  }
  for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2];let a=0,z=0,t=0;
    if(example){
      const distances=sampleHues.map(c=>(r-c[0])**2+(g-c[1])**2+(b-c[2])**2);
      a=distances.indexOf(Math.min(...distances));const sorted=[0,1,2].filter(n=>n!==a);z=distances[sorted[0]]<distances[sorted[1]]?sorted[0]:sorted[1];
      t=Math.min(.5,distances[a]/(distances[a]+distances[z]+1));
    }else{
      const pos=i/4,x=pos%canvas.width,y=Math.floor(pos/canvas.width);const lum=(.262*r+.601*g+.137*b)/255;
      const screen=(Math.sin((x+y+phase)*1.27)*Math.sin((y-x)*1.27))*.095;
      const tone=Math.max(0,Math.min(1,(lum-floor)/spread+screen));a=tone<.34?0:tone<.68?1:2;z=a;
    }
    for(let ch=0;ch<3;ch++)data[i+ch]=colors[a][ch]*(1-t)+colors[z][ch]*t;
  }
  ctx.putImageData(pixels,0,0);return canvas;
}
/** 将数个相交的粗线与色面组织为可复现的抽象主题图。 */
function abstractPlate(ctx:CanvasRenderingContext2D,p:Palette,seed:number):void {
  const rand=randomFrom(seed);ctx.save();ctx.translate(500,500);ctx.rotate((rand()-.5)*.8);
  for(let k=0;k<4;k++){const x=(rand()-.5)*520,y=(rand()-.5)*620;const r=125+rand()*175;ctx.fillStyle=k%2?p.ink:p.paper;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle=k%2?p.paper:p.ink;ctx.lineWidth=9;
    for(let n=1;n<5;n++){ctx.beginPath();ctx.arc(x,y,r-n*19,-.65,1.65);ctx.stroke();}
  }ctx.restore();
}
/** 让文字在指定宽度中保持完整。 */
function textFit(ctx:CanvasRenderingContext2D,content:string,x:number,y:number,width:number,size:number,family:string,weight:string,color:string,align:CanvasTextAlign='left'):void {
  ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.font=weight+' '+size+'px '+family;
  const measured=ctx.measureText(content).width;if(measured>width){size*=width/measured;ctx.font=weight+' '+size+'px '+family;}ctx.fillText(content,x,y);ctx.textAlign='left';
}
/** 在纸页与墨层上加少量固定位置的印刷颗粒。 */
function grain(ctx:CanvasRenderingContext2D,rect:Rect,seed:number,ink:string,paper:string,density:number):void {
  const rand=randomFrom(seed);const [x,y,w,h]=rect;ctx.save();
  for(let i=0;i<density;i++){ctx.fillStyle=i%3?paper:ink;ctx.globalAlpha=.10+rand()*.14;ctx.fillRect(x+rand()*w,y+rand()*h,.4+rand()*2,.5+rand()*1.5);}
  ctx.restore();
}
/** 把主体限制在版心内；同主题再生成时改变画幅重心和缩放。 */
async function drawPlate(ctx:CanvasRenderingContext2D,card:Card,rect:Rect):Promise<void>{
  const [x,y,w,h]=rect;const p=card.palette;const rand=randomFrom(card.seed);ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.fillStyle=p.accent;ctx.fillRect(x,y,w,h);
  if(card.plate==='sample'||card.plate==='reference'){
    const img=await loadImage(card.plate==='sample'?SAMPLE_IMAGE:card.picture);const colored=inkPhoto(img,card);
    const s=card.plate==='sample'?Math.max(w/colored.width,h/colored.height):Math.min(w/colored.width,h/colored.height)*(1+rand()*.08);
    const dw=colored.width*s,dh=colored.height*s;ctx.drawImage(colored,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
  }else{
    const scale=(Math.min(w,h)/1000)*(card.plate==='custom'?1.04:1.11+rand()*.19);
    ctx.save();ctx.translate(x+w*(.48+rand()*.045),y+h*(.46+rand()*.08));ctx.rotate((rand()-.5)*.105);ctx.scale(scale,scale);ctx.translate(-500,-500);
    if(card.plate==='custom'){for(const s of card.shapes){ctx.fillStyle=p[s.fill];ctx.fill(new Path2D(s.d));}}
    else if(card.plate==='abstract')abstractPlate(ctx,p,card.seed);
    else if(card.plate!=='cat')drawMotif(ctx,card.plate,p.ink,p.paper,p.accent,card.seed);
    ctx.restore();grain(ctx,rect,card.seed+23,p.ink,p.paper,7800);
  }
  ctx.restore();
}
/** 绘制一枚微型印务所套印符号。 */
function pressMark(ctx:CanvasRenderingContext2D,x:number,y:number,color:string):void {
  ctx.save();ctx.translate(x,y);ctx.strokeStyle=color;ctx.lineWidth=2.2;
  for(let j=0;j<3;j++){ctx.beginPath();ctx.moveTo(0,j*5);ctx.lineTo(13,j*5+7);ctx.lineTo(26,j*5);ctx.stroke();}ctx.restore();
}
/** 渲染正面，并保留动效所需的版心坐标。 */
export async function renderFront(card:Card,scale=1):Promise<Frame> {
  if(card.edition===2)return makeLabel(card,scale,drawPlate);
  const {canvas,ctx}=surface(WIDTH,HEIGHT,scale);const p=card.palette;const type=TYPES[card.font];const mono='Consolas,"Courier New",monospace';
  ctx.fillStyle=p.paper;ctx.fillRect(0,0,WIDTH,HEIGHT);grain(ctx,[0,0,WIDTH,HEIGHT],card.seed,p.ink,p.paper,6200);
  const rect:Rect=card.layout==='label'?[43,44,614,737]:card.layout==='poster'?[0,207,700,723]:[151,45,506,840];
  await drawPlate(ctx,card,rect);
  if(card.layout==='column'){
    const chars=Array.from(card.title);const fs=Math.min(67,725/Math.max(chars.length,1));
    chars.forEach((c,i)=>textFit(ctx,c,80,109+i*fs*1.05,84,fs,type,'800',p.ink,'center'));
    textFit(ctx,card.caption,49,936,530,19,mono,'600',p.ink);pressMark(ctx,626,923,p.accent);
  }else if(card.layout==='poster'){
    textFit(ctx,card.caption,39,58,530,20,mono,'600',p.ink);textFit(ctx,card.title,33,162,626,88,type,'900',p.ink);
    pressMark(ctx,42,950,p.accent);textFit(ctx,'FOLDLIGHT PRESS',659,968,420,16,mono,'600',p.ink,'right');
  }else{
    textFit(ctx,card.title,43,876,610,70,type,'800',p.ink);ctx.fillStyle=p.ink;ctx.fillRect(45,900,610,1.3);
    textFit(ctx,card.caption,45,945,520,20,mono,'600',p.ink);pressMark(ctx,628,927,p.accent);
  }return {canvas,rect};
}
/** 逐字按像素宽度换行，保留用户主动输入的换行。 */
function wrap(ctx:CanvasRenderingContext2D,text:string,width:number):string[] {
  const lines:string[]=[];let line='';for(const c of text){if(c==='\n'||(line&&ctx.measureText(line+c).width>width)){lines.push(line);line='';}if(c!=='\n')line+=c;}lines.push(line);return lines;
}
/** 反面采用横向通信版式，动态缩排寄语以容纳已输入的文字。 */
export function renderBack(card:Card,scale=1):Frame {
  const {canvas,ctx}=surface(HEIGHT,WIDTH,scale);const p=card.palette;ctx.fillStyle=p.paper;ctx.fillRect(0,0,HEIGHT,WIDTH);grain(ctx,[0,0,HEIGHT,WIDTH],card.seed,p.ink,p.paper,5500);
  textFit(ctx,'明信片',55,88,350,43,TYPES.serif,'800',p.ink);textFit(ctx,'POST CARD',58,124,350,20,'monospace','600',p.accent);
  ctx.strokeStyle=p.accent;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(500,57);ctx.lineTo(500,635);ctx.stroke();ctx.lineWidth=2;ctx.setLineDash([4,6]);ctx.strokeRect(792,52,137,151);ctx.setLineDash([]);
  textFit(ctx,'邮票',861,136,100,20,TYPES.serif,'500',p.accent,'center');textFit(ctx,'寄给  /  TO',555,311,350,19,TYPES.sans,'600',p.accent);
  ctx.strokeStyle=p.accent;for(const y of [385,450,515,580]){ctx.beginPath();ctx.moveTo(555,y);ctx.lineTo(930,y);ctx.stroke();}
  textFit(ctx,card.recipient,556,375,375,29,TYPES.serif,'500',p.ink);
  let size=26;let lines:string[]=[];for(;size>=7;size--){ctx.font=size+'px '+TYPES.serif;lines=wrap(ctx,card.message,395);if(lines.length*size*1.5<393)break;}
  ctx.fillStyle=p.ink;lines.forEach((s,i)=>ctx.fillText(s,58,198+i*size*1.5));
  pressMark(ctx,56,623,p.accent);textFit(ctx,card.title,99,642,340,23,TYPES.serif,'600',p.ink);return {canvas,rect:[0,0,0,0]};
}
/** 在缓存的印样上播放局部套印、滚墨和光晕；暂停时回到静态印样。 */
export function displayFrame(target:HTMLCanvasElement,frame:Frame,card:Card,seconds?:number):void {
  const w=frame.canvas.width,h=frame.canvas.height;if(target.width!==w||target.height!==h){target.width=w;target.height=h;}
  const ctx=target.getContext('2d')!;ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(frame.canvas,0,0);
  if(seconds===undefined||card.motion==='still'||frame.rect[2]===0)return;
  const zoom=w/WIDTH;ctx.save();ctx.scale(zoom,zoom);const [x,y,rw,rh]=frame.rect;ctx.beginPath();ctx.rect(x,y,rw,rh);ctx.clip();
  const phase=(seconds%5)/5;
  if(card.motion==='living'&&frame.paintArt){frame.paintArt(ctx,phase);ctx.restore();return;}
  if(card.motion==='glow'){
    const cx=x+rw*(.17+.72*phase),cy=y+rh*(.84-.62*phase);const radius=rw*.32;const g=ctx.createRadialGradient(cx,cy,0,cx,cy,radius);
    g.addColorStop(0,card.palette.paper);g.addColorStop(1,card.palette.paper+'00');ctx.globalAlpha=.42*Math.sin(phase*Math.PI);ctx.fillStyle=g;ctx.fillRect(x,y,rw,rh);
  }else if(card.motion==='register'){
    const offset=Math.sin(phase*2*Math.PI)*7;ctx.globalAlpha=.42;ctx.globalCompositeOperation='multiply';
    ctx.drawImage(frame.canvas,x*zoom,y*zoom,rw*zoom,rh*zoom,x+offset,y-offset*.45,rw,rh);
  }else{
    const edge=(phase*1.5-.25)*rh;ctx.fillStyle=card.palette.accent;ctx.globalAlpha=.63*Math.sin(phase*Math.PI);
    ctx.fillRect(x,y+edge,rw,Math.max(0,rh-edge));ctx.fillStyle=card.palette.paper;ctx.globalAlpha=.32*Math.sin(phase*Math.PI);ctx.fillRect(x,y+edge,rw,3);
  }ctx.restore();
}
