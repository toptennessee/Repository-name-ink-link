// Private pilot core only. No server, secrets, OAuth registration or deployment.
// The caller MUST verify signature, issuer, session/revocation and resource binding
// using a trusted verifier before supplying claims. A generic authenticated token
// is deliberately rejected: a restricted DB role must be proven before activation.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tools = Object.freeze({
  get_my_profile: {table:'studio_artists', owner:'id', fields:'id,handle,display_name,bio,styles,palette,coverup_policy,minimum_amount,currency,booking_note,published'},
  list_my_flash: {table:'studio_flash', owner:'artist_id', fields:'id,artist_id,title,status,availability_type,suggested_size,style,starting_price,revision'},
  list_my_portfolio: {table:'studio_portfolio', owner:'artist_id', fields:'id,artist_id,caption,kind,position'}
});
const validId = value => typeof value === 'string' && UUID.test(value);
const fail = () => { throw new Error('Ink Link access denied'); };
export function authorizeVerifiedClaims(claims, config, now = Math.floor(Date.now()/1000)) {
  if (!config?.issuer || !config?.resource || !config?.clientId ||
      config.resource === 'authenticated' || !claims ||
      claims.iss !== config.issuer || claims.aud !== config.resource ||
      claims.client_id !== config.clientId || claims.role !== 'inklink_readonly' ||
      claims.scope !== 'inklink:read' || !validId(claims.sub) ||
      !Number.isFinite(claims.exp) || claims.exp <= now ||
      !Number.isFinite(claims.iat) || claims.iat > now ||
      claims.exp <= claims.iat) fail();
  return claims.sub;
}
// An already authenticated, restricted user-scoped Supabase client ONLY.
// Adapter deliberately has no write, RPC, arbitrary table or arbitrary filter API.
export function makeReader(client) {
  return async ({tool, owner, status, after}) => {
    const spec = Object.hasOwn(tools,tool) && tools[tool];
    if (!spec || !validId(owner)) fail();
    let query = client.from(spec.table).select(spec.fields).eq(spec.owner,owner);
    if (status) query = query.eq('status',status);
    if (after) query = query.gt('id',after);
    const {data,error} = await query.order('id',{ascending:true}).limit(tool==='get_my_profile'?1:51);
    if (error || !Array.isArray(data)) fail();
    return data;
  };
}
export async function callReadTool({name,args={},verifiedClaims,config,read,now}) {
  const owner = authorizeVerifiedClaims(verifiedClaims,config,now);
  const spec = Object.hasOwn(tools,name) && tools[name];
  if (!spec || !args || typeof args !== 'object' || Array.isArray(args)) fail();
  const allowed = name==='get_my_profile'?[]:name==='list_my_flash'?['status','cursor']:['cursor'];
  if (Object.keys(args).some(k=>!allowed.includes(k))) fail();
  if (Object.hasOwn(args,'status') && !['available','requested','reserved','archived'].includes(args.status)) fail();
  // Cursor is only an ordering bound; the owner predicate is always independent.
  if (Object.hasOwn(args,'cursor') && !validId(args.cursor)) fail();
  const rows = await read({tool:name,owner,status:args.status,after:args.cursor});
  if (!Array.isArray(rows) || rows.some(r=>!r || r[spec.owner]!==owner || !validId(r.id))) fail();
  const fields = spec.fields.split(',').filter(k=>k!=='artist_id' && (name!=='get_my_profile' || k!=='id'));
  const list = rows.slice(0,50).map(row=>Object.fromEntries(fields.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]])));
  if(name==='get_my_profile') {
    if(rows.length>1) fail();
    return {profile:list[0] ?? null};
  }
  return {items:list,next_cursor:rows.length>50?list.at(-1).id:null};
}
