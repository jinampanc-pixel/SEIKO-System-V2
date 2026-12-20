// Standalone Seiko app mark. Keep the printed lockup independent.
import fs from 'node:fs';
import sharp from 'sharp';
const base=new URL('../public/',import.meta.url);
const brand='brands/seiko-uniforms-v1/';
const dir=brand+'icons-v2/';
fs.mkdirSync(new URL(dir,base),{recursive:true});
const write=(path,data)=>fs.writeFileSync(new URL(path,base),data);
const mark=fs.readFileSync(new URL('../docs/branding/seiko-uniforms/v1/assets/icon.svg',import.meta.url),'utf8');
for(const path of [dir+'icon.svg',brand+'icon.svg','app-icon.svg','favicon.svg'])write(path,mark);
const frames=[];
for(const size of [16,32,48,180,192,512,1024]){
  const png=await sharp(Buffer.from(mark),{density:1152}).resize(size,size).removeAlpha().png().toBuffer();
  if(size<=48)frames.push({size,png});
  if(size===16||size===48)continue;
  write(brand+'icon-'+size+'.png',png);
  if(size!==1024)write(dir+'icon-'+size+'.png',png);
  const alias={32:'favicon-32.png',180:'apple-touch-icon.png',192:'app-icon-192.png',512:'app-icon-512.png'}[size];
  if(alias)write(alias,png);
}
// Give Android launchers extra clearance around the collar for circular masks.
const mask=await sharp(Buffer.from(mark),{density:1152}).resize(896,896)
  .extend({top:64,bottom:64,left:64,right:64,background:'#F5F238'}).removeAlpha().png().toBuffer();
write(dir+'icon-maskable-1024.png',mask);

// Windows and older browser fallback, with one PNG per ICO directory entry.
const header=Buffer.alloc(6+16*frames.length);
header.writeUInt16LE(1,2);
header.writeUInt16LE(frames.length,4);
let offset=header.length;
frames.forEach(({size,png},index)=>{
  const pos=6+16*index;
  header[pos]=header[pos+1]=size;
  header.writeUInt16LE(1,pos+4);
  header.writeUInt16LE(24,pos+6);
  header.writeUInt32LE(png.length,pos+8);
  header.writeUInt32LE(offset,pos+12);
  offset+=png.length;
});
write('favicon.ico',Buffer.concat([header,...frames.map(frame=>frame.png)]));
