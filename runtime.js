const { cleanId } = require('./db');
let ownerJid='';
function setOwner(jid){ ownerJid=jid||''; }
function getOwnerJid(){ return ownerJid; }
function getOwnerId(){ return cleanId(ownerJid); }
module.exports={setOwner,getOwnerJid,getOwnerId};
