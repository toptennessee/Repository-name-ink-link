(function(root){
'use strict';
const slugOk=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9._-]{1,39}$/.test(v)&&!v.includes('..');
const str=(v,max,required=false)=>{
 if(typeof v!=='string'||v.length>max||/[\u0000-\u001f\u007f]/.test(v)||required&&!v.trim())throw Error('Invalid artist configuration text.');
 return v.trim();
};
function validate(raw,slug){
 if(!slugOk(slug)||!raw||raw.version!==1||raw.handle!==slug)throw Error('Artist configuration identity mismatch.');
 const keys=['version','handle','displayName','bio','portfolio','priceGuide','logo'];
 if(Object.keys(raw).some(k=>!keys.includes(k)))throw Error('Unknown artist configuration field.');
 const asset=v=>{
  const p=str(v,160,true);
  // Only public files in this artist's own directory; no cross-origin tracking, traversal or active content.
  if(!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:jpg|jpeg|png|webp)$/i.test(p)||p.includes('..'))throw Error('Invalid public artwork filename.');
  return 'artists/'+slug+'/'+p;
 };
 if(!Array.isArray(raw.portfolio)||raw.portfolio.length>48||!Array.isArray(raw.priceGuide)||raw.priceGuide.length>12)throw Error('Invalid artist configuration collection.');
 return {handle:slug,displayName:str(raw.displayName,80,true),bio:str(raw.bio,1000),logo:raw.logo?asset(raw.logo):null,
  portfolio:raw.portfolio.map(item=>{
   if(!item||!['healed','fresh','practice','design'].includes(item.type))throw Error('Invalid portfolio classification.');
   return {src:asset(item.image),title:str(item.title,120,true),type:item.type};
  }),
  priceGuide:raw.priceGuide.map(item=>({label:str(item.label,80,true),detail:str(item.detail,140,true)}))};
}
async function load(slug,fetcher=root.fetch.bind(root)){
 if(!slugOk(slug))throw Error('Invalid artist handle.');
 const response=await fetcher('artists/'+slug+'/artist.json',{cache:'no-store',signal:AbortSignal.timeout(5000)});
 if(response.status===404)return null;
 if(!response.ok)throw Error('Artist configuration unavailable.');
 const body=await response.text();
 if(body.length>64000)throw Error('Artist configuration too large.');
 return validate(JSON.parse(body),slug);
}
function decorate(config,profile,container,doc=root.document){
 const el=(tag,t,cls)=>{const node=doc.createElement(tag);if(t!==undefined)node.textContent=t;if(cls)node.className=cls;return node};
 if(config.logo){const img=el('img',undefined,'hub-logo');img.src=config.logo;img.alt='';profile.prepend(img)}
 if(config.portfolio.length){
  const section=el('section',undefined,'hub-section'),grid=el('div',undefined,'hub-gallery');
  section.append(el('h2','Portfolio'),grid);
  for(const work of config.portfolio){const figure=el('figure'),image=el('img'),caption=el('figcaption',work.title+' · '+({healed:'Healed',fresh:'Fresh',practice:'Practice skin',design:'Design'}[work.type]));image.src=work.src;image.alt=work.title;image.loading='lazy';figure.append(image,caption);grid.append(figure)}
  container.append(section);
 }
 if(config.priceGuide.length){
  const section=el('section',undefined,'hub-section');section.append(el('h2','Pricing guide'),el('p','Estimates only. Final pricing is discussed with the artist.','hint'));
  const dl=el('dl',undefined,'hub-prices');for(const item of config.priceGuide)dl.append(el('dt',item.label),el('dd',item.detail));section.append(dl);container.append(section);
 }
}
root.InkArtistHub={validate,load,decorate,slugOk};
if(typeof module!=='undefined')module.exports=root.InkArtistHub;
})(typeof window!=='undefined'?window:globalThis);
