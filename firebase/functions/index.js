"use strict";
const {onCall,HttpsError}=require("firebase-functions/v2/https");
const {initializeApp}=require("firebase-admin/app");
const {getFirestore,FieldValue,Timestamp}=require("firebase-admin/firestore");
const {randomBytes,createHash}=require("node:crypto");
initializeApp();const db=getFirestore();
const options={region:"europe-west1",maxInstances:3};
function uidOf(req){if(!req.auth)throw new HttpsError("unauthenticated","Nejdříve se přihlas.");return req.auth.uid}
const hash=t=>createHash("sha256").update(t).digest("hex");
exports.createWorld=onCall(options,async req=>{
 const uid=uidOf(req),role=req.data?.role;
 if(!["rabbit","squirrel"].includes(role))throw new HttpsError("invalid-argument","Vyber postavu.");
 const world=db.collection("worlds").doc(),account=db.collection("accounts").doc(uid),token=randomBytes(32).toString("base64url"),invite=db.collection("invites").doc(hash(token));
 await db.runTransaction(async tx=>{const a=await tx.get(account);if(a.exists)throw new HttpsError("already-exists","Už máš společný svět.");tx.create(world,{members:[uid],roles:{[uid]:role},chapter:0,revision:0,createdAt:FieldValue.serverTimestamp()});tx.create(account,{worldId:world.id,role});tx.create(invite,{worldId:world.id,creator:uid,expiresAt:Timestamp.fromMillis(Date.now()+86400000)});});
 return {worldId:world.id,token};
});
exports.joinWorld=onCall(options,async req=>{
 const uid=uidOf(req),token=req.data?.token;
 if(typeof token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token))throw new HttpsError("invalid-argument","Neplatná pozvánka.");
 const invite=db.collection("invites").doc(hash(token)),account=db.collection("accounts").doc(uid);
 return db.runTransaction(async tx=>{const [i,a]=await Promise.all([tx.get(invite),tx.get(account)]);if(a.exists)throw new HttpsError("already-exists","Už máš společný svět.");if(!i.exists||i.data().expiresAt.toMillis()<=Date.now())throw new HttpsError("not-found","Pozvánka je neplatná nebo vypršela.");const d=i.data(),world=db.collection("worlds").doc(d.worldId),w=await tx.get(world);if(!w.exists||w.data().members.length!==1||w.data().members[0]!==d.creator||uid===d.creator)throw new HttpsError("failed-precondition","Svět není dostupný.");const role=w.data().roles[d.creator]==="rabbit"?"squirrel":"rabbit";tx.update(world,{members:[d.creator,uid],roles:{...w.data().roles,[uid]:role}});tx.create(account,{worldId:world.id,role});tx.delete(invite);return {worldId:world.id,role};});
});
