(()=>{"use strict";
const key="nerozlucni.phaser.save.v1";
function load(){let old=0;try{old=Number(localStorage.getItem("nerozlucni.phaser.chapter"))||0;const s=JSON.parse(localStorage.getItem(key));if(s?.version===1)return {version:1,chapter:Math.max(0,Math.min(6,Math.floor(Number(s.chapter)||0))),position:Number.isFinite(s.position)?Math.max(32,Math.min(2368,s.position)):100,worldId:typeof s.worldId==="string"?s.worldId:null}}catch{}return {version:1,chapter:Math.max(0,Math.min(6,Math.floor(old))),position:100,worldId:null}}
let state=load();function persist(){try{localStorage.setItem(key,JSON.stringify(state));return true}catch{return false}}
window.GameSave=Object.freeze({read:()=>({...state}),position(x){if(!Number.isFinite(x))return false;state.position=Math.max(32,Math.min(2368,x));return persist()},completeLocal(next){if(state.worldId!==null||next!==state.chapter+1||next>6)return false;state.chapter=next;return persist()},canCompleteLocal:()=>state.worldId===null});
})();