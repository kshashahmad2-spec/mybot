const config=require('./config');
const runtime=require('./runtime');
const {readJson,writeJson,cleanId,getContextInfo}=require('./db');
const SETTINGS='./data/settings.json',ELITE='./data/elite.json';
const activity=new Map();
const badWords=['كس ام','كس امك','قحبه','شرموط','شرموطه','منيوك','نيك','زب','طيز'];
function groupSettings(group){const db=readJson(SETTINGS,{});return db[group]||{};}
function setProtection(group,key,on){const db=readJson(SETTINGS,{});db[group]??={};db[group].protection??={};db[group].protection[key]=!!on;writeJson(SETTINGS,db);return db[group].protection;}
function list(group){const p=groupSettings(group).protection||{};return {links:!!p.links,badwords:!!p.badwords,spam:!!p.spam,massmention:!!p.massmention};}
function senderJid(msg){return msg.key.fromMe?runtime.getOwnerJid():(msg.key.participant||msg.key.remoteJid||'')}
function privileged(msg){const id=cleanId(senderJid(msg));if(id&&id===runtime.getOwnerId())return true;const e=readJson(ELITE,[]);return Array.isArray(e)&&e.some(x=>cleanId(x)===id)}
function hasLink(text){return /(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|discord\.gg\/)/i.test(text)}
function hasBadWord(text){const t=String(text).toLowerCase();return badWords.some(w=>t.includes(w))}
function spammed(group,user){const k=`${group}:${cleanId(user)}`,now=Date.now();let arr=(activity.get(k)||[]).filter(t=>now-t<=config.SPAM_WINDOW_MS);arr.push(now);activity.set(k,arr);return arr.length>=config.SPAM_LIMIT}
async function remove(sock,msg,reason){try{await sock.sendMessage(msg.key.remoteJid,{delete:msg.key})}catch(e){console.log('Protection delete:',e.message)};try{const jid=senderJid(msg);await sock.sendMessage(msg.key.remoteJid,{text:`╭━━〔 🛡️ حماية Immortal 〕━━╮\n\n⚠️ تم حذف رسالة @${cleanId(jid)}\n📌 السبب: *${reason}*\n\n👑 المالك والنخبة مستثنون من الحماية.\n\n╰━━━━━━━━━━━━━━━━╯`,mentions:[jid]})}catch{}return true}
async function check(sock,msg,text){const group=msg.key.remoteJid||'';if(!group.endsWith('@g.us')||privileged(msg))return false;const p=list(group);const ctx=getContextInfo(msg.message||{});if(p.links&&hasLink(text))return remove(sock,msg,'إرسال الروابط ممنوع');if(p.badwords&&hasBadWord(text))return remove(sock,msg,'كلمة ممنوعة');if(p.massmention&&(ctx.mentionedJid||[]).length>config.MASS_MENTION_LIMIT)return remove(sock,msg,'منشن جماعي زائد');if(p.spam&&spammed(group,senderJid(msg)))return remove(sock,msg,'سبام سريع');return false}
module.exports={check,setProtection,list,privileged,senderJid};
