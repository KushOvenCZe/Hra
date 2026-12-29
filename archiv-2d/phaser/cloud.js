import {initializeApp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {getAuth,signInAnonymously} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {getFirestore,doc,collection,writeBatch,getDoc,serverTimestamp,Timestamp,arrayUnion,addDoc,query,orderBy,limit,onSnapshot} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
export async function connect(config){
 const app=initializeApp(config),auth=getAuth(app),db=getFirestore(app);
 await auth.authStateReady();const uid=(auth.currentUser|| (await signInAnonymously(auth)).user).uid;
 const account=doc(db,"accounts",uid);
 return {
 uid,async account(){return (await getDoc(account)).data()||null},
 async create(role){if(!["rabbit","squirrel"].includes(role))throw Error("Neplatná role");const id=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");const batch=writeBatch(db);batch.set(doc(db,"worlds",id),{members:[uid],roles:{[uid]:role},chapter:0,revision:0,createdAt:serverTimestamp(),expiresAt:Timestamp.fromMillis(Date.now()+23*3600000)});batch.set(account,{worldId:id,role});await batch.commit();const url=new URL(location.href);url.hash="invite="+id+"."+ (role==="rabbit"?"squirrel":"rabbit");return url.href},
 async join(token){const m=/^([a-f0-9]{64})\.(rabbit|squirrel)$/.exec(token);if(!m)throw Error("Neplatná pozvánka");const [,id,role]=m,batch=writeBatch(db);batch.update(doc(db,"worlds",id),{members:arrayUnion(uid),["roles."+uid]:role});batch.set(account,{worldId:id,role});await batch.commit();return {worldId:id,role}},
 async send(id,text){text=text.trim();if(!text||text.length>1000)throw Error("Zpráva musí mít 1–1000 znaků.");await addDoc(collection(db,"worlds",id,"messages"),{sender:uid,text,createdAt:serverTimestamp()})},
 listen(id,callback,onError){return onSnapshot(query(collection(db,"worlds",id,"messages"),orderBy("createdAt","desc"),limit(50)),s=>callback(s.docs.map(d=>({id:d.id,...d.data()})).reverse()),onError)}
 };
}
