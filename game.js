// FREEDOM v3.7 — articulated hardening, camera-facing titan skills, improved ODM and human combat animation.
// GitHub Pages can serve this file from a subpath; all local assets use relative URLs.
async function loadThree() {
  const sources = [
    'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
    'https://unpkg.com/three@0.160.0/build/three.module.js',
    'https://esm.sh/three@0.160.0'
  ];
  const status = document.querySelector('#loadingText');
  let lastError;
  for (let i = 0; i < sources.length; i++) {
    if (status) status.textContent = `3D 엔진을 불러오는 중... (${i + 1}/${sources.length})`;
    try {
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('CDN timeout')), 10000));
      const mod = await Promise.race([import(sources[i]), timeout]);
      if (mod && mod.WebGLRenderer && mod.Scene) return mod;
      throw new Error('Three.js 모듈 형식이 올바르지 않습니다.');
    } catch (err) {
      lastError = err;
      console.warn(`[FREEDOM] Three.js source failed: ${sources[i]}`, err);
    }
  }
  throw new Error(`3D 엔진 다운로드에 실패했습니다. 인터넷 연결 또는 CDN 접근을 확인한 뒤 새로고침해 주세요. (${lastError?.message || 'unknown error'})`);
}

async function bootFreedom() {
const THREE = await loadThree();

// FREEDOM v2.1 — expanded browser prototype. Original procedural assets and non-graphic action.
const $ = (s) => document.querySelector(s);
const canvas = $('#game');
const isTouch = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;
const randRange = (rng, a, b) => a + (b - a) * rng();
function mulberry32(seed) { return function() { let t = seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rng = mulberry32(204812);
const mat = (color, roughness=0.86, metalness=0) => new THREE.MeshStandardMaterial({color, roughness, metalness});
const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({canvas, antialias: !isTouch, powerPreference:'high-performance', alpha:false});
} catch (err) {
  $('#loadingText').textContent = 'WebGL을 시작할 수 없습니다. 브라우저 하드웨어 가속을 켜 주세요.';
  throw err;
}
const qualitySettings = {high:{pixel:1.7, shadows:true, shadowSize:1536}, medium:{pixel:1.35, shadows:true, shadowSize:1024}, low:{pixel:1, shadows:false, shadowSize:512}};
let quality = isTouch ? 'low' : 'medium';
function applyQuality(q) {
  quality = q; const cfg=qualitySettings[q]; renderer.setPixelRatio(Math.min(devicePixelRatio,cfg.pixel));
  renderer.shadowMap.enabled=cfg.shadows; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  if (sun.shadow.mapSize.x !== cfg.shadowSize) { sun.shadow.mapSize.set(cfg.shadowSize,cfg.shadowSize); sun.shadow.needsUpdate=true; }
}
renderer.setSize(innerWidth,innerHeight); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;

const scene = new THREE.Scene(); scene.background=new THREE.Color(0x9eb9c9); scene.fog=new THREE.Fog(0x9eb9c9,105,390);
const camera = new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.08,700);
const player = new THREE.Group(); player.position.set(0,1.68,4); scene.add(player); player.add(camera);
const clock = new THREE.Clock();
const keys = new Set();
const blockers=[]; const roofPlatforms=[]; const buildings=[]; const titans=[]; const hooks=[null,null];
let yaw=0,pitch=0,locked=false,started=false,paused=false,grounded=true,titanForm=false;
let titanActionTimer=0,titanActionKind='idle',hardeningTimer=0,humanSwingTimer=0,transformFxTimer=0,armActionTimer=0,armActionSide=1;
let velocity=V(), swingVelocity=V(), leanRoll=0, reelHeld=false;
let health=100,gas=100,blade=100,skillCooldown=0,slashCooldown=0,dashTime=0,invuln=0;
let sensitivity=1, toastTimer=0, stepTimer=0, footstepTimer=0, elapsed=0, missionStage=0;
const EYE=1.68, BODY_RADIUS=.43, WORLD=255;
const saveKey='freedom-open-city-v30-save';
let strength=1, agility=1, titanMastery=0, inheritedTrait='없음', npcMissionCount=0;
let gameMode='story', selectedTitan='attack', inheritedTitan='';
const titanProfiles={
 founder:{name:'시조의 거인',height:13.0,scale:1.28,speed:7.0,damage:1.25,trait:'시조 계승',desc:'특수 계승형. 거인 통솔의 힘을 상징하는 고유 공명파.',ability:'공명 명령',cooldown:12,range:30,power:58,unlock:'다른 거인 숙련도 3 이상 + 스토리 정찰 10단계'},
 attack:{name:'진격의 거인',height:15.0,scale:1.12,speed:9.6,damage:1.18,trait:'진격 계승',desc:'전진 압박과 강력한 연속 근접 공격.',ability:'진격 돌파',cooldown:5,range:18,power:52},
 colossal:{name:'초대형 거인',height:60.0,scale:2.0,speed:4.6,damage:1.8,trait:'초대형 계승',desc:'압도적인 체급과 넓은 범위의 충격파.',ability:'열풍 충격파',cooldown:11,range:30,power:78},
 armored:{name:'갑옷 거인',height:15.0,scale:1.2,speed:6.8,damage:1.3,trait:'갑옷 계승',desc:'높은 방어력과 정면 돌파에 특화.',ability:'장갑 돌진',cooldown:8,range:20,power:66},
 female:{name:'여성형 거인',height:14.0,scale:1.05,speed:10.2,damage:1.12,trait:'여성형 계승',desc:'민첩한 움직임과 균형 잡힌 전투 기술.',ability:'고속 연격',cooldown:4,range:14,power:42},
 beast:{name:'짐승 거인',height:17.0,scale:1.32,speed:7.8,damage:1.2,trait:'짐승 계승',desc:'중거리 투척 충격과 넓은 공격 범위.',ability:'원거리 투척',cooldown:7,range:32,power:60},
 jaw:{name:'턱 거인',height:5.0,scale:.78,speed:14.0,damage:1.25,trait:'턱 계승',desc:'작은 체구와 매우 빠른 돌진, 근접 공격.',ability:'급습 도약',cooldown:3.5,range:12,power:48},
 cart:{name:'차력 거인',height:4.0,scale:.72,speed:11.0,damage:.82,trait:'차력 계승',desc:'장시간 기동과 지원에 특화된 유형.',ability:'전술 재정비',cooldown:10,range:12,power:28},
 warhammer:{name:'전퇴의 거인',height:15.0,scale:1.12,speed:7.2,damage:1.35,trait:'전퇴 계승',desc:'경질화 형상을 구현하는 전술형 거인.',ability:'경질화 창',cooldown:8,range:24,power:70}
};
const titanSkillSets={
 founder:['거인의 통제','좌표의 외침','유기 생물의 힘','시조의 힘'],
 attack:['거인의 강타','돌진 격투','경질화','진격의 포효'],
 colossal:['초고온 증기','거대 발구르기','증기 방출','초대형 폭발'],
 armored:['장갑 돌진','경질화 돌격','철벽 방어','파괴의 박치기'],
 female:['연속 발차기','부분 경질화','유인 포효','격투 기술'],
 beast:['암석 투척','연속 투척','짐승의 포효','강력한 투척'],
 jaw:['초고속 돌진','강력한 물어뜯기','발톱 난무','벽타기'],
 cart:['고속 질주','기관총 포격','전술 지원','장거리 행군'],
 warhammer:['거대 망치','경질화 창','경질화 가시','경질화 무기 생성']
};
let titanSkillCooldowns=[0,0,0,0];
let titanBuffTimer=0,titanBuffKind='',colossalThinTimer=0,titanAnimationPhase=0,humanSwingSide=1;
const titanProjectiles=[],summonedAllies=[];
try{const saved=JSON.parse(localStorage.getItem('freedom-v32-profile')||'{}');if(['story','free'].includes(saved.mode))gameMode=saved.mode;if(titanProfiles[saved.titan])selectedTitan=saved.titan;if(typeof saved.inherited==='string')inheritedTrait=saved.inherited;if(typeof saved.inheritedTitan==='string')inheritedTitan=saved.inheritedTitan;titanMastery=Number(saved.mastery)||0;}catch{}
function saveProfile(){try{localStorage.setItem('freedom-v32-profile',JSON.stringify({mode:gameMode,titan:selectedTitan,inherited:inheritedTrait,inheritedTitan,mastery:titanMastery}));}catch{}}
function activeTitan(){return titanProfiles[selectedTitan]||titanProfiles.attack;}
function updateSelectionDescription(){const p=activeTitan(),el=document.querySelector('#titanDescription');if(el)el.textContent=`${p.name} · 약 ${p.height}m급 / ${p.desc}${p.unlock?' / 해금 조건: '+p.unlock:''}`;}
let mobileWireMode='split';
try{mobileWireMode=localStorage.getItem('freedom-mobile-wire-mode')==='dual'?'dual':'split';}catch{}

// Lighting and atmosphere
scene.add(new THREE.HemisphereLight(0xeaf4ff,0x65594a,1.7));
const sun=new THREE.DirectionalLight(0xffe7c1,2.35); sun.position.set(-105,155,80); sun.castShadow=true;
sun.shadow.camera.left=-150; sun.shadow.camera.right=150; sun.shadow.camera.top=150; sun.shadow.camera.bottom=-150; sun.shadow.camera.near=1; sun.shadow.camera.far=360; sun.shadow.bias=-.00025; scene.add(sun);
const fill=new THREE.DirectionalLight(0x8dbce2,.45); fill.position.set(90,55,-110); scene.add(fill);
const groundMat=mat(0x68745f); const ground=new THREE.Mesh(new THREE.PlaneGeometry(WORLD*2+30,WORLD*2+30),groundMat); ground.rotation.x=-Math.PI/2; ground.position.y=-.08; ground.receiveShadow=true; scene.add(ground);

// Reusable city geometry and instanced facade windows.
const palette=[0x9c806b,0xb7a58d,0x89837a,0xc2ad91,0x778184,0xa58c78,0x999982,0x806c60,0x9c9b8b];
const roadMat=mat(0x454a4d), curbMat=mat(0x999489), stoneMat=mat(0x827e75), roofMats=[mat(0x51463f),mat(0x62544a),mat(0x4b4e50)];
const windowMat=new THREE.MeshStandardMaterial({color:0x344c5c,roughness:.35,metalness:.12,emissive:0x162938,emissiveIntensity:.18});
const windowGeo=new THREE.PlaneGeometry(.72,1.05); const windowInstances=new THREE.InstancedMesh(windowGeo,windowMat,30000); windowInstances.instanceMatrix.setUsage(THREE.StaticDrawUsage); scene.add(windowInstances); let windowCount=0;
const dummy=new THREE.Object3D();
// Repeated facade parts use instancing to keep the large city responsive on phones.
const buildingMat=mat(0xffffff), buildingInstances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),buildingMat,520);buildingInstances.name='building';
const roofInstances=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,4),mat(0xffffff),520);
const doorInstances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat(0x49382d),520);
const lintelInstances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat(0x625244),520);
const corniceInstances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat(0x6f6257),520);
const chimneyInstances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat(0x554b44),300);
let buildingCount=0,roofCount=0,doorCount=0,lintelCount=0,corniceCount=0,chimneyCount=0;
function addBox(name,x,y,z,w,h,d,material,solid=true,extra={}) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material); mesh.name=name; mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; scene.add(mesh);
  if(solid){const b={x,z,hw:w/2,hd:d/2,minY:y-h/2,maxY:y+h/2,name};blockers.push(b);if(extra.roof)roofPlatforms.push({x,z,hw:w/2-.12,hd:d/2-.12,y:y+h/2});}
  return mesh;
}
function addWindow(x,y,z,rotation){if(windowCount>=windowInstances.count)return;dummy.position.set(x,y,z);dummy.rotation.set(0,rotation,0);dummy.updateMatrix();windowInstances.setMatrixAt(windowCount++,dummy.matrix);}
function addBuilding(x,z,w,d,h,style=0) {
  if(buildingCount>=buildingInstances.count)return;
  dummy.position.set(x,h/2,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,0,0);dummy.updateMatrix();buildingInstances.setMatrixAt(buildingCount,dummy.matrix);buildingInstances.setColorAt(buildingCount,new THREE.Color(palette[style%palette.length]));buildingCount++;
  blockers.push({x,z,hw:w/2,hd:d/2,minY:0,maxY:h,name:'building'});roofPlatforms.push({x,z,hw:w/2-.12,hd:d/2-.12,y:h});
  buildings.push({x,z,w,d,h});
  // Instanced cornices, roof caps, doors and chimneys reduce draw calls.
  dummy.position.set(x,h-.18,z);dummy.scale.set(w+.55,.36,d+.55);dummy.rotation.set(0,0,0);dummy.updateMatrix();corniceInstances.setMatrixAt(corniceCount++,dummy.matrix);
  dummy.position.set(x,h+Math.max(1.05,h*.06),z);dummy.scale.set(Math.max(w,d)*.73,Math.max(2.1,h*.12),Math.max(w,d)*.73);dummy.rotation.set(0,Math.PI/4,0);dummy.updateMatrix();roofInstances.setMatrixAt(roofCount++,dummy.matrix);roofInstances.setColorAt(roofCount-1,new THREE.Color([0x51463f,0x62544a,0x4b4e50][style%3]));
  if(rng()>.38&&chimneyCount<chimneyInstances.count){dummy.position.set(x+randRange(rng,-w*.25,w*.25),h+1.55,z+randRange(rng,-d*.25,d*.25));dummy.scale.set(.9,2.8,.9);dummy.rotation.set(0,0,0);dummy.updateMatrix();chimneyInstances.setMatrixAt(chimneyCount++,dummy.matrix);}
  const rows=Math.min(6,Math.max(1,Math.floor((h-2.5)/3.1)));
  for(let row=0;row<rows;row++){const yy=2.15+row*3.05;for(let xx=-1;xx<=1;xx++){const px=x+xx*w*.25,pz=z+xx*d*.25;addWindow(px,yy,z-d/2-.012,0);addWindow(px,yy,z+d/2+.012,Math.PI);addWindow(x-w/2-.012,yy,pz,Math.PI/2);addWindow(x+w/2+.012,yy,pz,-Math.PI/2);}}
  dummy.position.set(x,h*.48,z-d/2-.025);dummy.scale.set(1.25,2.2,.08);dummy.rotation.set(0,0,0);dummy.updateMatrix();doorInstances.setMatrixAt(doorCount++,dummy.matrix);
  dummy.position.set(x,h*.48+1.18,z-d/2-.04);dummy.scale.set(1.55,.16,.12);dummy.updateMatrix();lintelInstances.setMatrixAt(lintelCount++,dummy.matrix);
}
function addLamp(x,z){
  const metal=mat(0x303b40,.45,.72), glow=new THREE.MeshStandardMaterial({color:0xffdca0,emissive:0xffb84d,emissiveIntensity:1.4});
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.075,.11,4.2,8),metal);pole.position.set(x,2.1,z);pole.castShadow=true;scene.add(pole);blockers.push({x,z,hw:.18,hd:.18,minY:0,maxY:4.3,name:'lamp'});
  const arm=new THREE.Mesh(new THREE.BoxGeometry(.85,.08,.08),metal);arm.position.set(x+.32,4.05,z);scene.add(arm);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.18,10,8),glow);bulb.position.set(x+.67,3.9,z);scene.add(bulb);
}
function addTree(x,z,scale=1){
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22*scale,.34*scale,2.6*scale,7),mat(0x594332));trunk.position.set(x,1.3*scale,z);trunk.castShadow=true;scene.add(trunk);blockers.push({x,z,hw:.38*scale,hd:.38*scale,minY:0,maxY:2.7*scale,name:'tree'});
  const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.65*scale,1),mat(0x405b42));crown.position.set(x,3.25*scale,z);crown.castShadow=true;scene.add(crown);
}
function addStreetProp(x,z,type){
  if(type===0){const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.42,.48,.9,10),mat(0x76563a));barrel.position.set(x,.45,z);barrel.castShadow=true;scene.add(barrel);blockers.push({x,z,hw:.5,hd:.5,minY:0,maxY:.95,name:'barrel'});}
  else if(type===1){const crate=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),mat(0x80603f));crate.position.set(x,.5,z);crate.castShadow=true;scene.add(crate);blockers.push({x,z,hw:.52,hd:.52,minY:0,maxY:1,name:'crate'});}
  else {const awning=new THREE.Mesh(new THREE.BoxGeometry(2.6,.12,1.4),mat([0x9b594b,0xc1a15f,0x536b75][Math.floor(rng()*3)]));awning.position.set(x,2.45,z);scene.add(awning);const legMat=mat(0x574737);for(const dx of [-1,1])for(const dz of [-.5,.5]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,2.4,6),legMat);leg.position.set(x+dx,1.2,z+dz);scene.add(leg);}}
}

