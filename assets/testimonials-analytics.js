/* Phase 2E: testimonial analytics. Main site delegates to its existing consent-gated collector; gallery owns its single GA4 tag. */
(function(){
"use strict";
if(location.origin!=="https://zosql.github.io"||!/^\/reverse-recruiting-services\/(?:index\.html|testimonials(?:\/index\.html|\/)?)?$/.test(location.pathname)||window.SS_TESTIMONIAL_ANALYTICS)return;
const gallery=/^\/reverse-recruiting-services\/testimonials(?:\/index\.html|\/)?$/.test(location.pathname);
const pageId=gallery?"sirat_testimonials":"sirat_services",params=new URLSearchParams(location.search),test=params.get("jl_test")==="1",measurement="G-5XBS7EEQGQ";
let galleryReady=false,galleryStarted=false;
const viewed=new Set(),watched=new Map();
function safeReferrer(){try{return document.referrer?new URL(document.referrer).origin:""}catch{return ""}}
const safePath=()=>location.origin+location.pathname;
function cleanCampaign(key){
 const value=params.get(key)||"";
 return /^[a-zA-Z0-9_.-]{1,64}$/.test(value)&&!/\d(?:[._-]?\d){9,}/.test(value)?value:"";
}
function startGallery(){
 if(!gallery||test||galleryReady)return;
 galleryReady=true;
 window.dataLayer=window.dataLayer||[];
 window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
 window.gtag("js",new Date());
 window.gtag("config",measurement,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:safePath(),page_referrer:safeReferrer(),campaign_source:cleanCampaign("utm_source")||undefined,campaign_medium:cleanCampaign("utm_medium")||undefined,campaign_name:cleanCampaign("utm_campaign")||undefined});
 const script=document.createElement("script");script.async=true;script.src="https://www.googletagmanager.com/gtag/js?id="+measurement;document.head.append(script);
}
function enabled(){return !test&&(gallery?galleryReady:window.SS_TESTIMONIAL_HOST?.enabled()===true);}
function emit(name,data={}){
 if(!enabled())return false;
 if(!gallery)return window.SS_TESTIMONIAL_HOST.emit(name,data);
 window.gtag("event",name,{...data,page_id:pageId,source_code:"SS-WEB",event_schema_version:"2",test_mode:"normal",page_location:safePath(),page_referrer:safeReferrer(),send_to:measurement});
 return true;
}
const serviceCode=code=>/^\d{2}A?$/.test(code)&&Number(code.slice(0,2))>=1&&Number(code.slice(0,2))<=10?"svc_"+code.slice(0,2):"multi_service";
function evidenceId(item){
 if(!item||item.qaOnly||item.status!=="approved"||!item.image)return null;
 // Keep the accepted QA ID namespace stable across both environments.
 const path=new URL(item.image,"https://zosql.github.io/sirat-search-qa/").pathname;
 // Stable ID of the approved screenshot, independent of group, slot or rank.
 let hash=2166136261;for(let i=0;i<path.length;i++)hash=Math.imul(hash^path.charCodeAt(i),16777619);
 return "ev_"+(hash>>>0).toString(16).padStart(8,"0");
}
const evidenceType=type=>({"Testimonial":"testimonial","Success story":"success_story","Referral":"referral"}[type]||"testimonial");
function context(item,surface,code){
 const evidence_id=evidenceId(item);if(!evidence_id)return null;
 return {evidence_id,testimonial_surface:surface,evidence_type:evidenceType(item.type),service_code:serviceCode(code)};
}
function galleryContext(item,groups){
 const data=context(item,"gallery","");if(!data)return null;
 const codes=new Set(groups.filter(g=>g.items.some(i=>evidenceId(i)===data.evidence_id)).map(g=>serviceCode(g.code)));
 data.service_code=codes.size===1?[...codes][0]:"multi_service";return data;
}
const key=data=>data.testimonial_surface+"|"+data.evidence_id;
function cancel(state){clearTimeout(state.timer);state.timer=null;}
function visible(node){
 if(!node.isConnected||document.visibilityState!=="visible"||node.closest("[hidden]")||!node.getClientRects().length)return false;
 const r=node.getBoundingClientRect(),w=document.documentElement.clientWidth,h=document.documentElement.clientHeight;
 const area=r.width*r.height,intersection=Math.max(0,Math.min(r.right,w)-Math.max(r.left,0))*Math.max(0,Math.min(r.bottom,h)-Math.max(r.top,0));
 return area>0&&intersection/area>=0.5;
}
function arm(node,state){
 if(!enabled()||state.timer!==null||!state.eligible||viewed.has(key(state.data))||!visible(node))return;
 state.timer=setTimeout(()=>{
  state.timer=null;if(!state.eligible||!visible(node)||viewed.has(key(state.data)))return;
  if(emit("testimonial_viewed",state.data))viewed.add(key(state.data));
 },1000);
}
const observer=typeof IntersectionObserver==="function"?new IntersectionObserver(entries=>{
 for(const entry of entries){const state=watched.get(entry.target);if(!state)continue;
  state.eligible=entry.isIntersecting&&entry.intersectionRatio>=0.5;
  if(state.eligible)arm(entry.target,state);else cancel(state);
 }
},{threshold:[0,0.5,1]}):null;
function watch(node,data){
 if(!observer||!data||viewed.has(key(data)))return;
 watched.set(node,{data,eligible:false,timer:null});observer.observe(node);
}
function unwatchWithin(root){
 for(const [node,state] of watched)if(root.contains(node)){cancel(state);observer.unobserve(node);watched.delete(node);}
}
function refresh(){for(const [node,state] of watched){cancel(state);if(document.visibilityState==="visible")arm(node,state);}}
document.addEventListener("visibilitychange",refresh);
// Existing main-site consent buttons keep their original onclick handlers; re-arm only after current consent state changes.
if(!gallery)for(const id of ["allow-analytics","decline-analytics"])document.getElementById(id)?.addEventListener("click",()=>setTimeout(refresh,0));
function enlarged(data){if(data)emit("testimonial_enlarged",data);}
function serviceClicked(data,code){if(data)emit("testimonial_service_clicked",{...data,service_code:serviceCode(code)});}
function galleryOpened(groups){
 if(!gallery||test||galleryStarted)return;
 galleryStarted=true;startGallery();
 const match=location.hash.match(/^#feedback-(\w+)$/);
 const code=match&&groups.some(g=>g.code===match[1])?serviceCode(match[1]):"multi_service";
 emit("page_view",{testimonial_surface:"gallery",page_location:location.origin+location.pathname});
 emit("testimonial_gallery_opened",{testimonial_surface:"gallery",service_code:code});refresh();
}
window.SS_TESTIMONIAL_ANALYTICS=Object.freeze({evidenceId,serviceCode,context,galleryContext,watch,unwatchWithin,enlarged,serviceClicked,galleryOpened});
})();
