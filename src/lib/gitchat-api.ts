const API_URL = import.meta.env.VITE_GITCHAT_API_URL || "https://script.google.com/macros/s/AKfycbwmFV3gV_jAM6e_JV28fOqfYM2Ued0SZMdJqSLyem_yl7AjP2x6cZqoOT4RMyBMpA5O/exec";
export type ApiResult<T> = T & {ok:boolean;error?:string};
export type User = {id:string;username:string;displayName:string;avatar?:string;status?:string;lastSeen?:string};
export type Chat = {id:string;type:"direct"|"group";title:string;members:string[];updatedAt:string};
export type Message = {id:string;chatId:string;senderId:string;text:string;attachmentIds:string[]|string;replyTo:string;createdAt:string};
async function call<T>(action:string,payload:Record<string,unknown>={},method:"GET"|"POST"="POST"):Promise<ApiResult<T>> {
 if(!API_URL) throw new Error("Set VITE_GITCHAT_API_URL to the Apps Script /exec URL.");
 let url=API_URL; const init:RequestInit={method};
 if(method==="GET"){const q=new URLSearchParams({action,...Object.fromEntries(Object.entries(payload).map(([k,v])=>[k,String(v)]))});url+=(url.includes("?")?"&":"?")+q.toString();}
 else {init.headers={"Content-Type":"text/plain;charset=utf-8"};init.body=JSON.stringify({action,...payload});}
 const res=await fetch(url,init); if(!res.ok)throw new Error("GitChat API HTTP "+res.status);
 const data=await res.json() as ApiResult<T>; if(!data.ok)throw new Error(data.error||"GitChat API error"); return data;
}
export const gitChatApi={
 register:(username:string,password:string,displayName?:string)=>call<{token:string;user:User}>("register",{username,password,displayName}),
 login:(username:string,password:string)=>call<{token:string;user:User}>("login",{username,password}),
 me:(token:string)=>call<{user:User}>("me",{token},"GET"),
 heartbeat:(token:string)=>call<Record<string,never>>("heartbeat",{token}),
 chats:(token:string)=>call<{chats:Chat[]}>("chats",{token},"GET"),
 users:(token:string,query:string)=>call<{users:User[]}>("users",{token,q:query},"GET"),
 messages:(token:string,chatId:string,after="")=>call<{messages:Message[]}>("messages",{token,chatId,after},"GET"),
 createChat:(token:string,memberIds:string[],title="")=>call<{chatId:string}>("createChat",{token,memberIds,title}),
 sendMessage:(token:string,chatId:string,text:string,replyTo="")=>call<{message:Message}>("sendMessage",{token,chatId,text,replyTo}),
 uploadAttachment:(token:string,name:string,mimeType:string,base64:string)=>call<{attachmentId:string}>("uploadAttachment",{token,name,mimeType,base64}),
 sendSignal:(token:string,toUser:string,chatId:string,kind:string,payload:unknown)=>call<{id:string}>("sendSignal",{token,toUser,chatId,kind,payload}),
 signals:(token:string,after="")=>call<{signals:{id:string;fromUser:string;chatId:string;kind:string;payload:unknown;createdAt:string}[]}>("signals",{token,after},"GET")
};