// District grid: 16 x 16 blocks, seeded so each refresh has the same street plan.
const roadWidth=9.5, spacing=32;
for(let i=-8;i<=8;i++){
  const p=i*spacing;
  const roadA=new THREE.Mesh(new THREE.BoxGeometry(roadWidth,.045,WORLD*2),roadMat);roadA.position.set(p,-.035,0);roadA.receiveShadow=true;scene.add(roadA);
  const roadB=new THREE.Mesh(new THREE.BoxGeometry(WORLD*2,.045,roadWidth),roadMat);roadB.position.set(0,-.034,p);roadB.receiveShadow=true;scene.add(roadB);
  const curbA=new THREE.Mesh(new THREE.BoxGeometry(roadWidth+.8,.12,WORLD*2),curbMat);curbA.position.set(p,-.1,0);scene.add(curbA);
  const curbB=new THREE.Mesh(new THREE.BoxGeometry(WORLD*2,.12,roadWidth+.8),curbMat);curbB.position.set(0,-.1,p);scene.add(curbB);
}
for(let gx=-8;gx<8;gx++)for(let gz=-8;gz<8;gz++){
  const cx=gx*spacing+spacing/2,cz=gz*spacing+spacing/2;
  const central=Math.abs(gx)<=1&&Math.abs(gz)<=1;
  const count=central?1:1+Math.floor(rng()*2);
  for(let k=0;k<count;k++){
    const w=randRange(rng,7.2,13.5),d=randRange(rng,7.2,13.5),x=cx+randRange(rng,-5.5,5.5),z=cz+randRange(rng,-5.5,5.5),h=randRange(rng,9,central?19:32);
    addBuilding(x,z,w,d,h,Math.floor(rng()*palette.length));
  }
  // Lamps and small props on selected street corners; keep the center spawn open.
  if(rng()>.52&&!central)addLamp(cx+randRange(rng,-4,4),cz-10);
  if(rng()>.77&&!central)addStreetProp(cx+randRange(rng,-5,5),cz+randRange(rng,-5,5),Math.floor(rng()*3));
  if(rng()>.78&&!central)addTree(cx+randRange(rng,-7,7),cz+randRange(rng,-7,7),randRange(rng,.75,1.15));
}
windowInstances.count=windowCount;windowInstances.instanceMatrix.needsUpdate=true;
for(const mesh of [buildingInstances,roofInstances,doorInstances,lintelInstances,corniceInstances,chimneyInstances]){scene.add(mesh);mesh.castShadow=true;mesh.receiveShadow=true;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
buildingInstances.count=buildingCount;roofInstances.count=roofCount;doorInstances.count=doorCount;lintelInstances.count=lintelCount;corniceInstances.count=corniceCount;chimneyInstances.count=chimneyCount;
// Landmark plaza and four outer gate towers.
const plazaStone=mat(0xaaa69a);const fountain=new THREE.Mesh(new THREE.CylinderGeometry(4.5,5,.85,24),plazaStone);fountain.position.set(8,.42,8);fountain.castShadow=true;scene.add(fountain);
blockers.push({x:8,z:8,hw:4.9,hd:4.9,minY:0,maxY:1.2,name:'fountain'});
const fountainWater=new THREE.Mesh(new THREE.CylinderGeometry(3.45,3.45,.09,24),new THREE.MeshStandardMaterial({color:0x4b91a5,roughness:.22,metalness:.18}));fountainWater.position.set(8,.9,8);scene.add(fountainWater);
for(let i=0;i<8;i++){const a=i*Math.PI/4;const bollard=new THREE.Mesh(new THREE.CylinderGeometry(.13,.17,.85,8),mat(0x61594d));bollard.position.set(8+Math.cos(a)*6,.42,8+Math.sin(a)*6);scene.add(bollard);}
const wallMat=mat(0x777b7b);const wallH=34,wallY=wallH/2;
// Four monumental perimeter walls with broad, walkable gate openings.
for(const [name,z] of [['north',-WORLD],['south',WORLD]]){addBox(`${name} wall west`, -WORLD/2-18,wallY,z,WORLD-36,wallH,7,wallMat);addBox(`${name} wall east`, WORLD/2+18,wallY,z,WORLD-36,wallH,7,wallMat);addBox(`${name} gate lintel`,0,wallH-4,z,36,8,8,wallMat);}
for(const [name,x] of [['west',-WORLD],['east',WORLD]]){addBox(`${name} wall north`,x,wallY,-WORLD/2-18,7,wallH,WORLD-36,wallMat);addBox(`${name} wall south`,x,wallY,WORLD/2+18,7,wallH,WORLD-36,wallMat);addBox(`${name} gate lintel`,x,wallH-4,0,8,8,36,wallMat);}
for(const [x,z] of [[-WORLD+15,-WORLD+15],[WORLD-15,-WORLD+15],[-WORLD+15,WORLD-15],[WORLD-15,WORLD-15]]){
  addBox('gate tower',x,30,z,16,60,16,mat(0x786552),true,{roof:true});const cap=new THREE.Mesh(new THREE.ConeGeometry(10,10,4),roofMats[1]);cap.position.set(x,64,z);cap.rotation.y=Math.PI/4;scene.add(cap);
}
// District banners and gate arches at the cardinal roads.
for(const [x,z,rot] of [[0,-WORLD+5,0],[0,WORLD-5,Math.PI],[WORLD-5,0,-Math.PI/2],[-WORLD+5,0,Math.PI/2]]){
  const arch=new THREE.Group();const stone=mat(0x8c877c);const post1=new THREE.Mesh(new THREE.BoxGeometry(2,15,2),stone);post1.position.set(-5,7.5,0);arch.add(post1);const post2=post1.clone();post2.position.x=5;arch.add(post2);const top=new THREE.Mesh(new THREE.BoxGeometry(12,2,2.5),stone);top.position.y=15;arch.add(top);arch.position.set(x,0,z);arch.rotation.y=rot;scene.add(arch);
}

// Titan rig with articulated shoulders, elbows, hips, knees, hands and facial features.
const titanSkin=mat(0xb78370,.92),titanLight=mat(0xc9977e,.9),titanShade=mat(0x8a5f53,.94),titanCloth=mat(0x62554d,.96),titanEye=new THREE.MeshBasicMaterial({color:0xffc66b});
function makeTitan(x,z,scale=1,kind=0){
  const group=new THREE.Group();group.position.set(x,0,z);group.scale.setScalar(scale);
  const torso=new THREE.Group();torso.position.y=4.2;group.add(torso);
  const skinForKind=kind===1?mat(0x9b9b87,.92):kind===2?mat(0x9b7065,.92):kind===3?mat(0xb18b72,.92):mat(0xb78370,.92);const lightForKind=kind===1?mat(0xb9b9a6,.9):kind===2?mat(0xb98575,.9):kind===3?mat(0xc69a7c,.9):mat(0xc9977e,.9);const shadeForKind=kind===1?mat(0x6c7069,.94):kind===2?mat(0x704f48,.94):kind===3?mat(0x84604d,.94):titanShade;
  const chest=new THREE.Mesh(new THREE.CapsuleGeometry(.94,2.1,6,12),skinForKind);chest.scale.set(1.1,1.12,.72);chest.castShadow=true;torso.add(chest);
  const pelvis=new THREE.Mesh(new THREE.SphereGeometry(.94,14,12),shadeForKind);pelvis.position.y=-1.55;pelvis.scale.set(1.05,.68,.75);torso.add(pelvis);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.34,.48,.62,12),skinForKind);neck.position.y=1.55;torso.add(neck);
  const headRig=new THREE.Group();headRig.position.set(0,2.2,-.02);torso.add(headRig);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.68,18,16),lightForKind);head.scale.set(.88,1.08,.88);head.castShadow=true;headRig.add(head);
  const jaw=new THREE.Mesh(new THREE.SphereGeometry(.43,12,10),skinForKind);jaw.position.set(0,-.34,-.12);jaw.scale.set(1,.55,.85);headRig.add(jaw);
  const nose=new THREE.Mesh(new THREE.ConeGeometry(.12,.32,8),titanShade);nose.position.set(0,-.03,-.62);nose.rotation.x=-Math.PI/2;headRig.add(nose);
  const mouth=new THREE.Mesh(new THREE.BoxGeometry(.31,.045,.04),new THREE.MeshBasicMaterial({color:0x573b38}));mouth.position.set(0,-.42,-.5);headRig.add(mouth);
  // Distinct original hair silhouette and readable facial details for every titan rig.
  const hairMat=new THREE.MeshStandardMaterial({color:[0x38251e,0x4a3327,0x5a4538,0x2b211d][kind%4],roughness:.88});
  for(let i=0;i<7;i++){const tuft=new THREE.Mesh(new THREE.ConeGeometry(.19,.72+(i%3)*.12,7),hairMat);tuft.position.set((i-3)*.17,.66-(i%2)*.08,.02+(i%3)*.12);tuft.rotation.z=(i-3)*-.13;tuft.rotation.x=.18;headRig.add(tuft);}
  const muscleMat=lightForKind;
  for(const side of [-1,1]){const pec=new THREE.Mesh(new THREE.SphereGeometry(.57,12,10),muscleMat);pec.position.set(side*.52,.35,-.48);pec.scale.set(1,.58,.32);torso.add(pec);for(let row=0;row<3;row++){const ab=new THREE.Mesh(new THREE.SphereGeometry(.22,10,8),skinForKind);ab.position.set(side*.23,-.48-row*.38,-.48);ab.scale.set(.85,.72,.3);torso.add(ab);}}
  for(const side of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.085,10,8),new THREE.MeshBasicMaterial({color:[0xffc66b,0xffdf8a,0x72d9ff,0xff755d][kind%4]}));eye.position.set(side*.24,.12,-.59);headRig.add(eye);const brow=new THREE.Mesh(new THREE.BoxGeometry(.21,.07,.07),titanShade);brow.position.set(side*.24,.23,-.58);headRig.add(brow);}
  const arms=[],legs=[];
  for(const side of [-1,1]){
    const shoulder=new THREE.Group();shoulder.position.set(side*1.05,1.02,0);torso.add(shoulder);arms.push({rig:shoulder,side});
    const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.98,5,10),skinForKind);upper.position.y=-.64;upper.rotation.z=-side*.08;shoulder.add(upper);
    const elbow=new THREE.Group();elbow.position.set(0,-1.26,0);shoulder.add(elbow);shoulder.userData.elbow=elbow;
    const lower=new THREE.Mesh(new THREE.CapsuleGeometry(.28,.88,5,10),lightForKind);lower.position.y=-.53;elbow.add(lower);
    const hardShell=new THREE.Group();hardShell.name='hardening-shell';hardShell.visible=false;
    const crystalMat=new THREE.MeshStandardMaterial({color:0x55b9ed,metalness:.38,roughness:.22,emissive:0x12618e,emissiveIntensity:.72});
    const foreCrystal=new THREE.Mesh(new THREE.CapsuleGeometry(.355,1.02,5,10),crystalMat);foreCrystal.position.set(0,-.54,-.025);foreCrystal.scale.set(1,.98,1.08);hardShell.add(foreCrystal);
    const knuckleCrystal=new THREE.Mesh(new THREE.BoxGeometry(.48,.34,.42),crystalMat);knuckleCrystal.position.set(0,-1.08,-.08);hardShell.add(knuckleCrystal);
    for(let shard=0;shard<3;shard++){const spike=new THREE.Mesh(new THREE.ConeGeometry(.105,.42,5),crystalMat);spike.position.set((shard-1)*.19,-.18,-.23);spike.rotation.z=(shard-1)*-.22;hardShell.add(spike);}
    elbow.add(hardShell);
    const palm=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),skinForKind);palm.position.set(0,-1.08,-.04);palm.scale.set(.8,1.12,.6);elbow.add(palm);
    for(let f=0;f<4;f++){const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.055,.25,3,6),titanSkin);finger.position.set((f-1.5)*.105,-1.32,-.12);elbow.add(finger);}
    const hip=new THREE.Group();hip.position.set(side*.48,-1.5,0);torso.add(hip);legs.push({rig:hip,side});
    const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.39,1.1,5,10),shadeForKind);thigh.position.y=-.72;hip.add(thigh);
    const knee=new THREE.Group();knee.position.y=-1.38;hip.add(knee);hip.userData.knee=knee;
    const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.29,.98,5,10),skinForKind);shin.position.y=-.62;knee.add(shin);
    const foot=new THREE.Mesh(new THREE.BoxGeometry(.52,.28,.78),shadeForKind);foot.position.set(0,-1.25,-.18);knee.add(foot);
  }
  const loin=new THREE.Mesh(new THREE.BoxGeometry(1.25,.58,.82),titanCloth);loin.position.set(0,-1.6,0);torso.add(loin);
  scene.add(group);
  if(kind===1){chest.scale.set(1.35,1.08,.78);head.scale.set(.82,1.18,.9);titanLight.color.setHex(0xa6a18d);}else if(kind===2){chest.scale.set(.92,1.28,.72);head.scale.set(1.02,.92,.9);titanLight.color.setHex(0x9f7768);}const titan={group,torso,headRig,arms,legs,hp:100,maxHp:100,stun:0,phase:rng()*6,walk:0,attackTimer:randRange(rng,1,2),dead:false,fall:0,scale,kind,state:'idle',baseX:x,baseZ:z};titans.push(titan);return titan;
}
const titanSpawns=[[-72,-92,1.05], [95,-82,1.25],[-142,78,.9],[145,116,1.1],[28,-185,1.35],[-205,20,1],[200,-168,1.2],[64,188,.95],[-170,-170,1.15],[176,28,.9],[12,145,1.05],[-36,205,1.25],[118,-12,1.45],[-118,12,1.3],[8,-118,.82],[ -8,118,1.55]];
titanSpawns.forEach(([x,z,s],i)=>makeTitan(x,z,s,i%4));
// Reuse the detailed articulated titan rig as the player's third-person avatar.
const playerTitan=makeTitan(0,0,1,0);titans.pop();playerTitan.group.visible=false;playerTitan.group.name='player-titan-avatar';
function applyTitanVariantDetails(key){
  const old=playerTitan.group.getObjectByName('titan-variant-details');if(old)playerTitan.group.remove(old);
  const g=new THREE.Group();g.name='titan-variant-details';
  const armor=mat(key==='armored'?0x777d80:key==='warhammer'?0x9eb9c5:0x6c777b,.42,.38);
  const glow=new THREE.MeshStandardMaterial({color:key==='founder'?0xd8c17a:0x9ed7e8,roughness:.3,metalness:.2,emissive:key==='founder'?0x72551d:0x1a4a5c,emissiveIntensity:.35});
  const add=(geo,x,y,z,m=armor,rx=0,ry=0,rz=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=true;o.receiveShadow=true;g.add(o);};
  if(key==='armored'){
    for(const side of [-1,1]){add(new THREE.BoxGeometry(.95,1.05,.9),side*1.25,5.05,-.05);add(new THREE.BoxGeometry(.72,.8,.72),side*.7,3.8,-.72);}
    add(new THREE.BoxGeometry(1.9,.42,.9),0,4.55,-.78);
  }else if(key==='warhammer'){
    for(const side of [-1,1]){add(new THREE.ConeGeometry(.34,1.7,5),side*1.35,5.55,.1,glow,0,0,side*.18);add(new THREE.ConeGeometry(.22,1.15,5),side*.62,3.4,-.85,glow,.15,0,side*.25);}
    add(new THREE.ConeGeometry(.42,1.65,5),0,6.8,.05,glow);
  }else if(key==='founder'){
    for(let i=-2;i<=2;i++)add(new THREE.ConeGeometry(.16,.95,5),i*.27,7.15,.02,glow,0,0,i*.08);
    add(new THREE.TorusGeometry(1.05,.09,6,18),0,5.9,.12,glow,Math.PI/2);
  }else if(key==='beast'){
    for(let i=0;i<7;i++){const a=i/7*Math.PI*2;add(new THREE.SphereGeometry(.38,8,7),Math.cos(a)*1.05,4.8+Math.sin(a)*.55,.35,mat(0x76513d));}
    add(new THREE.ConeGeometry(.18,.8,6),-.42,6.85,-.08,armor,0,0,-.15);add(new THREE.ConeGeometry(.18,.8,6),.42,6.85,-.08,armor,0,0,.15);
  }else if(key==='jaw'){
    add(new THREE.BoxGeometry(.95,.32,.35),0,5.95,-.55,glow);
    for(let i=0;i<5;i++){add(new THREE.ConeGeometry(.075,.3,5),(i-2)*.17,5.72,-.78,glow,Math.PI,0,0);}
  }else if(key==='female'){
    for(const side of [-1,1]){add(new THREE.BoxGeometry(.48,.72,.22),side*.93,4.85,-.72,glow,0,0,side*.18);add(new THREE.BoxGeometry(.35,.52,.22),side*.28,6.35,-.55,glow);}
  }else if(key==='colossal'){
    const steam=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshBasicMaterial({color:0xe8b9a0,transparent:true,opacity:.16,wireframe:true}));steam.scale.set(1.5,3.4,1.2);steam.position.y=4.6;g.add(steam);
  }else if(key==='cart'){
    add(new THREE.BoxGeometry(1.5,.65,1.0),0,2.75,.15,armor);
    for(const side of [-1,1])add(new THREE.CylinderGeometry(.3,.3,.2,12),side*.95,2.35,.15,glow,0,0,Math.PI/2);
  }else if(key==='attack'){
    for(const side of [-1,1])add(new THREE.ConeGeometry(.18,.72,6),side*.92,5.15,.3,glow,0,0,side*.18);
  }
  if(key==='warhammer'){
    const weapon=new THREE.Group();weapon.name='titan-created-weapon';weapon.visible=false;
    const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.13,.17,2.9,8),glow);shaft.position.y=-.2;weapon.add(shaft);
    const head=new THREE.Mesh(new THREE.BoxGeometry(1.45,1.05,.55),glow);head.position.y=1.25;weapon.add(head);
    weapon.position.set(1.65,3.25,-.55);weapon.rotation.z=-.48;g.add(weapon);
  }
  playerTitan.group.add(g);
}


