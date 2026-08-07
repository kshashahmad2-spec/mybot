const axios=require('axios');
const fs=require('fs');
const path=require('path');
const config=require('./config');
const economy=require('./economy');
const media=require('./media');
const {animeCharacters,countries,questions,religious}=require('./content');
const {readJson,writeJson,normalizeArabic,cleanId}=require('./db');
const USED='./data/used.json';
const CACHE='./data/image_cache.json';
const active=new Map();

function takeUnused(namespace,items){const db=readJson(USED,{});const used=new Set(db[namespace]||[]);const available=items.filter(x=>!used.has(x.id));if(!available.length)return null;const item=available[Math.floor(Math.random()*available.length)];db[namespace]=[...(db[namespace]||[]),item.id];writeJson(USED,db);return item;}
function isBusy(chat){return active.has(chat)}
function cancel(chat){const g=active.get(chat);if(g?.timer)clearTimeout(g.timer);active.delete(chat);return !!g}
function frame(title,body){return `╔════════════════════════════╗\n      ${title}\n╚════════════════════════════╝\n\n${body}\n\n━━━━━━━━━━━━━━━━━━━━\n⚡ Immortal BOT • Dragon Edition`}
function normalizedAnswers(game){const a=[game.answer,...(game.aliases||[])].map(normalizeArabic);return new Set(a)}
function setGame(sock,chat,game){const token=Date.now()+Math.random();game.token=token;game.timer=setTimeout(async()=>{const current=active.get(chat);if(!current||current.token!==token)return;active.delete(chat);try{await sock.sendMessage(chat,{text:frame('⌛ انتهى الوقت',`✅ الإجابة الصحيحة:\n*${game.displayAnswer||game.answer}*\n\n🐉 حاولوا بالفعالية الجاية!`)})}catch{}},config.QUIZ_TIMEOUT_MS);active.set(chat,game)}
async function jikanImage(item){const cache=readJson(CACHE,{});if(cache[item.id])return cache[item.id];try{const r=await axios.get('https://api.jikan.moe/v4/characters',{params:{q:item.search,limit:1},timeout:10000,headers:{'User-Agent':'ImmortalBot/5.0'}});const url=r.data?.data?.[0]?.images?.jpg?.large_image_url||r.data?.data?.[0]?.images?.jpg?.image_url;if(url){cache[item.id]=url;writeJson(CACHE,cache);return url}}catch(e){console.log('Anime image fetch:',e.message)}return null}
function shuffleChars(s){const a=[...s.replace(/\s/g,'')];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a.join(' - ')}
async function startAnimeImage(sock,chat){
  if(isBusy(chat))return false;
  const item=takeUnused('anime:image',animeCharacters);
  if(!item)return 'finished';
  const localFile=path.join(__dirname,'images','anime-local',`${item.id}.jpg`);
  const caption=frame('🎌 خمن شخصية الأنمي',`🖼️ من هي الشخصية؟

⏳ الوقت: 45 ثانية
🐉 الجائزة: +1 كرة تنين
⚡ XP: +20
💰 العملات: +15

✍️ اكتب الإجابة فقط بدون نقطة.`);
  setGame(sock,chat,{type:'anime-image',answer:item.name,displayAnswer:item.name});
  try{
    const url=await jikanImage(item);
    if(url){
      const ok=await media.sendRemoteImage(sock,chat,url,caption,[],`anime-${item.id}`);
      if(ok)return true;
    }
    if(fs.existsSync(localFile)){
      await sock.sendMessage(chat,{image:fs.readFileSync(localFile),caption});
      return true;
    }
    cancel(chat);
    await media.sendCard(sock,chat,frame('⚠️ تعذر إرسال الصورة','لا توجد صورة محلية لهذه الفعالية. لم تبدأ الفعالية.'));
  }catch(e){
    try{
      if(fs.existsSync(localFile)){
        await sock.sendMessage(chat,{image:fs.readFileSync(localFile),caption});
        return true;
      }
    }catch{}
    cancel(chat);
    await media.sendCard(sock,chat,frame('⚠️ تعذر إرسال الصورة','تعذر إرسال الصورة. لم تبدأ الفعالية.'));
  }
  return true;
}
async function startCollect(sock,chat){if(isBusy(chat))return false;const item=takeUnused('anime:collect',animeCharacters);if(!item)return 'finished';setGame(sock,chat,{type:'collect',answer:item.name,displayAnswer:item.name});await media.sendCard(sock,chat,frame('🧩 تجميع اسم شخصية',`رتّب الحروف واكتب اسم الشخصية:\n\n*${shuffleChars(item.name)}*\n\n⏳ 45 ثانية • 🐉 +1 • ⚡ +20 XP`));return true}
async function startSplit(sock,chat){if(isBusy(chat))return false;const item=takeUnused('anime:split',animeCharacters);if(!item)return 'finished';setGame(sock,chat,{type:'split',answer:item.name,displayAnswer:item.name});await media.sendCard(sock,chat,frame('🔤 تفكيك اسم شخصية',`اكتب الاسم بشكل صحيح من الحروف التالية:\n\n*${[...item.name.replace(/\s/g,'')].join('  •  ')}*\n\n⏳ 45 ثانية • 🐉 +1 • ⚡ +20 XP`));return true}
async function startFlag(sock,chat){if(isBusy(chat))return false;const item=takeUnused('geo:flag',countries);if(!item)return 'finished';setGame(sock,chat,{type:'flag',answer:item.country,displayAnswer:item.country});const url=`https://flagcdn.com/w640/${item.code}.png`;const caption=frame('🌍 خمن الدولة من العلم',`ما اسم هذه الدولة؟\n\n⏳ 45 ثانية\n🐉 +1 كرة تنين • ⚡ +20 XP • 💰 +15`);const ok=await media.sendRemoteImage(sock,chat,url,caption,[],`flag-${item.code}`);if(!ok){cancel(chat);await media.sendCard(sock,chat,frame('⚠️ تعذر تحميل العلم','تعذر تنزيل صورة العلم حالياً. لم تُحسب الفعالية، جرّب *.اعلام* مرة ثانية.'))}return true}
async function startCapital(sock,chat){if(isBusy(chat))return false;const item=takeUnused('geo:capital',countries);if(!item)return 'finished';setGame(sock,chat,{type:'capital',answer:item.capital,displayAnswer:item.capital});await media.sendCard(sock,chat,frame('🏙️ فعالية العواصم',`❓ ما عاصمة *${item.country}*؟\n\n⏳ 45 ثانية\n🐉 +1 كرة تنين • ⚡ +20 XP`));return true}
async function startQuiz(sock,chat,religionOnly=false){if(isBusy(chat))return false;const bank=religionOnly?religious:questions;const item=takeUnused(religionOnly?'quiz:religious':'quiz:all',bank);if(!item)return 'finished';setGame(sock,chat,{type:religionOnly?'religion':'quiz',answer:item.a,displayAnswer:item.a});await media.sendCard(sock,chat,frame(religionOnly?'🕌 سؤال ديني':'🧠 بنك الأسئلة',`❓ ${item.q}\n\n📚 القسم: ${item.category||'عام'}\n⏳ 45 ثانية\n🐉 +1 كرة تنين • ⚡ +20 XP • 💰 +15`));return true}
async function startMath(sock,chat){if(isBusy(chat))return false;const db=readJson(USED,{});const idx=(db['math:index']||0)+1;db['math:index']=idx;writeJson(USED,db);const a=2+Math.floor(Math.random()*40),b=2+Math.floor(Math.random()*30),ops=['+','-','×'];const op=ops[Math.floor(Math.random()*ops.length)];let ans,q;if(op==='+'){ans=a+b;q=`${a} + ${b}`}else if(op==='-'){const x=Math.max(a,b),y=Math.min(a,b);ans=x-y;q=`${x} - ${y}`}else{const x=2+Math.floor(Math.random()*12),y=2+Math.floor(Math.random()*12);ans=x*y;q=`${x} × ${y}`}setGame(sock,chat,{type:'math',answer:String(ans),displayAnswer:String(ans)});await media.sendCard(sock,chat,frame('🔢 فعالية الرياضيات',`احسب بسرعة:\n\n*${q} = ؟*\n\n⏳ 45 ثانية • 🐉 +1 • ⚡ +20 XP`));return true}
async function startSpeed(sock,chat){if(isBusy(chat))return false;const words=['Immortal','غوكو','سوبر سايان','كرات التنين','الانمي','المحارب الخارق','كاميها ميها','دراغون بول','اسطورة القروب','السرعة الخارقة'];const db=readJson(USED,{});const used=new Set(db['speed:words']||[]);const avail=words.filter(x=>!used.has(x));if(!avail.length)return 'finished';const word=avail[Math.floor(Math.random()*avail.length)];db['speed:words']=[...(db['speed:words']||[]),word];writeJson(USED,db);setGame(sock,chat,{type:'speed',answer:word,displayAnswer:word});await media.sendCard(sock,chat,frame('⚡ أسرع كتابة',`أول شخص يكتب الجملة التالية *بنفس الشكل* يفوز:\n\n*${word}*\n\n🐉 +1 • ⚡ +20 XP`));return true}
async function startRandom(sock,chat){const starters=[()=>startQuiz(sock,chat,false),()=>startQuiz(sock,chat,true),()=>startAnimeImage(sock,chat),()=>startFlag(sock,chat),()=>startCapital(sock,chat),()=>startCollect(sock,chat),()=>startSplit(sock,chat),()=>startMath(sock,chat),()=>startSpeed(sock,chat)];return starters[Math.floor(Math.random()*starters.length)]()}
async function checkAnswer(sock,msg,text){const chat=msg.key.remoteJid;const game=active.get(chat);if(!game)return false;const n=normalizeArabic(text);if(!n)return false;if(!normalizedAnswers(game).has(n))return false;clearTimeout(game.timer);active.delete(chat);const winner=msg.key.participant||msg.key.remoteJid;const id=cleanId(winner);const u=economy.addReward(id,{balls:1,xp:20,coins:15,win:true});const body=`🎉 *لدينا فائز جديد!*\n\n👤 الفائز:\n@${id}\n\n🎯 الفعالية:\n${game.type}\n\n✅ الإجابة الصحيحة:\n*${game.displayAnswer||game.answer}*\n\n🐉 المكافأة: *+1 كرة تنين*\n⚡ الخبرة: *+20 XP*\n💰 العملات: *+15*\n🏆 انتصاراتك: *${u.wins}*\n⭐ مستواك: *${u.level}*\n👑 لقبك: *${u.title}*`;await media.sendCard(sock,chat,frame('🏆 IMMORTAL WINNER 🏆',body),[winner]);return true}
module.exports={isBusy,cancel,startAnimeImage,startCollect,startSplit,startFlag,startCapital,startQuiz,startMath,startSpeed,startRandom,checkAnswer,frame};
