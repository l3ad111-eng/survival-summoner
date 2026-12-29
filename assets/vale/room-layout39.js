// Survival Summoner private hall architecture: hand-authored floor plans and
// native workstation contacts. This module deliberately never writes game state.
(function(G){
'use strict';
const PLAN={"restaurant":{"zones":{"din":{"rect":[0,280,500,470,76],"props":{"0":[110,125],"1":[80,151],"2":[80,161],"3":[140,151],"4":[140,161],"5":[350,120],"6":[25,430],"7":[470,430],"8":[470,100],"9":[430,146],"10":[112,250],"11":[99,217],"12":[125,217],"13":[99,258],"14":[125,258],"15":[350,242],"16":[337,209],"17":[363,209],"18":[337,250],"19":[363,250],"20":[150,376],"21":[137,343],"22":[163,343],"23":[137,384],"24":[163,384],"25":[345,390],"26":[304,355],"27":[331,355],"28":[359,355],"29":[386,355],"30":[304,398],"31":[331,398],"32":[359,398],"33":[386,398]},"actors":{"24":[430,95],"25":[450,215]},"keys":["banq","tableC","chairD","tableC","chairD","display","urn","urn","urn","showcase","tableC","chairD","chairD","chairD","chairD","tableC","chairD","chairD","chairD","chairD","tableC","chairD","chairD","chairD","chairD","tableC","chairD","chairD","chairD","chairD","chairD","chairD","chairD","chairD"]},"kit":{"rect":[0,0,500,280,70],"props":{"0":[80,120],"1":[260,120],"2":[448,124],"3":[230,205],"4":[75,220],"5":[386,220],"6":[448,240],"7":[405,150],"8":[470,260],"9":[35,254],"10":[100,256]},"keys":["oven2","range2","pantry","island","butcher","sinkS","dishRack","pass","barrel","sacks","crates"]},"pan":{"rect":[500,0,260,280,58],"props":{"0":[42,120],"1":[104,125],"2":[202,130],"3":[40,206],"4":[94,226],"5":[219,210],"6":[180,230],"7":[140,254]},"keys":["cheese","pantry","coldChest","sacks","sacks","barrel","barrel","crates"]},"rec":{"rect":[500,470,260,280,60],"props":{"0":[84,136],"1":[216,135],"2":[165,94],"3":[26,255],"4":[235,254],"5":[221,208],"6":[27,92]},"actors":{"0":[147,96],"1":[181,96],"2":[216,153],"3":[211,224],"4":[84,115]},"keys":["podium","menuStand","benchW","urn","urn","showcase","coat"]}},"edges":[["din","kit",405],["kit","pan",190],["din","rec",610]],"door":["rec",132],"service":["rec",84,154,1]},"store":{"zones":{"hall":{"rect":[280,0,500,640,72],"props":{"0":[60,130],"1":[176,152],"2":[440,140],"3":[440,342],"4":[184,244],"5":[64,247],"6":[440,444],"7":[440,236],"8":[318,252],"9":[64,388],"10":[318,351],"11":[153,428],"12":[205,555],"13":[350,575]},"actors":{"10":[152,300],"11":[375,192]},"keys":["rackT","rackT","rackT","rackT","rackT","rackT","rackT","rackT","rackT","rackT","rackT","rackT","cart","crates"]},"office":{"rect":[0,0,280,200,60],"props":{"0":[160,112],"1":[160,126],"2":[45,115],"3":[245,107],"4":[247,179]},"keys":["ledger","stool","files","safe","books"]},"vault":{"rect":[0,200,280,200,65],"props":{"0":[55,110],"1":[150,124],"2":[240,115],"3":[45,175],"4":[228,178]},"keys":["crystal","artifact","chestR","chestR","crystal"]},"dock":{"rect":[0,400,280,240,64],"props":{"0":[220,120],"1":[224,175],"2":[93,190],"3":[220,216],"4":[246,202],"5":[28,112],"6":[45,157],"7":[105,112],"8":[25,218]},"actors":{"3":[105,95],"4":[238,139]},"keys":["cart","scaleP","tally","rope","rope","crates","sacks","counter","barrel"]}},"edges":[["hall","office",148],["hall","vault",330],["hall","dock",540],["vault","dock",220]],"door":["dock",140],"service":["dock",105,136,-1]},"smith":{"zones":{"forge":{"rect":[0,0,350,480,76],"props":{"0":[175,150],"1":[74,248],"2":[274,250],"3":[280,145],"4":[80,148],"5":[36,420],"6":[314,415],"7":[172,386],"8":[268,332],"9":[75,350]},"actors":{"0":[75,372],"1":[265,354],"2":[95,364],"3":[92,256],"4":[256,258],"5":[232,150],"6":[294,155]},"keys":["forgeBig","anvil","anvil","quench","scuttle","coal","barrel","rackW","stool","bench"]},"yard":{"rect":[350,0,350,246,65],"props":{"0":[49,119],"1":[105,116],"2":[182,114],"3":[265,115],"4":[42,198],"5":[113,196],"6":[212,196],"7":[254,196],"8":[318,193],"9":[313,235],"10":[29,234],"11":[157,205]},"actors":{"0":[184,134],"1":[113,214],"2":[84,145]},"keys":["coal","coal","ore","ore","ingots","ingots","firewood","firewood","barrel","crates","scuttle","cart"]},"work":{"rect":[350,246,350,234,60],"props":{"0":[75,128],"1":[254,131],"2":[55,204],"3":[240,205],"4":[318,210],"5":[142,207]},"actors":{"0":[240,225],"1":[170,172],"2":[75,146],"3":[73,216]},"keys":["bench","bench","grinder","armorRep","crates","ingots"]},"show":{"rect":[0,480,700,250,70],"props":{"0":[52,135],"1":[155,135],"2":[560,135],"3":[220,141],"4":[270,143],"5":[430,141],"6":[480,143],"7":[340,124],"8":[664,225]},"actors":{"0":[52,157],"1":[155,157],"2":[560,157],"3":[245,164],"4":[455,164],"5":[340,104]},"keys":["rackW","rackW","rackW","armorD","armorD","armorD","armorD","counter","lantern"]}},"edges":[["forge","yard",172],["forge","work",395],["yard","work",610],["forge","show",170],["work","show",610]],"door":["show",350],"service":["show",340,144,-1]},"train":{"zones":{"melee":{"rect":[0,0,260,560,72],"props":{"0":[65,140],"1":[190,168],"2":[65,275],"3":[190,300],"4":[126,380],"5":[65,470],"6":[190,505]},"keys":["dummyS","dummyA","pell","dummyS","quintain","dummyA","pell"]},"ring":{"rect":[260,0,370,350,76],"props":{"0":[185,140],"1":[35,310],"2":[335,310],"3":[185,314],"4":[30,330],"5":[340,336]},"actors":{"0":[150,240],"1":[220,240],"2":[120,270],"3":[250,270],"4":[185,180],"5":[42,225],"6":[327,230],"7":[185,280]},"keys":["ropeRing","post","post","ropeRing","barrel","gearTable"]},"arch":{"rect":[630,0,250,560,72],"props":{"0":[44,120],"1":[125,120],"2":[206,120],"3":[44,112],"4":[125,112],"5":[206,112],"6":[22,520],"7":[227,522],"8":[125,546]},"actors":{"0":[44,480],"1":[125,480],"2":[206,480]},"keys":["bale","bale","bale","target","target","target","quiver","quiver","bowRack"]},"armory":{"rect":[260,350,200,210,62],"props":{"0":[35,104],"1":[100,106],"2":[164,104],"3":[30,180],"4":[170,180],"5":[100,176]},"keys":["trainRack","trainRack","trainRack","shieldStand","armorD","gearTable"]},"rest":{"rect":[460,350,170,210,62],"props":{"0":[42,106],"1":[126,105],"2":[42,156],"3":[132,166],"4":[142,198],"5":[89,198]},"keys":["benchBed","benchBed","benchBed","barrel","rack","boots"]}},"edges":[["melee","ring",210],["ring","arch",220],["ring","armory",360],["ring","rest",548],["melee","armory",470],["arch","rest",480],["armory","rest",480]],"door":["rest",84],"service":null},"infirmary":{"zones":{"vest":{"rect":[0,0,230,220,66],"props":{"0":[65,132],"1":[71,124],"2":[164,128],"3":[164,140],"4":[60,190],"5":[193,198],"6":[125,204]},"keys":["bedW","blkW","desk","stool","kneeler","robes","books"]},"relic":{"rect":[0,220,230,240,70],"props":{"0":[110,125],"1":[35,172],"2":[195,170],"3":[42,217],"4":[185,220]},"keys":["reliq","chestR","chestR","potions","books"]},"rite":{"rect":[0,460,230,240,68],"props":{"0":[115,146],"1":[40,110],"2":[190,110],"3":[192,218],"4":[65,197],"5":[150,198]},"actors":{"2":[100,142],"3":[130,150]},"keys":["font","brazier","brazier","robes","kneeler","kneeler"]},"nave":{"rect":[230,0,380,700,84],"props":{"0":[190,142],"1":[190,180],"2":[280,182],"3":[105,178],"4":[45,152],"5":[335,152],"6":[190,655],"7":[27,215],"8":[353,215],"9":[27,310],"10":[353,310],"11":[27,405],"12":[353,405],"13":[27,500],"14":[353,500],"15":[27,595],"16":[353,595],"17":[105,258],"18":[275,258],"19":[105,324],"20":[275,324],"21":[105,390],"22":[275,390],"23":[105,456],"24":[275,456],"25":[105,522],"26":[275,522],"27":[105,588],"28":[275,588]},"actors":{"36":[169,198],"37":[211,198],"38":[45,168],"39":[266,200]},"keys":["statue","altarM","lectern","offer","candleRack","candleRack","font","pillar","pillar","pillar","pillar","pillar","pillar","pillar","pillar","pillar","pillar","pew","pew","pew","pew","pew","pew","pew","pew","pew","pew","pew","pew"]},"ward":{"rect":[610,0,330,420,70],"props":{"0":[62,136],"1":[68,127],"2":[90,134],"3":[267,132],"4":[273,123],"5":[295,130],"6":[62,211],"7":[68,202],"8":[90,209],"9":[267,193],"10":[273,184],"11":[295,191],"12":[62,286],"13":[68,277],"14":[90,284],"15":[267,254],"16":[273,245],"17":[295,252],"18":[62,361],"19":[68,352],"20":[90,359],"21":[267,315],"22":[273,306],"23":[295,313],"24":[267,376],"25":[273,367],"26":[295,374],"27":[135,394],"28":[163,116]},"actors":{"9":[165,348]},"keys":["bedH","blkH","curtain","bedH","blkH","curtain","bedH","blkH","curtain","bedH","blkH","curtain","bedH","blkH","curtain","bedH","blkH","curtain","bedH","blkH","curtain","bedH","blkH","curtain","bedH","blkH","curtain","medTable","basinStand"]},"apoth":{"rect":[610,420,330,280,66],"props":{"0":[52,128],"1":[250,130],"2":[91,218],"3":[255,228],"4":[40,252],"5":[175,260]},"keys":["potions","alembic","mortarT","dryRack","barrel","sacks"]}},"edges":[["nave","vest",175],["nave","relic",360],["nave","rite",620],["nave","ward",330],["nave","apoth",585],["ward","apoth",865]],"door":["nave",190],"service":null},"altar":{"zones":{"crypt":{"rect":[0,0,450,252,74],"props":{"0":[55,145],"1":[150,148],"2":[115,210],"3":[336,210],"4":[300,146],"5":[395,148],"6":[214,110],"7":[245,110],"8":[25,220]},"keys":["sarcoS","sarcoS","bonePile","bonePile","sarcoS","sarcoS","wax","wax","cageH"]},"hall":{"rect":[0,252,450,480,80],"props":{"0":[225,145],"1":[38,195],"2":[412,195],"3":[38,395],"4":[412,395],"5":[135,138],"6":[315,138],"7":[31,140],"8":[418,140],"9":[225,236]},"actors":{"0":[110.74848,328.6274],"1":[132.31776,343.2233],"2":[164.45344,354.0308],"3":[203.49344000000002,359.819],"4":[244.98464,359.92679999999996],"5":[284.19744,354.341],"6":[316.6608,343.7007],"7":[338.67296,329.21700000000004],"8":[201,161],"9":[249,161],"10":[225,167]},"keys":["altarB","bonePil","bonePil","bonePil","bonePil","brazG","brazG","cageH","cageH","wax"]},"cand":{"rect":[450,0,255,352,72],"props":{"0":[128,135],"1":[43,225],"2":[210,225],"3":[67,174],"4":[181,174],"5":[67,266],"6":[181,266],"7":[128,325]},"keys":["candleSteps","wax","wax","kneeler","kneeler","kneeler","kneeler","candleRack"]},"store":{"rect":[450,352,255,380,72],"props":{"0":[55,135],"1":[185,113],"2":[185,165],"3":[56,225],"4":[180,226],"5":[60,310],"6":[202,328]},"keys":["bloodJars","daggers","robes","chestR","chestR","bonePile","cageH"]}},"edges":[["hall","crypt",380],["crypt","cand",172],["hall","store",548],["cand","store",580]],"door":["hall",225],"service":["hall",225,184,1]},"inn":{"zones":{"suiteA":{"rect":[80,0,260,240,66],"props":{"0":[35,115],"1":[86,113],"2":[126,136],"3":[135,127],"4":[189,122],"5":[198,139],"6":[182,186],"7":[145,209],"8":[225,209],"9":[184,213],"10":[52,188],"11":[31,178]},"keys":["wardrobe","night","bed4","quilt4","trunk","boots","rugBear","arm","arm","table","vase","sword"]},"suiteB":{"rect":[340,0,260,240,66],"props":{"0":[35,112],"1":[82,113],"2":[200,126],"3":[200,138],"4":[203,108],"5":[180,139],"6":[132,138],"7":[139,130],"8":[190,210],"9":[35,204],"10":[83,211],"11":[228,218]},"keys":["books","books","desk","stool","scope","night","bedSl","quiltSl","trunk","globe","arm","pack"]},"stdA":{"rect":[600,0,260,240,62],"props":{"0":[54,133],"1":[60,125],"2":[121,122],"3":[194,133],"4":[200,125],"5":[41,200],"6":[225,215],"7":[25,166],"8":[85,144],"9":[151,214],"10":[116,200]},"keys":["bedW","blkW","night","bedW","blkW","wash","trunk","coat","boots","pack","table"]},"bathM":{"rect":[860,0,260,240,60],"props":{"0":[58,128],"1":[58,138],"2":[186,133],"3":[186,143],"4":[121,110],"5":[216,210],"6":[168,200],"7":[34,210],"8":[121,138]},"keys":["tubB","tubF","tubB","tubF","rack","heater","benchT","barrel","stool"]},"dormA":{"rect":[1120,0,320,240,56],"props":{"0":[47,113],"1":[51,111],"2":[157,113],"3":[161,111],"4":[269,113],"5":[273,111],"6":[47,188],"7":[51,186],"8":[269,188],"9":[273,186],"10":[130,218],"11":[185,206],"12":[225,224],"13":[94,214]},"keys":["pallet","rag","pallet","rag","pallet","rag","pallet","rag","pallet","rag","leak","bundle","pot","bottles"]},"gal":{"rect":[0,240,1440,76,12],"props":{},"keys":[]},"cheapA":{"rect":[80,316,260,240,60],"props":{"0":[45,118],"1":[48,113],"2":[190,118],"3":[193,113],"4":[45,190],"5":[48,185],"6":[190,190],"7":[193,185],"8":[116,154],"9":[96,160],"10":[136,160],"11":[226,110],"12":[226,203],"13":[122,221]},"keys":["cot","blkC","cot","blkC","cot","blkC","cot","blkC","table","stool","stool","bundle","pot","bottles"]},"cheapB":{"rect":[340,316,260,240,60],"props":{"0":[50,118],"1":[53,113],"2":[175,118],"3":[178,113],"4":[50,188],"5":[53,183],"6":[175,188],"7":[178,183],"8":[23,205],"9":[115,222],"10":[226,209],"11":[97,145],"12":[235,110]},"keys":["cot","blkC","cot","blkC","cot","blkC","cot","blkC","lantern","leak","bundle","pack","crates"]},"stdB":{"rect":[600,316,260,240,62],"props":{"0":[132,130],"1":[132,142],"2":[52,140],"3":[58,132],"4":[194,124],"5":[203,210],"6":[209,202],"7":[241,153],"8":[229,222],"9":[23,179],"10":[90,218]},"keys":["desk","stool","bedW","blkW","night","bedW","blkW","wash","boots","sword","lantern"]},"bathF":{"rect":[860,316,260,240,60],"props":{"0":[64,128],"1":[64,138],"2":[196,128],"3":[196,138],"4":[50,204],"5":[236,212],"6":[127,108],"7":[105,209]},"keys":["tubB","tubF","tubB","tubF","vanity","screen","vase","rack"]},"dormB":{"rect":[1120,316,320,240,56],"props":{"0":[47,113],"1":[51,111],"2":[157,113],"3":[161,111],"4":[269,113],"5":[273,111],"6":[47,188],"7":[51,186],"8":[269,188],"9":[273,186],"10":[130,218],"11":[185,206],"12":[225,224],"13":[94,214]},"keys":["pallet","rag","pallet","rag","pallet","rag","pallet","rag","pallet","rag","lantern","crates","bundle","rat"]},"passage":{"rect":[0,316,80,240,12],"props":{}},"tap":{"rect":[0,556,700,470,78],"props":{"0":[150,116],"1":[150,172],"2":[330,120],"3":[345,300],"4":[410,318],"14":[600,424],"15":[550,422],"16":[458,438],"17":[655,130],"18":[655,154],"19":[100,192],"20":[125,192],"21":[150,192],"22":[175,192],"23":[200,192],"5":[115,280],"6":[115,264],"7":[115,302],"8":[150,402],"9":[150,386],"10":[150,424],"11":[325,412],"12":[303,412],"13":[347,412],"24":[510,202],"25":[535,202],"26":[560,202],"27":[550,281],"28":[575,281],"29":[600,281],"30":[590,354],"31":[615,354],"32":[640,354],"33":[310,350],"34":[314,348],"35":[380,376],"36":[384,374],"37":[450,378],"38":[454,376]},"actors":{"29":[307,308],"30":[381,308],"31":[592,408],"32":[620,410],"33":[470,240],"34":[470,270],"35":[470,300],"36":[550,426],"40":[150,154],"41":[108,154],"42":[260,200],"43":[425,430]},"keys":["backbar","bar","kegRack","firepit","woodpile","trestle","benchL","benchL","trestle","benchL","benchL","rtab","chair","chair","bardStage","notice","coat","barrel","barrel","barStool","barStool","barStool","barStool","barStool","booth","table","booth","booth","table","booth","booth","table","booth","pallet","rag","pallet","rag","pallet","rag"]},"kit":{"rect":[700,556,300,470,70],"props":{"0":[62,146],"1":[228,142],"2":[150,248],"3":[248,250],"4":[42,338],"5":[66,352],"6":[35,390],"7":[60,402],"8":[244,426],"9":[265,355]},"keys":["range","larder","prep","basinStand","barrel","barrel","bundle","bundle","crates","mop"]},"nursery":{"rect":[1000,556,440,470,72],"props":{"0":[48,128],"1":[48,140],"2":[388,124],"3":[220,118],"4":[35,410],"5":[405,410],"6":[24,126],"7":[416,126],"8":[82,185],"9":[220,193],"10":[358,185],"11":[65,280],"12":[208,276],"13":[375,283]},"keys":["table","stool","trunk","vase","arm","arm","lantern","lantern","crib","crib","crib","crib","crib","crib"]}},"edges":[["suiteA","gal",205],["suiteB","gal",465],["stdA","gal",725],["bathM","gal",985],["dormA","gal",1280],["cheapA","gal",205],["cheapB","gal",465],["stdB","gal",725],["bathF","gal",985],["dormB","gal",1280],["gal","passage",40],["passage","tap",40],["tap","kit",800],["kit","nursery",800]],"door":["tap",350],"service":["tap",238,183,-1],"nursery":{"zone":"nursery","cribs":[8,9,10,11,12,13],"play":[62,330,378,397]}}};
const STEP=8, MARGIN=5, finite=Number.isFinite, rad=Math.hypot;
const keyOf=i=>i.s&&i.s.valeKey;
const tables=/^(tableC|trestle|rtab|table|bar|banq)$/;
const beds=/^(bed4|bedSl|bedW|cot|pallet|bedH)$/;
const decor=/^(rugBear|rag|blkW|blkC|blkH|quilt4|quiltSl|ropeRing|leak|rat|bottles|boots)$/;
const nearest=(arr,x,y,filter)=>{let best=null,v=Infinity;for(const it of arr){if(filter&&!filter(it))continue;const d=rad(x-it.ox,y-it.oy);if(d<v){best=it;v=d}}return best};
const zoneAt=(D,x,y)=>D.zones.find(z=>x>=z.x&&x<z.x+z.w&&y>=z.y&&y<z.y+z.h);
const inside=(z,x,y)=>x>=z.x+MARGIN&&x<=z.x+z.w-MARGIN&&y>=z.y+z.wall+MARGIN&&y<=z.y+z.h-MARGIN;
const solidFoot=i=>{
 const k=keyOf(i)||'',w=i.s.w,h=i.s.h;
 if(decor.test(k)||/^(ropeRing|target|tubF|candle|wax|firepitRing)$/.test(k))return null;
 let W=Math.max(5,w*.43),H=Math.min(20,Math.max(5,h*.27));
 if(beds.test(k))H=Math.min(24,h*.55);
 if(/^(pew|trestle|tableC|island|bar|counter|banq)$/.test(k))H=Math.min(26,h*.6);
 if(/^(pillar|crib|cageH|brazier|brazG|lantern)$/.test(k))W=w*.35,H=Math.min(16,h*.25);
 return [i.x-W-3,i.y-H-3,i.x+W+3,i.y+4];
};
function makeLink(a,b,p){
 const width=36;let pa,pb;
 if(a.x+a.w===b.x||b.x+b.w===a.x){
  const left=a.x<b.x?a:b,right=left===a?b:a;
  const lo=Math.max(left.y+left.wall,right.y+right.wall)+width/2+4,hi=Math.min(left.y+left.h,right.y+right.h)-width/2-4;
  if(lo>hi)throw Error('No horizontal opening '+a.k+' '+b.k);
  const y=Math.max(lo,Math.min(hi,p));
  const l=[left.x+left.w-10,y],r=[right.x+10,y];
  pa=left===a?l:r;pb=left===a?r:l;
 }else if(a.y+a.h===b.y||b.y+b.h===a.y){
  const up=a.y<b.y?a:b,down=up===a?b:a;
  const lo=Math.max(up.x,down.x)+width/2+7,hi=Math.min(up.x+up.w,down.x+down.w)-width/2-7;
  if(lo>hi)throw Error('No vertical opening '+a.k+' '+b.k);
  const x=Math.max(lo,Math.min(hi,p));
  const u=[x,up.y+up.h-10],d=[x,down.y+down.wall+12];
  pa=up===a?u:d;pb=up===a?d:u;
 }else throw Error('Nonadjacent zones '+a.k+' '+b.k);
 return {a:a.k,b:b.k,pa,pb,w:width};
}
function buildGrid(D){
 const w=Math.ceil(D.W/STEP),h=Math.ceil(D.H/STEP),cells=new Uint8Array(w*h);
 const obstacles=D.items.map(solidFoot).filter(Boolean);
 const portal=D.links.map(L=>{
  const [x0,y0]=L.pa,[x1,y1]=L.pb,half=L.w/2-2;
  return Math.abs(x1-x0)>Math.abs(y1-y0)?[Math.min(x0,x1)-8,y0-half,Math.max(x0,x1)+8,y0+half]:[x0-half,Math.min(y0,y1)-8,x0+half,Math.max(y0,y1)+12];
 });
 const rect=(r,x,y)=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3];
 const BIN=32,bw=Math.ceil(D.W/BIN)+2,bins=new Map();
 for(const r of obstacles){for(let y=Math.floor(r[1]/BIN);y<=Math.floor(r[3]/BIN);y++)for(let x=Math.floor(r[0]/BIN);x<=Math.floor(r[2]/BIN);x++){
   const b=y*bw+x,a=bins.get(b)||[];if(!a.length)bins.set(b,a);a.push(r)
 }}
 const point=(x,y)=>((D.zones.some(z=>inside(z,x,y))||portal.some(z=>rect(z,x,y)))&&!(bins.get(Math.floor(y/BIN)*bw+Math.floor(x/BIN))||[]).some(z=>rect(z,x,y)));
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(point(i*STEP+STEP/2,j*STEP+STEP/2))cells[j*w+i]=1;
 const coord=n=>[n%w*STEP+STEP/2,(n/w|0)*STEP+STEP/2];
 const idx=(x,y)=>{const i=Math.floor(x/STEP),j=Math.floor(y/STEP);return i<0||j<0||i>=w||j>=h?-1:j*w+i};
 const adjacency=Array(cells.length);
 for(let n=0;n<cells.length;n++)if(cells[n]){
  let a=[];if(n%w>0)a.push(n-1);if(n%w<w-1)a.push(n+1);if(n>=w)a.push(n-w);if(n<(h-1)*w)a.push(n+w);
  const c=coord(n);adjacency[n]=a.filter(p=>{if(!cells[p])return false;const d=coord(p);return point((c[0]+d[0])/2,(c[1]+d[1])/2)})
 }
 const next=n=>adjacency[n]||[];
 const port=(x,y,prefer)=>{let n=idx(x,y);if(n>=0&&cells[n]&&point(x,y))return n;
  let best=-1,m=Infinity;
  const z=prefer||zoneAt(D,x,y);
  for(let r=1;r<=12&&best<0;r++)for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
    const k=idx(x+i*STEP,y+j*STEP);if(k<0||!cells[k])continue;const c=coord(k);
    if(z&&!inside(z,...c))continue;
    const dis=rad(x-c[0],y-c[1]);if(dis<m){best=k;m=dis}
  }
  return best;
 };
 return {cells,w,h,point,idx,coord,next,port,obstacles,portal};
}
function route(D,x,y,tx,ty){
 const g=D.nav||(D.nav=buildGrid(D)),a=g.port(x,y),b=g.port(tx,ty);
 if(a<0||b<0)return [];
 const available=(x0,y0,x1,y1)=>{
  const len=rad(x1-x0,y1-y0),steps=Math.ceil(len/3);
  for(let i=0;i<=steps;i++){const v=steps?i/steps:0;if(!g.point(x0+(x1-x0)*v,y0+(y1-y0)*v))return false}return true
 };
 if(g.point(x,y)&&g.point(tx,ty)&&available(x,y,tx,ty))return [[tx,ty]];
 // BFS on 8px tiles: disallow diagonal corner cutting through partitions and props.
 const prev=new Int32Array(g.cells.length);prev.fill(-2);const queue=new Int32Array(g.cells.length);let q0=0,q1=0;queue[q1++]=a;prev[a]=-1;
 while(q0<q1){const n=queue[q0++];if(n===b)break;for(const i of g.next(n)){if(prev[i]!==-2)continue;prev[i]=n;queue[q1++]=i}}
 if(prev[b]===-2)return [];
 let raw=[];for(let i=b;i>=0;i=prev[i])raw.push(g.coord(i));raw.reverse();
 const path=raw.filter((p,i)=>i===0||i===raw.length-1||(raw[i-1][0]===p[0])!==(p[0]===raw[i+1][0]));
 // First and final links are local furniture docking only, never a long fallback.
 const out=[];let last=[x,y],start=0;
 if(!g.point(x,y)||!available(x,y,...path[0])){out.push(path[0]);last=path[0];start=1}
 for(let i=start;i<path.length;){let j=i;while(j+1<path.length&&available(...last,...path[j+1]))j++;out.push(path[j]);last=path[j];i=j+1}
 // Native anchors on chairs/bed pillows remain exact. Non-contact positions outside
 // the floor are projected to a valid floor tile instead of passing through walls.
 const dock=zoneAt(D,tx,ty)&&rad(tx-last[0],ty-last[1])<=36;
 if(g.point(tx,ty)&&available(...last,tx,ty)||dock)out.push([tx,ty]);
 return out;
}
function queuePoints(D,flow){
 if(!flow||!flow.svc)return;
 const [x,y]=flow.svc,z=zoneAt(D,x,y),g=D.nav;
 if(!z)return;
 const pool=[];
 for(let yy=z.y+z.wall+20;yy<z.y+z.h-16;yy+=18)for(let xx=z.x+20;xx<z.x+z.w-16;xx+=18){
  if(!g.point(xx,yy)||rad(xx-D.door[0],yy-D.door[1])<38||rad(xx-x,yy-y)<22)continue;
  const close=D.slots.some(s=>rad(xx-s.x,yy-s.y)<14)||D.staff.some(s=>rad(xx-s.x,yy-s.y)<14);
  if(!close)pool.push([xx,yy])
 }
 // Start a genuine line in the approach aisle, then fold it through nearby
 // open tiles if the queue grows. Avoid furniture, seats and exits.
 const q=[[x,y]],unused=pool.slice();let direction=1;
 while(q.length<41&&unused.length){const last=q[q.length-1],target=[last[0],last[1]+direction*18];
  let ix=-1,best=Infinity;
  for(let i=0;i<unused.length;i++){const a=unused[i],d=rad(a[0]-last[0],a[1]-last[1]);if(d>54)continue;
   const turn=(a[1]-last[1])*direction<0?10:0,cost=rad(a[0]-target[0],a[1]-target[1])+turn;
   if(cost<best){best=cost;ix=i}}
  if(ix<0){direction=-direction;unused.sort((a,b)=>rad(a[0]-last[0],a[1]-last[1])-rad(b[0]-last[0],b[1]-last[1]));ix=0}
  const a=unused.splice(ix,1)[0];if((a[1]-last[1])*direction<0)direction=-direction;q.push(a)
 }
 flow.q39=q;
}
function rebuild(D,roomKey,staff,fx,flow,level){
 const P=PLAN[roomKey];if(!P)throw Error('Missing private room plan '+roomKey);
 const oldZones=D.zones.slice(),oldMap=Object.fromEntries(oldZones.map(z=>[z.k,z]));
 const meta={};const flat=[];
 for(const [k,PD] of Object.entries(P.zones)){
  const old=oldMap[k];if(!old&&k!=='passage')continue;
  const [x,y,w,h,wall]=PD.rect;
  meta[k]={...(old||{k,n:'ทางเดิน',ic:'',grp:'rooms'}),x,y,w,h,wall};
  if(!old)continue;
  const props=D.items.filter(i=>i.z===k||(!i.z&&zoneAt(D,i.x,i.y)?.k===k));
  if(props.length!==PD.keys.length||props.some((it,i)=>keyOf(it)!==PD.keys[i]))throw Error('Native prop catalog changed: '+roomKey+'/'+k);
  const entries=[];props.forEach((it,i)=>{
   const [u,v]=PD.props[i],dx=x+u-it.x,dy=y+v-it.y;
   const q={...it,x:x+u,y:y+v,z:k};if(it.zy!=null)q.zy=it.zy+dy;
   const e={ox:it.x,oy:it.y,dx,dy,newItem:q,key:keyOf(it),index:i};entries.push(e);flat.push([D.items.indexOf(it),q])
  });
  meta[k].entries=entries;
 }
 // Translate associated action anchor exactly according to its workstation. Guests
 // retain slot ordinal/tier/pose/facing/dummy tag and native food coordinates.
 const oldSlotByZone={};
 function transformActor(a,kind){
  const z=meta[a.z],old=oldMap[a.z],pd=P.zones[a.z];if(!z||!old)throw Error('Unknown native actor zone '+a.z);
  const j=oldSlotByZone[a.z]||0;oldSlotByZone[a.z]=j+1;const e=z.entries||[];
  const sp=pd.actors&&pd.actors[j];
  let selected=null;
  if(kind==='sleep'||a.pose==='sleep')selected=nearest(e,a.x,a.y,it=>beds.test(it.key));
  else if(a.tb)selected=nearest(e,a.tb[0],a.tb[1],it=>tables.test(it.key));
  else if(a.bath&&a.pose==='sit')selected=nearest(e,a.x,a.y,it=>it.key==='tubB');
  else if(a.sw&&a.dm!=null)selected=e.find(it=>it.newItem.tag==='dummy'+a.dm);
  else if(roomKey==='infirmary'&&a.z==='nave'&&j<36)selected=e[17+Math.floor(j/6)*2+(j%6>=3?1:0)];
  if(!selected)selected=nearest(e,a.x,a.y,it=>!decor.test(it.key||''));
  let nx,ny;
  if(sp){[nx,ny]=[z.x+sp[0],z.y+sp[1]]}
  else if(selected){nx=a.x+selected.dx;ny=a.y+selected.dy}
  else{nx=z.x+z.w/2;ny=z.y+z.wall+(z.h-z.wall)/2}
  nx=Math.max(z.x+7,Math.min(z.x+z.w-8,nx));ny=Math.max(z.y+z.wall+6,Math.min(z.y+z.h-8,ny));
  let b={...a,x:nx,y:ny};if(a.tb)b.tb=[a.tb[0]+nx-a.x,a.tb[1]+ny-a.y];return b;
 }
 const slots=D.slots.map(a=>transformActor(a,'slot')),sleep=D.sleep.map(a=>transformActor(a,'sleep')),newStaff=staff.map(a=>transformActor(a,'staff'));
 // All source emitters follow their actual fixture (spark/anvil, steam/quench,
 // candle etc). Animated sprite implementation may suppress baked-source layers.
 const newFx=fx.map(f=>{
  const z=meta[f.z];if(!z)return f;
  let re=f.k==='sparks'?/anvil|grinder|forge|bench/:f.k==='steam'?/tubB|range|oven|quench|basin|brazier/:f.k==='bubble'?/alembic|prep|range|oven/:f.k==='fire'?/forge|firepit|range|oven|heater|brazier|brazG/:null;
  const i=nearest(z.entries||[],f.x,f.y,re?it=>re.test(it.key):null)||nearest(z.entries||[],f.x,f.y);
  return i?{...f,x:f.x+i.dx,y:f.y+i.dy}:{...f,x:z.x+z.w/2,y:z.y+z.wall+18}
 });
 const zones=Object.values(meta).map(({entries,...z})=>z);
 const W=Math.max(...zones.map(z=>z.x+z.w)),H=Math.max(...zones.map(z=>z.y+z.h));
 const links=P.edges.filter(([a,b])=>meta[a]&&meta[b]).map(([a,b,p])=>makeLink(meta[a],meta[b],p));
 const dz=meta[P.door[0]],door=[dz.x+P.door[1],dz.y+dz.h-3];
 const newFlow=flow?{...flow}:{};if(P.service){const z=meta[P.service[0]];newFlow.svc=[z.x+P.service[1],z.y+P.service[2],P.service[3]]}
 const out={...D,W,H,zones,links,door,items:flat.sort((a,b)=>a[0]-b[0]).map(v=>v[1]),slots,sleep,staff:newStaff,fx:newFx,flow:newFlow,layout39:true,visualTier:level>=31?6:level>=21?5:level>=16?4:level>=11?3:level>=5?2:level>0?1:0};
 out.nav=buildGrid(out);
 // Reserve native exact action anchors. Reject disconnected native layout instead
 // of silently rendering actors walking through walls.
 queuePoints(out,newFlow);
 if(P.nursery&&meta.nursery){
  const z=meta.nursery,cribs=P.nursery.cribs.map(i=>P.zones.nursery.props[i].map((n,j)=>n+(j?z.y:z.x))),link=links.find(L=>L.a==='nursery'||L.b==='nursery'),p=P.nursery.play;
  out.nursery={cribs,door:link.a==='nursery'?link.pa:link.pb,play:{x0:z.x+p[0],y0:z.y+p[1],x1:z.x+p[2],y1:z.y+p[3]}};
 }
 return out;
}
function queue(D,F,i){const a=F.q39;if(!a||!a.length)return F.svc;return a[Math.min(i,a.length-1)]}
function servePoint(D,slot){
 const x=slot.x+(slot.d>0?-12:12),y=slot.y+10,g=D.nav;
 if(g.point(x,y))return [x,y];
 const z=zoneAt(D,slot.x,slot.y);
 // Approach from aisle, not from the tabletop. Keep close enough to reach.
 const cand=[];for(let dy=6;dy<=28;dy+=4)for(let dx=-28;dx<=28;dx+=4){const xx=slot.x+dx,yy=slot.y+dy;if(g.point(xx,yy)&&(!z||inside(z,xx,yy)))cand.push([xx,yy])}
 cand.sort((a,b)=>rad(a[0]-x,a[1]-y)-rad(b[0]-x,b[1]-y));
 if(cand.length)return cand[0];const n=g.port(x,y,z);return n>=0?g.coord(n):[x,y]
}
function nursePoint(D,r,x,y){const g=D.nav;if(g.point(x,y))return [x,y];const n=g.port(x,y,zoneAt(D,r.x,r.y));return n>=0?g.coord(n):[r.x,r.y]}
function nursery(){const D=G.INS&&G.INS.RC&&G.INS.RC.inn;return D&&D.nursery}
function move(D,p,tx,ty,dt,sp){
 if(!p.rt39||p.rt39.tx!==tx||p.rt39.ty!==ty){
  const q=route(D,p.x,p.y,tx,ty);p.rt39={tx,ty,q,failed:!q.length&&rad(tx-p.x,ty-p.y)>1};
 }
 const q=p.rt39.q;if(!q.length)return !!p.rt39.failed;let [nx,ny]=q[0],d=rad(nx-p.x,ny-p.y);
 if(d<=1){p.x=nx;p.y=ny;q.shift();return q.length>0}
 if(Math.abs(nx-p.x)>.01)p.f=nx<p.x?-1:1;
 const dist=Math.min(sp*dt,d);p.x+=(nx-p.x)/d*dist;p.y+=(ny-p.y)/d*dist;return true;
}
G.SSRoomLayout39={rebuild,route,queue,nursery,move,servePoint,nursePoint,grid:buildGrid};
})(typeof window!=='undefined'?window:globalThis);
