import type { Motif } from './art';

export type Layout = 'label' | 'poster' | 'column';
export type Typeface = 'serif' | 'sans' | 'mono';
export type Motion = 'living' | 'register' | 'glow' | 'wipe' | 'still';
export type Plate = Motif | 'cat' | 'abstract' | 'sample' | 'reference' | 'custom';
export interface Palette { name: string; ink: string; paper: string; accent: string }
export interface ReferenceInfo { paletteIndex:number; ratio:number; contrast:number }
export interface Shape { d: string; fill: 'ink'|'paper'|'accent'; gesture?: 'fixed'|'sway'|'rise'|'pulse'|'blink'; anchorX?: number; anchorY?: number }
export interface Card {
  edition?: 2; id: string; theme: string; title: string; caption: string; note: string; seed: number; plate: Plate;
  layout: Layout; font: Typeface; motion: Motion; palette: Palette; shapes: Shape[];
  picture: string; fileName: string; recipient: string; message: string; source: 'local'|'gemini';
}
export const PALETTES: Palette[] = [
  { name:'鸢尾紫',ink:'#231d26',accent:'#865396',paper:'#f5e5c7' },
  { name:'朱砂红',ink:'#211f1b',accent:'#d84d32',paper:'#efddb7' },
  { name:'海松绿',ink:'#172e2a',accent:'#579579',paper:'#f4ebc9' },
  { name:'靛青蓝',ink:'#202c3b',accent:'#4b8caa',paper:'#f5e9ce' },
  { name:'蜂蜡黄',ink:'#362c25',accent:'#e1b540',paper:'#fff0c9' },
];
export const LAYOUTS: Layout[] = ['label','column','poster'];
export const FONTS: Typeface[] = ['serif','sans','mono'];
export const MOTIONS: Motion[] = ['living','register','glow','wipe','still'];
export const LAYOUT_NAMES: Record<Layout,string> = {label:'典藏标签',column:'竖栏字标',poster:'通栏海报'};
export const FONT_NAMES: Record<Typeface,string> = {serif:'书刊宋体',sans:'厚重黑体',mono:'等距字标'};
export const MOTION_NAMES: Record<Motion,string> = {living:'图形动画',register:'错版套印',glow:'纸上浮光',wipe:'滚墨显影',still:'静态印样'};
export const IDEAS = ['夜行猫','逆潮飞鱼','燕子归来','雾中灯塔','山谷来信','花开有时','夜蛾与火柴'];
interface Subject { motif: Motif | 'cat'; match: RegExp; caption: string; palette: number; motion: Motion; note: string }
const SUBJECTS: Subject[] = [
  {motif:'cat',match:/猫|cat|kot/i,caption:'KOT',palette:1,motion:'living',note:'一弯猫尾像擦亮的火柴。眼睛与胡须从黑墨里刻出，眨眼时纸色也跟着收拢。'},
  {motif:'moth',match:/蛾|蝶|火柴|moth|butterfly/i,caption:'ĆMA',palette:0,motion:'glow',note:'用纸色留出翅面的亮纹，让深墨与空白在翅尖相遇。'},
  {motif:'fish',match:/鱼|潮|潜水|fish|tide/i,caption:'RYBA',palette:3,motion:'register',note:'以鱼身的长弧衬托短促的水纹，让视线沿着跃起的轨迹移动。'},
  {motif:'swallow',match:/鸟|燕|春天|迁徙|swallow|bird/i,caption:'JASKÓŁKA',palette:1,motion:'wipe',note:'收紧翼尖，放大两翼之间的空隙，保留飞鸟掠过纸面的速度感。'},
  {motif:'lighthouse',match:/灯塔|港|航|海|lighthouse|port/i,caption:'LATARNIA',palette:3,motion:'glow',note:'把灯塔立在深色块中，用浅色光束拉开海面和天空。'},
  {motif:'mountain',match:/山|谷|峰|高原|mountain|peak/i,caption:'GÓRY',palette:2,motion:'wipe',note:'用层叠的山脊建立远近，把最浅的一层留给远山与天空。'},
  {motif:'flower',match:/花|植|园|树|叶|flower|bloom/i,caption:'KWIAT',palette:4,motion:'glow',note:'以枝梗串起花瓣的实色块，窄小的刻线留白提示花瓣的转折。'},
];
/** 低开销的确定性随机数，用于印样纹理与构图。 */
export function randomFrom(seed: number): ()=>number {
  let state = seed >>> 0;
  return () => { state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296; };
}
/** 将主题映射为稳定色序。 */
function hashTheme(theme:string):number { let result=2166136261;for(const ch of theme) result=Math.imul(result^ch.codePointAt(0)!,16777619);return result>>>0; }
/** 根据主题、参考图和本次印样种子形成完整的制版参数。 */
export function planLocal(theme:string,picture:string,fileName:string,previousLayout?:Layout,reference?:ReferenceInfo):Card {
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];const random=randomFrom(seed);
  const subject=SUBJECTS.find(item=>item.match.test(theme));const layouts=LAYOUTS.filter(item=>item!==previousLayout);
  const title=Array.from(theme.split(/[，。；;！!？?\n]/)[0].trim()||theme).slice(0,18).join('');
  // 横向参考图偏向通栏，短标题可竖排。再次制版优先保留合适的备选。
  const preferred:Layout=reference?(reference.ratio>1.15?'poster':'label'):subject?.motif==='lighthouse'?'column':subject?.motif==='fish'||subject?.motif==='mountain'?'poster':'label';
  const candidates=layouts.filter(option=>option!=='column'||Array.from(title).length<=10);
  const layout=candidates.includes(preferred)&&random()<.72?preferred:candidates[Math.floor(random()*candidates.length)];
  return {edition:2,id:crypto.randomUUID(),theme,title,caption:picture?'ETYKIETA':subject?.caption??'FORMA',
    seed,plate:picture?'reference':subject?.motif??'abstract',layout,font:layout==='column'?'mono':layout==='poster'?'sans':'serif',
    motion:picture?'register':'living',palette:PALETTES[reference?.paletteIndex??subject?.palette??(hashTheme(theme)%PALETTES.length)],shapes:[],
    note:picture?('依参考图的主色选取'+PALETTES[reference?.paletteIndex??0].name+'。'+(reference&&reference.contrast<.38?'拉开原图偏近的明暗，用网点分开轮廓。':'把亮部留给纸面，中间调交给网点，保留原图最清楚的剪影。')):subject?.note??'将主题转成一组相交的几何色块，用尺度、疏密和留白建立抽象构图。',
    picture,fileName,recipient:'',message:'',source:'local'};
}
/** 组成可翻阅的首批印样，每款用独立构图和墨色。 */
export function openingSeries():Card[]{
  const layouts:Layout[]=['label','poster','column','column','poster','label','label'];
  const colors=[1,3,4,0,2,1,0];
  return IDEAS.map((idea,index)=>({
    ...planLocal(idea,'',''),seed:9037+index*137,layout:layouts[index],font:'sans',
    palette:PALETTES[colors[index]],motion:'living',
  }));
}
interface ModelPlan { title: string; caption: string; note: string; layout: Layout; font: Typeface; motion: Motion; palette: number; shapes: Shape[] }
const PLAN_SCHEMA = {type:'OBJECT',properties:{
  title:{type:'STRING'},caption:{type:'STRING'},note:{type:'STRING'},layout:{type:'STRING',enum:LAYOUTS},font:{type:'STRING',enum:FONTS},motion:{type:'STRING',enum:MOTIONS},
  palette:{type:'INTEGER'},shapes:{type:'ARRAY',items:{type:'OBJECT',properties:{d:{type:'STRING'},fill:{type:'STRING',enum:['ink','paper','accent']},gesture:{type:'STRING',enum:['fixed','sway','rise','pulse','blink']},anchorX:{type:'NUMBER'},anchorY:{type:'NUMBER'}},required:['d','fill','gesture','anchorX','anchorY']}}
},required:['title','caption','note','layout','font','motion','palette','shapes']};
/** 从模型的图形路径和制版决策生成新印样；密钥只用于发往 Google 的本次请求。 */
export async function planGemini(theme:string,picture:string,fileName:string,key:string,model:string):Promise<Card> {
  const brief=['依据 1950–1960 年代波兰火花平面设计，为主题做原创 A6 小标签。把主题压缩成一个夸张的图形符号，突出剪影和机智的纸色留白；一至两处大形就能读出故事。若有附件，先观察它的轮廓、留白和色彩，再做新构图。',
    '给出全新可渲染的画面：依绘制顺序提供 5–15 个封闭 SVG path 的 d（只允许 M L H V C S Q T A Z 指令与数值）。坐标画布 1000x1000，边距约60；把主体做大，用曲线刻画特征。',
    '纸面上的版心预铺 accent 色。用 ink, paper, accent 三层形状，留出充分负空间。图中的文字由排版程序完成，只画图形。',
    'title 为简短中文题名（最多8字），caption 为一个简短大写波兰语主题词，note 用不超过65个中文字说清观察和设计取舍。请给出最合适的布局、字体和动效。',
    'layout: label 图下题名、column 左侧字标、poster 顶部通栏。font: serif, sans, mono。motion 优先 living。把主体躯干设为 fixed，选择有意义的独立部位以 sway、rise、pulse 或 blink 循环；anchorX 和 anchorY 为部件支点坐标。其余可选动效 register, glow, wipe, still。',
    'palette 为 0 紫、1 朱红、2 松绿、3 靛蓝或 4 蜂蜡黄。主题：'+theme].join('\n');
  const parts:object[]=[{text:brief}];
  if(picture){const match=/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(picture);if(match)parts.push({inlineData:{mimeType:match[1],data:match[2]}});}
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
    method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},signal:AbortSignal.timeout(100000),
    body:JSON.stringify({contents:[{role:'user',parts}],generationConfig:{responseMimeType:'application/json',responseSchema:PLAN_SCHEMA}})});
  if(!response.ok)throw new Error('Gemini 返回 HTTP '+response.status+'，请检查密钥、模型权限或配额。');
  const data=await response.json() as {candidates?:{finishReason?:string;content?:{parts?:{text?:string;thought?:boolean}[]}}[]};
  const candidate=data.candidates?.[0];if(candidate?.finishReason!=='STOP')throw new Error('Gemini 未返回完整设计，请重新生成。');
  const raw=candidate.content?.parts?.filter(p=>!p.thought).map(p=>p.text??'').join('');if(!raw)throw new Error('Gemini 未返回设计内容。');
  const plan=JSON.parse(raw) as ModelPlan;
  if(!Array.isArray(plan.shapes)||!LAYOUTS.includes(plan.layout)||!FONTS.includes(plan.font)||!MOTIONS.includes(plan.motion)||!Number.isInteger(plan.palette)||!PALETTES[plan.palette]||
    ![plan.title,plan.caption,plan.note].every(v=>typeof v==='string'&&v.trim()))throw new Error('Gemini 返回了不完整的版式，请重新生成。');
  const shapes=plan.shapes.slice(0,32).filter(s=>typeof s?.d==='string'&&s.d.length<=16000&&/^[Mm][MmLlHhVvCcSsQqTtAaZzEe0-9.,+\s-]+$/.test(s.d)&&['ink','paper','accent'].includes(s.fill));
  if(shapes.length<2)throw new Error('Gemini 未给出可绘制的图形，请重新生成。');
  return {...planLocal(theme,picture,fileName),title:Array.from(plan.title).slice(0,18).join(''),caption:plan.caption.slice(0,48),note:plan.note.slice(0,200),
    plate:'custom',shapes,source:'gemini',layout:plan.layout,font:plan.font,motion:plan.motion,palette:PALETTES[plan.palette]};
}