// Detailed first-person ODM equipment with articulated upper arm, elbow, wrist and deployable blades.
const cameraRig=new THREE.Group();camera.add(cameraRig);
const steel=mat(0x9aa8b0,.25,.86),darkSteel=mat(0x303b45,.32,.78),leather=mat(0x4a3328,.92),brass=mat(0xb58d4c,.28,.72),cloth=mat(0x3c5148,.94),skin=mat(0xb98c75,.9),glove=mat(0x292b2d,.8);
const armRigs=[],reelSpools=[],bladeRigs=[];
for(const side of [-1,1]){
  const pod=new THREE.Group();pod.position.set(side*.48,-.34,-.66);cameraRig.add(pod);
  const shell=new THREE.Mesh(new THREE.BoxGeometry(.25,.36,.5),darkSteel);pod.add(shell);
  const cover=new THREE.Mesh(new THREE.BoxGeometry(.27,.08,.42),steel);cover.position.y=.19;pod.add(cover);
  const spool=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.26,16),steel);spool.rotation.z=Math.PI/2;pod.add(spool);reelSpools.push(spool);
  for(const x of [-.145,.145]){const ring=new THREE.Mesh(new THREE.TorusGeometry(.13,.022,7,18),brass);ring.rotation.y=Math.PI/2;ring.position.x=x;pod.add(ring);}
  const gauge=new THREE.Mesh(new THREE.CircleGeometry(.055,14),new THREE.MeshBasicMaterial({color:0x79c9e8}));gauge.position.set(side*.12,.07,-.255);pod.add(gauge);
  const grip=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.27,4,8),leather);grip.position.set(side*.06,-.34,.05);grip.rotation.z=side*.22;pod.add(grip);
  const bladeSheath=new THREE.Mesh(new THREE.BoxGeometry(.11,.13,.58),darkSteel);bladeSheath.position.set(side*.07,-.27,-.38);pod.add(bladeSheath);
  const rig=new THREE.Group();rig.position.set(side*.37,-.46,-.42);camera.add(rig);armRigs.push({rig,side});
  const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.39,4,9),cloth);upper.position.set(side*.04,-.2,0);upper.rotation.z=side*.32;rig.add(upper);
  const shoulderPad=new THREE.Mesh(new THREE.BoxGeometry(.24,.16,.23),darkSteel);shoulderPad.position.set(side*.04,-.03,.015);rig.add(shoulderPad);
  const elbow=new THREE.Group();elbow.position.set(side*.1,-.42,-.045);rig.add(elbow);
  const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.125,.125,.1,12),brass);cuff.position.set(0,-.035,0);cuff.rotation.z=side*.12;elbow.add(cuff);
  const forearm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.34,4,9),skin);forearm.position.set(side*.035,-.19,-.055);forearm.rotation.z=side*.12;elbow.add(forearm);
  const wrist=new THREE.Group();wrist.position.set(side*.06,-.39,-.1);elbow.add(wrist);
  const palm=new THREE.Mesh(new THREE.BoxGeometry(.17,.18,.12),glove);palm.position.set(0,-.035,-.025);wrist.add(palm);
  for(let f=0;f<4;f++){const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.025,.09,2,5),skin);finger.position.set((f-1.5)*.04,-.13,-.08);wrist.add(finger);}
  const bladeRig=new THREE.Group();bladeRig.name='odm-deployed-blade';bladeRig.position.set(0,-.055,-.12);bladeRig.rotation.x=-.08;wrist.add(bladeRig);bladeRigs.push({rig:bladeRig,side});
  const bladeMesh=new THREE.Mesh(new THREE.BoxGeometry(.045,.055,.9),steel);bladeMesh.position.set(0,-.015,-.48);bladeRig.add(bladeMesh);
  const bladeTip=new THREE.Mesh(new THREE.ConeGeometry(.035,.18,5),steel);bladeTip.position.set(0,-.015,-1.02);bladeTip.rotation.x=-Math.PI/2;bladeRig.add(bladeTip);
  const guard=new THREE.Mesh(new THREE.BoxGeometry(.24,.045,.11),brass);guard.position.set(0,-.02,-.08);bladeRig.add(guard);
  rig.userData.elbow=elbow;rig.userData.wrist=wrist;
}
const titanHands=new THREE.Group();camera.add(titanHands);titanHands.visible=false;const titanHandRigs=[];
for(const side of [-1,1]){const rig=new THREE.Group();rig.position.set(side*.58,-.35,-.48);titanHands.add(rig);titanHandRigs.push({rig,side});const fore=new THREE.Mesh(new THREE.CapsuleGeometry(.22,.72,5,10),titanSkin);fore.position.y=-.43;rig.add(fore);const palm=new THREE.Mesh(new THREE.BoxGeometry(.42,.38,.3),titanLight);palm.position.set(0,-1.04,-.12);rig.add(palm);for(let f=0;f<4;f++){const knuckle=new THREE.Mesh(new THREE.SphereGeometry(.085,8,6),titanSkin);knuckle.position.set((f-1.5)*.105,-.88,-.28);rig.add(knuckle);}}

