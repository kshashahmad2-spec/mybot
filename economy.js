const {readJson,writeJson,cleanId}=require('./db');
const FILE='./data/economy.json';
const SHOP={
  '1':{name:'👑 لقب VIP',cost:40,title:'👑 VIP'},
  '2':{name:'🔥 لقب المحارب الخارق',cost:80,title:'🔥 المحارب الخارق'},
  '3':{name:'🐉 لقب صائد الكرات',cost:120,title:'🐉 صائد الكرات'}
};
function levelFromXp(xp=0){return Math.floor(Math.sqrt(Math.max(0,xp)/25))+1}
function title(b){
  if(b>=1500)return '🐉 سيد كرات التنين'; if(b>=1000)return '⚪ ألترا إنستنكت';
  if(b>=800)return '🟣 ألترا إيجو'; if(b>=500)return '💙 سوبر سايان بلو';
  if(b>=300)return '🔴 سوبر سايان جود'; if(b>=180)return '⚡ سوبر سايان 3';
  if(b>=100)return '💥 سوبر سايان 2'; if(b>=60)return '🥇 سوبر سايان';
  if(b>=30)return '🥈 مقاتل نخبة'; if(b>=10)return '🥉 مقاتل'; return '🌱 متدرب';
}
function blank(){return {balls:0,wins:0,xp:0,coins:0,daily:0,wheel:0,opened:0,spins:0,correct:0,played:0,customTitle:'',inventory:[],dailyMission:{date:'',wins:0,claimed:false},weeklyMission:{week:'',wins:0,claimed:false}}}
function ensure(id){id=cleanId(id);const db=readJson(FILE,{});if(!db[id])db[id]=blank();const u=db[id];u.level=levelFromXp(u.xp||0);u.title=u.customTitle||title(u.balls||0);writeJson(FILE,db);return u}
function update(id,fn){id=cleanId(id);const db=readJson(FILE,{});if(!db[id])db[id]=blank();fn(db[id]);const u=db[id];u.balls=Math.max(0,u.balls||0);u.coins=Math.max(0,u.coins||0);u.xp=Math.max(0,u.xp||0);u.level=levelFromXp(u.xp);u.title=u.customTitle||title(u.balls);writeJson(FILE,db);return u}
function addReward(id,{balls=0,xp=0,coins=0,win=false}={}){return update(id,u=>{u.balls=(u.balls||0)+balls;u.xp=(u.xp||0)+xp;u.coins=(u.coins||0)+coins;u.played=(u.played||0)+1;if(win){u.wins=(u.wins||0)+1;u.correct=(u.correct||0)+1;missionProgress(u)}})}
function missionProgress(u){const d=new Date();const date=d.toISOString().slice(0,10);const onejan=new Date(d.getFullYear(),0,1);const week=`${d.getFullYear()}-${Math.ceil((((d-onejan)/86400000)+onejan.getDay()+1)/7)}`;if(u.dailyMission?.date!==date)u.dailyMission={date,wins:0,claimed:false};if(u.weeklyMission?.week!==week)u.weeklyMission={week,wins:0,claimed:false};u.dailyMission.wins++;u.weeklyMission.wins++}
function daily(id){const u=ensure(id),now=Date.now(),wait=86400000;if(now-(u.daily||0)<wait)return {ok:false,remaining:wait-(now-u.daily)};const rewards=[1,1,1,2,2,3,5];const reward=rewards[Math.floor(Math.random()*rewards.length)];const next=update(id,x=>{x.daily=now;x.opened=(x.opened||0)+1;x.balls+=reward;x.xp+=10;x.coins+=25});return {ok:true,reward,user:next}}
function wheel(id){const u=ensure(id),now=Date.now(),wait=43200000;if(now-(u.wheel||0)<wait)return {ok:false,remaining:wait-(now-u.wheel)};const rewards=[0,0,1,1,2,2,3,5];const reward=rewards[Math.floor(Math.random()*rewards.length)];const next=update(id,x=>{x.wheel=now;x.spins=(x.spins||0)+1;x.balls+=reward;x.xp+=5;x.coins+=10});return {ok:true,reward,user:next}}
function top(limit=20){return Object.entries(readJson(FILE,{})).sort((a,b)=>(b[1].balls||0)-(a[1].balls||0)||(b[1].wins||0)-(a[1].wins||0)).slice(0,limit)}
function gift(from,to,n){n=Math.floor(Number(n));if(!Number.isFinite(n)||n<1)return {ok:false,msg:'العدد غير صحيح'};if(cleanId(from)===cleanId(to))return {ok:false,msg:'ما بتقدر تهدي نفسك'};const a=ensure(from);if(a.balls<n)return {ok:false,msg:'كراتك لا تكفي'};update(from,u=>u.balls-=n);update(to,u=>u.balls+=n);return {ok:true,n}}
function achievements(u){const arr=[];if((u.wins||0)>=1)arr.push('🏅 أول انتصار');if((u.wins||0)>=10)arr.push('🏆 10 انتصارات');if((u.wins||0)>=50)arr.push('⚔️ 50 انتصار');if((u.balls||0)>=10)arr.push('🐉 أول 10 كرات');if((u.balls||0)>=100)arr.push('🐲 جامع الـ100');if((u.balls||0)>=500)arr.push('💙 أسطورة البلو');if((u.balls||0)>=1000)arr.push('⚪ الغريزة المتقنة');if((u.level||1)>=10)arr.push('⭐ مستوى 10');if((u.level||1)>=25)arr.push('🌟 مستوى 25');return arr}
function profile(id){const u=ensure(id);const pct=(u.played||0)?Math.round(((u.correct||0)/(u.played||1))*100):0;return {...u,winRate:pct,achievements:achievements(u)}}
function shop(){return SHOP}
function buy(id,itemId){const item=SHOP[String(itemId)];if(!item)return {ok:false,msg:'رقم العنصر غير موجود'};const u=ensure(id);if((u.coins||0)<item.cost)return {ok:false,msg:'عملاتك لا تكفي'};const next=update(id,x=>{x.coins-=item.cost;x.customTitle=item.title;x.inventory=Array.from(new Set([...(x.inventory||[]),String(itemId)]))});return {ok:true,item,user:next}}
function missions(id){const u=ensure(id);missionRefresh(id);const x=ensure(id);return {daily:x.dailyMission,weekly:x.weeklyMission}}
function missionRefresh(id){return update(id,u=>{const d=new Date();const date=d.toISOString().slice(0,10);const onejan=new Date(d.getFullYear(),0,1);const week=`${d.getFullYear()}-${Math.ceil((((d-onejan)/86400000)+onejan.getDay()+1)/7)}`;if(u.dailyMission?.date!==date)u.dailyMission={date,wins:0,claimed:false};if(u.weeklyMission?.week!==week)u.weeklyMission={week,wins:0,claimed:false}})}
function claimMission(id,type){missionRefresh(id);const u=ensure(id);if(type==='يومي'){if(u.dailyMission.claimed)return {ok:false,msg:'استلمت مكافأة المهمة اليومية'};if(u.dailyMission.wins<3)return {ok:false,msg:`تحتاج 3 انتصارات، عندك ${u.dailyMission.wins}`};const next=update(id,x=>{x.dailyMission.claimed=true;x.balls+=2;x.coins+=100;x.xp+=40});return {ok:true,reward:'🐉 2 + 💰 100 + ⚡ 40 XP',user:next}}if(type==='اسبوعي'){if(u.weeklyMission.claimed)return {ok:false,msg:'استلمت مكافأة المهمة الأسبوعية'};if(u.weeklyMission.wins<15)return {ok:false,msg:`تحتاج 15 انتصار، عندك ${u.weeklyMission.wins}`};const next=update(id,x=>{x.weeklyMission.claimed=true;x.balls+=7;x.coins+=400;x.xp+=150});return {ok:true,reward:'🐉 7 + 💰 400 + ⚡ 150 XP',user:next}}return {ok:false,msg:'اكتب .استلام يومي أو .استلام اسبوعي'}}
function formatRemaining(ms){const h=Math.floor(ms/3600000),m=Math.ceil((ms%3600000)/60000);return `${h}س ${m}د`}
module.exports={ensure,profile,addReward,daily,wheel,top,gift,achievements,formatRemaining,title,shop,buy,missions,claimMission,levelFromXp};
