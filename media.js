const fs=require('fs');
const path=require('path');
const axios=require('axios');
const crypto=require('crypto');
const {readJson,writeJson}=require('./db');
const CACHE='./data/media_cache.json';
const LOCAL_DIR=path.join(__dirname,'images','goku-cards-clean');
const REMOTE_CACHE=path.join(__dirname,'images','remote-cache');

function localCards(){
  try{
    if(!fs.existsSync(LOCAL_DIR))return [];
    return fs.readdirSync(LOCAL_DIR)
      .filter(x=>/\.(png|jpe?g|webp)$/i.test(x))
      .map(x=>path.join(LOCAL_DIR,x));
  }catch{return []}
}

function randomLocalCard(){
  const cards=localCards();
  return cards.length?cards[Math.floor(Math.random()*cards.length)]:null;
}

function cachePath(url,key=''){
  fs.mkdirSync(REMOTE_CACHE,{recursive:true});
  const hash=crypto.createHash('sha1').update(key||url).digest('hex');
  return path.join(REMOTE_CACHE,`${hash}.jpg`);
}

async function fetchImageBuffer(url,key=''){
  if(!url)return null;
  const file=cachePath(url,key);
  try{
    if(fs.existsSync(file)&&fs.statSync(file).size>500)return fs.readFileSync(file);
  }catch{}
  for(let attempt=1;attempt<=2;attempt++){
    try{
      const r=await axios.get(url,{
        responseType:'arraybuffer',
        timeout:15000,
        maxContentLength:8*1024*1024,
        headers:{
          'User-Agent':'Mozilla/5.0 ImmortalBot/5.2',
          'Accept':'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'
        }
      });
      const buf=Buffer.from(r.data);
      if(buf.length<500)throw new Error('الصورة صغيرة/فارغة');
      try{fs.writeFileSync(file,buf)}catch{}
      return buf;
    }catch(e){
      if(attempt===2)console.log('Remote image:',e.message);
      await new Promise(r=>setTimeout(r,450*attempt));
    }
  }
  return null;
}

async function getGokuImages(){
  const local=localCards();
  if(local.length)return local;
  const db=readJson(CACHE,{}); const now=Date.now();
  if(Array.isArray(db.goku)&&db.goku.length>=3&&now-(db.gokuAt||0)<6*3600000)return db.goku;
  try{
    const r=await axios.get('https://api.jikan.moe/v4/characters',{params:{q:'Goku',limit:20},timeout:10000,headers:{'User-Agent':'ImmortalBot/5.2'}});
    const urls=(r.data?.data||[]).map(x=>x.images?.jpg?.large_image_url||x.images?.jpg?.image_url).filter(Boolean);
    if(urls.length){db.goku=[...new Set(urls)];db.gokuAt=now;writeJson(CACHE,db);return db.goku;}
  }catch(e){console.log('Goku image fetch:',e.message)}
  return db.goku||[];
}

async function randomGoku(){
  const a=await getGokuImages();
  return a.length?a[Math.floor(Math.random()*a.length)]:null;
}

async function sendCard(sock,chat,caption,mentions=[]){
  const local=randomLocalCard();
  if(local){
    try{return await sock.sendMessage(chat,{image:fs.readFileSync(local),caption,mentions});}
    catch(e){console.log('Local card:',e.message)}
  }
  return sock.sendMessage(chat,{text:caption,mentions});
}

async function sendRemoteImage(sock,chat,url,caption='',mentions=[],key=''){
  const buf=await fetchImageBuffer(url,key||url);
  if(!buf)return false;
  await sock.sendMessage(chat,{image:buf,caption,mentions});
  return true;
}

module.exports={randomGoku,sendCard,sendRemoteImage,fetchImageBuffer,localCards,randomLocalCard};