// Cable visuals: dual dynamic tubes with bright filament and anchor tip.
const cableVisuals=[-1,1].map(side=>{
  const group=new THREE.Group();scene.add(group);
  const glow=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1,8),new THREE.MeshBasicMaterial({color:0x73cfff,transparent:true,opacity:.19,depthWrite:false}));
  const core=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1,8),new THREE.MeshStandardMaterial({color:0xe5f4ff,metalness:.86,roughness:.2,emissive:0x4c829c,emissiveIntensity:.8}));group.add(glow,core);
  const anchor=new THREE.Group();const orb=new THREE.Mesh(new THREE.SphereGeometry(.095,12,10),new THREE.MeshStandardMaterial({color:0xffd37a,metalness:.65,roughness:.22,emissive:0x80501a}));anchor.add(orb);const barb=new THREE.Mesh(new THREE.ConeGeometry(.065,.22,8),steel);barb.position.y=-.12;anchor.add(barb);scene.add(anchor);
  const muzzle=new THREE.Mesh(new THREE.SphereGeometry(.055,8,8),new THREE.MeshBasicMaterial({color:0x8bdcff}));scene.add(muzzle);
  return {side,group,glow,core,anchor,muzzle};
});
const raycaster=new THREE.Raycaster();
function cableOrigin(side){camera.updateMatrixWorld();return camera.localToWorld(V(side*.48,-.36,-.87));}
function setToast(message,duration=2.1){const el=$('#toast');el.textContent=message;el.classList.remove('hidden');toastTimer=duration;}
function updateWireLabel(){const n=hooks.filter(Boolean).length;$('#wireLabel').textContent=n===2?'양쪽 와이어 연결':n===1?'단일 와이어 연결':'와이어 대기';}
function hideCable(i){const v=cableVisuals[i];v.group.visible=false;v.anchor.visible=false;v.muzzle.visible=false;}
function releaseHook(i){hooks[i]=null;hideCable(i);updateWireLabel();}
function releaseAll(){const had=hooks.some(Boolean);releaseHook(0);releaseHook(1);swingVelocity.multiplyScalar(.88);reelHeld=false;if(had)sound(210,.09,'sawtooth',.018);}
function fireHook(i){
  if(!started||paused||titanForm){if(titanForm)setToast('거인 모드에서는 입체기동 장비를 사용할 수 없습니다.');return;}
  if(gas<2){setToast('가스가 부족합니다.');return;}
  camera.updateMatrixWorld();const x=i===0?-.035:.035;raycaster.setFromCamera(new THREE.Vector2(x,0),camera);raycaster.far=235;
  const validRoots=scene.children.filter(o=>o.name==='building'||o.name==='gate tower'||o.name.toLowerCase().includes('wall')||titans.some(t=>t.group===o&&!t.dead));
  const hits=raycaster.intersectObjects(validRoots,true).filter(h=>h.distance<235);
  const hit=hits.find(h=>!titans.some(t=>t.dead&&h.object.parent===t.group));
  if(!hit){setToast('조준 방향에 연결 가능한 표면이 없습니다.');return;}
  hooks[i]={point:hit.point.clone(),object:hit.object,ropeLength:camera.getWorldPosition(V()).distanceTo(hit.point),age:0,autoReel:true,side:i===0?-1:1};armActionSide=i===0?-1:1;armActionTimer=.28;sound(620,.11,'triangle',.025);
  const v=cableVisuals[i];v.anchor.visible=true;v.muzzle.visible=true;gas=Math.max(0,gas-.8);updateWireLabel();setToast(hooks.filter(Boolean).length===2?'쌍와이어 고정 · 자동 견인 시작':'와이어 고정 · 자동 견인 시작');
}
function updateCables(dt){
  camera.updateMatrixWorld();
  for(let i=0;i<2;i++){
    const h=hooks[i],v=cableVisuals[i];if(!h){hideCable(i);continue;}
    h.age+=dt;const start=cableOrigin(v.side),end=h.point;const delta=end.clone().sub(start),length=delta.length();
    if(length<.05){releaseHook(i);continue;}
    const mid=start.clone().add(end).multiplyScalar(.5);const q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),delta.clone().normalize());
    v.group.position.copy(mid);v.group.quaternion.copy(q);v.glow.scale.set(1,length,1);v.core.scale.set(1,length,1);v.anchor.position.copy(end);v.anchor.quaternion.copy(q);v.muzzle.position.copy(start);v.group.visible=true;v.anchor.visible=true;v.muzzle.visible=true;
  }
}

// Titan HUD, combat, abilities and transformation.
const slashFx=new THREE.Group();camera.add(slashFx);const slashArc=new THREE.Mesh(new THREE.TorusGeometry(1.05,.035,6,32,Math.PI*1.25),new THREE.MeshBasicMaterial({color:0xd8f3ff,transparent:true,opacity:.9}));slashArc.position.set(0,-.1,-1.85);slashArc.rotation.z=-.55;slashFx.add(slashArc);slashFx.visible=false;
let slashFlash=0;
function refreshHUD(){
  $('#modeLabel').textContent=titanForm?`${activeTitan().name} · 거인 모드`:'인간 모드';const target=findTarget(34,.86);$('#targetLabel').textContent=target?`거인 HP ${Math.ceil(target.hp)}%`:hooks.filter(Boolean).length?`${hooks.filter(Boolean).length}개 와이어`:'목표 없음';
  $('#healthBar').style.width=`${health}%`;$('#gasBar').style.width=`${gas}%`;$('#bladeBar').style.width=`${blade}%`;
  $('#healthText').textContent=Math.round(health);$('#gasText').textContent=Math.round(gas);$('#bladeText').textContent=Math.round(blade);
  $('#skillLabel').textContent=titanForm?`1 ${titanSkillSets[selectedTitan][0]} · 2 ${titanSkillSets[selectedTitan][1]}`:`근력 ${strength} · 기동 ${agility} · 계승 ${inheritedTrait}`;$('#skillLabel').title=titanForm?titanSkillSets[selectedTitan].map((n,i)=>`${i+1}. ${n} ${titanSkillCooldowns[i]>0?`(${titanSkillCooldowns[i].toFixed(1)}초 대기)`:'(준비)'}`).join(' / '):(skillCooldown>0?`스킬 대기 ${skillCooldown.toFixed(1)}초`:'스킬 준비');$('#cooldownLabel').textContent=titanForm?`3 ${titanSkillSets[selectedTitan][2]} · 4 ${titanSkillSets[selectedTitan][3]} · T 인간화`:(inheritedTitan!==selectedTitan?'기록 보관관에게서 선택한 유형 계승 필요':'Shift/E 부스트 · T 거인화');
}
const titanTransformFx=new THREE.Group();titanTransformFx.visible=false;scene.add(titanTransformFx);
const transformCore=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),new THREE.MeshBasicMaterial({color:0xffe4b2,transparent:true,opacity:.75}));transformCore.position.y=4;titanTransformFx.add(transformCore);
const transformRing=new THREE.Mesh(new THREE.TorusGeometry(2,.12,7,32),new THREE.MeshBasicMaterial({color:0x9fe8ff,transparent:true,opacity:.9}));transformRing.rotation.x=Math.PI/2;transformRing.position.y=.35;titanTransformFx.add(transformRing);
for(let i=0;i<10;i++){const a=i/10*Math.PI*2;const pts=[new THREE.Vector3(Math.cos(a)*1.1,.5,Math.sin(a)*1.1),new THREE.Vector3(Math.cos(a+.13)*2.2,2.2,Math.sin(a+.13)*2.2),new THREE.Vector3(Math.cos(a-.08)*1.5,4.2,Math.sin(a-.08)*1.5),new THREE.Vector3(Math.cos(a)*.8,6.1,Math.sin(a)*.8)];const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:i%2?0x8bdfff:0xffffff,transparent:true,opacity:.9}));titanTransformFx.add(line);}
function spawnTitanTransformFx(){titanTransformFx.position.set(player.position.x,player.position.y-(player.userData.height||EYE),player.position.z);titanTransformFx.scale.setScalar(1);titanTransformFx.visible=true;transformFxTimer=.82;}

function transform(){
  if(!started||paused)return;
  if(!titanForm&&inheritedTitan!==selectedTitan){setToast(`기록 보관자에게서 ${activeTitan().name} 능력을 먼저 계승해야 합니다.`);return;}
  titanForm=!titanForm;const profile=activeTitan();spawnTitanTransformFx();sound(titanForm?72:180,.58,'sawtooth',.045);
  const flash=$('#transformFlash');flash.classList.remove('flash');void flash.offsetWidth;flash.classList.add('flash');
  if(titanForm){
    releaseAll();const h=profile.height;player.position.y+=h-EYE;player.userData.height=h;
    cameraRig.visible=false;armRigs.forEach(a=>a.rig.visible=false);titanHands.visible=false;
    playerTitan.group.visible=true;const avatarScale=h/7.1;playerTitan.group.scale.setScalar(avatarScale);playerTitan.group.position.set(player.position.x,player.position.y-h-.07*avatarScale,player.position.z);playerTitan.group.rotation.y=yaw;applyTitanVariantDetails(selectedTitan);
    camera.position.set(0,h*.09,Math.max(3.8,h*.68));camera.rotation.set(-.13,0,0);camera.fov=76;camera.updateProjectionMatrix();
    titanSkillCooldowns=[0,0,0,0];titanBuffTimer=0;titanBuffKind='';colossalThinTimer=0;health=Math.min(100,health+10);if(selectedTitan==='colossal'){damageArea(48,58,2.8,14);skillBurst(0xffd1a0,48,.9);setToast('초대형 폭발! 주변에 거대한 충격파가 퍼집니다.');}
    setToast(`${profile.name} 변신! ${profile.height}m급 · 3인칭 시점 · 스킬 1~4`);
  }else{
    const oldH=player.userData.height||profile.height;player.position.y=Math.max(EYE,player.position.y-oldH+EYE);player.userData.height=EYE;
    playerTitan.group.visible=false;setTitanHardening(false);titanActionTimer=0;camera.position.set(0,0,0);camera.rotation.set(pitch,0,0);cameraRig.visible=true;armRigs.forEach(a=>a.rig.visible=true);titanHands.visible=false;
    setToast('인간 모드 · 1인칭 시점 · 입체기동 장비 사용 가능');
  }
  refreshHUD();
}
function findTarget(maxDistance,cone=.78){
  const origin=player.position.clone().add(V(0,(player.userData.height||EYE)*.58,0)),forward=facingDirection();let best=null,bestD=maxDistance;
  for(const t of titans){if(t.dead||t.hp<=0)continue;const center=t.group.position.clone().add(V(0,4.1*t.scale,0));const delta=center.sub(origin),d=delta.length();if(d<bestD&&forward.dot(delta.normalize())>cone){best=t;bestD=d;}}
  return best;
}
function triggerTitanAction(kind,duration=.62){titanActionKind=kind;titanActionTimer=duration;}
function setTitanHardening(on){hardeningTimer=on?1:0;playerTitan.arms.forEach(({rig})=>{const shell=rig.userData.elbow.getObjectByName('hardening-shell');if(shell)shell.visible=on;});}

