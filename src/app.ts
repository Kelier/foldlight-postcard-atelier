import {
  openingSeries, planLocal, planGemini, PALETTES, IDEAS, LAYOUT_NAMES, FONT_NAMES, MOTION_NAMES,
  type Layout, type Typeface, type Motion, type Card,
} from './design';
import { renderFront, renderBack, displayFrame, readReference, inspectReference, type Frame } from './render';
import { setTableGrain } from './label';
import { readCards, writeCard, type Saved } from './storage';

/** 按页面中的固定标识取得控件。 */
function el<T extends HTMLElement=HTMLElement>(id:string):T {
  return document.getElementById(id) as T;
}
/** 创建显示用户文字的普通节点。 */
function node<K extends keyof HTMLElementTagNameMap>(tag:K,text:string,cls=''):HTMLElementTagNameMap[K] {
  const element=document.createElement(tag); element.textContent=text; element.className=cls; return element;
}
/** 同步图形按钮、键盘可读名称和短提示。 */
function action(id:string,name:string,glyph:string):void {
  const button=el<HTMLButtonElement>(id);
  button.setAttribute('aria-label',name); button.dataset.tip=name;
  button.querySelector('use')?.setAttribute('href','#i-'+glyph);
}
const deck=openingSeries();
const proof=el<HTMLCanvasElement>('card');
const drawer=el<HTMLDialogElement>('controls');
const settings=el<HTMLDialogElement>('dialog');
const theme=el<HTMLTextAreaElement>('theme');
const layout=el<HTMLSelectElement>('layout'),font=el<HTMLSelectElement>('font'),motion=el<HTMLSelectElement>('motion'),engine=el<HTMLSelectElement>('engine');
const recipient=el<HTMLInputElement>('recipient'),message=el<HTMLTextAreaElement>('message');
const keyInput=el<HTMLInputElement>('key'),modelInput=el<HTMLInputElement>('model');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const miniatures=new WeakMap<Card,Promise<Frame>>();
const overrides=new WeakMap<Card,Preferences>();
interface Preferences {layout:string; font:string; motion:string; palette:number; base:Pick<Card,'layout'|'font'|'motion'|'palette'>}
let index=0,current=deck[0],side:'front'|'back'='front',frontFrame:Frame|undefined,frame:Frame|undefined;
let version=0,neighborsVersion=0,uploadVersion=0,archiveVersion=0,frameRequest=0;
let playbackWanted=!reducedMotion.matches,generating=false,saving=false,readingImage=false;
let slideAnimations:Animation[]=[];
let frameTime=0,startTime=0,lastFrame=0,toastTimer=0;
let paletteChoice=-1,picture='',fileName='',apiKey='',model='gemini-3.6-flash';
let base=baseOf(current),saved:Saved[]=[];
/** 取得自动排版时应采用的原始选项。 */
function baseOf(card:Card):Preferences['base'] {
  return {layout:card.layout,font:card.font,motion:card.motion,palette:card.palette};
}
/** 给交互结果一个短提示，在抽屉里则保留到下一次操作。 */
function status(text='',persistent=false):void {
  window.clearTimeout(toastTimer);
  for(const id of ['status','formStatus']){el(id).hidden=true;el(id).textContent='';}
  if(!text)return;
  const target=el(drawer.open?'formStatus':'status');target.textContent=text;target.hidden=false;
  if(!persistent&&!drawer.open)toastTimer=window.setTimeout(()=>{target.hidden=true;},2600);
}
/** 返回能直接展示的错误信息。 */
function describe(error:unknown):string {return error instanceof Error?error.message:'操作失败，请重试。';}
/** 让收藏数和盖印状态反映实际写入的记录。 */
function syncSaved():void {
  const item=saved.find(entry=>entry.id===current.id);
  const clean=!!item&&JSON.stringify(item.card)===JSON.stringify(current);
  action('save',clean?'已收藏':item?'保存修改':'收藏这张明信片',clean?'check':'bookmark');
  el('save').dataset.saved=String(clean);
  el('count').textContent=String(saved.length);el('count').hidden=!saved.length;
}
/** 只在前台、正面和允许播放的状态下推进动画时钟。 */
function motionAvailable():boolean {return side==='front'&&current.motion!=='still';}
/** 暂停重绘，保存当前相位以便继续。 */
function suspendFrames():void {
  if(frameRequest){cancelAnimationFrame(frameRequest);frameRequest=0;frameTime=performance.now()-startTime;}
}
/** 按每秒 24 帧刷新图层，文字与纸面保持固定。 */
function tick(now:number):void {
  if(!frame)return;
  if(now-lastFrame>=1000/24){
    displayFrame(proof,frame,current,(now-startTime)/1000);lastFrame=now;
  }
  frameRequest=requestAnimationFrame(tick);
}
/** 将自动播放、手动暂停和可见状态合成为一个动画调度。 */
function syncPlayback():void {
  suspendFrames();
  const allowed=motionAvailable();
  const button=el<HTMLButtonElement>('play');
  button.disabled=!allowed;button.setAttribute('aria-pressed',String(allowed&&playbackWanted));
  action('play',playbackWanted&&allowed?'暂停动画':'播放动画',playbackWanted&&allowed?'pause':'play');
  if(!allowed||!frame||!playbackWanted||document.hidden||el('studio').hidden||settings.open||generating)return;
  startTime=performance.now()-frameTime;lastFrame=0;frameRequest=requestAnimationFrame(tick);
}
/** 显示本面并更新屏幕阅读器中的作品名称。 */
function paintSide():void {
  if(!frontFrame)return;
  frame=side==='front'?frontFrame:renderBack(current,1.5);
  displayFrame(proof,frame,current,motionAvailable()?frameTime/1000:undefined);
  proof.setAttribute('role','img');proof.setAttribute('aria-label',current.title+' · '+(side==='front'?current.palette.name+'正面':'寄给'+(current.recipient||'朋友')+'的背面'));
  el('sheet').classList.toggle('landscape',side==='back');
  el('sheet').setAttribute('aria-label',side==='front'?'翻到明信片背面':'翻到明信片正面');
  action('flip',side==='front'?'翻看背面':'翻看正面','flip');
  el('frontControls').hidden=side==='back';el('backControls').hidden=side==='front';
  el('notes').hidden=side==='back';el('drawerTitle').textContent=side==='front'?'调版':'写寄语';
  action('controlsButton',side==='front'?'调版与主题':'写寄语',side==='front'?'sliders':'note');
  el<HTMLButtonElement>('quickGenerate').disabled=side==='back'||generating;
  el('designNote').textContent=current.note+' '+LAYOUT_NAMES[current.layout]+' · '+FONT_NAMES[current.font]+' · '+MOTION_NAMES[current.motion]+'。';
  syncPlayback();
}
/** 只采用最近一次排版请求的结果，旧异步图不会覆盖新选中的图。 */
async function repaint():Promise<void> {
  const revision=++version,card=current;
  try{const next=await renderFront(card,1.55);if(revision!==version)return;frontFrame=next;paintSide();}
  catch(error){if(revision===version)status(describe(error),true);}
}
/** 生成并缓存相邻两张较小的真实印样。 */
function miniature(card:Card):Promise<Frame>{
  let result=miniatures.get(card);
  if(!result){result=renderFront(card,.54);miniatures.set(card,result);}
  return result;
}
/** 左右各展示一张实际可选的印样。 */
async function neighbors():Promise<void>{
  const revision=++neighborsVersion;
  el('sequence').textContent=(index+1)+' / '+deck.length;
  const left=deck[(index+deck.length-1)%deck.length],right=deck[(index+1)%deck.length];
  el('previous').setAttribute('aria-label','上一张，'+left.title);el('next').setAttribute('aria-label','下一张，'+right.title);
  try{
    const [l,r]=await Promise.all([miniature(left),miniature(right)]);
    if(revision!==neighborsVersion)return;
    displayFrame(el<HTMLCanvasElement>('prevPlate'),l,left);displayFrame(el<HTMLCanvasElement>('nextPlate'),r,right);
  }catch(error){if(revision===neighborsVersion)status(describe(error));}
}
/** 进入本轮印制或翻面的短动画。 */
function paperMove(name:'pull'|'turn',direction=1):void{
  const sheet=el('sheet');sheet.classList.remove('pull','turn');
  sheet.style.setProperty('--entry',String(direction*44)+'px');void sheet.offsetWidth;sheet.classList.add(name);
}
/** 将编辑器中的参考图和图片名称同步。 */
function showReference():void{
  const thumb=el<HTMLImageElement>('refThumb');thumb.hidden=!picture;
  if(picture)thumb.src=picture;else thumb.removeAttribute('src');
  el('drop').querySelector('svg')!.style.display=picture?'none':'';
  el('refLabel').textContent=fileName||'添加参考图';el('clearRef').hidden=!picture;
}
/** 为当前印样显示油墨选择，主画面仅显示三枚色块。 */
function swatches():void{
  const group=el('inks');group.replaceChildren();
  for(const [i,p] of PALETTES.entries()){
    const b=node('button','','swatch'+(i===paletteChoice?' selected':''));b.type='button';b.title=p.name;
    b.setAttribute('aria-label',p.name);b.setAttribute('aria-pressed',String(i===paletteChoice));
    const pair=node('span','');pair.style.background='linear-gradient(90deg,'+p.accent+' 60%,'+p.ink+' 60% 81%,'+p.paper+' 81%)';
    b.append(pair);b.onclick=()=>{paletteChoice=i;applyChoices();};group.append(b);
  }
  const auto=node('button','自动','swatch auto'+(paletteChoice<0?' selected':''));auto.setAttribute('aria-pressed',String(paletteChoice<0));auto.onclick=()=>{paletteChoice=-1;applyChoices();};group.append(auto);
  el('paletteName').textContent=current.palette.name;
  el('inkLegend').querySelectorAll('i').forEach((dot,i)=>{dot.style.background=[current.palette.accent,current.palette.ink,current.palette.paper][i];});
  el('inkLegend').setAttribute('aria-label','油墨配色，'+current.palette.name);
}
/** 保留用户选中的覆盖项，切回这一张时可继续调版。 */
function preferences():Preferences{return {layout:layout.value,font:font.value,motion:motion.value,palette:paletteChoice,base};}
/** 合成用户显式指定的版式、字形、配色、动效。 */
function applyChoices():void{
  const chosenLayout=layout.value==='auto'?base.layout:layout.value as Layout;
  const autoFont=layout.value==='auto'?base.font:chosenLayout==='column'?'mono':'sans';
  current={...current,layout:chosenLayout,font:font.value==='auto'?autoFont:font.value as Typeface,
    motion:motion.value==='auto'?base.motion:motion.value as Motion,palette:PALETTES[paletteChoice]??base.palette};
  deck[index]=current;overrides.set(current,preferences());swatches();syncSaved();void repaint();
}
/** 恢复完整印样与该印样的编辑器设置。 */
function activate(at:number,direction=1):void{
  suspendFrames();frontFrame=undefined;frame=undefined;frameTime=0;index=at;current=deck[index];side='front';
  const options=overrides.get(current);base=options?.base??baseOf(current);
  theme.value=current.theme;layout.value=options?.layout??'auto';font.value=options?.font??'auto';motion.value=options?.motion??'auto';paletteChoice=options?.palette??-1;
  picture=current.picture;fileName=current.fileName;uploadVersion++;readingImage=false;
  recipient.value=current.recipient;message.value=current.message;
  showReference();swatches();syncSaved();status();paperMove('pull',direction);syncBusy();void neighbors();void repaint();
}
/** 模拟把相邻的一张抽到手边，原先的主卡随手推到另一侧。 */
function browse(direction:number):void{
  if(generating)return;
  for(const animation of slideAnimations)animation.cancel();
  slideAnimations=[];
  const incoming=el(direction>0?'next':'previous');
  const outgoing=el(direction>0?'previous':'next');
  const spot=el('sheet').parentElement!;
  const from=incoming.getBoundingClientRect(),to=spot.getBoundingClientRect();
  const dx=from.left+from.width/2-to.left-to.width/2;
  const dy=from.top+from.height/2-to.top-to.height/2;
  const scale=incoming.offsetWidth/spot.offsetWidth;
  const animate=!reducedMotion.matches&&side==='front';
  activate((index+deck.length+direction)%deck.length,direction);
  if(!animate)return;
  const sheet=el('sheet');sheet.classList.remove('pull','turn');
  const timing:KeyframeAnimationOptions={duration:465,easing:'cubic-bezier(.22,.72,.26,1)'};
  slideAnimations.push(sheet.animate([
    {transform:'translate('+dx+'px,'+dy+'px) rotate('+(direction>0?11:-12)+'deg) scale('+scale+')',filter:'brightness(.78)'},
    {transform:'rotate(-2.5deg)',filter:'brightness(1)'}
  ],timing));
  slideAnimations.push(outgoing.animate([
    {transform:'translate(-50%,-50%) rotate(-2.5deg) scale('+(1/scale)+')',filter:'brightness(1)'},
    {transform:getComputedStyle(outgoing).transform,filter:'brightness(.76)'}
  ],timing));
}
/** 翻阅卡片，背面自动转为横排书写版。 */
function flip():void{
  if(generating)return;side=side==='front'?'back':'front';paperMove('turn');paintSide();status();
}
/** 统一更新等待中的按钮状态，避免并发制版时切换目标。 */
function syncBusy():void{
  for(const id of ['previous','next','stepPrev','stepNext','flip','tabArchive','controlsButton','sheet'])el<HTMLButtonElement>(id).disabled=generating;
  el<HTMLButtonElement>('save').disabled=generating||saving;
  el<HTMLButtonElement>('quickGenerate').disabled=generating||readingImage||side==='back';
  el<HTMLButtonElement>('generate').disabled=generating||readingImage;
  el('generate').querySelector('span')!.textContent=generating?'印制中…':'印制';
  el('quickGenerate').setAttribute('aria-busy',String(generating));
}
/** 生成独立的新卡，将它插到当前卡右侧，允许翻回上一稿。 */
async function generateCard():Promise<void>{
  if(generating||readingImage)return;
  const idea=theme.value.trim();
  if(!idea){if(!drawer.open)drawer.showModal();status('请写一个主题。');theme.focus();return;}
  if(engine.value==='gemini'&&!apiKey){openSettings();return;}
  const choices=preferences();
  generating=true;syncBusy();syncPlayback();
  for(const field of el('frontControls').querySelectorAll<HTMLInputElement|HTMLButtonElement>('button,input,select,textarea'))field.disabled=true;
  status(engine.value==='gemini'?'Gemini 正在制版…':'');
  try{
    const next=engine.value==='gemini'?await planGemini(idea,picture,fileName,apiKey,model):
      planLocal(idea,picture,fileName,current.layout,picture?await inspectReference(picture):undefined);
    choices.base=baseOf(next);overrides.set(next,choices);
    if(drawer.open)drawer.close();
    deck.splice(index+1,0,next);activate(index+1);applyChoices();paperMove('pull');
  }catch(error){status(describe(error),true);}
  finally{
    generating=false;
    for(const field of el('frontControls').querySelectorAll<HTMLInputElement|HTMLButtonElement>('button,input,select,textarea'))field.disabled=false;
    syncBusy();syncPlayback();
  }
}
/** 在本机写入图片、寄语和可重播的动画参数。 */
async function storeCurrent():Promise<void>{
  if(saving||generating)return;saving=true;syncBusy();
  const snapshot=structuredClone(current);
  try{
    const thumb=await miniature(snapshot);
    await writeCard({id:snapshot.id,card:snapshot,thumb:thumb.canvas.toDataURL('image/webp',.87),savedAt:Date.now()});
    saved=await readCards();syncSaved();status('已收入收藏册');
  }catch(error){status('保存失败。'+describe(error),true);}
  finally{saving=false;syncBusy();}
}
/** 回到可播放的印样桌面。 */
function showStudio():void {el('archive').hidden=true;el('studio').hidden=false;archiveVersion++;syncPlayback();}
/** 从收藏读取真实作品，按最后保存时间排列。 */
async function showArchive():Promise<void>{
  if(generating)return;
  el('archive').hidden=false;el('studio').hidden=true;syncPlayback();status();
  const shelf=el('shelf'),revision=++archiveVersion;shelf.replaceChildren();
  try{
    const items=await readCards();if(revision!==archiveVersion)return;
    saved=items;syncSaved();el('archiveInfo').textContent=items.length+' 张 · 此浏览器';
    if(!items.length){const box=node('div','','empty');box.append(node('h2','尚无收藏'),node('p','点印样下方的书签，留住喜欢的那一张。'));
      const b=node('button','回到印样','plainbtn');b.onclick=showStudio;box.append(b);shelf.append(box);}
    for(const item of items){const b=node('button','','savedCard'),im=new Image();im.src=item.thumb;im.alt='';b.append(im,node('b',item.card.title));
      b.onclick=()=>{let at=deck.findIndex(c=>c.id===item.id);if(at<0)at=deck.length;deck[at]=structuredClone(item.card);showStudio();activate(at);};shelf.append(b);}
  }catch(error){if(revision===archiveVersion)el('archiveInfo').textContent=describe(error);}
}
/** 读取参考图，切换印样或替换文件时取消过期结果。 */
async function chooseFile(file:File):Promise<void>{
  const revision=++uploadVersion;readingImage=true;syncBusy();
  try{const value=await readReference(file);if(revision!==uploadVersion)return;picture=value;fileName=file.name;showReference();status('参考图已就绪');}
  catch(error){if(revision===uploadVersion)status(describe(error),true);}
  finally{if(revision===uploadVersion){readingImage=false;syncBusy();}}
}
/** 保存 A6 比例的静态图版。 */
async function exportImage():Promise<void>{
  try{const card=structuredClone(current),back=side==='back';const frame=back?renderBack(card,1240/700):await renderFront(card,1240/700);
    const blob=await new Promise<Blob|null>(resolve=>frame.canvas.toBlob(resolve,'image/png'));
    if(!blob)throw new Error('无法创建图片。');
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=card.title.replace(/[\\/:*?"<>|]/g,'')+'-'+(back?'背面':'正面')+'.png';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);status('已导出 PNG');
  }catch(error){status(describe(error),true);}
}
/** 在本次会话内配置模型与密钥。 */
function openSettings():void{
  keyInput.setCustomValidity('');keyInput.value=apiKey;modelInput.value=model;settings.showModal();syncPlayback();
}
/** 切换播放意愿，保留时钟的当前位置。 */
function togglePlay():void{if(!motionAvailable())return;playbackWanted=!playbackWanted;syncPlayback();}

el('previous').onclick=el('stepPrev').onclick=()=>browse(-1);
el('next').onclick=el('stepNext').onclick=()=>browse(1);
el('flip').onclick=el('sheet').onclick=flip;
el('play').onclick=togglePlay;
el('save').onclick=()=>void storeCurrent();el('download').onclick=()=>void exportImage();
el('quickGenerate').onclick=el('generate').onclick=()=>void generateCard();
el('controlsButton').onclick=()=>{status();drawer.showModal();};
el('closeControls').onclick=()=>drawer.close();
el('tabArchive').onclick=()=>void showArchive();el('returnStudio').onclick=el('tabStudio').onclick=showStudio;
layout.onchange=font.onchange=motion.onchange=applyChoices;
el('idea').onclick=()=>{theme.value=IDEAS[(IDEAS.indexOf(theme.value.trim())+1)%IDEAS.length];};
el<HTMLInputElement>('refFile').onchange=e=>{const input=e.target as HTMLInputElement;if(input.files?.[0])void chooseFile(input.files[0]);input.value='';};
el('clearRef').onclick=()=>{uploadVersion++;readingImage=false;picture='';fileName='';showReference();syncBusy();};
for(const event of ['dragenter','dragover'])el('drop').addEventListener(event,e=>{e.preventDefault();el('drop').classList.add('drag');});
el('drop').addEventListener('dragleave',()=>el('drop').classList.remove('drag'));
el('drop').addEventListener('drop',e=>{e.preventDefault();el('drop').classList.remove('drag');if(e.dataTransfer?.files[0]&&!generating)void chooseFile(e.dataTransfer.files[0]);});
for(const field of [message,recipient])field.oninput=()=>{
  const opts=preferences();current={...current,message:message.value,recipient:recipient.value};deck[index]=current;overrides.set(current,opts);paintSide();syncSaved();
};
el('settings').onclick=openSettings;el('closeDialog').onclick=()=>settings.close();
settings.onclose=()=>{keyInput.value='';if(!apiKey)engine.value='local';syncPlayback();};
el('disconnect').onclick=()=>{apiKey='';engine.value='local';el('settings').classList.remove('configured');settings.close();};
keyInput.oninput=()=>keyInput.setCustomValidity('');
el<HTMLFormElement>('keyForm').onsubmit=e=>{
  e.preventDefault();const key=keyInput.value.trim();if(!key){keyInput.setCustomValidity('请输入 API 密钥。');keyInput.reportValidity();return;}
  apiKey=key;model=modelInput.value.trim();engine.value='gemini';el('settings').classList.add('configured');settings.close();status('已选用 Gemini');
};
engine.onchange=()=>{if(engine.value==='gemini'&&!apiKey)openSettings();};
for(const panel of [drawer,settings])panel.addEventListener('click',event=>{
  if(event.target!==panel)return;const r=panel.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)panel.close();
});
document.addEventListener('visibilitychange',syncPlayback);
reducedMotion.addEventListener('change',()=>{playbackWanted=!reducedMotion.matches;syncPlayback();});
document.addEventListener('keydown',event=>{
  if(settings.open||drawer.open||el('studio').hidden||generating||event.repeat||event.metaKey||event.ctrlKey||event.altKey)return;
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();browse(event.key==='ArrowLeft'?-1:1);}
  if(event.code==='Space'&&(event.target===document.body||event.target===proof)){event.preventDefault();togglePlay();}
});
let touchStartX=0,touchStartY=0,suppressClick=false;
el('mount').addEventListener('touchstart',e=>{touchStartX=e.touches[0].clientX;touchStartY=e.touches[0].clientY;suppressClick=false;},{passive:true});
el('mount').addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-touchStartX,dy=e.changedTouches[0].clientY-touchStartY;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.6){suppressClick=true;browse(dx<0?1:-1);}
},{passive:true});
el('mount').addEventListener('click',e=>{if(suppressClick){e.stopPropagation();e.preventDefault();suppressClick=false;}},true);
/** 等待内嵌字模就绪，再把图版一次套准。 */
async function initialize():Promise<void>{
  setTableGrain();await document.fonts.load('900 70px "Press Block"');activate(0);
  try{saved=await readCards();syncSaved();}catch{status('此浏览器暂时无法读取收藏。');}
}
void initialize();
