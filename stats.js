const moment=require('moment-timezone');
const config=require('./config');
const {readJson,writeJson,cleanId}=require('./db');
const FILE='./data/stats.json';
const REPORT='./data/daily_report.json';
function day(){return moment().tz(config.TIMEZONE).format('YYYY-MM-DD')}
function inc(group,jid){const db=readJson(FILE,{}),d=day();db[d]??={};db[d][group]??={};const id=cleanId(jid);db[d][group][id]=(db[d][group][id]||0)+1;writeJson(FILE,db)}
function get(group,d=day()){return readJson(FILE,{})?.[d]?.[group]||{}}
function groups(d=day()){return Object.keys(readJson(FILE,{})?.[d]||{})}
function build(group,d=day()){const x=Object.entries(get(group,d)).sort((a,b)=>b[1]-a[1]);if(!x.length)return null;let txt=`╭━━━〔 📊 إحصائيات ${d} 〕━━━╮\n\n`;x.forEach(([id,n],i)=>txt+=`${i+1}. @${id} — *${n}* رسالة\n`);txt+=`\n📨 المجموع: ${x.reduce((s,a)=>s+a[1],0)} رسالة\n╰━━━━━━━━━━━━━━━━╯`;return {text:txt,mentions:x.map(([id])=>id+'@s.whatsapp.net')};}
function reportSent(d=day()){return readJson(REPORT,{})[d]||false}
function markReport(d=day()){const db=readJson(REPORT,{});db[d]=true;writeJson(REPORT,db)}
module.exports={day,inc,get,groups,build,reportSent,markReport};