function doTitanAttack(heavy=false){
  if(!started||paused||!titanForm)return;
  const cd=heavy?.82:.38;if(slashCooldown>0)return;slashCooldown=cd;
  triggerTitanAction(heavy?'heavy':'light',heavy?.9:.52);
  sound(heavy?88:125,heavy?.22:.12,'sawtooth',heavy?.045:.03);
  const target=findTarget(heavy?16:12,heavy?.48:.58);
  const profile=activeTitan();
  if(target){const damage=((heavy?66:34)+strength*(heavy?5:3))*(titanBuffTimer>0&&['attack','partial','organic','founder','coordinate'].includes(titanBuffKind)?1.35:1);target.hp=Math.max(0,target.hp+0-damage*profile.damage);target.stun=heavy?1.5:.75;target.state=target.hp>0?'stunned':'defeated';setToast(target.hp<=0?'거인을 제압했습니다!':heavy?'강공격 적중!':'기본 공격 적중!');}
  else setToast(heavy?'강공격이 빗나갔습니다.':'기본 공격이 빗나갔습니다.');
  slashFlash=.18;slashFx.visible=true;slashArc.scale.setScalar(heavy?2.05:1.55);refreshHUD();
}
function doSlash(){
  if(titanForm){doTitanAttack(false);return;}
  if(!started||paused||slashCooldown>0)return;
  humanSwingTimer=.52;humanSwingSide*=-1;armActionSide=humanSwingSide;armActionTimer=.2;
  if(blade<8){setToast('블레이드 에너지가 부족합니다.');return;}
  slashCooldown=.48;sound(540,.16,'sawtooth',.03);blade=Math.max(0,blade-8);slashFlash=.2;slashFx.visible=true;slashArc.scale.setScalar(1);
  const target=findTarget(8,.76);
  if(target){target.hp=Math.max(0,target.hp-(30+strength*2));target.stun=target.hp>0?1.0:2.0;target.state=target.hp>0?'stunned':'defeated';setToast(target.hp<=0?'거인을 제압했습니다!':'정확한 타격!');}
  else setToast('공격이 빗나갔습니다.');refreshHUD();
}
function skillBurst(color=0x9ed7e8,radius=8,life=.55){
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.34,wireframe:true}));
  mesh.position.set(player.position.x,Math.max(1,player.position.y-(player.userData.height||EYE)*.35),player.position.z);mesh.scale.setScalar(.4);scene.add(mesh);
  const start=elapsed;const tick=()=>{if(!mesh.parent)return;const t=(elapsed-start)/life;if(t>=1){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();return;}mesh.scale.setScalar(.4+radius*t);mesh.material.opacity=.34*(1-t);requestAnimationFrame(tick);};requestAnimationFrame(tick);
}
function facingDirection(){return V(-Math.sin(yaw),0,-Math.cos(yaw)).normalize();}
function damageSkillArea(range,damage,stun=1,push=0,halfWidth=.62){
  const forward=facingDirection();let hits=0;
  for(const t of titans){if(t.dead||t.hp<=0)continue;const delta=t.group.position.clone().sub(player.position);delta.y=0;const dist=delta.length();if(dist<.01||dist>range)continue;const dir=delta.multiplyScalar(1/dist);if(dir.dot(forward)<halfWidth)continue;
    const boost=titanBuffTimer>0&&['attack','partial','organic','founder','coordinate'].includes(titanBuffKind)?1.35:1;t.hp=Math.max(0,t.hp-damage*boost);t.stun=Math.max(t.stun,stun);t.state=t.hp>0?'stunned':'defeated';if(push)t.group.position.addScaledVector(dir,push);hits++;
  }return hits;
}
function skillBurstForward(color=0x9ed7e8,range=12,life=.55){
  const dir=facingDirection();const mesh=new THREE.Mesh(new THREE.ConeGeometry(Math.max(2,range*.24),Math.max(4,range*.8),12,1,true),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.28,wireframe:true,side:THREE.DoubleSide}));
  mesh.position.copy(player.position).addScaledVector(dir,range*.38);mesh.position.y=Math.max(1,player.position.y-(player.userData.height||EYE)*.35);mesh.quaternion.setFromUnitVectors(V(0,1,0),dir);scene.add(mesh);
  const start=elapsed;const tick=()=>{if(!mesh.parent)return;const t=(elapsed-start)/life;if(t>=1){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();return;}mesh.scale.setScalar(.55+t*.65);mesh.material.opacity=.28*(1-t);requestAnimationFrame(tick);};requestAnimationFrame(tick);
}
function damageArea(radius,damage,stun=1,push=0){
  let hits=0;for(const t of titans){if(t.dead||t.hp<=0)continue;const d=t.group.position.distanceTo(player.position);if(d<=radius){const boost=titanBuffTimer>0&&['attack','partial','organic','founder','coordinate'].includes(titanBuffKind)?1.35:1;t.hp=Math.max(0,t.hp-damage*boost);t.stun=Math.max(t.stun,stun);t.state=t.hp>0?'stunned':'defeated';if(push){const away=t.group.position.clone().sub(player.position).setY(0).normalize();t.group.position.addScaledVector(away,push);}hits++;}}return hits;
}
function throwRock(power=1,count=1){
  const forward=facingDirection().add(V(0,.12,0)).normalize(),right=V(-forward.z,0,forward.x);for(let i=0;i<count;i++){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.42*power,1),mat(0x716c64,.95));rock.position.copy(player.position).add(V(0,(player.userData.height||EYE)*.58,0)).addScaledVector(forward,2);rock.castShadow=true;scene.add(rock);titanProjectiles.push({mesh:rock,vel:forward.clone().multiplyScalar(22+power*5).addScaledVector(right,(i-(count-1)/2)*2).add(V(0,5,0)),life:2.2,damage:28*power});}
}
function fireCartGun(){
  const forward=facingDirection().add(V(0,.015,0)).normalize();const origin=player.position.clone().add(V(0,(player.userData.height||EYE)*.62,0));
  const right=V(-forward.z,0,forward.x);for(let i=0;i<9;i++){const spread=(i-4)*.035;const dir=forward.clone().addScaledVector(right,spread).add(V(0,spread*.35,0)).normalize();const bullet=new THREE.Mesh(new THREE.SphereGeometry(.13,7,6),new THREE.MeshBasicMaterial({color:0xffd28a}));bullet.position.copy(origin).addScaledVector(dir,2);scene.add(bullet);titanProjectiles.push({mesh:bullet,vel:dir.multiplyScalar(48),life:1.4,damage:11});}
}
function summonFounderAllies(){
  for(const a of summonedAllies)scene.remove(a.group);summonedAllies.length=0;
  const forward=facingDirection(),right=V(-forward.z,0,forward.x);for(let i=0;i<2;i++){const ally=playerTitan.group.clone(true);ally.name='founder-summoned-ally';ally.visible=true;ally.scale.setScalar(activeTitan().height/7.1*.58);ally.position.copy(player.position).addScaledVector(right,i?5:-5).addScaledVector(forward,5+i*2);ally.rotation.y=yaw;scene.add(ally);summonedAllies.push({group:ally,life:14,cooldown:.3+i*.35,phase:i*2});}
}
function updateSummonedAllies(dt){
  for(let i=summonedAllies.length-1;i>=0;i--){const a=summonedAllies[i];a.life-=dt;a.cooldown-=dt;let target=null,best=42;for(const t of titans){if(t.dead||t.hp<=0)continue;const d=a.group.position.distanceTo(t.group.position);if(d<best){best=d;target=t;}}
    if(target){const dir=target.group.position.clone().sub(a.group.position).setY(0);const d=dir.length();if(d>4){dir.normalize();a.group.position.addScaledVector(dir,dt*4.5);a.group.rotation.y=Math.atan2(dir.x,dir.z);}else if(a.cooldown<=0){target.hp=Math.max(0,target.hp-18);target.stun=Math.max(target.stun,.5);target.state='stunned';a.cooldown=1.15;}}
    else {const dir=player.position.clone().sub(a.group.position).setY(0);if(dir.length()>7){dir.normalize();a.group.position.addScaledVector(dir,dt*3.5);a.group.rotation.y=Math.atan2(dir.x,dir.z);}}
    if(a.life<=0){scene.remove(a.group);summonedAllies.splice(i,1);}
  }
}
function useSkill(slot=0){
  if(!started||paused)return;
  if(!titanForm){if(slot!==0){setToast('인간 모드에서는 Shift 또는 E로 부스트할 수 있습니다.');return;}if(gas<14){setToast('가스가 부족합니다.');return;}sound(760,.18,'sawtooth',.025);gas-=14;skillCooldown=4.5;dashTime=.42;const dir=facingDirection();velocity.addScaledVector(dir,18);setToast('고속 부스트!');refreshHUD();return;}
  slot=clamp(slot|0,0,3);const key=selectedTitan,names=titanSkillSets[key],name=names[slot];
  // Attack's hardening is a true toggle: it remains active until the same skill is pressed again.
  if(key==='attack'&&slot===2){const on=!playerTitan.arms.some(({rig})=>rig.userData.elbow.getObjectByName('hardening-shell')?.visible);setTitanHardening(on);triggerTitanAction('hardening',.65);sound(260,.24,'triangle',.045);setToast(on?'경질화 지속 상태 시작':'경질화 해제');refreshHUD();return;}
  if(titanSkillCooldowns[slot]>0){setToast(`${name} 재사용 대기 중`);return;}
  const p=activeTitan(),dir=facingDirection();let duration=1.35,cd=[5.5,9,12,16][slot];
  triggerTitanAction(`skill_${key}_${slot}`,duration);titanSkillCooldowns[slot]=cd;
  const target=findTarget(34,.12);
  if(key==='attack'){
    if(slot===0){damageSkillArea(13,48*p.damage,1.3,2);skillBurstForward(0xd9a47a,13);}
    if(slot===1){velocity.addScaledVector(dir,24);if(target){target.hp=Math.max(0,target.hp-64*p.damage);target.stun=1.8;target.state='stunned';}skillBurstForward(0xd18b68,7);}
    if(slot===3){damageSkillArea(18,20*p.damage,2.1,9);titanBuffTimer=7;titanBuffKind='attack';skillBurstForward(0xe4b18b,18);}
  }else if(key==='colossal'){
    if(slot===0){colossalThinTimer=6;damageSkillArea(28,48*p.damage,2.2,8);skillBurstForward(0xe8c4a5,28);}
    if(slot===1){damageSkillArea(24,62*p.damage,2,5);skillBurstForward(0xd6a27f,24);}
    if(slot===2){damageSkillArea(19,34*p.damage,2.5,12);skillBurstForward(0xe8d5c2,19);}
    if(slot===3){damageSkillArea(45,95*p.damage,3,16);skillBurstForward(0xffd4a0,45);}
  }else if(key==='armored'){
    if(slot===0||slot===1){velocity.addScaledVector(dir,slot===0?21:17);damageSkillArea(14,slot===0?48:68,1.7,7);titanBuffTimer=slot===1?5:0;titanBuffKind='armor';if(slot===1)setTitanHardening(true);skillBurstForward(0x9da6ad,14);}
    if(slot===2){titanBuffTimer=6;titanBuffKind='guard';invuln=2.2;skillBurstForward(0x9aa9b4,10);}
    if(slot===3){damageSkillArea(12,78*p.damage,2.4,5);skillBurstForward(0x9da6ad,12);}
  }else if(key==='female'){
    if(slot===0){damageSkillArea(12,58*p.damage,1.3,3);}
    if(slot===1){setTitanHardening(true);titanBuffTimer=8;titanBuffKind='partial';}
    if(slot===2){damageSkillArea(26,12,3,0,.28);const forward=facingDirection();for(const t of titans){const d=t.group.position.clone().sub(player.position).setY(0);if(!t.dead&&d.length()<26&&d.normalize().dot(forward)>.28)t.state='stunned';}skillBurstForward(0xd9a1a0,26);}
    if(slot===3){damageSkillArea(13,72*p.damage,2.2,4);}
  }else if(key==='beast'){
    if(slot===0)throwRock(1,1);if(slot===1)fireCartGun();if(slot===2){damageSkillArea(23,8,3,0);titanBuffTimer=6;titanBuffKind='weaken';skillBurstForward(0x9d805f,23);}if(slot===3)throwRock(2.1,1);
  }else if(key==='jaw'){
    if(slot===0){velocity.addScaledVector(dir,32);damageSkillArea(10,45,1.2,3);}if(slot===1)damageSkillArea(8,86*p.damage,1.8,2);if(slot===2)damageSkillArea(11,54*p.damage,1.4,4);if(slot===3){velocity.y=Math.max(velocity.y,13);velocity.addScaledVector(dir,16);titanBuffTimer=4;titanBuffKind='climb';}
  }else if(key==='cart'){
    if(slot===0){velocity.addScaledVector(dir,19);titanBuffTimer=6;titanBuffKind='speed';}if(slot===1)throwRock(1.25,4);if(slot===2){titanBuffTimer=9;titanBuffKind='support';health=Math.min(100,health+10);}if(slot===3){titanBuffTimer=12;titanBuffKind='march';}
  }else if(key==='warhammer'){
    if(slot===0){damageSkillArea(14,82*p.damage,2.2,5);skillBurstForward(0x9ed7e8,14);}if(slot===1){damageSkillArea(20,48*p.damage,2.5,2);skillBurstForward(0x9ed7e8,20);}if(slot===2){damageSkillArea(17,64*p.damage,2,4);skillBurstForward(0x9ed7e8,17);}if(slot===3){setTitanHardening(true);titanBuffTimer=8;titanBuffKind='weapon';const weapon=playerTitan.group.getObjectByName('titan-created-weapon');if(weapon)weapon.visible=true;}
  }else if(key==='founder'){
    if(slot===0){titanBuffTimer=10;titanBuffKind='control';summonFounderAllies();damageSkillArea(22,18,4,0);skillBurstForward(0xd8c17a,22);}if(slot===1){damageSkillArea(36,24,4,5);titanBuffTimer=8;titanBuffKind='coordinate';skillBurstForward(0xd8c17a,36);}if(slot===2){titanBuffTimer=9;titanBuffKind='organic';health=Math.min(100,health+15);}if(slot===3){titanBuffTimer=12;titanBuffKind='founder';skillBurstForward(0xd8c17a,26);}
  }
  sound([210,90,330,65][slot],.3,'triangle',.05);setToast(`${name} 발동!`);refreshHUD();
}

