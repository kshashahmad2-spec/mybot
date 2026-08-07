const {default:makeWASocket,useMultiFileAuthState,DisconnectReason}=require('@whiskeysockets/baileys');
const pino=require('pino');
const qrcode=require('qrcode-terminal');
const config=require('./config');
const runtime=require('./runtime');
const commands=require('./commands');
const games=require('./games');
const stats=require('./stats');
const protection=require('./protection');
const media=require('./media');
const {readJson,cleanId,getText}=require('./db');

const MUTED='./data/muted.json',SETTINGS='./data/settings.json';
const processed=new Map();
const outgoing=new Map();
let reconnectTimer=null;
let bootAt=Date.now();
let connectedAt=0;

function remember(map,id,ttl=120000){if(!id)return;map.set(id,Date.now()+ttl)}
function seen(map,id){const exp=map.get(id);if(!exp)return false;if(exp<Date.now()){map.delete(id);return false}return true}
function cleanup(){const now=Date.now();for(const [k,v] of processed)if(v<now)processed.delete(k);for(const [k,v] of outgoing)if(v<now)outgoing.delete(k)}
setInterval(cleanup,60000).unref();
function tsMs(msg){const t=msg?.messageTimestamp;if(!t)return Date.now();if(typeof t==='number')return t*1000;if(typeof t==='string')return Number(t)*1000;if(typeof t?.toNumber==='function')return t.toNumber()*1000;return Date.now()}
function senderJid(msg){return msg.key.fromMe?runtime.getOwnerJid():(msg.key.participant||msg.key.remoteJid||'')}
function isMuted(msg){const chat=msg.key.remoteJid||'';if(!chat.endsWith('@g.us'))return false;const id=cleanId(senderJid(msg));if(id===runtime.getOwnerId())return false;const elites=readJson('./data/elite.json',[]);if(Array.isArray(elites)&&elites.some(x=>cleanId(x)===id))return false;const arr=readJson(MUTED,[]);return Array.isArray(arr)&&arr.some(x=>x.group===chat&&cleanId(x.user||x.userJid)===id)}
function welcomeEnabled(group){const s=readJson(SETTINGS,{});return s[group]?.welcome!==false}
async function sendWelcome(sock,group,jid){const id=cleanId(jid);const meta=await sock.groupMetadata(group).catch(()=>null);const text=`🌟 نورتنا Immortal 🌟\n\nيا هلا ومية مرحبا @${id} ❤️\nنورت القروب وزاد نور بوجودك.\n\n👤 العضو: @${id}\n🏠 القروب: ${meta?.subject||'Immortal'}\n👥 عدد الأعضاء: ${meta?.participants?.length||0}\n\n🎌 عندنا فعاليات أنمي وجغرافيا وأسئلة سرعة.\n🐉 اجمع كرات التنين وارفع مستواك ولقبك.\n🤖 اكتب *.اوامر* لتشوف كل شيء.\n\nنتمنى لك وقت ممتع ومحترم معنا ❤️\n⚡ Welcome to Immortal ⚡`;let pic=null;try{pic=await sock.profilePictureUrl(jid,'image')}catch{};if(pic){const ok=await media.sendRemoteImage(sock,group,pic,text,[jid],`profile-${id}`);if(ok)return true}return media.sendCard(sock,group,text,[jid])}
async function sendGoodbye(sock,group,jid){const id=cleanId(jid);const meta=await sock.groupMetadata(group).catch(()=>null);const text=`👋 والله مع السلامة @${id}\n\nنتمنى لك كل الخير وين ما رحت ❤️\nكانت لك بصمة في *${meta?.subject||'Immortal'}*.\n\nإذا رجعت بأي وقت، مكانك موجود.\n⚡ Immortal BOT`;let pic=null;try{pic=await sock.profilePictureUrl(jid,'image')}catch{};if(pic){const ok=await media.sendRemoteImage(sock,group,pic,text,[jid],`goodbye-${id}`);if(ok)return true}return media.sendCard(sock,group,text,[jid])}

async function startBot(){
  bootAt=Date.now();
  const {state,saveCreds}=await useMultiFileAuthState('./session');
  const sock=makeWASocket({auth:state,logger:pino({level:'silent'}),browser:['Immortal BOT','Chrome','5.0.0'],markOnlineOnConnect:true,connectTimeoutMs:60000,keepAliveIntervalMs:15000,syncFullHistory:false});
  const originalSend=sock.sendMessage.bind(sock);
  sock.sendMessage=async(...args)=>{const sent=await originalSend(...args);remember(outgoing,sent?.key?.id,180000);return sent};
  sock.ev.on('creds.update',saveCreds);
  sock.ev.on('connection.update',({connection,qr,lastDisconnect})=>{
    if(qr){console.log('📱 امسح QR فقط إذا انتهت الجلسة القديمة:');qrcode.generate(qr,{small:true})}
    if(connection==='open'){runtime.setOwner(sock.user?.id||config.OWNER_FALLBACK);bootAt=Date.now();connectedAt=Date.now();console.log(`✅ Immortal BOT V5.1 CONNECTED | OWNER=${runtime.getOwnerId()||'unknown'}`)}
    if(connection==='close'){const reason=lastDisconnect?.error?.output?.statusCode;console.log('❌ الاتصال أغلق:',reason);if(reason!==DisconnectReason.loggedOut&&!reconnectTimer){reconnectTimer=setTimeout(()=>{reconnectTimer=null;startBot().catch(console.error)},5000)}}
  });
  sock.ev.on('messages.upsert',async({messages})=>{
    for(const msg of messages||[]){
      try{
        if(!msg?.message||msg.key.remoteJid==='status@broadcast')continue;
        const mid=msg.key.id;if(seen(processed,mid))continue;remember(processed,mid,180000);
        if(msg.key.fromMe&&seen(outgoing,mid))continue;
        if(tsMs(msg)<bootAt-config.IGNORE_HISTORY_SECONDS*1000)continue;
        const chat=msg.key.remoteJid||'',text=getText(msg.message)||'',sender=senderJid(msg);
        if(chat.endsWith('@g.us'))stats.inc(chat,sender);
        if(isMuted(msg)){try{await sock.sendMessage(chat,{delete:msg.key})}catch(e){console.log('Mute delete:',e.message)}continue}
        if(await protection.check(sock,msg,text))continue;
        if(!text)continue;
        console.log(`📩 ${chat} | fromMe=${!!msg.key.fromMe} | ${text.slice(0,100)}`);
        if(games.isBusy(chat)){if(await games.checkAnswer(sock,msg,text))continue}
        if(!text.trim().startsWith(config.PREFIX))continue;
        await commands.run(sock,msg,text);
      }catch(e){console.error('❌ معالجة الرسالة:',e.stack||e)}
    }
  });
  sock.ev.on('group-participants.update',async update=>{try{if(!connectedAt||Date.now()-connectedAt<30000)return;const {id:group,participants,action}=update;if(action==='add'&&welcomeEnabled(group))for(const jid of participants)await sendWelcome(sock,group,jid);if(action==='remove')for(const jid of participants)await sendGoodbye(sock,group,jid)}catch(e){console.log('Participant update:',e.message)}});
}
process.on('unhandledRejection',e=>console.error('UNHANDLED:',e));
process.on('uncaughtException',e=>console.error('UNCAUGHT:',e));
startBot().catch(console.error);
