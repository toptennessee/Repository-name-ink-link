const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function run({pass='',session='',blocked=false,standalone=false}={}){
 const elements=Object.fromEntries(['navStudioLink','navPassLink','savedPassBanner','installAccess','installAccessGuide','nativeInstall'].map(id=>[id,{hidden:false,dataset:{},textContent:'',href:id==='savedPassBanner'?'pass.html':undefined}]));
 const handlers={},state={pass,session};
 const storage={getItem:()=>{if(blocked)throw Error('blocked');return state.pass}};
 const sessions={get length(){if(blocked)throw Error('blocked');return state.session?1:0},key:()=> 'ink-studio-session:https://mock.example',getItem:()=>state.session};
 const window={addEventListener:(name,fn)=>handlers[name]=fn,InkInstall:{guide:()=> 'In Safari, tap Share → Add to Home Screen.'}};
 vm.runInNewContext(fs.readFileSync('site-access.js','utf8'),{window,document:{getElementById:id=>elements[id],addEventListener:()=>{}},localStorage:storage,sessionStorage:sessions,matchMedia:()=>({matches:standalone}),navigator:{}});
 return {elements,handlers,state}
}
test('normal visitor keeps general studio and pass links; no duplicate saved banner',()=>{const {elements:e}=run();assert.equal(e.navStudioLink.textContent,'Artist studio');assert.equal(e.savedPassBanner.hidden,true);assert.equal(e.navPassLink.hidden,false);assert.match(e.installAccessGuide.textContent,/Add to Home Screen/)});
test('saved private pass and existing session change navigation without exporting credentials',()=>{const {elements:e,state,handlers}=run();state.pass='a'.repeat(64);state.session='synthetic';handlers['ink-access-changed']();assert.equal(e.savedPassBanner.hidden,false);assert.equal(e.savedPassBanner.href,'pass.html');assert.equal(e.navPassLink.hidden,true);assert.equal(e.navStudioLink.textContent,'Open my studio');state.pass='';state.session='';handlers.pageshow();assert.equal(e.savedPassBanner.hidden,true);assert.equal(e.navStudioLink.textContent,'Artist studio')});
test('invalid token, restricted storage and standalone all degrade safely',()=>{assert.equal(run({pass:'bad'}).elements.savedPassBanner.hidden,true);assert.equal(run({blocked:true}).elements.navStudioLink.textContent,'Artist studio');assert.equal(run({standalone:true}).elements.installAccess.hidden,true)});
