/* twimg.js (2.67.0) — Lazy-loaded lossless WebP loader (29 zone/scene images in assets/twimg/) */
(function(G){'use strict';
const VER='2.67.0';
const DIR=(()=>{try{const cs=document.currentScript;if(cs&&cs.src)return new URL('./',cs.src).href}catch(e){}try{return new URL('./',location.href).href}catch(e){}return ''})();
const BASE=(()=>{try{const q=new URLSearchParams(location.search).get('assets');if(q)return q.replace(/\/?$/,'/')+'twimg/'}catch(e){}try{if(G.SS_ASSET_BASE)return String(G.SS_ASSET_BASE).replace(/\/?$/,'/')+'twimg/'}catch(e){}return DIR+'assets/twimg/'})();
const KEYS=["4ddafe2988", "3c266366f1", "81aa678b6d", "e0a07bdec3", "bfe7fcf980", "ab4c37d45f", "248a5dc986", "22b0ce4e74", "72d0df28c5", "d89d6a4129", "d37285dc7d", "577e392049", "72a7757570", "76327df7cd", "ccea352648", "763999a9e6", "f57f3b2871", "1da8867323", "c4071c224a", "13b69af451", "7c118cd6f4", "6948b2889b", "7ca99e3bca", "5084ecf43e", "b50d84c11e", "730150ecc8", "c1b2474ca4", "f0fcad921d", "fe26e9e889"];
const M=G.TWI=G.TWI||{};
for(let i=0;i<KEYS.length;i++)M[KEYS[i]]=BASE+KEYS[i]+'.webp?v='+((KEYS[i]==='3c266366f1'||KEYS[i]==='81aa678b6d')?'29247':VER);
G.TWI_BASE=BASE;G.TWI_KEYS=KEYS;
})(window);
