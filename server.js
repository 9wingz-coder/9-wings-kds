const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000, DATA=path.resolve(process.env.DATA_FILE||path.join(__dirname,'data.json'));
const SECRET=process.env.SESSION_SECRET||'dev-change-me', ENC=process.env.ENCRYPTION_KEY||'dev-change-me-encryption-key-123456';
function hash(p,s=crypto.randomBytes(16).toString('hex')){return s+':'+crypto.scryptSync(p,s,32).toString('hex')}
function verify(p,h){if(!h)return false;const[s,x]=h.split(':');return crypto.timingSafeEqual(Buffer.from(x,'hex'),crypto.scryptSync(p,s,32))}
let db;
function seed(){return{stores:{
 dolton:{id:'dolton',name:'9 Wings Dolton',passwordHash:hash(process.env.DOLTON_PASSWORD||'dolton123'),pinHash:hash(process.env.DOLTON_PIN||'1234'),merchantId:'6JTF5YK07MMA1',cloverTokenEnc:'',lastSync:null,lastError:''},
 posen:{id:'posen',name:'9 Wings Posen',passwordHash:hash(process.env.POSEN_PASSWORD||'posen123'),pinHash:hash(process.env.POSEN_PIN||'1234'),merchantId:'',cloverTokenEnc:'',lastSync:null,lastError:''}
},orders:[],nextId:1}}
function load(){try{db=JSON.parse(fs.readFileSync(DATA))}catch{db=seed();save()}}
function save(){const t=DATA+'.tmp';fs.writeFileSync(t,JSON.stringify(db,null,2));fs.renameSync(t,DATA)}
load();
function encKey(){return crypto.createHash('sha256').update(ENC).digest()}
function encrypt(text){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',encKey(),iv);const e=Buffer.concat([c.update(text,'utf8'),c.final()]);return[iv.toString('base64'),c.getAuthTag().toString('base64'),e.toString('base64')].join('.')}
function decrypt(s){if(!s)return'';const[iv,tag,e]=s.split('.');const d=crypto.createDecipheriv('aes-256-gcm',encKey(),Buffer.from(iv,'base64'));d.setAuthTag(Buffer.from(tag,'base64'));return Buffer.concat([d.update(Buffer.from(e,'base64')),d.final()]).toString()}
function sign(store){const p=Buffer.from(JSON.stringify({store,exp:Date.now()+7*864e5})).toString('base64url');return p+'.'+crypto.createHmac('sha256',SECRET).update(p).digest('base64url')}
function auth(req){const c=(req.headers.cookie||'').match(/kds=([^;]+)/);if(!c)return null;const[p,s]=c[1].split('.');if(s!==crypto.createHmac('sha256',SECRET).update(p).digest('base64url'))return null;const o=JSON.parse(Buffer.from(p,'base64url'));return o.exp>Date.now()?o.store:null}
function json(res,code,obj,headers={}){res.writeHead(code,{'Content-Type':'application/json','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',...headers});res.end(JSON.stringify(obj))}
function body(req){return new Promise(r=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{try{r(JSON.parse(d||'{}'))}catch{r({})}})})}
// Counting logic
const DRINKS=['diet coke','coca-cola','coke','pepsi','sprite','7 up','7up','canada dry','crush','dr pepper','dr. pepper','lemonade','iced tea','sweet tea','water','root beer','mountain dew','fanta','ginger ale'];
function drinkFor(item){const t=(item.name+' '+item.modifiers).toLowerCase();for(const d of DRINKS)if(t.includes(d))return d.toUpperCase();if(/combo/i.test(item.name))return'CUSTOMER CHOICE';return''}
function friesPerUnit(item){const name=item.name.toLowerCase(),mods=item.modifiers.toLowerCase();if(/no fries/.test(mods))return 0;let n=0;const m=mods.match(/(\d+)\s*[×x]\s*(seasoned|cheese|loaded)?\s*fries/);if(m)n=+m[1];else if(/(seasoned|cheese|loaded|small chicken)?\s*fries/.test(mods))n=1;if(n===0&&/(^|\b)fries(\b|$)|\+ fries|loaded.*fries/.test(name))n=1;if(/extra fries/.test(mods))n+=1;return n}
function pieces(item){if(item.pieces)return item.pieces;const m=item.name.match(/(\d+)\s*(pc|piece|bone-in|boneless|tenders)/i);return m?+m[1]:0}
function category(item){const t=item.name.toLowerCase();if(/boneless|popcorn/.test(t))return'boneless';if(/tender/.test(t))return'tenders';if(/wing|bone-in/.test(t))return'wings';if(/fries/.test(t))return'fries';return'other'}
function totals(store,screen){const o=db.orders.filter(x=>x.store===store&&x[screen]==='active');let t={orders:o.length,wings:0,tenders:0,boneless:0,fries:0,drinks:0};for(const ord of o)for(const i of ord.items){const q=i.qty||1,c=category(i);if(c==='wings')t.wings+=pieces(i)*q;if(c==='tenders')t.tenders+=pieces(i)*q;if(c==='boneless')t.boneless+=pieces(i)*q;t.fries+=friesPerUnit(i)*q;if(drinkFor(i))t.drinks+=q}return t}
const SECTIONS=[
 {id:'main',label:'MAIN / COMBO'},
 {id:'sauces',label:'SAUCES'},
 {id:'sides',label:'APPETIZERS / SIDES / FRIES'},
 {id:'dips',label:'DIPS'},
 {id:'drinks',label:'DRINKS'},
 {id:'desserts',label:'DESSERTS'}
];
const sectionIndex=id=>SECTIONS.findIndex(s=>s.id===id);
function sectionForText(text,isItem=false){const t=String(text||'').toLowerCase();
 if(/brownie|cake|cookie|cheesecake|ice cream|pudding|churro|dessert|milkshake|thickshake|\bshake\b/.test(t))return'desserts';
 if(DRINKS.some(d=>t.includes(d))||/\b(soda|juice|coffee|drink|beverage)\b/.test(t))return'drinks';
 if(/\bdips?\b|ranch|blue cheese|honey mustard|spicy mayo|comeback sauce/.test(t))return'dips';
 if(isItem&&/combo|sandwich|burger|\bwings?\b|bone-in|boneless|tenders?/.test(t))return'main';
 if(/fries|mozzarella sticks?|jalape[nñ]o poppers?|onion rings?|cajun corn|\bcorn\b|coleslaw|mac and cheese|mac & cheese|appetizer|\bsides?\b|celery|carrots?|popcorn chicken/.test(t))return'sides';
 if(/sauce|buffalo|\bbbq\b|barbecue|garlic parmesan|lemon pepper|cajun|nashville hot|sweet chili|teriyaki|mango habanero|chicago (mild|hot)|\bdana\b|tossed|naked/.test(t))return'sauces';
 return'main'}
