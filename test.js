const {friesPerUnit,drinkFor,customerFromClover,customerFor,readyRow,sortTicketItems,groupModifiers,publicOrder}=require('./server');
const cases=[
 [{name:'10 PC BONE-IN COMBO',modifiers:'Seasoned Fries, Diet Coke'},1,'DIET COKE'],
 [{name:'5pc Bone-In Wings + Fries + Dip',modifiers:'Seasoned Fries'},1,''],
 [{name:'3 PC TENDERS COMBO',modifiers:'Cheese Fries'},1,'CUSTOMER CHOICE'],
 [{name:'10 PC BONELESS',modifiers:'2× Seasoned Fries'},2,''],
 [{name:'10 PC COMBO',modifiers:'No Fries'},0,'CUSTOMER CHOICE'],
];
for(const [i,f,d] of cases){if(friesPerUnit(i)!==f)throw new Error('fries '+JSON.stringify(i));if(drinkFor(i)!==d)throw new Error('drink '+JSON.stringify(i)+' '+drinkFor(i))}
const guestCases=[
 [customerFromClover({customers:{elements:[{firstName:'Aisha',lastName:'Khan'}]}}),'Aisha Khan'],
 [customerFromClover({customer:{name:'Marcus Lee'}}),'Marcus Lee'],
 [customerFromClover({customerName:'Priya Shah'}),'Priya Shah'],
 [customerFromClover({note:'DoorDash order\nGuest: Sam Ortiz +1 555-0100'}),'Sam Ortiz'],
 [customerFromClover({title:'Jordan Miles'}),'Jordan Miles'],
 [customerFor({note:'Customer: Taylor Reed',display:'1042'}),'Taylor Reed'],
 [readyRow({id:1,display:'1042',source:'DoorDash',note:'',items:[],ready:'waiting'}).guest,'#1042'],
 [readyRow({id:2,source:'Owner.com',note:'',items:[],ready:'active'}).guest,'Guest'],
 [readyRow({id:3,customer:'Nina Patel',source:'Uber Eats',note:'',items:[],ready:'active'}).status,'READY'],
];
for(const [got,want] of guestCases)if(got!==want)throw new Error(`guest ${JSON.stringify(got)} !== ${JSON.stringify(want)}`);
const shuffled=['Brownie','Crush Grape','Ranch Dip','Seasoned Fries','Extra Buffalo Sauce','10 PC BONE-IN COMBO'].map(name=>({name,qty:1,modifiers:''}));
const sortedNames=sortTicketItems(shuffled).map(i=>i.name).join('|');
if(sortedNames!=='10 PC BONE-IN COMBO|Extra Buffalo Sauce|Seasoned Fries|Ranch Dip|Crush Grape|Brownie')throw new Error('section item order '+sortedNames);
const modSections=groupModifiers('Diet Coke, Ranch, Seasoned Fries, Chicago Mild, Fried Hard, All Flats, Brownie').map(g=>g.id).join('|');
if(modSections!=='main|sauces|sides|dips|drinks|desserts')throw new Error('section modifier order '+modSections);
const pub=publicOrder({display:'1042',customer:'Nina Patel',source:'DoorDash',note:'',items:shuffled});
if(pub.items[0].sectionLabel!=='MAIN / COMBO'||pub.items.at(-1).sectionLabel!=='DESSERTS')throw new Error('public section labels');
console.log('logic tests passed');
