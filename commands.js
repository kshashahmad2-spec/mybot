const config=require('./config');
const runtime=require('./runtime');
const games=require('./games');
const economy=require('./economy');
const fun=require('./fun');
const stats=require('./stats');
const media=require('./media');
const protection=require('./protection');
const {readJson,writeJson,cleanId,getTargetJid,getContextInfo,isPhoneJid,phoneJid}=require('./db');
const ELITE='./data/elite.json',MUTED='./data/muted.json',SETTINGS='./data/settings.json';
const frame=(title,body)=>`╔════════════════════════════╗\n      ${title}\n╚════════════════════════════╝\n\n${body}\n\n━━━━━━━━━━━━━━━━━━━━\n⚡ Immortal BOT • Dragon Edition`;
function senderJid(msg){return msg.key.fromMe?runtime.getOwnerJid():(msg.key.participant||msg.key.remoteJid||'')}
function senderId(msg){return cleanId(senderJid(msg))}
function isOwner(msg){return senderId(msg)&&senderId(msg)===runtime.getOwnerId()}
function elites(){const x=readJson(ELITE,[]);return Array.isArray(x)?x:[]}
function eliteJid(x){return typeof x==='object'&&x?String(x.jid||x.lid||x.pn||x.id||''):String(x||'')}
function elitePhone(x){return typeof x==='object'&&x?String(x.pn||x.phoneNumber||''):''}
function eliteName(x){return typeof x==='object'&&x?String(x.name||x.notify||x.verifiedName||''):''}
function eliteMatches(x,jid,id){const ej=eliteJid(x),ep=elitePhone(x);return !!(ej&&ej===jid)||!!(ep&&ep===jid)||cleanId(ej)===id||cleanId(ep)===id||(!ep&&typeof x==='string'&&cleanId(x)===id)}
function isElite(msg){const sj=senderJid(msg),sid=senderId(msg);return isOwner(msg)||elites().some(x=>eliteMatches(x,sj,sid))}
function target(msg){return getTargetJid(msg)||getContextInfo(msg.message||{}).mentionedJid?.[0]||null}
async function resolvePN(sock,jid,chat=''){
  if(!jid)return null;
  const raw=String(jid);
  if(raw.endsWith('@s.whatsapp.net'))return phoneJid(raw)||null;
  try{
    if(raw.endsWith('@lid')&&sock.signalRepository?.lidMapping?.getPNForLID){
      const pn=await sock.signalRepository.lidMapping.getPNForLID(raw);
      if(pn)return phoneJid(pn)||null;
    }
  }catch{}
  if(chat&&isGroup(chat)){
    try{
      const meta=await sock.groupMetadata(chat);
      const rid=cleanId(raw);
      const p=meta.participants.find(p=>p.id===raw||p.lid===raw||p.phoneNumber===raw||cleanId(p.id)===rid||cleanId(p.lid)===rid||cleanId(p.phoneNumber)===rid);
      if(p?.phoneNumber)return phoneJid(p.phoneNumber)||null;
    }catch{}
  }
  if(!raw.includes('@')){
    try{
      if(raw.length>13&&sock.signalRepository?.lidMapping?.getPNForLID){
        const pn=await sock.signalRepository.lidMapping.getPNForLID(raw+'@lid');
        if(pn)return phoneJid(pn)||null;
      }
    }catch{}
    if(raw.length<=15&&raw.length>=8)return phoneJid(raw);
  }
  return null;
}
async function participantInfo(sock,chat,jid,pn=''){
  if(!isGroup(chat))return null;
  try{
    const meta=await sock.groupMetadata(chat),keys=[jid,pn].filter(Boolean),ids=keys.map(cleanId);
    return meta.participants.find(p=>keys.includes(p.id)||keys.includes(p.lid)||keys.includes(p.phoneNumber)||ids.includes(cleanId(p.id))||ids.includes(cleanId(p.lid))||ids.includes(cleanId(p.phoneNumber)))||null;
  }catch{return null}
}
async function normalizedElites(sock,chat){
  const raw=elites(),out=[];
  for(const item of raw){
    let jid=eliteJid(item),pn=elitePhone(item),name=eliteName(item);
    if(!jid&&typeof item==='string'){jid=item.includes('@')?item:(item.length>13?item+'@lid':item+'@s.whatsapp.net')}
    if(!pn)pn=await resolvePN(sock,jid,chat)||'';
    const info=await participantInfo(sock,chat,jid,pn);
    if(info){jid=info.id||info.lid||jid;pn=phoneJid(info.phoneNumber||pn)||'';name=info.notify||info.name||info.verifiedName||name}
    if(!jid&&pn)jid=pn;
    out.push({jid,pn,name,addedAt:(typeof item==='object'&&item?.addedAt)||Date.now()});
  }
  writeJson(ELITE,out);
  return out;
}
function phoneDigits(record){const pn=String(record?.pn||'');return isPhoneJid(pn)?cleanId(pn):''}
function isGroup(chat){return String(chat).endsWith('@g.us')}
async function tell(sock,chat,title,body,mentions=[]){return sock.sendMessage(chat,{text:frame(title,body),mentions})}
async function card(sock,chat,title,body,mentions=[]){return media.sendCard(sock,chat,frame(title,body),mentions)}

