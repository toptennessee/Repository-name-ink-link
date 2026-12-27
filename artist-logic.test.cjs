const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const src=fs.readFileSync(__dirname+'/index.html','utf8')
const ctx=vm.createContext({URL,URLSearchParams,Intl,console})
vm.runInContext("function money(n,c){return new Intl.NumberFormat('en-US',{style:'currency',currency:c}).format(n)}; function validBudget(p){return p?.hasBudget&&p.budget>0}",ctx)
vm.runInContext(src.slice(src.indexOf('const ARTIST_PARAMS='),src.indexOf('// End pure artist profile functions.')),ctx)
const parse=q=>ctx.parseArtistProfile(q),base='https://example.test/ink/?v=old#idea'
assert.equal(parse('?v=old').profile,null)
assert.equal(parse('?v=old').error,false)
const profile=parse('?artist_v=1&artist=Studio+%26+Co&styles=fine_line,realism&palette=black_gray&coverups=no&min=150.50&min_currency=USD&note=February+only').profile
assert.equal(profile.name,'Studio & Co')
assert.equal(profile.minimum,150.5)
const link=ctx.artistLinkFor(profile,base)
assert(!link.includes('v=old')&&!link.includes('#'))
assert.deepEqual(parse(new URL(link).search).profile,profile)
assert.deepEqual(parse('?artist=Studio&styles=realism,fine_line&min=150.50&palette=black_gray&coverups=no&note=February+only').profile.styles,profile.styles)
for(const q of ['?artist_v=2&artist=A','?styles=all','?artist=A&artist=B','?artist=A&styles=constructor','?artist=A&palette=bogus','?artist=A&coverups=bogus','?artist=A&min=NaN','?artist=A&min=-1','?artist=A&min=2.001','?artist=A&min=1e5','?artist=A&min_currency=XYZ','?artist=A%0AInjected','?artist=A&note='+('x'.repeat(241))])assert.equal(parse(q).error,true,q)
const req={styleCategory:'lettering',colorMode:'full_color',coverUp:'review',currency:'USD',pricing:{hasBudget:true,budget:100,hard:true,basis:'project',issues:[]}}
const original=JSON.stringify(req)
let rows=ctx.assessArtistCompatibility(profile,req)
assert.equal(JSON.stringify(req),original)
assert.equal(rows.length,4);assert(rows.every(r=>r.state==='mismatch'))
assert.match(rows.find(r=>r.id==='budget').message,/maximum/)
assert.match(rows.find(r=>r.id==='palette').message,/Full color/)
const context={profile,rows:rows.map(r=>({...r,resolution:r.id==='palette'?'adapt':'keep'}))}
const exported=ctx.artistCompatibilityLines(context).join('\n')
assert.match(exported,/Full color/);assert.match(exported,/Open to adapting/);assert.match(exported,/Keep my original/)
assert.match(exported,/not verified/);assert.match(exported,/not a project quote/)
let unknown={...req,styleCategory:'unknown',colorMode:'unknown',coverUp:'unknown',pricing:{hasBudget:false,budget:null}}
assert(ctx.assessArtistCompatibility(profile,unknown).every(r=>r.state==='review'))
const differentCurrency=ctx.assessArtistCompatibility(profile,{...req,currency:'CAD'}).find(r=>r.id==='budget')
assert.equal(differentCurrency.state,'review');assert.match(differentCurrency.message,/No conversion/)
let matching={...req,styleCategory:'fine_line',colorMode:'black_gray',coverUp:'none',pricing:{...req.pricing,budget:150.5,basis:'session'}}
assert(ctx.assessArtistCompatibility(profile,matching).every(r=>r.state==='match'))
assert.match(ctx.assessArtistCompatibility(profile,matching).find(r=>r.id==='budget').message,/full price still needs/)
assert.equal(ctx.assessArtistCompatibility({...profile,coverups:'yes'},req).find(r=>r.id==='cover').state,'review')
assert.equal(ctx.assessArtistCompatibility({...profile,coverups:'case'},req).find(r=>r.id==='cover').state,'review')
assert.notEqual(ctx.assessArtistCompatibility(profile,{...req,pricing:{...req.pricing,basis:'session'}}).find(r=>r.id==='budget').key,rows.find(r=>r.id==='budget').key)
assert.equal(ctx.assessArtistCompatibility(null,req).length,0)
console.log('Artist profile logic passed: canonical URL, malformed rules, independent style/palette, unknowns, per-appointment/currency comparison, original intent and explicit resolution.')


// Reported literal link and URL round trips, including optional prep without changing the draft profile.
const literal='?artist_v=1&artist=top.tennessee&palette=black_gray&coverups=case'
const dotted=parse(literal);assert(!dotted.error);assert.equal(dotted.profile.name,'top.tennessee');assert.equal(dotted.profile.palette,'black_gray');assert.equal(dotted.profile.coverups,'case')
assert.equal(new URL(ctx.artistLinkFor(dotted.profile,base)).search,literal)
const prepUrl='https://example.com/aftercare?lang=en&source=ink#healing'
for(const prep of [prepUrl,'Aftercare: ask the studio for written instructions.']){
 const parsed=parse(new URL(ctx.artistLinkFor({...dotted.profile,prep},base)).search)
 assert(!parsed.error&&!parsed.prepError);assert.equal(parsed.prep.value,prep);assert.deepEqual(parsed.profile,dotted.profile)
}
for(const prep of ['javascript:alert(1)','http://example.com','https://user:pass@example.com/','data:text/html,hello']){
 assert.throws(()=>ctx.artistLinkFor({...dotted.profile,prep},base))
 const parsed=parse(literal+'&prep='+encodeURIComponent(prep))
 assert.equal(parsed.error,false);assert.equal(parsed.prepError,true);assert.deepEqual(parsed.profile,dotted.profile)
}
assert(parse(literal+'&prep=one&prep=two').prepError)
vm.runInContext('Object.hasOwn=undefined',ctx);assert.equal(parse(literal).error,false)
console.log('Dotted handle, exact link, prep URL/note, unsafe prep isolation and legacy browser parser passed.')