function sectionForItem(item){return sectionForText(item?.name,true)}
function sectionForModifier(modifier){return sectionForText(modifier,false)}
function groupModifiers(modifiers){const groups=new Map(SECTIONS.map(s=>[s.id,{...s,values:[]}]));for(const raw of String(modifiers||'').split(/[,;]/)){const value=raw.trim();if(value)groups.get(sectionForModifier(value)).values.push(value)}return[...groups.values()].filter(g=>g.values.length)}
function sortTicketItems(items){return(items||[]).map((item,index)=>({item,index})).sort((a,b)=>sectionIndex(sectionForItem(a.item))-sectionIndex(sectionForItem(b.item))||a.index-b.index).map(x=>x.item)}
function detectSource(o){const t=((o.source||'')+' '+(o.display||'')+' '+(o.note||'')+' '+(o.items||[]).map(i=>i.name).join(' ')).toLowerCase();if(t.includes('doordash'))return'DoorDash';if(t.includes('ubereats')||t.includes('uber eats'))return'Uber Eats';if(t.includes('grubhub'))return'Grubhub';if(t.includes('owner'))return'Owner.com';if(t.includes('phone'))return'Phone';if(/walk|dine|takeout|take-out|pickup|pick-up|counter/.test(t))return'Walk-in';return o.source&&o.source!=='Clover POS'?o.source:'Walk-in'}
function cleanGuest(v){if(typeof v!=='string')return'';const s=v.replace(/\s+/g,' ').replace(/^["'#]+|["']+$/g,'').trim().slice(0,80);if(!s||/^[\d\s()+.-]+$/.test(s))return'';if(/^(doordash|uber\s*eats|ubereats|grubhub|owner\.com|clover( pos)?|walk[- ]?in|phone|online order|order)$/i.test(s))return'';return s}
function guestFromPerson(p){if(!p)return'';if(typeof p==='string')return cleanGuest(p);const joined=[p.firstName,p.lastName].filter(Boolean).join(' ');return cleanGuest(joined)||cleanGuest(p.name)||cleanGuest(p.fullName)||cleanGuest(p.displayName)||cleanGuest(p.customerName)||cleanGuest(p.guestName)}
function guestFromNote(note){const n=String(note||'').trim();if(!n)return'';const labeled=n.match(/(?:customer|guest|name|for)\s*[:#-]\s*([A-Za-z][A-Za-z .'-]{1,60})/i);if(labeled)return cleanGuest(labeled[1].split(/\s{2,}|\n|\+|\|/)[0]);const first=n.split(/\n|\+|\|/)[0].trim();if(/^[A-Z][A-Za-z.'-]*(?:\s+[A-Z][A-Za-z.'-]*){0,3}$/.test(first)&&!/\b(no|extra|light|sauce|fries|wings|onions?|pickup|delivery|asap)\b/i.test(first))return cleanGuest(first);return''}
function customerFromClover(co){if(!co)return'';for(const p of co.customers?.elements||[]){const g=guestFromPerson(p);if(g)return g}return guestFromPerson(co.customer)||cleanGuest(co.customerName)||cleanGuest(co.guestName)||guestFromPerson(co.guest)||cleanGuest(co.contactName)||guestFromNote(co.note)||cleanGuest(co.title)}
function customerFor(o){if(!o)return'';return guestFromPerson(o.customer)||cleanGuest(o.customerName)||cleanGuest(o.guestName)||guestFromNote(o.note)||cleanGuest(o.title)||((o.display&&/[A-Za-z]/.test(o.display)&&!/^demo\b/i.test(o.display))?cleanGuest(o.display):'')}
function readyGuest(o){return customerFor(o)||(o.display?'#'+String(o.display).replace(/^#/,'').trim():'Guest')}
function publicOrder(o){return{...o,source:detectSource(o),customer:customerFor(o),items:sortTicketItems(o.items).map(i=>({...i,section:sectionForItem(i),sectionLabel:SECTIONS[sectionIndex(sectionForItem(i))].label,modifierGroups:groupModifiers(i.modifiers),drink:drinkFor(i),fries:friesPerUnit(i)*(i.qty||1)}))}}
function readyRow(o){const guest=readyGuest(o);return{id:o.id,source:detectSource(o),customer:guest,guest,display:o.display,status:o.ready==='active'?'READY':'NOT READY'}}
async function syncClover(storeId){const st=db.stores[storeId],token=decrypt(st.cloverTokenEnc);if(!token||!st.merchantId)throw new Error('Clover not connected');const since=Date.now()-6*3600e3;const url=`https://api.clover.com/v3/merchants/${encodeURIComponent(st.merchantId)}/orders?expand=lineItems,lineItems.modifications,customers&filter=createdTime>=${since}&limit=100`;const r=await fetch(url,{headers:{Authorization:'Bearer '+token}});if(!r.ok)throw new Error('Clover '+r.status);const data=await r.json();let added=0;for(const co of data.elements||[]){const customer=customerFromClover(co),source=co.orderType?.label||co.orderType?.name||co.source||'Clover POS',existing=db.orders.find(o=>o.cloverId===co.id);if(existing){if(customer&&!customerFor(existing))existing.customer=customer;if(existing.source==='Clover POS'&&source!=='Clover POS')existing.source=source;if(!existing.note&&co.note)existing.note=co.note;continue}const items=(co.lineItems?.elements||[]).map(li=>({name:li.name||'Item',qty:li.unitQty||1,pieces:0,modifiers:(li.modifications?.elements||[]).map(m=>m.name).join(', '),doneBoard:false,donePrep:false}));if(!items.length)continue;db.orders.push({id:db.nextId++,store:storeId,cloverId:co.id,display:co.title||String(co.id).slice(-4),customer,source,placedAt:new Date(co.createdTime).toISOString(),note:co.note||'',items,board:'active',prep:'active',ready:'waiting'});added++}st.lastSync=new Date().toISOString();st.lastError='';save();return added}
setInterval(()=>{for(const id of Object.keys(db.stores))if(db.stores[id].cloverTokenEnc)syncClover(id).catch(e=>{db.stores[id].lastError=e.message;save()})},20000).unref?.();
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/health')return json(res,200,{ok:true,stores:Object.keys(db.stores)});
 if(u.pathname==='/'||u.pathname==='/index.html'){res.writeHead(200,{'Content-Type':'text/html','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'"});return res.end(fs.readFileSync(path.join(__dirname,'public','index.html')))}
 if(u.pathname==='/api/login'&&req.method==='POST'){const b=await body(req),st=db.stores[b.store];if(!st||!(verify(b.password||'',st.passwordHash)||verify(b.password||'',st.pinHash)))return json(res,401,{error:'Wrong store/password/PIN'});return json(res,200,{store:st.id,name:st.name},{'Set-Cookie':`kds=${sign(st.id)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`})}
 if(u.pathname==='/api/logout')return json(res,200,{ok:true},{'Set-Cookie':'kds=; HttpOnly; Path=/; Max-Age=0'});
 const store=auth(req);if(!store)return json(res,401,{error:'Login required'});
 const st=db.stores[store];
 if(u.pathname==='/api/board'){const screen=u.searchParams.get('screen')||'board';return json(res,200,{store,name:st.name,merchantId:st.merchantId,connected:!!st.cloverTokenEnc,lastSync:st.lastSync,lastError:st.lastError,orders:screen==='ready'?db.orders.filter(o=>o.store===store&&o.ready!=='done').map(readyRow):db.orders.filter(o=>o.store===store&&o[screen]!=='done'&&o[screen]!=='waiting').map(publicOrder),boardTotals:totals(store,'board'),prepTotals:totals(store,'prep')})}
 if(u.pathname==='/api/bump'&&req.method==='POST'){const b=await body(req),o=db.orders.find(x=>x.id===b.id&&x.store===store);if(!o)return json(res,404,{error:'not found'});if(b.screen==='board')o.board='done';if(b.screen==='prep'){o.prep='done';o.ready='active'}if(b.screen==='ready')o.ready='done';save();return json(res,200,{ok:true,order:publicOrder(o)})}
 if(u.pathname==='/api/recall'&&req.method==='POST'){const b=await body(req),o=db.orders.find(x=>x.id===b.id&&x.store===store);if(!o)return json(res,404,{error:'not found'});o[b.screen]='active';save();return json(res,200,{ok:true})}
 if(u.pathname==='/api/demo'&&req.method==='POST'){const o={id:db.nextId++,store,display:'DEMO '+(db.nextId),customer:'Demo Guest',source:'Walk-in',placedAt:new Date().toISOString(),note:'Demo ticket',items:[{name:'Brownie',qty:1,pieces:0,modifiers:'',doneBoard:false,donePrep:false},{name:'Crush Grape',qty:1,pieces:0,modifiers:'',doneBoard:false,donePrep:false},{name:'Ranch Dip',qty:1,pieces:0,modifiers:'',doneBoard:false,donePrep:false},{name:'Seasoned Fries',qty:1,pieces:0,modifiers:'',doneBoard:false,donePrep:false},{name:'Extra Buffalo Sauce',qty:1,pieces:0,modifiers:'',doneBoard:false,donePrep:false},{name:'10 PC BONE-IN COMBO',qty:1,pieces:10,modifiers:'Diet Coke, Ranch, Seasoned Fries, Chicago Mild, Fried Hard, All Flats',doneBoard:false,donePrep:false},{name:'3 PC TENDERS COMBO',qty:1,pieces:3,modifiers:'Ranch, Cheese Fries, Cooked Hard',doneBoard:false,donePrep:false}],board:'active',prep:'active',ready:'waiting'};db.orders.push(o);save();return json(res,200,{ok:true,order:publicOrder(o)})}
 if(u.pathname==='/api/clover'&&req.method==='POST'){const b=await body(req);if(b.merchantId)st.merchantId=b.merchantId.trim();if(b.token)st.cloverTokenEnc=encrypt(b.token.trim());if(b.disconnect)st.cloverTokenEnc='';save();return json(res,200,{ok:true,connected:!!st.cloverTokenEnc,merchantId:st.merchantId})}
 if(u.pathname==='/api/sync'&&req.method==='POST'){try{return json(res,200,{ok:true,added:await syncClover(store)})}catch(e){st.lastError=e.message;save();return json(res,400,{error:e.message})}}
 if(u.pathname==='/api/password'&&req.method==='POST'){const b=await body(req);if(!verify(b.current||'',st.passwordHash))return json(res,401,{error:'Current password wrong'});if(b.newPassword)st.passwordHash=hash(b.newPassword);if(b.newPin)st.pinHash=hash(b.newPin);save();return json(res,200,{ok:true})}
 json(res,404,{error:'not found'});
});
if(require.main===module)server.listen(PORT,()=>console.log('9 Wings KDS on '+PORT));
module.exports={friesPerUnit,drinkFor,totals,server,detectSource,customerFromClover,customerFor,readyRow,SECTIONS,sectionForItem,sectionForModifier,groupModifiers,sortTicketItems,publicOrder};
