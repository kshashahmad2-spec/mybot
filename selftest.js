const fs=require('fs');
const path=require('path');
const content=require('./content');
const must=['index.js','commands.js','games.js','economy.js','protection.js','media.js','db.js','runtime.js','stats.js','config.js'];
let ok=true;
for(const f of must){if(!fs.existsSync(path.join(__dirname,f))){console.error('MISSING',f);ok=false}}
function countImages(dir){return fs.existsSync(dir)?fs.readdirSync(dir).filter(x=>/\.(png|jpe?g|webp)$/i.test(x)).length:0}
const cards=countImages(path.join(__dirname,'images','goku-cards-clean'));
const animeLocal=countImages(path.join(__dirname,'images','anime-local'));
const checks={anime:content.animeCharacters?.length,countries:content.countries?.length,questions:content.questions?.length,religious:content.religious?.length,stories:content.stories?.length,cards,animeLocal};
console.log('SELFTEST',checks);
if(checks.anime!==80||checks.countries!==80||checks.questions!==500||checks.religious!==30||checks.stories!==30||cards<12||animeLocal!==80)ok=false;
if(!ok)process.exit(1);
console.log('✅ SELFTEST PASSED');