// Original NPCs: mission giver, mechanic and archivist for progression/legacy.
const npcActors=[];
function makeNPC(x,z,label,role,color){
  const g=new THREE.Group();g.position.set(x,0,z);const body=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.85,4,8),mat(color));body.position.y=1.05;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.27,12,10),mat(0xc99b7b));head.position.y=1.83;g.add(head);const coat=new THREE.Mesh(new THREE.BoxGeometry(.78,.8,.42),mat(0x394b58));coat.position.y=1.05;g.add(coat);
  const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.18),new THREE.MeshBasicMaterial({color:0xffd45d}));marker.position.y=2.45;g.add(marker);
  const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='rgba(8,16,29,.88)';ctx.beginPath();ctx.roundRect(5,5,502,118,18);ctx.fill();ctx.strokeStyle='#e6c36a';ctx.lineWidth=4;ctx.stroke();ctx.textAlign='center';ctx.fillStyle='#f8e6b0';ctx.font='bold 35px sans-serif';ctx.fillText(label,256,52);ctx.fillStyle='#d8e4f2';ctx.font='26px sans-serif';ctx.fillText(role,256,91);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));tag.position.y=3.45;tag.scale.set(4.7,1.18,1);g.add(tag);scene.add(g);npcActors.push({group:g,label,role,marker,tag,phase:rng()*6});
}
makeNPC(7,18,'작전 장교','임무 · 작전 지시',0x6b806d);
makeNPC(-18,12,'장비 기술자','장비 · 가스와 기동 강화',0x8a765c);
makeNPC(18,-15,'기록 보관자','계승 · 거인 능력 선택',0x647a91);
makeNPC(-24,-18,'훈련 교관','훈련 · 전투 능력 연습',0x657c91);
makeNPC(25,22,'보급 담당자','보급 · 장비 보충',0x8b7652);
let npcHintCooldown=0;
function interactNPC(){let best=null,bd=8;for(const n of npcActors){const d=V(n.group.position.x-player.position.x,0,n.group.position.z-player.position.z).length();if(d<bd){best=n;bd=d;}}if(!best){setToast('대화할 NPC가 가까이에 없습니다.');return;}npcMissionCount++;
  if(best.label==='작전 장교'){strength=Math.min(5,strength+1);setToast(`작전 임무 수락! 근력 ${strength} · 정찰 지점을 확인하세요.`);}
  else if(best.label==='장비 기술자'){agility=Math.min(5,agility+1);gas=100;blade=100;setToast(`장비 정비 완료! 기동 ${agility} · 가스와 블레이드 보충.`);}
  else if(best.label==='훈련 교관'){strength=Math.min(5,strength+1);agility=Math.min(5,agility+1);setToast(`훈련 완료! 근력 ${strength} · 기동 ${agility}`);}
  else if(best.label==='보급 담당자'){gas=100;blade=100;health=Math.min(100,health+20);setToast('보급 완료! 가스와 블레이드가 보충되었습니다.');}
  else {
    const p=activeTitan();if(selectedTitan==='founder'&&(missionStage<10||titanMastery<3)){setToast(`시조의 거인 계승 조건 미달성 · 정찰 ${missionStage}/10, 기존 거인 숙련도 ${titanMastery}/3`);return;}
    if(inheritedTitan!==selectedTitan){inheritedTrait=p.trait;inheritedTitan=selectedTitan;titanMastery=Math.max(1,titanMastery);setToast(`${p.name} 능력을 계승했습니다! ${p.ability} 사용 가능.`);}
    else{titanMastery=Math.min(5,titanMastery+1);setToast(`계승 훈련 완료! 숙련도 ${titanMastery}/5 · ${p.name}`);}
  }
  saveProfile();refreshHUD();
}

// Expanded 20-stage city campaign: reconnaissance, supply routes and titan-zone checks.
const missionPoints=[
  V(0,0,-64),V(96,0,96),V(-128,0,-128),V(-96,0,32),V(160,0,-64),V(-32,0,160),
  V(64,0,-160),V(-192,0,-64),V(192,0,160),V(0,0,192),V(-192,0,160),V(192,0,-192),
  V(110,0,35),V(-55,0,-205),V(205,0,75),V(-205,0,-105),V(75,0,205),V(-110,0,110),V(0,0,-215),V(215,0,0)
];
const missionNames=['북부 성벽 정찰','동부 시장 지구 확인','서부 감시탑 조사','중앙 보급로 점검','동부 외곽 경계','남부 광장 확인','북부 교차로 확보','서부 골목 정찰','남동부 관문 확인','남부 성벽 순찰','서남부 감시 지점','북동부 최종 정찰','동부 수로 조사','북부 외곽 보급소','동쪽 관문 순찰','서쪽 방벽 조사','남부 민가 구조 지원','서남부 경계 초소','북쪽 능선 관측','동부 교역로 확보'];
const missionDescriptions=['북쪽 표식을 확인하세요.','동쪽 시장 지구의 표식을 확인하세요.','서쪽 감시 지점을 확인하세요.','중앙 보급로 표식을 확인하세요.','동쪽 외곽 경계 표식을 확인하세요.','남쪽 광장 표식을 확인하세요.','북부 교차로 표식을 확인하세요.','서부 골목 표식을 확인하세요.','남동부 관문 표식을 확인하세요.','남쪽 성벽 표식을 확인하세요.','서남부 감시 지점을 확인하세요.','북동부 마지막 표식을 확인하세요.','수로 주변의 표식을 확인하세요.','보급소 주변을 정찰하세요.','동쪽 관문 표식을 확인하세요.','서쪽 방벽을 확인하세요.','남부 민가의 안전 지점을 확인하세요.','경계 초소 표식을 확인하세요.','북쪽 능선의 표식을 확인하세요.','동부 교역로 표식을 확인하세요.'];
const checkpoints=[];
missionPoints.forEach((p,i)=>{const group=new THREE.Group();const color=i===11?0x8de5ff:0xffd45d;const ring=new THREE.Mesh(new THREE.TorusGeometry(3.4,.16,10,40),new THREE.MeshBasicMaterial({color,emissive:color,emissiveIntensity:.22}));ring.rotation.x=Math.PI/2;group.add(ring);const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,4.2,10),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.38}));pillar.position.y=1.9;group.add(pillar);const halo=new THREE.Mesh(new THREE.TorusGeometry(2.1,.055,6,32),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55}));halo.rotation.x=Math.PI/2;halo.position.y=3.6;group.add(halo);group.position.copy(p).add(V(0,2.4,0));scene.add(group);checkpoints.push({group,done:false,index:i});});
let savedProgress=0;try{savedProgress=clamp(Number(localStorage.getItem(saveKey)||0),0,checkpoints.length);}catch{}
checkpoints.forEach((c,i)=>{if(i<savedProgress){c.done=true;c.group.visible=false;}});missionStage=savedProgress;
function updateMissionHUD(){const done=checkpoints.filter(c=>c.done).length;const total=checkpoints.length;if(gameMode==='free'){$('#missionTitle').textContent='자유 탐험';$('#missionText').textContent='목표에 제한 없이 도시와 외곽을 탐험하세요. NPC와 대화해 능력을 계승하고 성장할 수 있습니다.';$('#progressBar').style.width='0%';return;}$('#progressBar').style.width=`${done/total*100}%`;$('#missionTitle').textContent=done<total?`${done+1}. ${missionNames[done]}`:'도시 정찰 캠페인 완료';$('#missionText').textContent=done<total?`${missionDescriptions[done]} 진행 ${done}/${total} · 미니맵의 금색 표식을 따라가세요.`:`전체 ${total}개 임무 완료 · 남은 거인을 찾아 도시를 탐험하세요.`;}
function districtName(){const x=player.position.x,z=player.position.z;if(Math.abs(x)<38&&Math.abs(z)<38)return '중앙 광장';if(z< -100)return '북부 지구';if(z>100)return '남부 지구';if(x< -100)return '서부 지구';if(x>100)return '동부 지구';return '상업 지구';}

// Collision: capsule-like player footprint, axis-separated sliding and roof landing.
function overlapsBox(nx,nz,b){const cx=clamp(nx,b.x-b.hw,b.x+b.hw),cz=clamp(nz,b.z-b.hd,b.z+b.hd);const dx=nx-cx,dz=nz-cz;return dx*dx+dz*dz<BODY_RADIUS*BODY_RADIUS;}
function horizontalBlocked(nx,ny,nz){const feet=ny-(player.userData.height||EYE);const head=ny+.12;for(const b of blockers){if(feet>=b.maxY-.03||head<=b.minY+.03)continue;if(overlapsBox(nx,nz,b))return true;}for(const t of titans){if(t.dead)continue;const ty=t.group.position.y;if(feet>ty+7.5*t.scale||head<ty)continue;const dx=nx-t.group.position.x,dz=nz-t.group.position.z,rr=BODY_RADIUS+1.05*t.scale;if(dx*dx+dz*dz<rr*rr)return true;}return Math.abs(nx)>WORLD-3||Math.abs(nz)>WORLD-3;}
function moveHorizontal(dx,dz){const oldX=player.position.x,oldZ=player.position.z;const nx=oldX+dx,nz=oldZ+dz;
  if(!horizontalBlocked(nx,player.position.y,oldZ))player.position.x=nx;else velocity.x=0;
  if(!horizontalBlocked(player.position.x,player.position.y,nz))player.position.z=nz;else velocity.z=0;
}
function floorHeightAt(x,z,fromY,toY){let floor=0;for(const p of roofPlatforms){if(x>p.x-p.hw+BODY_RADIUS&&x<p.x+p.hw-BODY_RADIUS&&z>p.z-p.hd+BODY_RADIUS&&z<p.z+p.hd-BODY_RADIUS&&fromY>=p.y-.12&&toY<=p.y&&p.y>floor)floor=p.y;}return floor;}
function look(dx,dy){yaw-=dx*.0022*sensitivity;pitch=clamp(pitch-dy*.0022*sensitivity,-1.48,1.48);player.rotation.y=yaw;camera.rotation.x=pitch;}

// UI and pointer lock.
function setPaused(v){paused=v;$('#pauseScreen').classList.toggle('hidden',!v);if(v&&document.pointerLockElement)document.exitPointerLock();}
function showSettings(fromPause=false){$('#settingsScreen').classList.remove('hidden');$('#settingsScreen').dataset.fromPause=fromPause?'1':'0';if(document.pointerLockElement)document.exitPointerLock();}
function hideSettings(){const fromPause=$('#settingsScreen').dataset.fromPause==='1';$('#settingsScreen').classList.add('hidden');if(!fromPause&&!paused&&started&& !isTouch)canvas.requestPointerLock?.();}
function startGame(){gameMode=$('#gameMode').value;selectedTitan=$('#titanType').value;saveProfile();updateMissionHUD();started=true;$('#startScreen').classList.add('hidden');$('#hud').classList.remove('hidden');if(isTouch)$('#mobileControls').classList.remove('hidden');else canvas.requestPointerLock?.();setToast(gameMode==='story'?'스토리 캠페인 시작 · 작전 장교에게 첫 임무를 받으세요.':'자유 탐험 시작 · 원하는 곳으로 이동하세요.');}
$('#gameMode').value=gameMode;$('#titanType').value=selectedTitan;updateSelectionDescription();$('#gameMode').addEventListener('change',e=>{gameMode=e.target.value;saveProfile();});$('#titanType').addEventListener('change',e=>{selectedTitan=e.target.value;saveProfile();updateSelectionDescription();});$('#startButton').addEventListener('click',startGame);$('#settingsButton').addEventListener('click',()=>showSettings(false));$('#settingsPauseButton').addEventListener('click',()=>showSettings(true));$('#settingsBack').addEventListener('click',hideSettings);
$('#resumeButton').addEventListener('click',()=>{setPaused(false);if(!isTouch)canvas.requestPointerLock?.();});$('#pauseTop').addEventListener('click',()=>setPaused(!paused));
$('#quitButton').addEventListener('click',()=>{setPaused(false);started=false;$('#hud').classList.add('hidden');$('#mobileControls').classList.add('hidden');$('#startScreen').classList.remove('hidden');if(document.pointerLockElement)document.exitPointerLock();});
$('#resetSave').addEventListener('click',()=>{try{localStorage.removeItem(saveKey);}catch{}checkpoints.forEach(c=>{c.done=false;c.group.visible=true;});missionStage=0;updateMissionHUD();setPaused(false);setToast('저장 데이터가 초기화되었습니다.');});
function applyWireMode(mode){mobileWireMode=mode;$('#wireMode').value=mode;$('#bothHook').classList.toggle('hidden',mode!=='dual');$('#leftHook').classList.toggle('hidden',mode!=='split');$('#rightHook').classList.toggle('hidden',mode!=='split');}
applyWireMode(mobileWireMode);$('#wireMode').addEventListener('change',e=>{applyWireMode(e.target.value);try{localStorage.setItem('freedom-mobile-wire-mode',e.target.value);}catch{}setToast(e.target.value==='dual'?'양쪽 와이어 버튼 1개 모드':'좌/우 와이어 버튼 2개 모드');});
$('#sensitivity').addEventListener('input',e=>{sensitivity=Number(e.target.value);$('#sensitivityValue').textContent=`${sensitivity.toFixed(1)}×`;});
$('#fov').addEventListener('input',e=>{camera.fov=Number(e.target.value);camera.updateProjectionMatrix();$('#fovValue').textContent=`${camera.fov}°`;});
$('#quality').addEventListener('change',e=>applyQuality(e.target.value));
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;});
canvas.addEventListener('click',()=>{if(started&&!paused&&!isTouch&&!locked)canvas.requestPointerLock?.();});
document.addEventListener('mousemove',e=>{if(locked&&started&&!paused)look(e.movementX,e.movementY);});
document.addEventListener('keydown',e=>{
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys.add(e.code);
  if(!started||paused||e.repeat)return;
  if(e.code==='Space'){if(hooks.some(Boolean))reelHeld=true;else if(grounded){velocity.y=titanForm?Math.max(9.2,activeTitan().height*.22):7.2;grounded=false;}}
  if(e.code==='KeyG')interactNPC();if(e.code==='Escape')setPaused(!paused);
  if(e.code==='KeyQ')releaseAll();if(e.code==='KeyF')doSlash();if(e.code==='KeyT')transform();
  if(titanForm&&e.code==='Digit1')useSkill(0);if(titanForm&&e.code==='Digit2')useSkill(1);if(titanForm&&e.code==='Digit3')useSkill(2);if(titanForm&&e.code==='Digit4')useSkill(3);
  if(!titanForm&&(e.code==='ShiftLeft'||e.code==='ShiftRight'||e.code==='KeyE'))useSkill(0);
});
document.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space')reelHeld=false;});
canvas.addEventListener('mousedown',e=>{if(!started||paused)return;if(titanForm){if(e.button===0)doTitanAttack(false);if(e.button===2)doTitanAttack(true);}else{if(e.button===0)fireHook(0);if(e.button===2)fireHook(1);}});canvas.addEventListener('contextmenu',e=>e.preventDefault());

