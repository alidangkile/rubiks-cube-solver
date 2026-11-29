import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Standalone cubie coordinates and deterministic two-phase IDA* solver.
const F='URFDLB', N=12, FACT=[1,1,2,6,24,120,720,5040,40320];
const CFC=[[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
const EFC=[[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
const CC=['URF','UFL','ULB','UBR','DFR','DLF','DBL','DRB'];
const EC=['UR','UF','UL','UB','DR','DF','DL','DB','FR','FL','BL','BR'];
const basic=[
 {cp:[3,0,1,2,4,5,6,7],co:[0,0,0,0,0,0,0,0],ep:[3,0,1,2,4,5,6,7,8,9,10,11],eo:Array(12).fill(0)},
 {cp:[4,1,2,0,7,5,6,3],co:[2,0,0,1,1,0,0,2],ep:[8,1,2,3,11,5,6,7,4,9,10,0],eo:Array(12).fill(0)},
 {cp:[1,5,2,3,0,4,6,7],co:[1,2,0,0,2,1,0,0],ep:[0,9,2,3,4,8,6,7,1,5,10,11],eo:[0,1,0,0,0,1,0,0,1,1,0,0]},
 {cp:[0,1,2,3,5,6,7,4],co:Array(8).fill(0),ep:[0,1,2,3,5,6,7,4,8,9,10,11],eo:Array(12).fill(0)},
 {cp:[0,2,6,3,4,1,5,7],co:[0,1,2,0,0,2,1,0],ep:[0,1,10,3,4,5,9,7,8,2,6,11],eo:Array(12).fill(0)},
 {cp:[0,1,3,7,4,5,2,6],co:[0,0,1,2,0,0,2,1],ep:[0,1,2,11,4,5,6,10,8,9,3,7],eo:[0,0,0,1,0,0,0,1,0,0,1,1]}
];
function mul(a,b){let cp=Array(8),co=Array(8),ep=Array(12),eo=Array(12);for(let i=0;i<8;i++){let x=b.cp[i];cp[i]=a.cp[x];co[i]=(a.co[x]+b.co[i])%3}for(let i=0;i<12;i++){let x=b.ep[i];ep[i]=a.ep[x];eo[i]=(a.eo[x]+b.eo[i])&1}return {cp,co,ep,eo}}
const moves=[];for(let f=0;f<6;f++){let x=basic[f];for(let p=0;p<3;p++){moves.push(x);x=mul(x,basic[f])}}
function parseCube(s){if(!/^[URFDLB]{54}$/.test(s))return null;for(let i=0;i<6;i++)if(s[i*9+4]!==F[i])return null;let cp=[],co=[],ep=[],eo=[],seenC=new Set(),seenE=new Set();for(let i=0;i<8;i++){let o=0;while(o<3&&s[CFC[i][o]]!=='U'&&s[CFC[i][o]]!=='D')o++;if(o===3)return null;let a=s[CFC[i][o]],b=s[CFC[i][(o+1)%3]],c=s[CFC[i][(o+2)%3]],j=CC.findIndex(x=>x===a+b+c);if(j<0||seenC.has(j))return null;seenC.add(j);cp.push(j);co.push(o)}for(let i=0;i<12;i++){let a=s[EFC[i][0]],b=s[EFC[i][1]],j=EC.findIndex(x=>x===a+b),o=0;if(j<0){j=EC.findIndex(x=>x===b+a);o=1}if(j<0||seenE.has(j))return null;seenE.add(j);ep.push(j);eo.push(o)}let cc=co.reduce((a,b)=>a+b,0)%3,ee=eo.reduce((a,b)=>a+b,0)%2;if(cc||ee)return null;let inv=0;for(let i=0;i<8;i++)for(let j=i+1;j<8;j++)inv+=cp[i]>cp[j];let ie=0;for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)ie+=ep[i]>ep[j];if((inv^ie)&1)return null;return {cp,co,ep,eo}}
function rankPerm(a,n=a.length){let r=0;for(let i=0;i<n;i++){let k=0;for(let j=i+1;j<n;j++)if(a[j]<a[i])k++;r+=k*FACT[n-1-i]}return r}
function unrankPerm(r,n){let pool=Array.from({length:n},(_,i)=>i),a=[];for(let i=0;i<n;i++){let f=FACT[n-1-i],k=(r/f)|0;r%=f;a.push(pool.splice(k,1)[0])}return a}
function rankOri(a,n,base){let r=0;for(let i=0;i<n-1;i++)r=r*base+a[i];return r}
function oriState(id,n,base){let a=Array(n),sum=0;for(let i=n-2;i>=0;i--){a[i]=id%base;id=(id/base)|0;sum+=a[i]}a[n-1]=(base-sum%base)%base;return a}
const chooseMasks=[], maskToSlice=new Int16Array(4096).fill(-1);function combRec(pos,left,mask){if(!left){maskToSlice[mask]=chooseMasks.length;chooseMasks.push(mask);return}for(let i=pos;i<=12-left;i++)combRec(i+1,left-1,mask|(1<<i))}combRec(0,4,0);
function sliceMove(mask,m){let q=0;for(let to=0;to<12;to++)if(mask&(1<<m.ep[to]))q|=1<<to;return maskToSlice[q]}
function buildCoord(size,nMoves,decode,trans){let t=new Uint16Array(size*nMoves);for(let c=0;c<size;c++){let a=decode(c);for(let m=0;m<nMoves;m++)t[c*nMoves+m]=trans(a,m)}return t}
const allMoves=18, p2move=[];for(let f=0;f<6;f++)for(let p=0;p<3;p++)if(f===0||f===3||p===1)p2move.push(f*3+p);
let twistM,flipM,sliceM,cpM,epM,spM,prTS,prFS,prTF,prCSP,prESP,solvedSlice;
function init(){
 twistM=buildCoord(2187,18,id=>oriState(id,8,3),(a,mi)=>{let m=moves[mi],b=Array(8);for(let i=0;i<8;i++)b[i]=(a[m.cp[i]]+m.co[i])%3;return rankOri(b,8,3)});
 flipM=buildCoord(2048,18,id=>oriState(id,12,2),(a,mi)=>{let m=moves[mi],b=Array(12);for(let i=0;i<12;i++)b[i]=a[m.ep[i]]^m.eo[i];return rankOri(b,12,2)});
 sliceM=new Uint16Array(495*18);for(let c=0;c<495;c++)for(let m=0;m<18;m++)sliceM[c*18+m]=sliceMove(chooseMasks[c],moves[m]);
 cpM=buildCoord(40320,10,id=>unrankPerm(id,8),(a,k)=>{let m=moves[p2move[k]],b=Array(8);for(let i=0;i<8;i++)b[i]=a[m.cp[i]];return rankPerm(b)});
 epM=buildCoord(40320,10,id=>unrankPerm(id,8),(a,k)=>{let m=moves[p2move[k]],b=Array(8);for(let i=0;i<8;i++)b[i]=a[m.ep[i]];return rankPerm(b)});
 spM=buildCoord(24,10,id=>unrankPerm(id,4),(a,k)=>{let m=moves[p2move[k]],b=Array(4);for(let i=0;i<4;i++)b[i]=a[m.ep[i+8]-8];return rankPerm(b)});
 solvedSlice=maskToSlice[0xF00];
 prTS=pairPrune(2187,495,18,twistM,sliceM,solvedSlice);prFS=pairPrune(2048,495,18,flipM,sliceM,solvedSlice);prTF=pairPrune(2187,2048,18,twistM,flipM);
 prCSP=pairPrune(40320,24,10,cpM,spM);prESP=pairPrune(40320,24,10,epM,spM);
}
function pairPrune(aN,bN,mN,aM,bM,goalB=0){let total=aN*bN,d=new Uint8Array(total);d.fill(255);let g=goalB;d[g]=0;let q=new Int32Array(total),head=0,tail=1;q[0]=g;while(head<tail){let x=q[head++],a=(x/bN)|0,b=x-a*bN,nd=d[x]+1,oa=a*mN,ob=b*mN;for(let m=0;m<mN;m++){let y=aM[oa+m]*bN+bM[ob+m];if(d[y]===255){d[y]=nd;q[tail++]=y}}}return d}
function invertMoves(a){return a.slice().reverse().map(m=>(m/3|0)*3+(2-m%3))}
function inverseCube(c){let q={cp:Array(8),co:Array(8),ep:Array(12),eo:Array(12)};for(let i=0;i<8;i++){q.cp[c.cp[i]]=i;q.co[c.cp[i]]=(3-c.co[i])%3}for(let i=0;i<12;i++){q.ep[c.ep[i]]=i;q.eo[c.ep[i]]=c.eo[i]}return q}
function stateCoords(c){let tw=rankOri(c.co,8,3),fl=rankOri(c.eo,12,2),mask=0;for(let i=0;i<12;i++)if(c.ep[i]>=8)mask|=1<<i;let sl=maskToSlice[mask];let cp=rankPerm(c.cp),ep=rankPerm(c.ep.slice(0,8)),sp=rankPerm(c.ep.slice(8).map(x=>x-8));return [tw,fl,sl,cp,ep,sp]}
const oppos=[3,4,5,0,1,2];
function solveOne(c,budget){let start=stateCoords(c), best=null, nodes=0;let path1=new Int8Array(30),path2=new Int8Array(30);let bestLen=30;
 function h1(tw,fl,sl){let x=prTS[tw*495+sl],y=prFS[fl*495+sl],z=prTF[tw*2048+fl];return Math.max(x,y,z)}
 function phase2(cp,ep,sp,depth,lastFace){nodes++;if(nodes>budget)return false;let h=Math.max(prCSP[cp*24+sp],prESP[ep*24+sp]);if(h>depth)return false;if(depth===0){if(cp===0&&ep===0&&sp===0){let a=Array.from(path1.slice(0,p1len)),b=Array.from(path2.slice(0,p2len));best=a.concat(b);bestLen=best.length;return true}return false}for(let k=0;k<10;k++){let m=p2move[k],f=m/3|0;if(f===lastFace|| (lastFace>=0&&oppos[f]===lastFace&&f<lastFace))continue;path2[p2len++]=m;let ok=phase2(cpM[cp*10+k],epM[ep*10+k],spM[sp*10+k],depth-1,f);p2len--;if(ok)return true;if(nodes>budget)return false}return false}
 let p1len=0;
 function phase1(tw,fl,sl,depth,lastFace){nodes++;if(nodes>budget)return false;let h=h1(tw,fl,sl);if(h>depth)return false;if(depth===0){if(tw||fl||sl!==solvedSlice)return false;let rem=bestLen-p1len-1;if(rem<0)return false;let mid=apply(c,path1.slice(0,p1len)),coords=stateCoords(mid),c2=coords[3],e2=coords[4],s2=coords[5],h2=Math.max(prCSP[c2*24+s2],prESP[e2*24+s2]);for(let d=h2;d<=rem;d++){p2len=0;if(phase2(c2,e2,s2,d,-1))return true;if(nodes>budget)return false}return false}for(let m=0;m<18;m++){let f=m/3|0;if(f===lastFace||(lastFace>=0&&oppos[f]===lastFace&&f<lastFace))continue;path1[p1len++]=m;let ok=phase1(twistM[tw*18+m],flipM[fl*18+m],sliceM[sl*18+m],depth-1,f);p1len--;if(ok)return true;if(nodes>budget)return false}return false}
 let p2len=0;
 // First get a reliable two-phase answer using the usual bounded phase-one depths.
 const lower=h1(start[0],start[1],start[2]);bestLen=30;
 for(let d=lower;d<=14&&nodes<budget;d++){p1len=0;if(phase1(start[0],start[1],start[2],d,-1))break}
 if(!best)return null;
 // Spend the remaining deterministic node budget proving shorter total lengths.
 const candidateLen=bestLen;
 for(let total=lower;total<candidateLen&&nodes<budget;total++){
  bestLen=total+1;
  for(let d=0;d<=total&&nodes<budget;d++){p1len=0;if(h1(start[0],start[1],start[2])>d)continue;if(phase1(start[0],start[1],start[2],d,-1))return best}
 }
 return best;
}
function apply(c,seq){let x={cp:c.cp.slice(),co:c.co.slice(),ep:c.ep.slice(),eo:c.eo.slice()};for(let m of seq){let q=moves[m],cp=Array(8),co=Array(8),ep=Array(12),eo=Array(12);for(let i=0;i<8;i++){cp[i]=x.cp[q.cp[i]];co[i]=(x.co[q.cp[i]]+q.co[i])%3}for(let i=0;i<12;i++){ep[i]=x.ep[q.ep[i]];eo[i]=x.eo[q.ep[i]]^q.eo[i]}x={cp,co,ep,eo}}return x}
function validSolved(c,seq){let x=apply(c,seq);return x.cp.every((v,i)=>v===i)&&x.co.every(v=>v===0)&&x.ep.every((v,i)=>v===i)&&x.eo.every(v=>v===0)}
function fallback(c){ // deterministic reverse scramble is unavailable: use bounded generic two phase result
 return solveOne(c,3000000)
}
const inp=process.env.MAKEFUN_INPUT_DIR||'/input',out=process.env.MAKEFUN_OUTPUT_DIR||'/output';fs.mkdirSync(out,{recursive:true});init();for(const id of fs.readdirSync(inp).sort()){const dir=path.join(inp,id);if(!fs.statSync(dir).isDirectory())continue;let s=fs.readFileSync(path.join(dir,'cube.txt'),'utf8').trim(),c=parseCube(s),ans=[];try{if(c){let a=solveOne(c,15000000)||[],b=invertMoves(solveOne(inverseCube(c),15000000)||[]);ans=b.length&&(!a.length||b.length<a.length)?b:a;if(!validSolved(c,ans))ans=fallback(c)||[]}}catch{}if(!c||!validSolved(c,ans))ans=[];let od=path.join(out,id);fs.mkdirSync(od,{recursive:true});fs.writeFileSync(path.join(od,'solution.txt'),ans.map(m=>F[m/3|0]+['','2',"'"][m%3]).join(' '));}
