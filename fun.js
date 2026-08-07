const {stories}=require('./content');
const {readJson,writeJson}=require('./db');
const FILE='./data/used.json';
function take(namespace,arr){const db=readJson(FILE,{}),used=new Set(db[namespace]||[]),a=arr.filter(x=>!used.has(x.id));if(!a.length)return null;const x=a[Math.floor(Math.random()*a.length)];db[namespace]=[...(db[namespace]||[]),x.id];writeJson(FILE,db);return x;}
const jokes=['واحد راح للدكتور قاله كل ما أشرب شاي عيني توجعني، قاله شيل الملعقة من الكاسة 😂','واحد سأل صاحبه: ليش الكمبيوتر بردان؟ قاله فاتح Windows 😂','كسلان حط المنبه بعيد عشان يقوم يطفيه... نام جنبه من البداية 😭','واحد دخل امتحان ذكاء وطلع يقول: الأسئلة شخصية زيادة 😂','بخيل شغّل المكيف خمس دقايق وصوّر الجو عشان يرجع يشوفه بعدين 😂'];
const wisdom=['لا تقارن بدايتك بمنتصف طريق شخص آخر.','الاحترام لا يكلف شيئاً لكنه يساوي كثيراً.','الاستمرار الصغير أفضل من الحماس الذي ينطفئ بسرعة.','تعلم من الخطأ، ولا تسكن داخله.','الكلمة الطيبة قد تغيّر يوم شخص كامل.'];
const facts=['🐙 للأخطبوط ثلاثة قلوب.','🌍 معظم سطح الأرض مغطى بالماء.','🐝 للنحلة خمس عيون.','🪐 المشتري أكبر كواكب المجموعة الشمسية.','🧠 الدماغ يستهلك جزءاً ملحوظاً من طاقة الجسم رغم صغر حجمه.'];
const challenges=['🎯 اذكر 3 شخصيات أنمي تحبها.','🎯 اختر شخصاً بالقروب وقل له شيئاً إيجابياً.','🎯 اكتب اسم دولة تبدأ بآخر حرف من اسمك.','🎯 اذكر 5 عواصم خلال 20 ثانية.','🎯 ممنوع تستخدم حرف الألف في رسالتك القادمة 😂'];
function random(a){return a[Math.floor(Math.random()*a.length)]}
function story(){const x=take('fun:stories',stories);return x?x.text:'✅ خلصت الـ30 سالفة كلها بدون تكرار.'}
module.exports={story,joke:()=>random(jokes),wisdom:()=>random(wisdom),fact:()=>random(facts),challenge:()=>random(challenges)};