// Touch controls with independent joystick, look pointer and hold-to-reel.
const base=$('#stickBase'),knob=$('#stickKnob');let stick={x:0,y:0,id:null},lookId=null,lastLook={x:0,y:0};
function updateStick(e){const r=base.getBoundingClientRect();let dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,l=Math.hypot(dx,dy),max=45;if(l>max){dx=dx/l*max;dy=dy/l*max;}stick.x=dx/max;stick.y=dy/max;knob.style.transform=`translate(${dx}px,${dy}px)`;}
base.addEventListener('pointerdown',e=>{e.preventDefault();stick.id=e.pointerId;base.setPointerCapture(e.pointerId);updateStick(e);});base.addEventListener('pointermove',e=>{if(stick.id===e.pointerId)updateStick(e);});function resetStick(e){if(stick.id===e.pointerId){stick={x:0,y:0,id:null};knob.style.transform='translate(0,0)';}}base.addEventListener('pointerup',resetStick);base.addEventListener('pointercancel',resetStick);
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!started||paused||e.clientX<innerWidth*.38)return;lookId=e.pointerId;lastLook={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(lookId===e.pointerId){look(e.clientX-lastLook.x,e.clientY-lastLook.y);lastLook={x:e.clientX,y:e.clientY};}});function stopLook(e){if(lookId===e.pointerId)lookId=null;}canvas.addEventListener('pointerup',stopLook);canvas.addEventListener('pointercancel',stopLook);
const bindPress=(id,down,up=()=>{})=>{const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();down(e);});el.addEventListener('pointerup',e=>{e.preventDefault();up(e);});el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);};
bindPress('#jumpButton',()=>{if(hooks.some(Boolean))reelHeld=true;else if(grounded){velocity.y=titanForm?9.2:7.2;grounded=false;}},()=>reelHeld=false);
bindPress('#interactButton',interactNPC);bindPress('#bothHook',()=>{fireHook(0);fireHook(1);});bindPress('#leftHook',()=>fireHook(0));bindPress('#rightHook',()=>fireHook(1));bindPress('#releaseHook',releaseAll);bindPress('#slashButton',doSlash);bindPress('#heavyButton',()=>titanForm?doTitanAttack(true):doSlash());bindPress('#transformButton',transform);bindPress('#skill1Button',()=>useSkill(0));bindPress('#skill2Button',()=>useSkill(1));bindPress('#skill3Button',()=>useSkill(2));bindPress('#skill4Button',()=>useSkill(3));

// Audio: lightweight synthesized cues, initialized only after user gesture.
let audioCtx=null;
function sound(freq=420,duration=.08,type='sine',volume=.035){try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,audioCtx.currentTime);osc.frequency.exponentialRampToValueAtTime(Math.max(60,freq*.55),audioCtx.currentTime+duration);gain.gain.setValueAtTime(volume,audioCtx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);osc.connect(gain).connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+duration);}catch{}}
$('#startButton').addEventListener('click',()=>sound(260,.14,'triangle',.025));

// Minimap: simplified district map, objectives, titans and player heading.
const mapCanvas=$('#miniMap'),mapCtx=mapCanvas.getContext('2d');
function drawMap(){if(!mapCtx)return;const c=mapCtx,w=c.canvas.width,h=c.canvas.height,scale=w/(WORLD*2);c.clearRect(0,0,w,h);c.fillStyle='#172332';c.fillRect(0,0,w,h);c.strokeStyle='#687681';c.lineWidth=roadWidth*scale;c.beginPath();for(let i=-8;i<=8;i++){const p=w/2+i*spacing*scale;c.moveTo(p,0);c.lineTo(p,h);c.moveTo(0,p);c.lineTo(w,p);}c.stroke();c.fillStyle='#887b69';for(const b of buildings){c.fillRect(w/2+(b.x-b.w/2)*scale,h/2+(b.z-b.d/2)*scale,b.w*scale,b.d*scale);}
  checkpoints.forEach(q=>{if(!q.done){c.fillStyle='#ffd15d';c.beginPath();c.arc(w/2+q.group.position.x*scale,h/2+q.group.position.z*scale,3.5,0,Math.PI*2);c.fill();}});
  npcActors.forEach(n=>{c.fillStyle=n.label==='기록 보관자'?'#f4d36d':'#8ed5ff';c.beginPath();c.arc(w/2+n.group.position.x*scale,h/2+n.group.position.z*scale,3.1,0,Math.PI*2);c.fill();});
  titans.forEach(t=>{if(!t.dead){c.fillStyle='#e58b76';c.beginPath();c.arc(w/2+t.group.position.x*scale,h/2+t.group.position.z*scale,2.7,0,Math.PI*2);c.fill();}});
  c.save();c.translate(w/2+player.position.x*scale,h/2+player.position.z*scale);c.rotate(-yaw);c.fillStyle='#8bdcff';c.beginPath();c.moveTo(0,-6);c.lineTo(4,5);c.lineTo(-4,5);c.closePath();c.fill();c.restore();
}

// Titan AI state machine: patrol, pursue, telegraphed swing, stagger and non-graphic defeat.
function updateTitans(dt){
  for(const t of titans){
    const toPlayer=V(player.position.x-t.group.position.x,0,player.position.z-t.group.position.z);const dist=toPlayer.length();
    if(t.hp<=0&&!t.dead){t.dead=true;t.state='defeated';t.fall=0;}
    if(!t.dead&&t.stun>0){t.stun=Math.max(0,t.stun-dt);t.state='stunned';}
    else if(!t.dead&&dist<72){t.state=dist<10?'attack':'chase';}
    else if(!t.dead){t.state='patrol';}
    if(t.state==='chase'||t.state==='attack'){
      const dir=toPlayer.normalize();const targetYaw=Math.atan2(dir.x,dir.z)+Math.PI;t.group.rotation.y=THREE.MathUtils.dampAngle?THREE.MathUtils.dampAngle(t.group.rotation.y,targetYaw,5,dt):t.group.rotation.y+(THREE.MathUtils.euclideanModulo(targetYaw-t.group.rotation.y+Math.PI,Math.PI*2)-Math.PI)*Math.min(1,dt*5);
      if(t.state==='chase'){const pace=t.kind===1?2.35:t.kind===2?1.35:(t.scale>1.15?2.0:1.55);t.group.position.addScaledVector(dir,dt*pace);t.walk+=dt*(t.kind===1?3.7:3.0);t.torso.rotation.x=damp(t.torso.rotation.x,.035,3,dt);}
      else {t.attackTimer-=dt;t.walk+=dt*.65;const windup=Math.max(0,1.0-t.attackTimer/2.8);t.arms.forEach(({rig,side})=>{rig.rotation.x=-windup*.95;});if(t.attackTimer<=0){t.attackTimer=2.8;if(dist<9&&invuln<=0){const incoming=titanForm?Math.max(3,8/activeTitan().damage)*(titanBuffKind==='guard'?.45:1):14;health=Math.max(0,health-incoming);sound(85,.2,'triangle',.04);invuln=1.15;setToast('거인의 공격을 받았습니다!');if(health<=0){health=55;player.position.set(0,EYE,4);velocity.set(0,0,0);releaseAll();setToast('재정비 지점으로 이동했습니다.');}}}}
    }else if(t.state==='patrol'){t.walk+=dt*.7;t.group.position.x=t.baseX+Math.sin(elapsed*.22+t.phase)*2.2;t.group.position.z=t.baseZ+Math.cos(elapsed*.18+t.phase)*2.2;t.group.rotation.y=Math.sin(elapsed*.3+t.phase)*.12;}
    else if(t.state==='stunned'){t.walk+=dt*.25;}
    const stride=Math.sin(t.walk)*.43*(t.state==='chase'?1:.35),counter=Math.sin(t.walk+Math.PI)*.43;
    t.legs.forEach(({rig,side})=>{rig.rotation.x=stride*side;rig.userData.knee.rotation.x=Math.max(0,-stride*side)*.7;});
    t.arms.forEach(({rig,side})=>{const wind=t.state==='attack'?Math.max(0,Math.sin((2.8-t.attackTimer)*2))*-.8:0;rig.rotation.x=counter*side*.55+wind;rig.rotation.z=side*(.06+Math.max(0,Math.sin(t.walk+side))*.08);rig.userData.elbow.rotation.x=-.15+Math.max(0,stride*side)*.3;});
    t.torso.rotation.z=Math.sin(t.walk*2)*.018;t.headRig.rotation.x=Math.sin(elapsed*.9+t.phase)*.025;
    if(t.state==='stunned')t.group.rotation.z=Math.sin(elapsed*18)*.035;else t.group.rotation.z=damp(t.group.rotation.z,0,4,dt);
    if(t.dead){t.fall=Math.min(1,t.fall+dt*.5);t.group.rotation.x=-t.fall*.9;t.group.position.y=-t.fall*.5;}
  }
}

