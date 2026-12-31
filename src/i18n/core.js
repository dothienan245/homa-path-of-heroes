const{useState,useEffect,useCallback,useRef,useMemo,useLayoutEffect}=React;
// ===================== v1.0.3: LANGUAGE (EN / VI) =====================
// The game is written in English. In Vietnamese mode a translation layer rewrites every text node,
// title, placeholder and aria-label on screen: exact phrases (I18N_VI), number templates ("Stage #")
// and sentence patterns (I18N_VI_PAT, mostly battle-log lines). Switching back restores the originals.
// Glossary rule (Q4): full names in Vietnamese; stat abbreviations stay English (ATK, DEF, HP, SPD, CRT, CDM, EFF, RES).
const LANGS=[{k:"en",l:"English"},{k:"vi",l:"Tiếng Việt"}];
let _lang=(()=>{try{return localStorage.getItem("homa_lang")}catch(e){return null}})();
const I18N_VI={};const I18N_VI_NUM={};const I18N_VI_PAT=[];
const _trCache=new Map();
const _hasLetters=/[A-Za-z]/;
const _num=/[+-]?\d+(?:[.,]\d+)?/g;
function trExact(core){
  if(I18N_VI[core]!==undefined)return I18N_VI[core];
  const nums=core.match(_num);
  if(nums){const key=core.replace(_num,"#");const tpl=I18N_VI_NUM[key];
    if(tpl!==undefined){let i=0;return tpl.replace(/#/g,()=>nums[i++]??"")}}
  return null;
}
// translate one phrase (no surrounding whitespace)
function T(core){
  if(!core||!_hasLetters.test(core))return core;
  let r=trExact(core);if(r!==null)return r;
  for(const[re,fn]of I18N_VI_PAT){const m=core.match(re);if(m){const out=typeof fn==="function"?fn(m):fn;if(out!=null)return out}}
  // compound text: translate each part around common separators
  for(const sep of[" · "," — "," | ",": ",", "," / "," → "," - "]){
    if(core.includes(sep)){const parts=core.split(sep);const tp=parts.map(x=>{const y=x.trim();return y?x.replace(y,T(y)):x});
      if(tp.some((x,i)=>x!==parts[i]))return tp.join(sep)}}
  // leading emoji / symbols, trailing punctuation
  const m=core.match(/^([^A-Za-z]*?)([A-Za-z].*?)([^A-Za-z]*)$/s);
  if(m&&(m[1]||m[3])){const inner=trExact(m[2]);if(inner!==null)return m[1]+inner+m[3];
    for(const[re,fn]of I18N_VI_PAT){const mm=m[2].match(re);if(mm){const o=fn(mm);if(o!=null)return m[1]+o+m[3]}}}
  // last resort: short descriptions word by word (glossary phrases), "3t" → "3 lượt"
  return trPhrases(core);
}
let _phraseRe=null;
function trPhrases(core){
  if(typeof I18N_VI_PHRASE==="undefined")return core;
  if(!_phraseRe){const keys=Object.keys(I18N_VI_PHRASE).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\/]/g,"\\$&"));
    _phraseRe=new RegExp("(?<![A-Za-z0-9])("+keys.join("|")+")(?![A-Za-z0-9])","g")}
  let out=core.replace(/\b([A-Z][a-z]+)·([A-Z][a-z]+)\b/g,(w,x,y)=>{const a=trExact(x),b=trExact(y);return a&&b?a+"·"+b:w})
    .replace(/\b([A-Z][a-z]+) Mastery\b/g,(w,x)=>{const a=trExact(x);return a?a+" Đại Thành":w});
  out=out.replace(_phraseRe,k=>I18N_VI_PHRASE[k]);
  out=out.replace(/(\d+)t\b/g,"$1 lượt");
  return out;
}
// v1.1.3c: some tables write icons as emoji (⚔ + U+FE0F) while the game text has the bare icon, so many battle-log lines never matched.
// The first call gives every such entry a twin without that invisible mark, and the text is compared without it too.
let _iconNorm=false;const _VS=/\uFE0F/g;
function _normIcons(){_iconNorm=true;for(const o of[I18N_VI,I18N_VI_NUM])for(const k of Object.keys(o))if(k.includes("\uFE0F")){const n=k.replace(_VS,"");if(o[n]===undefined)o[n]=o[k].replace(_VS,"")}
  I18N_VI_PAT.forEach((r,i)=>{if(r[0].source.includes("\uFE0F"))I18N_VI_PAT[i]=[new RegExp(r[0].source.replace(_VS,""),r[0].flags),r[1]]})}
