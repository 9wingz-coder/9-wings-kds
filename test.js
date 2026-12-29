const {friesPerUnit,drinkFor}=require('./server');
const cases=[
 [{name:'10 PC BONE-IN COMBO',modifiers:'Seasoned Fries, Diet Coke'},1,'DIET COKE'],
 [{name:'5pc Bone-In Wings + Fries + Dip',modifiers:'Seasoned Fries'},1,''],
 [{name:'3 PC TENDERS COMBO',modifiers:'Cheese Fries'},1,'CUSTOMER CHOICE'],
 [{name:'10 PC BONELESS',modifiers:'2× Seasoned Fries'},2,''],
 [{name:'10 PC COMBO',modifiers:'No Fries'},0,'CUSTOMER CHOICE'],
];
for(const [i,f,d] of cases){if(friesPerUnit(i)!==f)throw new Error('fries '+JSON.stringify(i));if(drinkFor(i)!==d)throw new Error('drink '+JSON.stringify(i)+' '+drinkFor(i))}
console.log('logic tests passed');
