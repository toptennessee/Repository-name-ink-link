const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function run({pass='',session='',blocked=false,standalone=false}={}){
 const elements=Object.fromEntries(['artistFooterLink','savedPassBanner','installAccess','installAccessGuide','nativeInstall'].map(id=>[id,{hidden:false,dataset:{},textContent:id==='artistFooterLink'?'For artists':'',href:id==='savedPassBanner'?'pass.html':id==='artistFooterLink'?'studio.html':undefined}]));
 const handlers={},state={pass,session};
 const storage={getItem:()=>{if(blocked)throw Error('blocked');return state.pass}};
 const sessions={get length(){if(blocked)throw Error('blocked');return state.session?1:0},key:()=> 'ink-studio-session:https://mock.example',getItem:()=>state.session};
 const window={addEventListener:(name,fn)=>handlers[name]=fn,InkInstall:{guide:()=> 'In Safari, tap Share → Add to Home Screen.'}};
 vm.runInNewContext(fs.readFileSync('site-access.js','utf8'),{window,document:{getElementById:id=>elements[id],addEventListener:()=>{}},localStorage:storage,sessionStorage:sessions,matchMedia:()=>({matches:standalone}),navigator:{}});
 return {elements,handlers,state}
}
test('normal visitor has one quiet artist footer and no wallet pill',()=>{const {elements:e}=run();assert.equal(e.artistFooterLink.textContent,'For artists');assert.equal(e.savedPassBanner.hidden,true);assert.match(e.installAccessGuide.textContent,/Add to Home Screen/)});
test('saved private pass changes wallet only, not artist navigation',()=>{const {elements:e,state,handlers}=run();state.pass='a'.repeat(64);state.session='synthetic';handlers['ink-access-changed']();assert.equal(e.savedPassBanner.hidden,false);assert.equal(e.savedPassBanner.href,'pass.html');assert.equal(e.artistFooterLink.textContent,'For artists');assert.equal(e.artistFooterLink.href,'studio.html');state.pass='';state.session='';handlers.pageshow();assert.equal(e.savedPassBanner.hidden,true);assert.equal(e.artistFooterLink.textContent,'For artists')});
test('invalid token, restricted storage and standalone all degrade safely',()=>{assert.equal(run({pass:'bad'}).elements.savedPassBanner.hidden,true);assert.equal(run({blocked:true}).elements.artistFooterLink.textContent,'For artists');assert.equal(run({standalone:true}).elements.installAccess.hidden,true)});