async function run(sock,msg,text){
  const chat=msg.key.remoteJid;const cmd=text.trim();const id=senderId(msg);const jid=senderJid(msg);
  if(!cmd.startsWith(config.PREFIX))return false;

  if(cmd==='.اوامر')return card(sock,chat,'🐉 IMMORTAL BOT — قائمة الأوامر',`🎌 *الفعاليات*\n• .سؤال  • .دين  • .صورة\n• .اعلام  • .عاصمة\n• .جمع  • .تفكيك\n• .رياضيات  • .سرعة\n• .فعالية — فعالية عشوائية\n• .الغاء\n\n🐉 *كرات التنين والتقدم*\n• .كراتي  • .بروفايلي\n• .الترتيب  • .صندوق  • .عجلة\n• .اهداء 2 — بالرد على شخص\n• .انجازاتي  • .مهامي\n• .استلام يومي / .استلام اسبوعي\n• .متجر  • .شراء 1\n\n🎮 *التسلية*\n• .سالفة  • .نكتة\n• .حكمة  • .معلومة  • .تحدي\n\n👥 *القروب*\n• .احصائيات  • .منشن\n• .ترحيب تشغيل / .ترحيب ايقاف\n\n👑 *المالك والنخبة*\n• .كتم / .فك_كتم\n• .طرد  • .اشراف  • .سحب_اشراف\n• .قبول  • .رفض\n• .النخبة\n\n👑 *للمالك فقط*\n• .اضف / .حذف_نخبة\n\n🛡️ *الحماية*\n• .حماية — عرض الحالة\n• .حماية روابط تشغيل/ايقاف\n• .حماية سب تشغيل/ايقاف\n• .حماية سبام تشغيل/ايقاف\n• .حماية منشن تشغيل/ايقاف\n\n⚠️ البوت لا يرد على الكلام العادي.\nالاستثناء: إجابة فعالية مفتوحة + الترحيب/الوداع + الحماية + حذف رسائل المكتوم.`);

  if(cmd==='.مالك')return card(sock,chat,'👑 المالك',`📱 مالك البوت يُقرأ تلقائياً من حساب واتساب المرتبط.\n🆔 المالك الحالي: @${runtime.getOwnerId()}\n🔧 الإصدار: ${config.VERSION}`,[runtime.getOwnerJid()]);

  const starters={'.سؤال':()=>games.startQuiz(sock,chat,false),'.دين':()=>games.startQuiz(sock,chat,true),'.صورة':()=>games.startAnimeImage(sock,chat),'.اعلام':()=>games.startFlag(sock,chat),'.عاصمة':()=>games.startCapital(sock,chat),'.جمع':()=>games.startCollect(sock,chat),'.تفكيك':()=>games.startSplit(sock,chat),'.رياضيات':()=>games.startMath(sock,chat),'.سرعة':()=>games.startSpeed(sock,chat),'.فعالية':()=>games.startRandom(sock,chat)};
  if(starters[cmd]){const r=await starters[cmd]();if(r===false)return tell(sock,chat,'⏳ فعالية شغالة','في فعالية مفتوحة حالياً. جاوب عليها أو استخدم *.الغاء*.');if(r==='finished')return tell(sock,chat,'✅ انتهى المخزون','استخدمت جميع عناصر هذه الفعالية بدون تكرار.');return true}
  if(cmd==='.الغاء'){if(!isElite(msg)&&!isOwner(msg))return tell(sock,chat,'⛔ صلاحيات','إلغاء الفعالية للمالك والنخبة فقط.');return tell(sock,chat,'🛑 إلغاء الفعالية',games.cancel(chat)?'تم إغلاق الفعالية الحالية.':'ما في فعالية مفتوحة حالياً.')}

  if(cmd==='.كراتي'||cmd==='.بروفايلي'||cmd==='.انجازاتي'){const u=economy.profile(id);return card(sock,chat,'👤 IMMORTAL PROFILE',`👤 اللاعب: @${id}\n👑 اللقب: *${u.title}*\n🐉 كرات التنين: *${u.balls}*\n🏆 الانتصارات: *${u.wins}*\n⭐ المستوى: *${u.level}*\n⚡ XP: *${u.xp}*\n💰 العملات: *${u.coins}*\n📈 نسبة الفوز: *${u.winRate}%*\n\n🏅 الإنجازات:\n${u.achievements.length?u.achievements.join('\n'):'لا يوجد إنجازات بعد.'}`,[jid])}
  if(cmd==='.الترتيب'){const list=economy.top(20);if(!list.length)return tell(sock,chat,'🏆 الترتيب','لا يوجد لاعبين بعد.');let body='';const mentions=[];list.forEach(([x,u],i)=>{body+=`${i+1}. @${x} — 🐉 ${u.balls||0} — 🏆 ${u.wins||0}\n`;mentions.push(x+'@s.whatsapp.net')});return card(sock,chat,'🏆 المتصدرون',body.trim(),mentions)}
  if(cmd==='.صندوق'){const r=economy.daily(id);if(!r.ok)return tell(sock,chat,'🎁 الصندوق اليومي',`ارجع بعد: *${economy.formatRemaining(r.remaining)}*`);return card(sock,chat,'🎁 الصندوق اليومي',`🎉 مبروك @${id}\n🐉 +${r.reward} كرة تنين\n⚡ +10 XP\n💰 +25 عملة\n🐉 رصيدك: ${r.user.balls}`,[jid])}
  if(cmd==='.عجلة'){const r=economy.wheel(id);if(!r.ok)return tell(sock,chat,'🎡 عجلة الحظ',`ارجع بعد: *${economy.formatRemaining(r.remaining)}*`);return card(sock,chat,'🎡 عجلة الحظ',r.reward?`🎉 ربحت *${r.reward}* كرة تنين\n⚡ +5 XP • 💰 +10`:`😅 لم تربح كرة هذه المرة\nلكن أخذت ⚡ +5 XP و 💰 +10`)}
  if(cmd.startsWith('.اهداء')){const t=target(msg),n=Number(cmd.split(/\s+/)[1]);if(!t)return tell(sock,chat,'🎁 إهداء','رد على رسالة الشخص واكتب *.اهداء 2*');const r=economy.gift(id,cleanId(t),n);if(!r.ok)return tell(sock,chat,'🎁 إهداء',r.msg);return card(sock,chat,'🎁 إهداء كرات التنين',`@${id} أهدى @${cleanId(t)} عدد *${r.n}* 🐉`,[jid,t])}
  if(cmd==='.مهامي'){const m=economy.missions(id);return card(sock,chat,'📋 المهام',`🎯 اليومية: فوز 3 مرات\nالتقدم: ${m.daily.wins}/3 ${m.daily.claimed?'✅ مستلمة':''}\n\n🏆 الأسبوعية: فوز 15 مرة\nالتقدم: ${m.weekly.wins}/15 ${m.weekly.claimed?'✅ مستلمة':''}\n\nللاستلام:\n*.استلام يومي*\n*.استلام اسبوعي*`)}
  if(cmd.startsWith('.استلام ')){const type=cmd.split(/\s+/)[1];const r=economy.claimMission(id,type);return card(sock,chat,'🎁 مكافأة المهمة',r.ok?`✅ تم الاستلام\n${r.reward}`:`❌ ${r.msg}`)}
  if(cmd==='.متجر'){const s=economy.shop();return card(sock,chat,'🛒 متجر Immortal',Object.entries(s).map(([k,v])=>`${k}. ${v.name} — 💰 ${v.cost}\n   الشراء: *.شراء ${k}*`).join('\n\n'))}
  if(cmd.startsWith('.شراء ')){const r=economy.buy(id,cmd.split(/\s+/)[1]);return card(sock,chat,'🛒 المتجر',r.ok?`✅ اشتريت ${r.item.name}\n👑 لقبك الجديد: ${r.user.title}`:`❌ ${r.msg}`)}

  if(cmd==='.سالفة')return card(sock,chat,'📖 سالفة اليوم',fun.story());
  if(cmd==='.نكتة')return card(sock,chat,'😂 نكتة',fun.joke());
  if(cmd==='.حكمة')return card(sock,chat,'✨ حكمة',fun.wisdom());
  if(cmd==='.معلومة')return card(sock,chat,'💡 معلومة',fun.fact());
  if(cmd==='.تحدي')return card(sock,chat,'🎯 تحدي',fun.challenge());

  if(cmd==='.احصائيات'){if(!isGroup(chat))return tell(sock,chat,'📊 الإحصائيات','هذا الأمر للقروبات فقط.');const r=stats.build(chat);if(!r)return tell(sock,chat,'📊 الإحصائيات','ما عندي رسائل محسوبة لليوم.');return sock.sendMessage(chat,r)}
  if(cmd==='.منشن'){if(!isGroup(chat))return;const meta=await sock.groupMetadata(chat);const jids=meta.participants.map(p=>p.id);let body='';jids.forEach((x,i)=>body+=`${i+1}. @${cleanId(x)}\n`);return sock.sendMessage(chat,{text:frame('📢 منشن جماعي',body.trim()),mentions:jids})}

  if(cmd==='.اضف'){
    if(!isOwner(msg))return tell(sock,chat,'⛔ صلاحيات','هذا الأمر للمالك فقط.');
    const t=target(msg);if(!t)return card(sock,chat,'⭐ إضافة نخبة','رد على رسالة الشخص ثم اكتب *.اضف*.');
    const pn=await resolvePN(sock,t,chat)||'';const info=await participantInfo(sock,chat,t,pn);
    const record={jid:info?.id||info?.lid||t,pn:info?.phoneNumber||pn,name:info?.notify||info?.name||info?.verifiedName||'',addedAt:Date.now()};
    const list=await normalizedElites(sock,chat);
    if(!list.some(x=>eliteMatches(x,record.jid,cleanId(record.pn||record.jid))))list.push(record);
    writeJson(ELITE,list);
    const shown=phoneDigits(record)||cleanId(record.jid);
    return card(sock,chat,'👑 عضو نخبة جديد',`✅ تمت إضافة ${record.name?`*${record.name}*\n`:''}📱 @${shown} إلى النخبة.\n\n🛡️ صار عنده صلاحيات الإدارة والحماية.`,[record.jid||record.pn]);
  }
  if(cmd==='.حذف_نخبة'){
    if(!isOwner(msg))return tell(sock,chat,'⛔ صلاحيات','هذا الأمر للمالك فقط.');
    const t=target(msg);if(!t)return card(sock,chat,'⭐ حذف نخبة','رد على الشخص أولاً.');
    const pn=await resolvePN(sock,t,chat)||'';const tid=cleanId(pn||t);
    const list=(await normalizedElites(sock,chat)).filter(x=>!eliteMatches(x,t,tid)&&cleanId(x.pn)!==tid);
    writeJson(ELITE,list);
    return card(sock,chat,'👑 تحديث النخبة',`✅ تم حذف @${tid||cleanId(t)} من النخبة.`,[t]);
  }
  if(cmd==='.النخبة'){
    const list=await normalizedElites(sock,chat);
    if(!list.length)return card(sock,chat,'👑 قائمة النخبة','القائمة فارغة حالياً.');
    let body='';const mentions=[];
    list.forEach((x,i)=>{
      const phone=phoneDigits(x),name=x.name||`عضو نخبة ${i+1}`;
      body+=`${i+1}. 👑 *${name}*\n   📱 ${phone?`+${phone}`:'الرقم غير متاح حالياً'}\n`;
      if(phone){body+=`   💬 @${phone}\n`;mentions.push(`${phone}@s.whatsapp.net`);}
      else if(x.jid){body+=`   💬 اضغط على المنشن لفتح الملف الشخصي\n`;mentions.push(x.jid);}
      body+='\n';
    });
    body+=`━━━━━━━━━━━━━━━━━━━━\n💬 للمراسلة المباشرة اكتب: *.مراسلة 1*\nوغيّر الرقم حسب ترتيب العضو.`;
    return card(sock,chat,'👑 قائمة نخبة Immortal',body.trim(),mentions);
  }
  if(cmd.startsWith('.مراسلة ')){
    const n=Number(cmd.split(/\s+/)[1]);const list=await normalizedElites(sock,chat);
    if(!Number.isInteger(n)||n<1||n>list.length)return card(sock,chat,'💬 مراسلة النخبة',`اكتب رقم العضو من القائمة.\nمثال: *.مراسلة 1*`);
    const x=list[n-1],phone=phoneDigits(x);
    if(!phone){const name=x.name||`نخبة ${n}`;return card(sock,chat,'💬 مراسلة النخبة',`👑 ${name}\n\n⚠️ واتساب لم يسلّم البوت رقم الهاتف الحقيقي لهذا العضو بعد.\nاضغط على المنشن من قائمة *.النخبة* لفتح ملفه، أو أعد *.اضف* بالرد على رسالة جديدة منه داخل القروب.` ,x.jid?[x.jid]:[])}
    const name=x.name||`نخبة ${n}`;
    const vcard=`BEGIN:VCARD\nVERSION:3.0\nFN:${name}\nTEL;type=CELL;type=VOICE;waid=${phone}:+${phone}\nEND:VCARD`;
    await sock.sendMessage(chat,{contacts:{displayName:name,contacts:[{vcard}]}});
    return card(sock,chat,'💬 مراسلة مباشرة',`👑 ${name}\n📱 +${phone}\n\n🔗 اضغط الرابط لفتح المحادثة مباشرة:
https://wa.me/${phone}`);
  }

  const adminCmds=['.كتم','.فك_كتم','.طرد','.اشراف','.سحب_اشراف','.قبول','.رفض'];if(adminCmds.includes(cmd)&&!isElite(msg))return tell(sock,chat,'⛔ صلاحيات','هذا الأمر للمالك والنخبة فقط.');
  if(cmd==='.كتم'){if(!isGroup(chat))return;const t=target(msg);if(!t)return tell(sock,chat,'🔇 كتم','رد على العضو المطلوب كتمه.');let arr=readJson(MUTED,[]);const key={group:chat,user:cleanId(t)};if(!arr.some(x=>x.group===chat&&cleanId(x.user)===key.user))arr.push(key);writeJson(MUTED,arr);return sock.sendMessage(chat,{text:frame('🔇 تم الكتم',`👤 @${key.user}\n📍 في هذا القروب فقط\n🗑️ رسائله الجديدة سيتم حذفها.`),mentions:[t]})}
  if(cmd==='.فك_كتم'){const t=target(msg);if(!t)return tell(sock,chat,'🔊 فك الكتم','رد على العضو.');writeJson(MUTED,readJson(MUTED,[]).filter(x=>!(x.group===chat&&cleanId(x.user)===cleanId(t))));return sock.sendMessage(chat,{text:frame('🔊 تم فك الكتم',`@${cleanId(t)} يقدر يرسل بشكل طبيعي.`),mentions:[t]})}
  if(cmd==='.طرد'){const t=target(msg);if(!t)return tell(sock,chat,'🚪 طرد','رد على العضو.');await sock.groupParticipantsUpdate(chat,[t],'remove');return sock.sendMessage(chat,{text:frame('🚪 تم الطرد',`تمت إزالة @${cleanId(t)}.`),mentions:[t]})}
  if(cmd==='.اشراف'){const t=target(msg);if(!t)return tell(sock,chat,'👑 إعطاء إشراف','رد على العضو.');await sock.groupParticipantsUpdate(chat,[t],'promote');return sock.sendMessage(chat,{text:frame('👑 إشراف جديد',`تم إعطاء @${cleanId(t)} الإشراف.`),mentions:[t]})}
  if(cmd==='.سحب_اشراف'){const t=target(msg);if(!t)return tell(sock,chat,'📉 سحب إشراف','رد على المشرف.');await sock.groupParticipantsUpdate(chat,[t],'demote');return sock.sendMessage(chat,{text:frame('📉 تم سحب الإشراف',`تم سحب الإشراف من @${cleanId(t)}.`),mentions:[t]})}
  if(cmd==='.قبول'||cmd==='.رفض'){if(!isGroup(chat))return;let pending=[];try{pending=await sock.groupRequestParticipantsList(chat)}catch(e){return tell(sock,chat,'⚠️ الطلبات',e.message)}const jids=(pending||[]).map(x=>x.jid||x.id).filter(Boolean);if(!jids.length)return tell(sock,chat,'📥 طلبات الانضمام','ما في طلبات معلقة.');await sock.groupRequestParticipantsUpdate(chat,jids,cmd==='.قبول'?'approve':'reject');return sock.sendMessage(chat,{text:frame(cmd==='.قبول'?'✅ قبول الطلبات':'❌ رفض الطلبات',`تم ${cmd==='.قبول'?'قبول':'رفض'} ${jids.length} طلب.`),mentions:jids})}

  if(cmd==='.ترحيب تشغيل'||cmd==='.ترحيب ايقاف'){if(!isElite(msg))return tell(sock,chat,'⛔ صلاحيات','للمالك والنخبة فقط.');const db=readJson(SETTINGS,{});db[chat]??={};db[chat].welcome=cmd.endsWith('تشغيل');writeJson(SETTINGS,db);return tell(sock,chat,'👋 نظام الترحيب',db[chat].welcome?'✅ تم تشغيل الترحيب.':'⛔ تم إيقاف الترحيب.')}

  if(cmd==='.حماية'){if(!isGroup(chat))return;const p=protection.list(chat);return tell(sock,chat,'🛡️ حماية القروب',`🔗 الروابط: ${p.links?'🟢':'🔴'}\n🤬 السب: ${p.badwords?'🟢':'🔴'}\n⚡ السبام: ${p.spam?'🟢':'🔴'}\n📣 المنشن الجماعي: ${p.massmention?'🟢':'🔴'}\n\n👑 المالك والنخبة مستثنون بالكامل.`)}
  if(cmd.startsWith('.حماية ')){if(!isElite(msg))return tell(sock,chat,'⛔ صلاحيات','إعدادات الحماية للمالك والنخبة فقط.');const parts=cmd.split(/\s+/);const map={روابط:'links',سب:'badwords',سبام:'spam',منشن:'massmention'};const key=map[parts[1]],on=parts[2]==='تشغيل';if(!key||!['تشغيل','ايقاف'].includes(parts[2]))return tell(sock,chat,'🛡️ الحماية','مثال: *.حماية روابط تشغيل*');protection.setProtection(chat,key,on);return tell(sock,chat,'🛡️ الحماية',`✅ تم ${on?'تشغيل':'إيقاف'} حماية *${parts[1]}*.`)}

  return false;
}
module.exports={run,isOwner,isElite,senderJid,frame};
