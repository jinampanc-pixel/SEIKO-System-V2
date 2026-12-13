/* Reproducible artwork extraction from the approved original concept, not a font guess.
 * Optional tooling: npm package opentype.js 1.3.4, unpacked under work/brand-tooling.
 * No application dependency or system-font installation is required. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import opentype from '../work/brand-tooling/package/dist/opentype.js';
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(__dirname,'..'),library=path.join(root,'docs/branding/seiko-uniforms/v1');
const assets=path.join(library,'assets'),pub=path.join(root,'public/brands/seiko-uniforms-v1');
const fmt=n=>Number(n.toFixed(4));
function dist(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=dx||dy?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy))):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
function simplify(p,e=1.05){if(p.length<3)return p;let d=0,k=0;for(let i=1;i<p.length-1;i++){let v=dist(p[i],p[0],p.at(-1));if(v>d){d=v;k=i;}}return d>e?[...simplify(p.slice(0,k+1),e).slice(0,-1),...simplify(p.slice(k),e)]:[p[0],p.at(-1)];}
function smooth(points,minX,minY){
 const p=points.map(([x,y])=>[x-minX,y-minY]);
 const joins=p.map((v,i)=>{const a=p[(i+p.length-1)%p.length],b=p[(i+1)%p.length],u=[a[0]-v[0],a[1]-v[1]],w=[b[0]-v[0],b[1]-v[1]],cos=(u[0]*w[0]+u[1]*w[1])/(Math.hypot(...u)*Math.hypot(...w));const t=cos>-.34?0:.48;return {v,in:[v[0]+u[0]*t,v[1]+u[1]*t],out:[v[0]+w[0]*t,v[1]+w[1]*t]};});
 return 'M'+joins.map((j,i)=>(i?'L':'')+j.in.map(fmt).join(',')+'Q'+j.v.map(fmt).join(',')+' '+j.out.map(fmt).join(',')).join('')+'Z';
}
function curveBounds(d){
 const t=d.match(/[MLQZ]|-?\d*\.?\d+/g),xs=[],ys=[];let i=0,p=[0,0],start=p;
 const point=()=>[Number(t[i++]),Number(t[i++])],add=v=>{xs.push(v[0]);ys.push(v[1]);};
 while(i<t.length){const command=t[i++];if(command==='M'||command==='L'){p=point();if(command==='M')start=p;add(p);}else if(command==='Q'){const c=point(),e=point();add(p);add(e);for(let axis=0;axis<2;axis++){const den=p[axis]-2*c[axis]+e[axis],u=den?(p[axis]-c[axis])/den:-1;if(u>0&&u<1)add([0,1].map(a=>(1-u)**2*p[a]+2*(1-u)*u*c[a]+u*u*e[a]));}p=e;}else if(command==='Z')p=start;else throw Error('Unexpected traced path command '+command);}
 return {offsetX:Math.min(...xs),offsetY:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)};
}
async function trace(file,rect,largest=0){
 const {data,info}=await sharp(file).extract(rect).removeAlpha().raw().toBuffer({resolveWithObject:true}),w=info.width,h=info.height;
 const mask=new Uint8Array(w*h);for(let i=0;i<mask.length;i++)mask[i]=data[i*info.channels]<75&&data[i*info.channels+1]<75&&data[i*info.channels+2]<75?1:0;
 const seen=new Uint8Array(mask.length),components=[];
 for(let k=0;k<mask.length;k++){if(!mask[k]||seen[k])continue;const component=[],queue=[k];seen[k]=1;for(let q=0;q<queue.length;q++){const n=queue[q];component.push(n);const x=n%w,y=Math.floor(n/w);for(const m of [x>0?n-1:-1,x<w-1?n+1:-1,y>0?n-w:-1,y<h-1?n+w:-1])if(m>=0&&mask[m]&&!seen[m]){seen[m]=1;queue.push(m);}}components.push(component);}
 components.sort((a,b)=>b.length-a.length);mask.fill(0);for(const c of (largest?components.slice(0,largest):components.filter(c=>c.length>15)))for(const i of c)mask[i]=1;
 const edges=new Map(),add=(x,y,u,v)=>{const a=y*(w+1)+x,b=v*(w+1)+u;if(!edges.has(a))edges.set(a,[]);edges.get(a).push(b);};
 let minX=w,minY=h,maxX=0,maxY=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!mask[y*w+x])continue;minX=Math.min(minX,x);maxX=Math.max(maxX,x+1);minY=Math.min(minY,y);maxY=Math.max(maxY,y+1);if(y===0||!mask[(y-1)*w+x])add(x,y,x+1,y);if(x===w-1||!mask[y*w+x+1])add(x+1,y,x+1,y+1);if(y===h-1||!mask[(y+1)*w+x])add(x+1,y+1,x,y+1);if(x===0||!mask[y*w+x-1])add(x,y+1,x,y);}
 const paths=[];while(edges.size){const first=edges.keys().next().value;let n=first,p=[];do{p.push([n%(w+1),Math.floor(n/(w+1))]);const values=edges.get(n);if(!values)break;const next=values.pop();if(!values.length)edges.delete(n);n=next;}while(n!==first&&p.length<w*h*4);if(p.length<4)continue;let a=0;for(let i=1;i<p.length;i++)if(Math.hypot(p[i][0]-p[0][0],p[i][1]-p[0][1])>Math.hypot(p[a][0]-p[0][0],p[a][1]-p[0][1]))a=i;const points=[...simplify(p.slice(0,a+1)).slice(0,-1),...simplify([...p.slice(a),p[0]]).slice(0,-1)];paths.push(smooth(points,minX,minY));}
 const d=paths.join('');return {d,...curveBounds(d)};
}
(async()=>{
 fs.mkdirSync(assets,{recursive:true});fs.mkdirSync(pub,{recursive:true});
 const source=path.join(library,'references/approved-b-trial.png'),collarSource=path.join(library,'references/collar-final.png');
 const collar=await trace(collarSource,{left:570,top:105,width:400,height:300},3);
 const seiko=await trace(source,{left:1015,top:360,width:640,height:225});
 const fontFile=path.join(library,'fonts/Montserrat-Bold.ttf'),font=opentype.loadSync(fontFile);
 if(font.tables.os2.usWeightClass!==700)throw Error('UNIFORMS must use true Montserrat Bold 700');
 const word='UNIFORMS',glyphs=[...word].map(c=>font.charToGlyph(c));
 const unscaled=glyphs.map(g=>g.getPath(0,0,font.unitsPerEm).getBoundingBox());
 const wordTop=Math.min(...unscaled.map(b=>b.y1)),wordBottom=Math.max(...unscaled.map(b=>b.y2));
 const scale=9.9/(wordBottom-wordTop);
 const initial=glyphs.map(g=>g.getPath(0,0,font.unitsPerEm*scale));
 const widths=initial.map(p=>p.getBoundingBox().x2-p.getBoundingBox().x1),tracking=(99-widths.reduce((a,b)=>a+b,0))/(word.length-1);
 let x=0,descriptor='';for(let i=0;i<glyphs.length;i++){const b=initial[i].getBoundingBox(),p=glyphs[i].getPath(x-b.x1,-wordTop*scale,font.unitsPerEm*scale);descriptor+=p.toPathData(4);x+=widths[i]+tracking;}
 const groups=`<g id="collar" transform="translate(31.5 0) scale(${36/collar.width} ${23.4/collar.height})"><path transform="translate(${-collar.offsetX} ${-collar.offsetY})" fill-rule="evenodd" d="${collar.d}"/></g><g id="seiko" transform="translate(0 24.3) scale(${99/seiko.width} ${32.4/seiko.height})"><path transform="translate(${-seiko.offsetX} ${-seiko.offsetY})" fill-rule="evenodd" d="${seiko.d}"/></g><g id="uniforms" transform="translate(0 62.1)"><path d="${descriptor}"/></g>`;
 const svg=(colour,background,pad=0)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${99+pad*2} ${72+pad*2}" role="img" aria-label="Seiko Uniforms"><title>Seiko Uniforms - approved stacked B master</title>${background?`<rect x="${-pad}" y="${-pad}" width="${99+pad*2}" height="${72+pad*2}" fill="${background}"/>`:''}<g fill="${colour}">${groups}</g></svg>`;
 const variants={'logo-black.svg':svg('#171A19'),'logo-lemon.svg':svg('#F5F238'),'logo-white.svg':svg('#FFFFFF'),'logo-on-lemon.svg':svg('#171A19','#F5F238',13.5),'logo-on-white.svg':svg('#171A19','#FFFFFF',13.5),'logo-on-black.svg':svg('#F5F238','#171A19',13.5)};
 for(const [name,value] of Object.entries(variants)){fs.writeFileSync(path.join(assets,name),value);fs.writeFileSync(path.join(pub,name),value);await sharp(Buffer.from(value)).resize({width:2400}).png().toFile(path.join(assets,name.replace('.svg','.png')));}
 for(const name of ['logo-black','logo-on-lemon'])await sharp(path.join(assets,name+'.svg')).resize({width:800}).png().toFile(path.join(pub,name+'.png'));
 const iconSvg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><title>Seiko Uniforms collar icon</title><rect width="100" height="100" fill="#F5F238"/><g fill="#171A19" transform="translate(20 30.5) scale(${60/collar.width} ${39/collar.height})"><path transform="translate(${-collar.offsetX} ${-collar.offsetY})" fill-rule="evenodd" d="${collar.d}"/></g></svg>`;
 fs.writeFileSync(path.join(pub,'icon.svg'),iconSvg);fs.writeFileSync(path.join(assets,'icon.svg'),iconSvg);
 for(const size of [32,180,192,512,1024])await sharp(Buffer.from(iconSvg)).resize(size,size).removeAlpha().png().toFile(path.join(pub,`icon-${size}.png`));
 for(const [source,target] of [['icon.svg','favicon.svg'],['icon-32.png','favicon-32.png'],['icon-180.png','apple-touch-icon.png'],['icon-192.png','app-icon-192.png'],['icon-512.png','app-icon-512.png']])fs.copyFileSync(path.join(pub,source),path.join(root,'public',target));
 const spec={brand:'Seiko Uniforms',version:'1.0.0',status:'Approved B with requested collar refinements and stronger descriptor',colours:{lemon:{hex:'#F5F238',rgb:[245,242,56]},black:{hex:'#171A19',rgb:[23,26,25]},white:{hex:'#FFFFFF',rgb:[255,255,255]}},typography:{seiko:'Custom outlined script extracted from approved B, not a stock-font identification',uniforms:{family:font.names.fontFamily.en,weight:font.tables.os2.usWeightClass,visibleCapHeight:9.9,visibleWidth:99,interGlyphGapUnits:fmt(tracking),file:'fonts/Montserrat-Bold.ttf',sha256:crypto.createHash('sha256').update(fs.readFileSync(fontFile)).digest('hex')},interface:{family:'DM Sans',weights:[400,500,600,700],fontSource:'Google Fonts official repository',licence:'SIL Open Font License'}},geometry:{units:'proportional artwork units',collar:{x:31.5,y:0,width:36,height:23.4},seiko:{x:0,y:24.3,width:99,height:32.4},uniforms:{x:0,y:62.1,width:99,height:9.9},total:{width:99,height:72},gaps:{collarToSeiko:0.9,seikoToUniforms:5.4},minimumClearSpace:13.5},numerology:{method:'digital root excluding decimal point',construction:'23.4 + 0.9 + 32.4 + 5.4 + 9.9 = 72',note:'Symbolic preference, not a claim of business outcomes. 99 and 9.9 reduce via 18 to 9. Ratios, not mandatory physical dimensions.'},collar:{innerTips:'closer together without touching',upperDiagonalSlits:'fine and symmetrical',buttons:'smaller, lower and outward with retained black margin',tinyVariant:'full master for normal use; standalone collar icon is an approved responsive exception'},files:Object.keys(variants),sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex')};
 fs.writeFileSync(path.join(library,'brand-standard.json'),JSON.stringify(spec,null,2)+'\n');
 console.log(JSON.stringify({font:font.names.fontFamily,weight:font.tables.os2.usWeightClass,tracking,collarSourceBounds:collar,seikoSourceBounds:{width:seiko.width,height:seiko.height}},(k,v)=>k==='d'?undefined:v,2));
})().catch(e=>{console.error(e);process.exitCode=1;});

