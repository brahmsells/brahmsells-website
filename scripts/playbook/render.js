const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});const p=await b.newPage();
await p.goto('file://'+__dirname+'/playbook.html');await p.waitForTimeout(800);
const over=await p.$$eval('.page',ps=>ps.map((x,i)=>{const bd=x.querySelector('.body')||x;return [i+1,bd.scrollHeight>x.clientHeight-80? 'OVER '+bd.getBoundingClientRect().height:'ok']}).filter(r=>r[1]!=='ok'));
// measure body bottom vs footer
const m=await p.$$eval('.page',ps=>ps.map((x,i)=>{const f=x.querySelector('.foot');const bd=x.querySelector('.body');if(!f||!bd)return null;return [i+1,Math.round(f.getBoundingClientRect().top-bd.getBoundingClientRect().bottom)]}).filter(Boolean));
console.log('gap to footer (px, negative=overlap):',JSON.stringify(m));
await p.pdf({path:'Home-Buying-Playbook.pdf',format:'Letter',printBackground:true,preferCSSPageSize:true});
await b.close();})();