function trText(str){
  if(_lang!=="vi"||!str||!_hasLetters.test(str))return str;
  if(!_iconNorm)_normIcons();
  const c=_trCache.get(str);if(c!==undefined)return c;
  const lead=str.match(/^\s*/)[0],trail=str.match(/\s*$/)[0];
  const core=str.slice(lead.length,str.length-trail.length).replace(_VS,"");
  const out=lead+T(core).replace(_VS,"")+trail;
  if(_trCache.size>20000)_trCache.clear();
  _trCache.set(str,out);return out;
}
const _origText=new WeakMap();const _origAttr=new WeakMap();
const _TR_ATTRS=["title","placeholder","aria-label"];
// số từ bốn chữ số trở lên được ngăn hàng nghìn bằng dấu phẩy ở mọi ngôn ngữ (Ân yêu cầu 31/12), nên dấu thập phân ở mọi ngôn ngữ là dấu chấm.
// Làm ở lớp chữ trên màn hình, không ở từng chỗ viết số. Không đụng tới ngày tháng, năm, mã nhân vật (#), số phiên bản và phân số có gạch chéo của ngày
const _GRP=/(?<![\w.,#/:\-]|© |năm |tháng \d{1,2} )(\d{4,})(?!\d|[:\w]|\/\d{1,2}\b|-\d)|(?<=~|[−-])(?<![\d]-)(\d{4,})(?!\d|[:\w]|-\d)/g;
const _comma=n=>n.replace(/\B(?=(\d{3})+(?!\d))/g,",");
function grp(v){if(_lang==="vi"&&v.includes(","))v=v.replace(/(\d),(\d{1,2})(?!\d)/g,"$1.$2");return/\d{4}/.test(v)?v.replace(_GRP,m=>_comma(m)):v}
const _raw=n=>{const p=n.parentElement;return!p||p.closest("script,style,textarea,input,[data-digits]")},_noTr=n=>n.parentElement.closest("[data-notr]");
function _trTextNode(n){
  if(_raw(n))return;
  const v=n.nodeValue;const rec=_origText.get(n);
  if(rec&&rec.vi===v)return;                     // already translated by us
  const vi=grp(_noTr(n)?v:trText(v));
  if(vi!==v){_origText.set(n,{en:v,vi});n.nodeValue=vi}
}
function _trAttrs(el){
  for(const a of _TR_ATTRS){if(!el.hasAttribute||!el.hasAttribute(a))continue;
    const v=el.getAttribute(a);let rec=_origAttr.get(el);if(!rec){rec={};_origAttr.set(el,rec)}
    if(rec[a]&&rec[a].vi===v)continue;
    const vi=grp(trText(v));if(vi!==v){rec[a]={en:v,vi};el.setAttribute(a,vi)}}
}
function _trTree(root){
  if(root.nodeType===3){_trTextNode(root);return}
  if(root.nodeType!==1)return;
  if(root.closest&&root.closest("script,style"))return;
  if(!root.closest("[data-notr]"))_trAttrs(root);
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
  let n;while((n=w.nextNode())){if(n.nodeType===3)_trTextNode(n);else _trAttrs(n)}
}
let _trObs=null;
function startTranslator(){
  if(_trObs)return;
  _trTree(document.body);
  _trObs=new MutationObserver(muts=>{
    for(const m of muts){
      if(m.type==="characterData")_trTextNode(m.target);
      else if(m.type==="attributes")_trAttrs(m.target);
      else m.addedNodes.forEach(_trTree)}});
  _trObs.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:_TR_ATTRS});
}
function stopTranslator(){
  if(_trObs){_trObs.disconnect();_trObs=null}
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n;
  while((n=w.nextNode())){
    if(n.nodeType===3){const r=_origText.get(n);if(r&&n.nodeValue===r.vi)n.nodeValue=r.en;_origText.delete(n)}
    else{const r=_origAttr.get(n);if(r){for(const a in r)if(n.getAttribute(a)===r[a].vi)n.setAttribute(a,r[a].en);_origAttr.delete(n)}}}
}
function applyLang(l){
  _lang=l;try{localStorage.setItem("homa_lang",l)}catch(e){}
  document.documentElement.lang=l==="vi"?"vi":"en";
  document.title=l==="vi"?"Con đường Anh Hùng":"Path of Heroes";
  stopTranslator();startTranslator();   // tiếng Anh cũng cần lớp này để ngăn hàng nghìn
}
