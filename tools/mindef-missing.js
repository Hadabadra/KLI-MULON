// #108: כמה מילים עוד בלי פירוש (ערכי בסיס של Hspell, כותרות ויקימילון, מונחי אקדמיה), לפי אותם כללים של MDF ב-js/app.js.
// שימוש: node tools/mindef-missing.js  → כותב /tmp/mindef-{base,wikt,academy}.txt
const vm=require('vm'),fs=require('fs');const w={};const ctx={window:w};vm.createContext(ctx);
for(const f of ['dict','wikt','wikdef','academy','mindef','loazdef','hspell','hspell-1','hspell-2','hspell-3','hspell-4','hspell-5','hspell-6']) vm.runInContext(fs.readFileSync('data/'+f+'.js','utf8'),ctx);
const D=w.KK_DICT,WD=w.KK_WIKDEF||{},MD=w.KK_MINDEF||{},LD=w.KK_LOAZDEF||{};
const fin={'כ':'ך','מ':'ם','נ':'ן','פ':'ף','צ':'ץ'};const refinal=s=>s.replace(/[כמנפצ]$/,c=>fin[c]);
const real=k=>{const e=D[k];return !!(e&&e.s&&e.s.some(x=>x[1]&&x[1].length<200&&!/^(ניתוחים אפשריים|מילה שאינה|מונח מרשימת)/.test(x[1])));};
const one=k=>real(k)||WD[k]||WD[refinal(k)]||LD[k]||MD[k]||MD[refinal(k)];
const has=k=>{ if(one(k))return true;
  if(k.length>3) for(const v of [k[0]+k.slice(1,-1).replace(/[יו]/g,'')+k.slice(-1),k[0]+k.slice(1,-1).replace(/י/g,'')+k.slice(-1),k[0]+k.slice(1,-1).replace(/ו/g,'')+k.slice(-1)]) if(v!==k&&one(v))return true;
  const pass=[]; if(/^הו.{3,4}$/.test(k)){const r=k.slice(2);pass.push('ה'+r.slice(0,-1)+'י'+r.slice(-1),'ה'+r);} if(/^.ו.{2,3}$/.test(k)&&k.length>=4)pass.push(k[0]+'י'+k.slice(2),k[0]+k.slice(2));
  if(pass.some(v=>v!==k&&one(v)))return true;
  if(derive(k).map(refinal).some(v=>v!==k&&(one(v))))return true;
  const fam=k.match(/^ה(.{2,})(יים|אים)$/); if(fam&&[fam[1],fam[1]+'ה',fam[1]+'י',fam[1]+'ית'].some(v=>one(refinal(v))))return true;
  for(const p of ['וה','שה','מה','בה','לה','ה','ב','ו','ל','כ','מ','ש']) if(k.length>p.length+2&&k.startsWith(p)&&one(refinal(k.slice(p.length))))return true;
  return false;};
const derive=k=>{const o=[];let m;
  if((m=k.match(/^ה(.)(.)(.)ה$/)))o.push('ה'+m[1]+m[2]+'י'+m[3]);
  if((m=k.match(/^ה(.)(.)ה$/)))o.push('ה'+m[1]+'י'+m[2]);
  if((m=k.match(/^(.)(.)י(.)ה$/)))o.push(m[1]+m[2]+m[3]);
  if((m=k.match(/^הת(.+)ות$/)))o.push('הת'+m[1]);
  if((m=k.match(/^הי(.{3,4})ות$/)))o.push('נ'+m[1]);
  if((m=k.match(/^ה(ש|ס|צ|ז|ט)(ת|ט|ד)(.+)ות$/)))o.push('ה'+m[1]+m[2]+m[3]);
  if(k.length>4&&k.endsWith('ות'))o.push(k.slice(0,-2));
  if(k.length>3&&k.endsWith('ה')){o.push(k.slice(0,-1));}
  if(k.length>3&&/[^י]י$/.test(k))o.push(k.slice(0,-1));
  if(k.length>4&&k.endsWith('ים')){o.push(k.slice(0,-2));o.push(k.slice(0,-2)+'י');}
  if(k.length>3&&/[^י]ת$/.test(k))o.push(k.slice(0,-1));
  if(k.length>3&&k.endsWith('ית'))o.push(k.slice(0,-2));
  return o;};
const bases=new Map();
for(const chunk of w.KK_HS.p) for(const rec of String(chunk).split('|')){const t=rec.split('\t')[1];if(!t)continue;for(const b of t.split(',')){const n=b.split(':')[0];if(n&&n!=='שונות')bases.set(n,(bases.get(n)||0)+1);}}
const base=[...bases.keys()].filter(k=>!has(k)).sort((a,b)=>bases.get(b)-bases.get(a));
const wk=(w.KK_WIKT||'').split('|').filter(k=>k&&!has(k));
const ac=Object.keys(w.KK_ACADEMY||{}).filter(k=>!has(k));
console.log('hs-bases',bases.size,'base-missing',base.length,'wikt-missing',wk.length,'academy-missing',ac.length);
console.log(base.slice(0,40).join(' '));console.log(wk.slice(0,40).join(' '));console.log(ac.slice(0,40).join(' '));
fs.writeFileSync('/tmp/mindef-base.txt',base.join('\n'));fs.writeFileSync('/tmp/mindef-wikt.txt',wk.join('\n'));fs.writeFileSync('/tmp/mindef-academy.txt',ac.join('\n'));