function updatePlayer(dt){
  const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-stick.y;
  const strafe=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+stick.x;
  const input=V(strafe,0,forward);if(input.length()>1)input.normalize();
  const speed=(titanForm?activeTitan().speed:7.4)*(dashTime>0?1.65:1)*(titanBuffTimer>0&&['speed','march','attack'].includes(titanBuffKind)?1.35:1);const sn=Math.sin(yaw),cs=Math.cos(yaw);
  const wishX=(input.x*cs-input.z*sn)*speed,wishZ=(-input.x*sn-input.z*cs)*speed;
  const hasHooks=hooks.some(Boolean)&&!titanForm;
  if(hasHooks){for(const h of hooks){if(!h)continue;if((reelHeld||h.autoReel)&&gas>0){h.ropeLength=Math.max(4.2,h.ropeLength-(h.autoReel?17.5:24)*dt);gas=Math.max(0,gas-(h.autoReel?3.8:5.5)*dt);if(h.ropeLength<=4.25)h.autoReel=false;}}}
  const accel=hasHooks?5.4:24;velocity.x=damp(velocity.x,wishX,accel,dt);velocity.z=damp(velocity.z,wishZ,accel,dt);
  if(!hasHooks&&input.lengthSq()<.01){velocity.x=damp(velocity.x,0,9,dt);velocity.z=damp(velocity.z,0,9,dt);}
  // Enforce rope length after input acceleration so outward radial velocity cannot accumulate.
  if(hasHooks){for(const h of hooks){if(!h)continue;const anchorPlayer=V(player.position.x,player.position.y-.2,player.position.z);const rope=anchorPlayer.clone().sub(h.point);const distance=rope.length();if(distance>h.ropeLength){const n=rope.normalize();const excess=distance-h.ropeLength;player.position.addScaledVector(n,-Math.min(excess,.9));const radial=velocity.dot(n);if(radial>0)velocity.addScaledVector(n,-radial);const tension=Math.min(58,excess*26);velocity.addScaledVector(n,-tension*dt);}}} // Keep a valid tether attached while the player swings; do not auto-cut on a transient stretch.
  velocity.y-= (titanForm?17:19)*dt;
  if(reelHeld&&hasHooks&&gas>0){velocity.y+=13*dt;}else if(hasHooks&&hooks.some(h=>h&&h.autoReel)){velocity.y+=5.5*dt;}
  reelSpools.forEach((spool,i)=>{if(hooks[i])spool.rotation.x+=dt*(reelHeld?34:12);});
  if(dashTime>0)dashTime=Math.max(0,dashTime-dt);
  const oldY=player.position.y,nextY=oldY+velocity.y*dt;const floor=floorHeightAt(player.position.x,player.position.z,oldY-(player.userData.height||EYE),nextY-(player.userData.height||EYE));
  const floorEye=floor+(player.userData.height||EYE);
  if(nextY<=floorEye){player.position.y=floorEye;velocity.y=0;grounded=true;if(swingVelocity.y<0)swingVelocity.y=0;}else{player.position.y=nextY;grounded=false;}
  moveHorizontal(velocity.x*dt,velocity.z*dt);
  if(hasHooks){
    for(let pass=0;pass<2;pass++)for(const h of hooks){if(!h)continue;const rope=V(player.position.x,player.position.y-.2,player.position.z).sub(h.point);const d=rope.length();if(d>h.ropeLength){const n=rope.normalize();player.position.addScaledVector(n,-(d-h.ropeLength));const outward=velocity.dot(n);if(outward>0)velocity.addScaledVector(n,-outward);}}
  }
  // If blocked by a wall, preserve tangential motion and damp the blocked axis.
  if(!hasHooks&&grounded){velocity.x*=.985;velocity.z*=.985;}
  // Lean and roll follow the active tether side and horizontal swing direction.
  const active=hooks.filter(Boolean).length;
  // Strafe alone must never roll the camera. Banking is driven only by an attached tether.
  const desiredRoll=active===1?(hooks[0]?-.22:.22):active===2?clamp(-velocity.x*.009,-.12,.12):0;
  leanRoll=damp(leanRoll,desiredRoll,active?4.2:8.5,dt);camera.rotation.z=leanRoll;
  const bob=!titanForm&&input.lengthSq()>.02&&grounded?Math.sin(elapsed*10)*.025:0;
  if(titanForm){
    updateSummonedAllies(dt);const h=player.userData.height||activeTitan().height;playerTitan.group.visible=true;const avatarScale=h/7.1;playerTitan.group.scale.setScalar(avatarScale);playerTitan.group.position.set(player.position.x,player.position.y-h-.07*avatarScale,player.position.z);playerTitan.group.rotation.y=yaw;
    const gait=input.lengthSq()>.02?Math.sin(elapsed*5.2)*.32:Math.sin(elapsed*1.3)*.025;
    if(titanActionTimer>0){titanActionTimer=Math.max(0,titanActionTimer-dt);const progress=clamp(1-titanActionTimer/(titanActionKind==='heavy'?.9:1.15),0,1),wave=Math.sin(Math.PI*progress),kind=titanActionKind;let arm=1.15,torso=-.12,leg=0,elbow=.7;
      if(kind==='heavy'){arm=1.9;torso=-.28;elbow=1.2;}
      else if(kind.includes('_attack_0')||kind.includes('_armored_3')||kind.includes('_warhammer_0')){arm=2.25;torso=-.42;elbow=1.4;leg=-.22;}
      else if(kind.includes('_female_0')||kind.includes('_female_3')||kind.includes('_jaw_2')){arm=1.7;torso=.18;elbow=.45;leg=.55;}
      else if(kind.includes('_beast_')){arm=1.45;torso=-.2;elbow=.2;leg=-.12;}
      else if(kind.includes('_colossal_')){arm=1.1;torso=-.12;elbow=.35;leg=-.38;}
      else if(kind.includes('_jaw_0')||kind.includes('_armored_0')||kind.includes('_armored_1')){arm=.65;torso=-.35;elbow=.25;leg=-.75;}
      else if(kind.includes('_warhammer_1')||kind.includes('_warhammer_2')){arm=2.35;torso=-.48;elbow=1.25;leg=-.25;}
      else if(kind.includes('_cart_')){arm=.55;torso=-.08;elbow=.2;leg=.25;}
      else if(kind.includes('_founder_')){arm=1.5;torso=-.05;elbow=.4;leg=.05;}
      const skillMatch=kind.match(/^skill_(founder|attack|colossal|armored|female|beast|jaw|cart|warhammer)_(\d)$/);
      if(skillMatch){
        const poses={
          attack:[[2.15,-.42,-.22,1.35],[.9,.22,-.72,.48],[1.05,-.18,.12,.35],[1.65,-.12,.05,.62]],
          colossal:[[1.15,-.12,-.32,.38],[1.55,-.5,-.72,.8],[.7,-.2,-.28,.28],[1.9,-.35,-.55,1.05]],
          armored:[[.72,-.38,-.75,.32],[1.85,-.5,-.62,1.0],[.35,-.22,-.08,.22],[2.0,-.58,-.35,1.2]],
          female:[[1.1,.18,.72,.42],[1.45,-.12,-.18,.72],[.8,.05,.18,.35],[1.8,-.28,.58,1.0]],
          beast:[[2.1,-.22,-.18,.72],[2.35,-.42,-.32,.9],[1.2,.12,-.1,.4],[2.5,-.55,-.3,1.1]],
          jaw:[[.65,-.32,-.85,.22],[1.1,.1,.35,.55],[1.9,-.22,.45,.7],[.8,-.1,-.65,.25]],
          cart:[[.55,-.08,.2,.2],[1.8,-.18,-.12,.25],[.35,.08,.05,.15],[.75,-.16,-.22,.3]],
          warhammer:[[2.3,-.55,-.28,1.35],[1.9,-.4,-.38,1.0],[1.65,-.32,-.18,.8],[1.5,-.18,-.12,.65]],
          founder:[[1.5,-.08,.05,.45],[1.8,-.2,-.1,.62],[.9,-.08,.02,.28],[1.65,-.15,-.12,.55]]
        };
        [arm,torso,leg,elbow]=poses[skillMatch[1]][Number(skillMatch[2])];
      }
      playerTitan.arms.forEach(({rig,side})=>{const strike=wave*(kind.includes('_female_0')||kind.includes('_female_3')?1.25:1);rig.rotation.x=(side===1?-1:1)*strike*arm;rig.rotation.y=side*wave*.12;rig.rotation.z=side*(.12+wave*.25);rig.userData.elbow.rotation.x=-wave*elbow;rig.userData.elbow.rotation.z=side*wave*.16;});
      playerTitan.legs.forEach(({rig,side})=>{rig.rotation.x=gait*side+wave*leg*(side===1?1:-.55);rig.userData.knee.rotation.x=Math.max(0,-rig.rotation.x)*.7;});
      playerTitan.torso.rotation.x=damp(playerTitan.torso.rotation.x,torso*wave,14,dt);playerTitan.torso.rotation.y=damp(playerTitan.torso.rotation.y,Math.sin(progress*Math.PI)*.12,10,dt);playerTitan.torso.rotation.z=damp(playerTitan.torso.rotation.z,Math.sin(progress*Math.PI*2)*.08,10,dt);
    }else{playerTitan.arms.forEach(({rig,side})=>{rig.rotation.x=-gait*side*.42;rig.rotation.y=0;rig.rotation.z=side*.04;rig.userData.elbow.rotation.x=0;rig.userData.elbow.rotation.z=0;});playerTitan.torso.rotation.z=damp(playerTitan.torso.rotation.z,0,6,dt);}
    playerTitan.legs.forEach(({rig,side})=>{if(titanActionTimer<=0){rig.rotation.x=gait*side;rig.userData.knee.rotation.x=Math.max(0,-gait*side)*.55;}});if(titanActionTimer<=0)playerTitan.torso.rotation.x=damp(playerTitan.torso.rotation.x,input.lengthSq()>.02?-.045:0,4,dt);
    camera.position.x=0;camera.position.y=h*.09;camera.position.z=Math.max(3.8,h*.68);camera.rotation.x=clamp(-.13+pitch*.48,-.65,.28);
  }else{
    camera.position.y=bob;camera.position.x=0;camera.position.z=0;camera.rotation.x=clamp(pitch+clamp(-velocity.y*.005,-.12,.12),-1.5,1.5);playerTitan.group.visible=false;
  }
  cameraRig.rotation.z=leanRoll*.5;cameraRig.position.y=bob*.45;
  if(armActionTimer>0)armActionTimer=Math.max(0,armActionTimer-dt);
  armRigs.forEach(({rig,side})=>{
    const swing=humanSwingTimer>0?Math.sin(Math.PI*clamp(1-humanSwingTimer/.52,0,1)):0;
    const hookPose=hooks.some(Boolean)?(hooks[side===-1?0:1]?1:.28):0;
    const actionPose=armActionTimer>0&&armActionSide===side?Math.sin(Math.PI*clamp(1-armActionTimer/.28,0,1)):0;
    const walk=grounded&&input.lengthSq()>.02?Math.sin(elapsed*10+side*Math.PI)*.08:Math.sin(elapsed*1.1+side)*.012;
    rig.rotation.x=walk-swing*(side===humanSwingSide?1.5:.25)-hookPose*.62-actionPose*.42;
    rig.rotation.y=swing*(side===humanSwingSide?-.22:.08)+hookPose*side*.12;
    rig.rotation.z=side*.035+leanRoll*.2+swing*side*(side===humanSwingSide?.38:.05)+hookPose*side*.24;
    rig.userData.elbow.rotation.x=-.12-swing*(side===humanSwingSide?1.05:.18)-hookPose*.45-actionPose*.35;
    rig.userData.wrist.rotation.x=swing*(side===humanSwingSide?-.45:.08)+hookPose*.16;
  });
  bladeRigs.forEach(({rig,side})=>{const swing=humanSwingTimer>0?Math.sin(Math.PI*clamp(1-humanSwingTimer/.52,0,1)):0;rig.rotation.x=-.08-swing*(side===humanSwingSide?-.72:.12);rig.rotation.y=swing*(side===humanSwingSide?side*.42:0);rig.rotation.z=swing*(side===humanSwingSide?side*.3:0);rig.scale.z=1+swing*(side===humanSwingSide?.16:0);});
  titanHandRigs.forEach(({rig,side})=>{rig.rotation.x=Math.sin(elapsed*2.3+side)*.045;rig.rotation.z=side*.04+leanRoll*.25;});
  if(!hasHooks&&gas<100)gas=Math.min(100,gas+dt*4.2);if(!titanForm&&blade<100&&slashCooldown<=0)blade=Math.min(100,blade+dt*1.3);
  if(grounded&&input.lengthSq()>.04){footstepTimer+=dt;if(footstepTimer>.46){footstepTimer=0;sound(105,.045,'triangle',.009);}}else footstepTimer=0;
  if(transformFxTimer>0){transformFxTimer=Math.max(0,transformFxTimer-dt);const k=1-transformFxTimer/.82;titanTransformFx.scale.setScalar(1+k*2.2);transformCore.scale.setScalar(1+k*1.5);transformRing.rotation.z+=dt*5;titanTransformFx.visible=transformFxTimer>0;}
  if(titanBuffTimer>0){titanBuffTimer=Math.max(0,titanBuffTimer-dt);if(titanBuffTimer===0){if(['partial','weapon','armor'].includes(titanBuffKind))setTitanHardening(false);const weapon=playerTitan.group.getObjectByName('titan-created-weapon');if(weapon)weapon.visible=false;titanBuffKind='';}}
  if(colossalThinTimer>0){colossalThinTimer=Math.max(0,colossalThinTimer-dt);const thin=colossalThinTimer>0?.58:1;const base=activeTitan().height/7.1;playerTitan.group.scale.set(base*thin,base,base*thin);}
  for(let i=titanProjectiles.length-1;i>=0;i--){const q=titanProjectiles[i];q.life-=dt;q.vel.y-=13*dt;q.mesh.position.addScaledVector(q.vel,dt);for(const t of titans){if(!t.dead&&t.hp>0&&q.mesh.position.distanceTo(t.group.position.clone().add(V(0,3,0)))<2.5){t.hp=Math.max(0,t.hp-q.damage);t.stun=1.1;t.state=t.hp>0?'stunned':'defeated';q.life=0;break;}}if(q.life<=0){scene.remove(q.mesh);q.mesh.geometry.dispose();q.mesh.material.dispose();titanProjectiles.splice(i,1);}}
  if(humanSwingTimer>0)humanSwingTimer=Math.max(0,humanSwingTimer-dt);
  if(skillCooldown>0)skillCooldown=Math.max(0,skillCooldown-dt);titanSkillCooldowns=titanSkillCooldowns.map(v=>Math.max(0,v-dt));if(slashCooldown>0)slashCooldown=Math.max(0,slashCooldown-dt);if(invuln>0)invuln=Math.max(0,invuln-dt);
  if(slashFlash>0){slashFlash-=dt;if(slashFlash<=0)slashFx.visible=false;}
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('#toast').classList.add('hidden');}
  // Mission checkpoint triggers.
  if(gameMode==='story')for(const c of checkpoints){if(!c.done&&player.position.distanceTo(V(c.group.position.x,player.position.y,c.group.position.z))<7.5){c.done=true;c.group.visible=false;missionStage++;if(missionStage%4===0){strength=Math.min(5,strength+1);agility=Math.min(5,agility+1);setToast(`정찰 보상! 근력 ${strength} · 기동 ${agility}`);}try{localStorage.setItem(saveKey,String(missionStage));}catch{}saveProfile();updateMissionHUD();setToast(`정찰 임무 ${missionStage}/${checkpoints.length} 확인 완료!`);if(missionStage===checkpoints.length){$('#completeToast').textContent='20개 도시 정찰 임무 완료!';$('#completeToast').classList.remove('hidden');setTimeout(()=>$('#completeToast').classList.add('hidden'),3200);}}}
  $('#districtLabel').textContent=districtName();updateWireLabel();
}

function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);elapsed+=dt;
  if(started&&!paused){updatePlayer(dt);updateTitans(dt);npcActors.forEach(n=>{n.marker.rotation.y+=dt*1.8;n.marker.position.y=2.45+Math.sin(elapsed*2+n.phase)*.12;n.tag.quaternion.copy(camera.quaternion);n.group.rotation.y=Math.sin(elapsed*.7+n.phase)*.08;});updateCables(dt);if(elapsed-stepTimer>.2){drawMap();refreshHUD();stepTimer=elapsed;}}
  renderer.render(scene,camera);
}

// Resize and startup.
function onResize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,qualitySettings[quality].pixel));}
window.addEventListener('resize',onResize);window.addEventListener('blur',()=>{keys.clear();reelHeld=false;if(locked&&started)setPaused(true);});
$('#quality').value=quality;applyQuality(quality);updateMissionHUD();refreshHUD();
$('#loadingBar').style.width='100%';$('#loadingText').textContent='도시 준비 완료';
setTimeout(()=>{$('#loading').classList.add('hidden');$('#startScreen').classList.remove('hidden');},260);
animate();
}

bootFreedom().catch((err) => {
  console.error('[FREEDOM] Startup failed:', err);
  const loading = document.querySelector('#loading');
  const text = document.querySelector('#loadingText');
  const bar = document.querySelector('#loadingBar');
  if (bar) bar.style.width = '100%';
  if (text) text.textContent = `게임을 시작하지 못했습니다: ${err?.message || err}. 페이지를 새로고침하고 인터넷 연결을 확인해 주세요.`;
  if (loading) loading.classList.remove('hidden');
});
