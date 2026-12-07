import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import http from 'node:http';
import path from 'node:path';

const html=fs.readFileSync('index.html','utf8');
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const file=name==='/'?'index.html':name.slice(1);
 if(!['index.html','sw.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'].includes(file)){res.writeHead(404);return res.end()}
 try{let b=fs.readFileSync(path.resolve(file));res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.js')?'text/javascript':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.png')?'image/png':'application/json');res.end(b)}catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/';
const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=';
const seed={works:[{title:'QA obra',composer:'QA',frames:{1:[pixel,pixel,pixel,pixel],2:[pixel,pixel,pixel,pixel]},ratings:{},harmonies:{1:{text:'I V I'}},motor:{1:{text:'MD 1 2 3'}}}],wid:0};
let total=0;
try{
for(const [name,engine,viewport] of [['Chromium',chromium,{width:1280,height:800}],['WebKit iPad horizontal',webkit,{width:1180,height:820}]]){
 const browser=await engine.launch({headless:true});
 try{
 const context=await browser.newContext({viewport,hasTouch:name.includes('iPad'),acceptDownloads:true,serviceWorkers:'block'});
 await context.route('https://**/*',r=>r.abort()); // deterministic offline fallback
 await context.addInitScript(seed=>{if(!localStorage.getItem('m4-v1'))localStorage.setItem('m4-v1',JSON.stringify(seed))},seed);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.waitForFunction(()=>typeof initializing!=='undefined'&&!initializing);
 assert.equal(await page.evaluate(()=>w().title),'QA obra');
 for(const id of ['library','editor','study','analysis','tutor','sight']){
  await page.evaluate(id=>view(id),id);assert.equal(await page.locator('#'+id).isVisible(),true,id);total++;
 }
 const result=await page.evaluate(()=>{
  let count=0;const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  let seed=12345;const random=Math.random;Math.random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
  try{
  const modes={touch:6,clef:6,flash:10,patterns:6,automatic:6,rhythm:6,ahead:4,sound:6,flow:4,transfer:4};
  for(const [mode,max] of Object.entries(modes)){
   $('sightMode').value=mode;sightSettings();
   check($('sightLevel').options.length===max,mode+' levels');
   for(let l=1;l<=max;l++)for(const clef of ['treble','bass','both'])for(let j=0;j<5;j++){
    $('sightLevel').value=l;$('sightClef').value=clef;
    const t=sightGenerate();check(t.events.length>0,mode+' empty');check(qualityIssues(t).length===0,mode+' ergonomic constraints');
    for(const e of t.events){check(Number.isFinite(e.at)&&e.notes.every(p=>Number.isInteger(p)&&p>=0&&p<=127),mode+' pitch');if(e.staff==='both')check(Math.min(...e.upper)>=Math.max(...e.lower),mode+' crossing')}
    const xml=scoreXML(t),doc=new DOMParser().parseFromString(xml,'application/xml');check(!doc.querySelector('parsererror'),mode+' XML parse');check(doc.querySelectorAll('note').length>0,mode+' XML notes');
    if(mode==='rhythm'){for(let b=0;b<t.bars;b++)check(t.cells.filter(e=>Math.floor(e.at/4)===b).reduce((v,e)=>v+e.d,0)===4,'rhythm duration');check(t.events.length===t.cells.filter(e=>!e.rest&&!e.tieStop).length,'rhythm ties');check(t.cells.filter(e=>e.tieStart).length===t.cells.filter(e=>e.tieStop).length,'tie pairing')}
    count++;
   }
  }
  }finally{Math.random=random}
  let now=1000000000,r=nextRating(null,2,now);check(r.days===2,'first interval');for(const days of [4,8,16,30,30]){now=r.due;r=nextRating(r,2,now);check(r.days===days,'spaced repetition '+days)}check(nextRating(null,0,now).due-now===600000,'difficult interval');check(nextRating(null,1,now).days===1,'partial interval');
  const notes=[{pitch:60,time:0},{pitch:62,time:50}];check(groupSightMidi(notes,[{notes:[60]},{notes:[62]}]).length===2,'fast melody');check(groupSightMidi([{pitch:60,time:0},{pitch:64,time:20},{pitch:67,time:35}],[{notes:[60,64,67]}]).length===1,'chord');
  const e=evaluateMidi({events:[{at:0,notes:[60]},{at:1,notes:[62]}],timed:true},[{time:0,notes:[60]},{time:1000,notes:[62]}],60);check(e.notes===100&&e.rhythm===100,'MIDI exact');check(scoreRhythm([0,1000,2000],[0,2000],160).missing===1,'missing attack');
  check(available(1,0)&&available(1,1)&&available(1,2)&&available(1,3)&&available(1,4)&&available(1,5)&&available(1,6),'Memory seven modes');
  return count;
 });total+=result;
 await page.evaluate(()=>{view('study');n=1;k=0;shown=true;resetAttempt();toggle();rate(2)});
 assert.equal(await page.evaluate(()=>w().ratings['1-0'].score),2);
 await page.evaluate(async()=>{view('sight');$('sightMode').value='touch';sightSettings();await newSight();revealSight();selfSight(true);await writeQueue});
 assert.equal(await page.evaluate(()=>db.sight.history.at(-1).correct),true);
 await page.evaluate(async()=>{savePracticeFeedback();await writeQueue});assert.equal(await page.evaluate(()=>db.sight.history.at(-1).experience.comfort),5);
 await page.reload();await page.waitForFunction(()=>typeof initializing!=='undefined'&&!initializing);
 assert.equal(await page.evaluate(()=>w().ratings['1-0'].score),2);assert.equal(await page.evaluate(()=>db.sight.history.at(-1).correct),true);
 await page.evaluate(async()=>{view('sight');$('sightMode').value='flash';sightSettings();$('sightLevel').value=1;$('sightExposure').value=.3;await newSight()});
 await page.waitForFunction(()=>sightTrial?.hidden===true);assert.match(await page.locator('#sightStage').innerText(),/memoria/i);
 await page.evaluate(()=>{revealSight();selfSight(true)});
 const download=page.waitForEvent('download');await page.evaluate(()=>exportSightXML());assert.match((await download).suggestedFilename(),/\.musicxml$/);
 await page.evaluate(()=>{cancelSight();$('sightCoachMethod').value='self';planSightCoach()});assert.ok(await page.evaluate(()=>sightCoach.plan.some(x=>x.mode==='transfer')));
 // Exercise actual pinned dependencies locally, without relying on CDN availability.
 await context.route('https://cdn.jsdelivr.net/npm/opensheetmusicdisplay@1.9.0/build/opensheetmusicdisplay.min.js',route=>route.fulfill({path:'node_modules/opensheetmusicdisplay/build/opensheetmusicdisplay.min.js',contentType:'text/javascript'}));
 await context.route('https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js',route=>route.fulfill({path:'node_modules/jspdf/dist/jspdf.umd.min.js',contentType:'text/javascript'}));
 await page.evaluate(async()=>{view('sight');$('sightMode').value='transfer';sightSettings();$('sightLevel').value=4;$('sightClef').value='both';$('transferKey').value='G';await newSight()});
 assert.equal(await page.evaluate(()=>sightTrial.notationEngine),'OSMD',name+' professional engraving');
 assert.ok(await page.locator('#sightStage .engravedScore svg').count());
 fs.mkdirSync('qa-artifacts',{recursive:true});
 const slug=name.includes('iPad')?'webkit':'chromium';
 await page.locator('#sightStage').screenshot({path:'qa-artifacts/'+slug+'-grand-staff.png'});
 const layout=await page.evaluate(()=>{let el=document.querySelector('#sightStage .engravedScore svg'),r=el.getBoundingClientRect();return {width:r.width,height:r.height,marks:el.querySelectorAll('path').length}});
 assert.ok(layout.width>100&&layout.height>50&&layout.marks>10,name+' visible score geometry');
 await page.evaluate(()=>{sightTrial.hasStarted=true;revealSight();selfSight(true)});
 const pdfDownload=page.waitForEvent('download',{timeout:60000});await page.evaluate(()=>exportSightPDF());const pdf=await pdfDownload;assert.match(pdf.suggestedFilename(),/\.pdf$/);await pdf.saveAs('qa-artifacts/'+slug+'-exercise.pdf');
 const bytes=fs.readFileSync('qa-artifacts/'+slug+'-exercise.pdf');assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>1000&&bytes.includes(Buffer.from('%%EOF')),name+' PDF integrity');
 await page.evaluate(async()=>{cancelSight();$('sightMode').value='rhythm';sightSettings();$('sightLevel').value=6;await newSight()});
 assert.equal(await page.evaluate(()=>sightTrial.notationEngine),'OSMD',name+' rhythm engraving');
 await page.locator('#sightStage').screenshot({path:'qa-artifacts/'+slug+'-rhythm.png'});
 await page.evaluate(()=>{cancelSight();toggleSightFocus()});
 assert.equal(await page.locator('#sightMenu').isVisible(),false);
 await page.evaluate(()=>toggleSightFocus());
 assert.equal(await page.locator('#sightMenu').isVisible(),true);
 await page.evaluate(()=>{openTempo();freeTempo()});assert.equal(await page.locator('#tempo').isVisible(),true);
 const studioCheck=await page.evaluate(()=>{let x=studioParseChord('G7');if(x.upper.length!==4||x.lower[0]%12!==7)throw Error('Chord voicing');let y=studioParseChord('Fam7');if(y.upper.length!==4||y.upper[1]-y.upper[0]!==3)throw Error('Minor chord');let doc=new DOMParser().parseFromString(studioChordXML(['C','Am','Dm','G7']),'application/xml');if(doc.querySelector('parsererror')||doc.querySelectorAll('direction words').length!==4||doc.querySelectorAll('backup').length!==1)throw Error('Chord score');let b=document.createElement('canvas');b.width=400;b.height=200;let g=b.getContext('2d');g.fillStyle='white';g.fillRect(0,0,400,200);g.fillStyle='black';for(let y of [30,40,50,60,70,120,130,140,150,160])g.fillRect(20,y,360,1);g.fillRect(378,30,2,131);return b.toDataURL()});await page.evaluate(async data=>{let im=new Image();im.src=data;await im.decode();let s=detectStaffRows(im);if(s.rows.length!==10||s.cols.length<2)throw Error('Staff protection detection');let b=document.createElement('canvas');b.width=400;b.height=200;restoreStaffLines(b,{staff:s});let g=b.getContext('2d');if(g.getImageData(200,50,1,1).data[3]===0||g.getImageData(378,100,1,1).data[3]===0)throw Error('Staff restoration')},studioCheck);
 await page.evaluate(async()=>{let canvas=document.createElement('canvas');canvas.width=600;canvas.height=200;let ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,600,200);ctx.fillStyle='#777';let ys=[30,40,50,60,70,120,130,140,150,160];for(let y of ys)ctx.fillRect(150,y,240,1);ctx.fillRect(389,30,1,131);ctx.fillStyle='black';ctx.fillRect(250,45,12,13);let im=new Image();im.src=canvas.toDataURL();await im.decode();initEraser({i:1,work:w(),url:im.src},im);guideState.strokes=[{r:30,points:[{x:200,y:40},{x:395,y:160}]}];drawGuide();let g=$('guidecanvas').getContext('2d');for(let y of ys)for(let x of [180,250,350])if(g.getImageData(x,y,1,1).data[0]>100)throw Error('Short faint staff line erased '+y);if(g.getImageData(389,100,1,1).data[0]>100)throw Error('Barline erased');guideUndo();guideRedo();if(g.getImageData(250,50,1,1).data[0]>100)throw Error('Redo line protection');guideState=null;$('guidebox').classList.add('hidden')});
 const motorLabCheck=await page.evaluate(()=>{let source={events:Array.from({length:8},(_,i)=>({at:i,notes:[60+i]})),fingers:['1','2','3','1','2','3','4','5'],hand:2},c={mode:'forward',from:1,size:8,reps:1,bpm:50,fast:75};let f=buildMotorPlan(source,c),b=buildMotorPlan(source,{...c,mode:'backward'}),v=buildMotorPlan(source,{...c,mode:'alternate'});if(f.length!==7||f[0].a!==0||f[0].b!==2||f.at(-1).b!==8)throw Error('Forward chaining');if(b[0].a!==6||b[0].b!==8||b.at(-1).a!==0)throw Error('Backward chaining');if(v.length!==2||v[1].bpm!==75)throw Error('Alternating speed');for(let mode of ['finger','position','variable','mental'])if(!buildMotorPlan(source,{...c,mode}).length)throw Error('Motor strategy '+mode);return true});assert.equal(motorLabCheck,true);
 const motorMapCheck=await page.evaluate(()=>{let work={title:'QA',composer:'QA',frames:{1:[],2:[],3:[]}},base={source:'memory:QA|QA|1-0',method:'midi',hand:'both',variation:'original',mode:'adaptive',meter:'4/4',sub:1,bars:1,bpm:60},history=[{...base,at:1,correct:true},{...base,at:2,correct:true},{...base,at:3,correct:true},{...base,at:4,correct:false,bpm:70,resistantAttacks:[2,3]},{...base,at:5,correct:false,bpm:70,resistantAttacks:[2]}],rows=motorMapRows(work,0,'midi',history);if(rows.length!==3||rows[0].confirmed!==60||rows[0].peak!==2||rows[0].fail!==2||rows[1].rate!==null)throw Error('Motor map aggregation');if(motorMapRows(work,0,'self',history)[0].n!==0)throw Error('Motor map method separation');return true});assert.equal(motorMapCheck,true);
 const advancedTempo=await page.evaluate(()=>{let c={...tempoConfig(),mode:'ramp',start:50,goal:100,beats:4,bars:4,sub:1};let g=tempoGrid(c,50);if(!(g.events[1].at-g.events[0].at>g.events[15].at-g.events[14].at))throw Error('Ramp acceleration');let d=tempoGrid({...c,goal:30},50);if(!(d.events[1].at-d.events[0].at<d.events[15].at-d.events[14].at))throw Error('Ramp deceleration');let source={ref:{timed:true,length:4,events:[0,1,2,3].map((at,i)=>({at,notes:[60+i]}))}};let p=prepareTempoMaterial({...c,hand:'both',variation:'longshort'},source);if(p.events[1].at!==.75||p.length!==2)throw Error('Written variation');let xml=tempoVariantXML(p);if(new DOMParser().parseFromString(xml,'application/xml').querySelector('parsererror'))throw Error('Variation XML');let b=prepareTempoMaterial({...c,mode:'microburst',hand:'both',variation:'original',from:2,burst:3},source);if(b.events.length!==3||b.events[0].notes[0]!==61||b.events[1].at!==.25)throw Error('Microburst');let e=tempoBias([0,1000,2000],[40,1040,2040],160);if(e.biasMs!==40||e.lateCount!==3)throw Error('Timing bias');return true});assert.equal(advancedTempo,true);
 const tempoChecks=await page.evaluate(()=>{let c=tempoConfig(),s={bpm:50,good:0,bad:0};c={...c,mode:'adaptive',start:50,goal:100,step:5,reps:3};for(let i=0;i<3;i++)s=tempoNext(s,true,c);if(s.bpm!==55)throw Error('Tempo progression');for(let i=0;i<2;i++)s=tempoNext(s,false,c);if(s.bpm!==50)throw Error('Tempo regression');let g=tempoGrid({...c,beats:4,bars:2,sub:2,mode:'gap',gap:'block'},60);if(g.events.length!==16||g.clicks.some(x=>x.at>=4000))throw Error('Tempo silence');let v=tempoGrid({...c,beats:4,bars:1,sub:2,mode:'rhythm',variation:'longshort'},60);if(v.events[1].at!==750)throw Error('Tempo rhythmic variant');return true});assert.equal(tempoChecks,true);
 await page.evaluate(async()=>{$('tempoSound').checked=false;$('tempoStart').value=220;$('tempoBars').value=1;$('tempoMeter').value='2/4';await startTempo()});await page.waitForFunction(()=>tempoRun?.done===true);await page.evaluate(async()=>{rateTempo(true);await writeQueue});assert.equal(await page.evaluate(()=>db.tempo.history.at(-1).correct),true);
 assert.deepEqual(errors,[],name+' runtime errors');console.log(name+': '+result+' generated exercises; navigation, recall, persistence, Flash, XML download and tutor passed');
 await context.close();
 }finally{await browser.close()}
}
console.log('Quality gate passed: '+total+' generation/navigation checks plus regression assertions.');
}finally{await new Promise(r=>server.close(r))}
