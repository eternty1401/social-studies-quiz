/* نمایش کسر، توان، اندیس و رادیکال با همان نشانه‌گذاری استودیو — window.richMath(text) */
(function(){
var css=document.createElement('style');css.textContent='.mf{display:inline-block;vertical-align:middle;text-align:center;margin:0 3px;line-height:1.35;direction:ltr;unicode-bidi:isolate}.mf>span{display:block;padding:0 4px}.mf>span:first-child{border-bottom:1.3px solid currentColor}.mr{white-space:nowrap;direction:ltr;unicode-bidi:isolate}.mrb{border-top:1.3px solid currentColor;padding:0 3px;margin-inline-start:1px}.mri{font-size:.6em;vertical-align:super;margin-inline-end:-2px}';document.head.appendChild(css);
function esc(c){return c.replace(/[&<>"']/g,function(x){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]})}
function mFind(s,from,o,c){var d=0;for(var k=from;k<s.length;k++){var ch=s.charAt(k);if(ch===o)d++;else if(ch===c){d--;if(d===0)return k}}return -1}
function mSlash(s){var d=0;for(var k=0;k<s.length;k++){var ch=s.charAt(k);if(ch==="⟨"||ch==="(")d++;else if(ch==="⟩"||ch===")")d--;else if(ch==="/"&&d===0)return k}return -1}
function mTok(str,i){var c=str.charAt(i),e;
 if(c==="⟨"){e=mFind(str,i,"⟨","⟩");if(e>0){var inn=str.slice(i+1,e),sl=mSlash(inn);if(sl>=0)return{k:"f",a:inn.slice(0,sl),b:inn.slice(sl+1),end:e+1}}}
 else if((c==="^"||c==="_")&&str.charAt(i+1)==="("){e=mFind(str,i+1,"(",")");if(e>0)return{k:"s",t:c==="^"?"sup":"sub",x:str.slice(i+2,e),end:e+1}}
 else if(c==="√"){var j=i+1,idx="";if(str.charAt(j)==="["){var e2=str.indexOf("]",j);if(e2>0){idx=str.slice(j+1,e2);j=e2+1}}if(str.charAt(j)==="("){e=mFind(str,j,"(",")");if(e>0)return{k:"r",idx:idx,x:str.slice(j+1,e),end:e+1}}}
 return null}
function rich(str){str=String(str==null?"":str).replace(/⟦[^⟧]*⟧/g,"");var o="",i=0,n=str.length;
 while(i<n){var t=mTok(str,i);
  if(t){if(t.k==="f")o+='<span class="mf"><span>'+rich(t.a)+"</span><span>"+rich(t.b)+"</span></span>";
   else if(t.k==="s")o+="<"+t.t+">"+rich(t.x)+"</"+t.t+">";
   else o+='<span class="mr">'+(t.idx?'<span class="mri">'+rich(t.idx)+"</span>":"")+'√<span class="mrb">'+rich(t.x)+"</span></span>";
   i=t.end;continue}
  o+=esc(str.charAt(i));i++}
 return o}
window.richMath=rich;
})();
