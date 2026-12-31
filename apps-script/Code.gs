/**
 * GitChat Apps Script backend. Bound to a Google Spreadsheet.
 * Deploy as Web App; this is a polling API, not a WebSocket server.
 */
const TABLES = {
  Users:["id","username","displayName","email","passwordHash","salt","avatar","bio","status","lastSeen","createdAt"],
  Sessions:["token","userId","createdAt","expiresAt"],
  Chats:["id","type","title","createdBy","createdAt","updatedAt"],
  ChatMembers:["chatId","userId","role","joinedAt","lastReadAt"],
  Messages:["id","chatId","senderId","text","attachmentIds","replyTo","editedAt","deletedAt","createdAt"],
  Attachments:["id","messageId","ownerId","name","mimeType","base64","size","createdAt"],
  Signals:["id","fromUser","toUser","chatId","kind","payload","createdAt","expiresAt"]
};
function doGet(e) {
  try {
    const p=e.parameter||{}, userId=p.token?auth_(p.token):"";
    if(p.action==="setup") return out_(setup_());
    if(p.action==="me") return out_({ok:true,user:publicUser_(userId)});
    if(p.action==="chats") return out_(chats_(userId));
    if(p.action==="users") return out_(users_(userId,p.q||""));
    if(p.action==="signals") return out_(signals_(userId,p.after||""));
    if(p.action==="messages") return out_(messages_(userId,p.chatId,p.after||""));
    return out_({ok:false,error:"Unknown GET action"});
  } catch(err) { return out_({ok:false,error:String(err.message||err)}); }
}
function doPost(e) {
  try {
    const b=JSON.parse((e.postData&&e.postData.contents)||"{}"); let r;
    switch(b.action) {
      case "setup": r=setup_(); break;
      case "register": r=register_(b); break;
      case "login": r=login_(b); break;
      case "heartbeat": r=heartbeat_(auth_(b.token)); break;
      case "createChat": r=createChat_(auth_(b.token),b); break;
      case "sendMessage": r=sendMessage_(auth_(b.token),b); break;
      case "uploadAttachment": r=uploadAttachment_(auth_(b.token),b); break;
      case "sendSignal": r=sendSignal_(auth_(b.token),b); break;
      default: throw new Error("Unknown POST action");
    }
    return out_(r);
  } catch(err) { return out_({ok:false,error:String(err.message||err)}); }
}
function setup_() {
  const ss=getSpreadsheet_();
  Object.keys(TABLES).forEach(n=>{
    let s=ss.getSheetByName(n); if(!s)s=ss.insertSheet(n);
    const h=TABLES[n];
    if(s.getLastRow()===0)s.appendRow(h);
    else if(s.getRange(1,1,1,h.length).getValues()[0].join("|")!==h.join("|")) throw new Error("Unexpected columns in "+n);
    s.setFrozenRows(1);
  });
  return {ok:true,sheets:Object.keys(TABLES)};
}
function register_(b) {
  const name=String(b.username||"").trim().toLowerCase(), pass=String(b.password||"");
  if(!/^[a-z0-9_]{3,24}$/.test(name))throw new Error("Username must be 3-24 chars: a-z, 0-9, underscore.");
  if(pass.length<8)throw new Error("Password must be at least 8 characters.");
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const s=sh_("Users"); if(find_(s,"username",name))throw new Error("Username is already taken.");
    const id=Utilities.getUuid(), salt=Utilities.getUuid(), now=new Date().toISOString();
    s.appendRow([id,name,String(b.displayName||name).slice(0,60),String(b.email||"").slice(0,254),hash_(pass,salt),salt,String(b.avatar||""),"","offline",now,now]);
    return newSession_(id);
  } finally {lock.releaseLock();}
}
function login_(b) {
  const s=sh_("Users"), row=find_(s,"username",String(b.username||"").trim().toLowerCase());
  if(!row)throw new Error("Invalid username or password.");
  const u=obj_(s,row); if(hash_(String(b.password||""),u.salt)!==u.passwordHash)throw new Error("Invalid username or password.");
  return newSession_(u.id);
}
function newSession_(id) {
  const now=new Date(), exp=new Date(now.getTime()+30*86400000), token=Utilities.getUuid().replace(/-/g,"")+Utilities.getUuid().replace(/-/g,"");
  sh_("Sessions").appendRow([token,id,now.toISOString(),exp.toISOString()]);
  heartbeat_(id); return {ok:true,token,expiresAt:exp.toISOString(),user:publicUser_(id)};
}
function auth_(token) {
  if(!token)throw new Error("Authentication required.");
  const s=sh_("Sessions"), row=find_(s,"token",String(token)); if(!row)throw new Error("Session expired.");
  const v=obj_(s,row); if(new Date(v.expiresAt).getTime()<Date.now())throw new Error("Session expired.");
  return v.userId;
}
function heartbeat_(id) {
  const s=sh_("Users"),r=find_(s,"id",id); if(!r)throw new Error("User not found.");
  s.getRange(r,9,1,2).setValues([["online",new Date().toISOString()]]); return {ok:true};
}
function createChat_(uid,b) {
  const members=Array.from(new Set([uid].concat((b.memberIds||[]).map(String))));
  if(members.length<2)throw new Error("A chat needs at least two members.");
  members.forEach(id=>{if(!find_(sh_("Users"),"id",id))throw new Error("Unknown member: "+id);});
  const id=Utilities.getUuid(),now=new Date().toISOString();
  sh_("Chats").appendRow([id,members.length>2?"group":"direct",String(b.title||"").slice(0,100),uid,now,now]);
  members.forEach(m=>sh_("ChatMembers").appendRow([id,m,m===uid?"owner":"member",now,""]));
  return {ok:true,chatId:id};
}
function chats_(uid) {
  const members=all_(sh_("ChatMembers")).filter(x=>x.userId===uid), allChats=all_(sh_("Chats")), allMembers=all_(sh_("ChatMembers"));
  return {ok:true,chats:members.map(m=>{const c=allChats.find(x=>x.id===m.chatId);return c?Object.assign({},c,{members:allMembers.filter(x=>x.chatId===c.id).map(x=>x.userId)}):null;}).filter(Boolean)};
}
function users_(uid,q) {
  if(!uid) throw new Error("Authentication required.");
  const query=String(q||"").trim().toLowerCase();
  if(query.length<2) return {ok:true,users:[]};
  const users=all_(sh_("Users")).filter(u=>u.id!==uid&&(u.username.toLowerCase().includes(query)||String(u.displayName||"").toLowerCase().includes(query))).slice(0,20).map(u=>({id:u.id,username:u.username,displayName:u.displayName,avatar:u.avatar,status:u.status,lastSeen:u.lastSeen}));
  return {ok:true,users};
}
function sendSignal_(uid,b) {
  const to=String(b.toUser||""), chatId=String(b.chatId||""), kind=String(b.kind||"");
  if(!["offer","answer","ice","key","hangup"].includes(kind)) throw new Error("Invalid signal kind.");
  requireMember_(uid,chatId); requireMember_(to,chatId);
  const payload=JSON.stringify(b.payload||{}); if(payload.length>12000) throw new Error("Signal payload too large.");
  const now=new Date(), id=Utilities.getUuid();
  sh_("Signals").appendRow([id,uid,to,chatId,kind,payload,now.toISOString(),new Date(now.getTime()+10*60*1000).toISOString()]);
  return {ok:true,id};
}
function signals_(uid,after) {
  if(!uid) throw new Error("Authentication required.");
  const now=Date.now(), rows=all_(sh_("Signals")).filter(s=>s.toUser===uid&&new Date(s.expiresAt).getTime()>now&&(!after||s.createdAt>after));
  return {ok:true,signals:rows.map(s=>({id:s.id,fromUser:s.fromUser,chatId:s.chatId,kind:s.kind,payload:JSON.parse(s.payload),createdAt:s.createdAt}))};
}
function messages_(uid,cid,after) {
  requireMember_(uid,cid);
  return {ok:true,messages:all_(sh_("Messages")).filter(m=>m.chatId===cid&&(!after||m.createdAt>after)&&!m.deletedAt)};
}
function sendMessage_(uid,b) {
  requireMember_(uid,String(b.chatId||""));
  const text=String(b.text||""), attachments=b.attachmentIds||[];
  if(!text.trim()&&!attachments.length)throw new Error("Message is empty.");
  if(text.length>10000)throw new Error("Message is too long.");
  const id=Utilities.getUuid(),now=new Date().toISOString();
  sh_("Messages").appendRow([id,b.chatId,uid,text,JSON.stringify(attachments),String(b.replyTo||""),"","",now]);
  const cr=find_(sh_("Chats"),"id",b.chatId); if(cr)sh_("Chats").getRange(cr,6).setValue(now);
  return {ok:true,message:{id,chatId:b.chatId,senderId:uid,text,attachmentIds:attachments,replyTo:b.replyTo||"",createdAt:now}};
}
function uploadAttachment_(uid,b) {
  const data=String(b.base64||"").replace(/^data:[^,]*;base64,/,""), bytes=Utilities.base64Decode(data);
  if(bytes.length>35000)throw new Error("Initial Sheets attachment limit is 35 KB; larger files need Drive storage.");
  const id=Utilities.getUuid(),now=new Date().toISOString();
  sh_("Attachments").appendRow([id,"",uid,String(b.name||"file").slice(0,180),String(b.mimeType||"application/octet-stream"),data,bytes.length,now]);
  return {ok:true,attachmentId:id};
}
function requireMember_(uid,cid){if(!find2_(sh_("ChatMembers"),"chatId",cid,"userId",uid))throw new Error("Not a member of this chat.");}
function publicUser_(id){const s=sh_("Users"),r=find_(s,"id",id);if(!r)throw new Error("User not found.");const u=obj_(s,r);delete u.passwordHash;delete u.salt;return u;}
function hash_(p,s){return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s+p,Utilities.Charset.UTF_8));}
function getSpreadsheet_(){const id=PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");const ss=id?SpreadsheetApp.openById(id):SpreadsheetApp.getActiveSpreadsheet();if(!ss)throw new Error("Spreadsheet not configured. In Apps Script: Project Settings → Script Properties, set SPREADSHEET_ID to your Google Sheets ID.");return ss;}
function sh_(n){const s=getSpreadsheet_().getSheetByName(n);if(!s)throw new Error("Run setup first; missing sheet "+n);return s;}
function all_(s){const v=s.getDataRange().getValues(),h=v[0]||[];return v.slice(1).filter(r=>r[0]!=="").map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i] instanceof Date?r[i].toISOString():r[i]])));}
function find_(s,k,v){return find2_(s,k,v,null,null);}
function find2_(s,k,v,k2,v2){const a=s.getDataRange().getValues(),h=a[0]||[],i=h.indexOf(k),j=k2?h.indexOf(k2):-1;for(let n=1;n<a.length;n++)if(String(a[n][i])===String(v)&&(j<0||String(a[n][j])===String(v2)))return n+1;return 0;}
function obj_(s,r){const v=s.getRange(r,1,1,s.getLastColumn()).getValues()[0],h=s.getRange(1,1,1,s.getLastColumn()).getValues()[0];return Object.fromEntries(h.map((k,i)=>[k,v[i] instanceof Date?v[i].toISOString():v[i]]));}
function out_(v){return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON);}
