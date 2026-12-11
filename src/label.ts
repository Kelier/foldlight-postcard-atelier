import { drawLivingArt, type LivingMotif } from './living-art';
import { randomFrom, type Card, type Shape } from './design';

type Rect = [number, number, number, number];
type Draw = CanvasRenderingContext2D;
export interface MovingLabel {
  canvas: HTMLCanvasElement;
  rect: Rect;
  paintArt?: (ctx: Draw, phase: number) => void;
}
const BLOCK = '"Press Block","Arial Black","PingFang SC",sans-serif';
const MONO = 'Consolas,"Courier New",monospace';
const WIDTH = 700;
const HEIGHT = 987;
const TILES = new Map<string,HTMLCanvasElement>();

/** 制作可复用的墨粒小样，避免每一帧重采样。 */
function paperTile(seed:number, paper:string, ink:string):HTMLCanvasElement {
  const key = [seed,paper,ink].join('/');
  const cached = TILES.get(key);
  if(cached) return cached;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 200;
  const ctx = tile.getContext('2d')!;
  const random = randomFrom(seed);
  for(let i=0;i<1900;i++){
    ctx.globalAlpha=.08+random()*.29;
    ctx.fillStyle=i%4===0?ink:paper;
    ctx.fillRect(random()*200,random()*200,.45+random()*2.1,.45+random()*1.7);
  }
  if(TILES.size>14) TILES.delete(TILES.keys().next().value!);
  TILES.set(key,tile);return tile;
}
/** 为桌面铺一层离散纸纤维，使用固定种子消除动画闪烁。 */
export function setTableGrain():void {
  const tile = paperTile(127,'#93917d','#080907');
  const quiet=document.createElement('canvas');quiet.width=tile.width;quiet.height=tile.height;
  const ctx=quiet.getContext('2d')!;ctx.globalAlpha=.27;ctx.drawImage(tile,0,0);
  document.documentElement.style.setProperty('--table-grain','url('+quiet.toDataURL()+')');
}
/** 在可动图版上叠加同一张油墨纹理。 */
function texture(ctx:Draw, tile:HTMLCanvasElement, rect:Rect):void {
  ctx.save();ctx.fillStyle=ctx.createPattern(tile,'repeat')!;ctx.fillRect(...rect);ctx.restore();
}
/** 按可用字面宽度排入字体，不越过纸边。 */
function letter(ctx:Draw,text:string,x:number,y:number,height:number,width:number,color:string,family:string):void {
  ctx.save();ctx.translate(x,y);ctx.fillStyle=color;ctx.font='900 '+height+'px '+family;ctx.textBaseline='alphabetic';
  const original=ctx.measureText(text).width;
  if(original>width)ctx.scale(width/original,1);
  ctx.fillText(text,0,0);ctx.restore();
}
/** 排入三个真正的火柴图符，形成图版的简短署记。 */
function matches(ctx:Draw,x:number,y:number,color:string):void {
  ctx.save();ctx.translate(x,y);ctx.rotate(.35);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=4;
  for(let i=0;i<3;i++){
    const h=26+(i===1?8:0);
    ctx.beginPath();ctx.moveTo(i*13,0);ctx.lineTo(i*13,-h);ctx.stroke();
    ctx.beginPath();ctx.ellipse(i*13,-h,4.8,7,0,0,2*Math.PI);ctx.fill();
  }ctx.restore();
}
/** 以不规则边缘模拟粗纸上的失墨，版心四周都使用确定性种子。 */
function brokenEdge(ctx:Draw,r:Rect,card:Card):void {
  const random=randomFrom(card.seed+71);const [x,y,w,h]=r;ctx.fillStyle=card.palette.paper;
  for(let i=0;i<1800;i++){
    const edge=i%4,along=random(),d=1+random()*3,span=1+random()*4;
    if(edge===0)ctx.fillRect(x+w*along,y,span,d);
    if(edge===1)ctx.fillRect(x+w-d,y+h*along,d,span);
    if(edge===2)ctx.fillRect(x+w*along,y+h-d,span,d);
    if(edge===3)ctx.fillRect(x,y+h*along,d,span);
  }
}
/** 根据每个模型图层自己的支点播放旋转、呼吸或眨眼。 */
function layerMotion(ctx:Draw,shape:Shape,phase:number):void {
  const wave=Math.sin(phase*Math.PI*2);
  const x=Number.isFinite(shape.anchorX)?Math.max(0,Math.min(1000,shape.anchorX!)):500;
  const y=Number.isFinite(shape.anchorY)?Math.max(0,Math.min(1000,shape.anchorY!)):500;
  ctx.translate(x,y);
  if(shape.gesture==='rise')ctx.translate(0,wave*23);
  if(shape.gesture==='sway')ctx.rotate(wave*.115);
  if(shape.gesture==='pulse')ctx.scale(1+.055*wave,1+.055*wave);
  if(shape.gesture==='blink')ctx.scale(1,1-.92*Math.max(0,1-Math.abs(phase-.64)/.055));
  ctx.translate(-x,-y);
}
/** 版式把大字、纸底和一个图形放在同一张小标签上。 */
export async function makeLabel(card:Card,scale:number,staticPlate:(ctx:Draw,card:Card,rect:Rect)=>Promise<void>):Promise<MovingLabel> {
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(WIDTH*scale);canvas.height=Math.round(HEIGHT*scale);
  const ctx=canvas.getContext('2d')!;ctx.scale(canvas.width/WIDTH,canvas.height/HEIGHT);
  const p=card.palette, tile=paperTile(card.seed,p.paper,p.ink);
  const field:Rect=card.layout==='poster'?[24,184,652,777]:card.layout==='column'?[152,24,524,907]:[26,26,648,780];
  const [x,y,w,h]=field;
  ctx.fillStyle=p.paper;ctx.fillRect(0,0,WIDTH,HEIGHT);
  const random=randomFrom(card.seed+12);
  const shift=(random()-.5)*28,tilt=(random()-.5)*.11;
  const artScale=(card.layout==='column'?1.25:1.12)*(1+(random()-.5)*.08);
  const paths=card.shapes.map(shape=>({shape,path:new Path2D(shape.d)}));
  const isPhoto=card.plate==='reference'||card.plate==='sample';
  const isAbstract=card.plate==='abstract';
  let staticImage:HTMLCanvasElement|undefined;
  if(isPhoto||isAbstract){
    staticImage=document.createElement('canvas');staticImage.width=w;staticImage.height=h;
    await staticPlate(staticImage.getContext('2d')!,card,[0,0,w,h]);
  }
  /** 各帧共用版式，只重绘剪影内的可动部件。 */
  const paintArt=(target:Draw,phase:number):void=>{
    target.save();target.beginPath();target.rect(...field);target.clip();
    target.fillStyle=p.accent;target.fillRect(...field);
    if(staticImage){
      const delta=phase===0?0:Math.sin(phase*2*Math.PI);
      target.save();target.translate(x+w/2,y+h/2);
      target.scale(1+.009*Math.abs(delta),1+.009*Math.abs(delta));target.drawImage(staticImage,-w/2,-h/2);target.restore();
    }else{
      target.save();target.translate(x+w*.5+shift,y+h*.51);
      const s=Math.min(w,h)*artScale/1000;
      target.rotate(tilt);target.scale(s,s);target.translate(-500,-500);
      if(card.plate==='custom'){
        for(const {shape,path} of paths){target.save();layerMotion(target,shape,phase);target.fillStyle=p[shape.fill];target.fill(path);target.restore();}
      }else drawLivingArt(target,card.plate as LivingMotif,p.ink,p.paper,p.accent,card.seed,phase);
      target.restore();
    }
    texture(target,tile,field);
    target.restore();
  };
  texture(ctx,tile,[0,0,WIDTH,HEIGHT]);
  paintArt(ctx,0);
  const headline=card.caption.toLocaleUpperCase('pl');
  const family=card.font==='serif'?'Georgia,"Songti SC",serif':card.font==='mono'?MONO:BLOCK;
  if(card.layout==='column'){
    ctx.save();ctx.translate(120,909);ctx.rotate(-Math.PI/2);
    letter(ctx,headline,0,0,126,850,p.ink,family);ctx.restore();
    letter(ctx,card.title,154,962,24,412,p.ink,'"PingFang SC",sans-serif');matches(ctx,614,968,p.ink);
  }else if(card.layout==='poster'){
    letter(ctx,headline,24,148,156,530,p.ink,family);matches(ctx,604,92,p.ink);
    letter(ctx,card.title,548,154,18,118,p.ink,'"PingFang SC",sans-serif');
  }else{
    letter(ctx,headline,29,949,167,465,p.ink,family);
    matches(ctx,605,892,p.ink);letter(ctx,card.title,502,948,28,159,p.ink,'"PingFang SC",sans-serif');
  }
  brokenEdge(ctx,field,card);
  // 预绘套印边角的小片纸纹，动画时避免逐颗重画。
  const edges=document.createElement('canvas');edges.width=w;edges.height=h;
  brokenEdge(edges.getContext('2d')!,[0,0,w,h],card);
  return {canvas,rect:field,paintArt:(target,phase)=>{paintArt(target,phase);target.drawImage(edges,x,y);}};
}
