import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {jsPDF} from 'jspdf';
import sharp from 'sharp';
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const base=path.resolve(__dirname,'../docs/branding/seiko-uniforms/v1');
const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4',compress:true});
doc.setProperties({title:'Seiko Uniforms - Brand Standards v1',subject:'Approved B identity, colours, artwork, typography, applications and implementation',author:'Seiko Uniforms',creator:'Seiko brand library'});
for(const [weight,style] of [[400,'normal'],[600,'bold']]){const name=`DM-Sans-${weight}.ttf`;doc.addFileToVFS(name,fs.readFileSync(path.join(base,'fonts',name)).toString('base64'));doc.addFont(name,'DM Sans',style);}
doc.addFileToVFS('Montserrat-Bold.ttf',fs.readFileSync(path.join(base,'fonts/Montserrat-Bold.ttf')).toString('base64'));doc.addFont('Montserrat-Bold.ttf','Montserrat','bold');
const ink='#171A19',lemon='#F5F238';let page=0;
const font=(size=11,bold=false)=>{doc.setFont('DM Sans',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(ink);};
function start(title,kicker='BRAND STANDARDS / VERSION 1.0'){if(page++)doc.addPage();doc.setFillColor('#FFFFFF');doc.rect(0,0,297,210,'F');doc.setFillColor(lemon);doc.rect(0,0,297,5,'F');font(8,true);doc.text(kicker,16,15);font(25,true);doc.text(title,16,29);doc.setDrawColor('#D4D7CF');doc.line(16,35,281,35);font(8);doc.text('Seiko Uniforms | Approved B + final collar refinements | 13 December 2026',16,201);doc.text(String(page).padStart(2,'0'),281,201,{align:'right'});}
function text(value,x,y,width=120,size=11,bold=false){font(size,bold);const lines=doc.splitTextToSize(value,width);doc.text(lines,x,y,{lineHeightFactor:1.35});return y+lines.length*size*.3528*1.35;}
function box(title,body,x,y,w=126,h=44){doc.setFillColor('#F7F8F2');doc.roundedRect(x,y,w,h,3,3,'F');text(title,x+5,y+9,w-10,12,true);text(body,x+5,y+17,w-10,10);}
async function image(file,x,y,w,h){const data=fs.readFileSync(path.join(base,file));const m=await sharp(data).metadata();const ratio=Math.min(w/m.width,h/m.height),iw=m.width*ratio,ih=m.height*ratio;doc.addImage(data,'PNG',x+(w-iw)/2,y+(h-ih)/2,iw,ih);}
function table(rows,x,y,widths){let yy=y;for(let i=0;i<rows.length;i++){doc.setFillColor(i===0?lemon:i%2?'#F7F8F2':'#FFFFFF');doc.rect(x,yy,widths.reduce((a,b)=>a+b,0),11,'F');let xx=x;for(let j=0;j<rows[i].length;j++){font(10,i===0);doc.text(String(rows[i][j]),xx+3,yy+7);xx+=widths[j];}yy+=11;}return yy;}
function lum(hex){const a=hex.match(/\w\w/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2];}
function contrast(a,b){return ((Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05)).toFixed(2);}
(async()=>{
 start('The lemon-led uniform identity');
 await image('assets/logo-on-lemon.png',16,44,159,143);
 text('One identity. One master.',190,59,91,20,true);
 text('A familiar shirt collar above a distinctive script name, supported by a confident UNIFORMS descriptor. Lemon is the dominant brand colour.',190,76,87,12);
 box('Locked direction','Stacked B arrangement, exact 9-based construction and latest collar corrections. New descriptor: Montserrat Bold 700 at 9.9 units high.',190,124,91,59);

 start('What is locked');
 box('Identity','Seiko Uniforms. Collar above Seiko above UNIFORMS. No side-collar lockup and no ribbon-S or SU alternative.',16,45);
 box('Colour','Fresh lemon #F5F238 leads. Deep black #171A19 carries the mark and text. White #FFFFFF creates useful working space.',155,45);
 box('Lettering','Seiko is a custom outlined script based on approved B. UNIFORMS is real Montserrat Bold 700, enlarged slightly to 9.9 units.',16,98);
 box('Collar corrections','Inner tips closer together; upper diagonal gaps narrowed; smaller button dots moved toward the lower outer corners. Both sides balanced.',155,98);
 text('The supplied master SVG and JSON specification govern production. Earlier generated packaging, shop and app boards illustrate application direction; their incidental lettering or colours do not override this master.',16,163,265,11);

 start('Colour standards');
 const swatches=[['LEMON','#F5F238','RGB 245 / 242 / 56'],['DEEP BLACK','#171A19','RGB 23 / 26 / 25'],['WHITE','#FFFFFF','RGB 255 / 255 / 255']];
 for(let i=0;i<3;i++){let x=16+i*90;doc.setFillColor(swatches[i][1]);doc.setDrawColor('#D4D7CF');doc.rect(x,46,83,49,'FD');text(swatches[i][0],x,106,83,12,true);text(swatches[i][1]+'\n'+swatches[i][2],x,116,83,11);}
 text(`Calculated sRGB contrast: black/lemon ${contrast(ink,lemon)}:1; black/white ${contrast(ink,'#FFFFFF')}:1. Use black text on yellow actions. Avoid yellow small text on white.`,16,145,126,11);
 text('HEX/RGB are exact digital targets. Physical ink, vinyl, fabric and thread require a matched sample under the intended lighting. Do not invent a universal CMYK or Pantone equivalent. No gold, mustard or orange substitutes.',155,145,126,11);

 start('Exact construction / 9-based system');
 await image('assets/logo-black.png',23,48,114,83);
 doc.setDrawColor('#90968E');doc.rect(23,48,114,114*72/99);font(9);doc.text('99 units',80,44,{align:'center'});doc.text('72 units',142,90);
 const rows=[['Element','Width','Height','Top'],['Collar','36','23.4','0'],['Seiko','99','32.4','24.3'],['UNIFORMS','99','9.9','62.1'],['Complete','99','72','0']];table(rows,163,47,[46,24,24,24]);
 text('Vertical stack: 23.4 + 0.9 + 32.4 + 5.4 + 9.9 = 72. Centre all artwork on x = 49.5. Collar left = 31.5. Visible bounds are measured from artwork, not font line boxes.',16,150,126,10);
 text('Digit reduction ignores decimal points: 99 and 9.9 reduce via 18 to 9. This is the selected symbolic construction rule, not a claim of luck or business performance. Scale the whole mark uniformly; do not recompute digits at each physical size.',155,150,126,10);

 start('Typography / actual files, honest attribution');
 await image('assets/logo-black.png',16,46,102,82);
 text('Seiko: custom outlined script',136,53,145,16,true);
 text('The approved concept has no verifiable stock-font identity. Its script is reconstructed as reusable vector artwork. Do not substitute a similarly named typeface or make it heavier.',136,65,145,11);
 doc.setFont('Montserrat','bold');doc.setFontSize(25);doc.text('UNIFORMS',136,103);
 text('Montserrat Bold 700. Verified font metadata. Cap height 9.9 units; visible word width 99 units. Letter placement is fixed in the master outlines, not recreated with browser tracking.',136,116,145,10);
 font(18);doc.text('DM Sans - clear everyday typography',16,153);text('App and supporting documents: 400 body, 500 controls, 600 headings, 700 emphasis. Use tabular numerals for financial comparisons. Script lettering is reserved for the logo.',16,166,265,11);

 start('Approved colour applications');
 for(const [i,name] of ['logo-on-lemon','logo-on-white','logo-on-black'].entries()){await image('assets/'+name+'.png',16+i*90,49,83,105);text(['PRIMARY / BLACK ON LEMON','DOCUMENT / BLACK ON WHITE','REVERSE / LEMON ON BLACK'][i],16+i*90,165,83,10,true);}
 text('Use the provided variants. The transparent black artwork also supports one-colour reproduction. Never add shadows, gradients, coloured outlines, stretching or an extra side symbol to the logo itself.',16,183,265,10);

 start('Clear space, small sizes and collar detail');
 await image('assets/logo-on-white.png',16,44,126,126);
 box('Clear space','Keep at least 13.5 proportional units around the visible artwork. At 99 mm artwork width, that means 13.5 mm clear space. Keep text and borders outside it.',155,46,126,48);
 box('Small reproduction','Start proofing at 27 mm wide in print and 135 px on screen. Smaller uses need a readability check. Use the standalone collar for favicons and app icons, not a miniature illegible full name.',155,103,126,53);
 text('The upper diagonal slits and centre gap must remain open. Button dots are deliberately small and low. Embroidery, woven labels and thermal printing need process-specific sample approval; do not promise every detail survives at every size.',16,178,265,10);

 start('App design rules');
 box('Brand surfaces','Lemon header, navigation or prominent brand panels. White data-entry and reading surfaces. Black primary text and simple icons. Yellow must remain immediately recognisable.',16,45);
 box('Controls and information','Lemon primary actions with black labels. Neutral secondary controls. Keep search and filter together. Preserve visible focus, validation and status meaning.',155,45);
 box('Layout and type','DM Sans UI text. Full stacked mark at readable size in the header; collar-only icon in tight slots. Preserve useful density and desktop/mobile navigation behaviour.',16,101);
 box('Implementation boundary','Scope the new theme to Seiko Uniforms. Keep other business themes independent. Preserve records, roles, invoice totals, saved designs, printer calibration and offline behaviour.',155,101);
 text('Functional UI neutrals: dividers #D4D7CF; secondary text #565B58; light grey #F2F4F3. Use only #F5F238 for yellow. These neutrals support the three brand colours. The following mockup is conceptual; it does not require workflow changes or production demo records.',16,169,265,11);

 start('Desktop and mobile / application concept');
 await image('references/02-desktop-and-mobile-app.png',16,43,265,140);
 text('Concept screen with fictional data. Use the latest supplied master in production; this earlier concept board illustrates hierarchy, colour placement and responsive behaviour.',16,190,265,9);

 start('Initial app integration / verified preview');
 const screenshot=async(name,x,y,w,h)=>{const file=path.join(base,'references',name);const bytes=fs.readFileSync(file),m=await sharp(bytes).metadata(),r=Math.min(w/m.width,h/m.height);doc.addImage(bytes,'PNG',x+(w-m.width*r)/2,y,m.width*r,m.height*r);};
 await screenshot('home-1366.png',16,44,205,135);await screenshot('home-390.png',230,44,51,140);
 text('Actual local test app, not the earlier concept. Palette, DM Sans, stacked logo and installed assets checked at 360, 390 and 1366 px. Demonstration records are isolated test data. Initial integration is not a production deployment or a historical-document migration.',16,188,265,9);

 start('Documents, labels and financial identity');
 box('New documents','Use the stacked black logo on white, with restrained lemon bands or emphasis. Body text, totals, QR codes and signatures stay dark and legible. Preserve actual selected paper and copy settings.',16,45,126,52);
 box('Historical documents','Do not silently repaint already-issued invoices or receipts. New brand appearance must be versioned into new documents. Preserve supplier identity, tax details and the original financial record.',155,45,126,52);
 box('Labels','A brand refresh must not resize or reposition the saved 50 x 25 mm label canvas, alter across-roll geometry, or reset printer offsets. Monochrome logo artwork remains available.',16,107,126,52);
 box('Before rollout','Check new and existing documents, PDF/preview/print consistency, desktop/mobile layouts, installed-app icons and another business theme. Deployment is a separate release step.',155,107,126,52);
 text('White paper does not weaken the yellow-led identity. It protects readability, avoids unnecessary ink coverage and keeps statutory and financial content clear.',16,180,265,10);

 start('Packaging and garment identification');
 await image('references/03-packaging-and-labels.png',16,42,265,145);
 text('Application concept: pouch, carry bag, tissue, swing tag, packing slip and woven neck label. Replace incidental artwork with the final supplied master. Materials, sizes, print separations and stitching files require vendor proofs.',16,191,265,9);

 start('Shop exterior / sign, entrance, display');
 await image('references/04-shop-exterior.png',16,42,265,145);
 text('Concept only. Lemon fascia carries the stacked black mark with generous surrounding space. Separate school and corporate displays; keep glazing and entry uncluttered. Final size, site conditions and sign fabrication must be measured.',16,191,265,9);

 start('Shop interior / functional zoning');
 await image('references/05-shop-interior-and-zoning.png',16,42,265,145);
 text('Concept assumes about 7 m frontage by 10 m depth. School display left, corporate display right, checkout/packing front-right, fitting/measurement rear-right and backstock rear-left. Not a surveyed layout or construction drawing.',16,191,265,9);

 start('Production and quality rules');
 table([['Application','Master / preparation','Acceptance check'],['Web / app','SVG master; self-hosted DM Sans','Colour, sharp edges, legibility, focus'],['Documents','Black master; white paper','No clipping; correct paper and copies'],['Packaging / signage','Vector master; matched material sample','Lemon match, proportions, clear space'],['Embroidery / woven','Digitised vendor file from master','Physical stitch sample; open gaps'],['Thermal labels','Monochrome master; existing canvas','Readable small detail; exact geometry'] ],16,47,[49,108,108]);
 text('Do not recolour, rotate, stretch, independently rescale logo parts, replace the script, widen the collar gaps, enlarge the button dots or revert to the side-collar lockup. Preserve one versioned master across every supplier.',16,135,126,11);
 text('Screen colours are specified in sRGB. Request a physical proof for print and thread. Keep QR codes, statutory information, care instructions and tiny product details in functional text, separate from the decorative wordmark.',155,135,126,11);

 start('Library, versioning and handoff');
 text('Master files',16,51,126,16,true);text('assets/logo-black.svg\nassets/logo-lemon.svg\nassets/logo-white.svg\nassets/logo-on-lemon.svg\nassets/logo-on-white.svg\nassets/logo-on-black.svg\nassets/icon.svg\nMatching high-resolution PNG exports',16,63,126,11);
 text('Source of truth',155,51,126,16,true);text('brand-standard.json contains exact colours, geometry, font metadata and source checksum. Font files and SIL OFL licences are included. References preserve the approved B comparison and subsequent collar refinements.',155,64,126,11);
 text('Font provenance',155,110,126,14,true);text('Google Fonts official sources:\ngithub.com/google/fonts/tree/main/ofl/montserrat\ngithub.com/google/fonts/tree/main/ofl/dmsans\nMontserrat descriptor weight verified as 700. DM Sans PDF fonts verified as 400 and 600.',155,122,126,10);
 text('Version 1.0: approved B; closer inner tips; narrowed upper slits; smaller lower button dots; UNIFORMS increased to 9.9 units using Montserrat Bold. Seiko script remains custom outlined artwork. Concept imagery is AI-generated; master geometry and colours are deterministic.',16,172,265,10);
 const file=path.join(base,'Seiko-Uniforms-Brand-Standards-v1.pdf');fs.writeFileSync(file,Buffer.from(doc.output('arraybuffer')));console.log(JSON.stringify({file,pages:doc.getNumberOfPages(),bytes:fs.statSync(file).size}));
})().catch(e=>{console.error(e);process.exitCode=1;});
