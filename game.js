// FREEDOM v3.0 — expanded original city action prototype.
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

// FREEDOM v3.0 — expanded original open-city prototype, adaptive ODM, titan AI and progression.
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
let velocity=V(), swingVelocity=V(), leanRoll=0, reelHeld=false, reelBoostToggle=false;
let health=100,gas=100,blade=100,skillCooldown=0,slashCooldown=0,dashTime=0,invuln=0;
let sensitivity=1, toastTimer=0, stepTimer=0, footstepTimer=0, elapsed=0, missionStage=0;
const EYE=1.68, BODY_RADIUS=.43, WORLD=255;
const saveKey='freedom-open-city-v21-save';
const profileKey='freedom-open-city-v30-profile';
let profile={level:1,xp:0,statPoints:0,power:1,agility:1,control:1,mastered:[]};
try{const raw=JSON.parse(localStorage.getItem(profileKey)||'null');if(raw&&typeof raw==='object')profile={...profile,...raw};}catch{}if(!Array.isArray(profile.mastered))profile.mastered=[];profile.level=Math.max(1,Number(profile.level)||1);profile.statPoints=Math.max(0,Number(profile.statPoints)||0);
let titanKills=0; let npcQuest=null; let inheritedSkillIndex=0;
let mobileWireMode='split';
try{mobileWireMode=localStorage.getItem('freedom-mobile-wire-mode')==='dual'?'dual':'split';}catch{}

// Lighting and atmosphere
scene.add(new THREE.HemisphereLight(0xeaf4ff,0x65594a,1.7));
const sun=new THREE.DirectionalLight(0xffe7c1,2.35); sun.position.set(-105,155,80); sun.castShadow=true;
sun.shadow.camera.left=-150; sun.shadow.camera.right=150; sun.shadow.camera.top=150; sun.shadow.camera.bottom=-150; sun.shadow.camera.near=1; sun.shadow.camera.far=360; sun.shadow.bias=-.00025; scene.add(sun);
const fill=new THREE.DirectionalLight(0x8dbce2,.45); fill.position.set(90,55,-110); scene.add(fill);
const groundMat=mat(0x68745f); const ground=new THREE.Mesh(new THREE.PlaneGeometry(WORLD*2+30,WORLD*2+30),groundMat); ground.rotation.x=-Math.PI/2; ground.position.y=-.08; ground.receiveShadow=true; scene.add(ground);

// Subtle floating dust catches the sunlight and adds depth between city blocks.
const dustCount=240,dustPositions=new Float32Array(dustCount*3),dustBaseY=new Float32Array(dustCount),dustPhase=new Float32Array(dustCount);
for(let i=0;i<dustCount;i++){const x=randRange(rng,-WORLD,WORLD),y=randRange(rng,1.5,26),z=randRange(rng,-WORLD,WORLD);dustPositions[i*3]=x;dustPositions[i*3+1]=y;dustPositions[i*3+2]=z;dustBaseY[i]=y;dustPhase[i]=randRange(rng,0,Math.PI*2);}
const dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPositions,3));
const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xffe6b0,size:.13,transparent:true,opacity:.34,depthWrite:false,sizeAttenuation:true}));scene.add(dust);

// Reusable city geometry and instanced facade windows.
const palette=[0x9c806b,0xb7a58d,0x89837a,0xc2ad91,0x778184,0xa58c78,0x999982,0x806c60,0x9c9b8b];
const roadMat=mat(0x454a4d), curbMat=mat(0x999489), stoneMat=mat(0x827e75), roofMats=[mat(0x51463f),mat(0x62544a),mat(0x4b4e50)];
const windowMat=new THREE.MeshStandardMaterial({color:0x344c5c,roughness:.35,metalness:.12,emissive:0x162938,emissiveIntensity:.18});
const windowGeo=new THREE.PlaneGeometry(.72,1.05); const windowInstances=new THREE.InstancedMesh(windowGeo,windowMat,30000); windowInstances.instanceMatrix.setUsage(THREE.StaticDrawUsage); scene.add(windowInstances); let windowCount=0;
const dummy=new THREE.Object3D();
// Repeated facade parts use instancing to keep the large city responsive on phones.
const buildingMat=mat(0xffffff), buildingInstances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),buildingMat,520);buildingInstances.name='building';buildingInstances.userData.wireAttach=true;
const roofInstances=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,4),mat(0xffffff),520);
const doorInstances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat(0x49382d),520);
const lintelInstances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat(0x625244),520);
const corniceInstances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat(0x6f6257),520);
const chimneyInstances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat(0x554b44),300);
let buildingCount=0,roofCount=0,doorCount=0,lintelCount=0,corniceCount=0,chimneyCount=0;
function addBox(name,x,y,z,w,h,d,material,solid=true,extra={}) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material); mesh.name=name; mesh.userData.wireAttach=true; mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; scene.add(mesh);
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
const wallMat=mat(0x777b7b);addBox('north wall',0,11,-WORLD,WORLD*2,22,5,wallMat);addBox('south wall',0,11,WORLD,WORLD*2,22,5,wallMat);addBox('east wall',WORLD,11,0,5,22,WORLD*2,wallMat);addBox('west wall',-WORLD,11,0,5,22,WORLD*2,wallMat);
for(const [x,z] of [[-WORLD+15,-WORLD+15],[WORLD-15,-WORLD+15],[-WORLD+15,WORLD-15],[WORLD-15,WORLD-15]]){
  addBox('gate tower',x,24,z,13,48,13,mat(0x786552),true,{roof:true});const cap=new THREE.Mesh(new THREE.ConeGeometry(10,10,4),roofMats[1]);cap.position.set(x,53,z);cap.rotation.y=Math.PI/4;scene.add(cap);
}
// District banners and gate arches at the cardinal roads.
for(const [x,z,rot] of [[0,-WORLD+5,0],[0,WORLD-5,Math.PI],[WORLD-5,0,-Math.PI/2],[-WORLD+5,0,Math.PI/2]]){
  const arch=new THREE.Group();const stone=mat(0x8c877c);const post1=new THREE.Mesh(new THREE.BoxGeometry(2,15,2),stone);post1.position.set(-5,7.5,0);arch.add(post1);const post2=post1.clone();post2.position.x=5;arch.add(post2);const top=new THREE.Mesh(new THREE.BoxGeometry(12,2,2.5),stone);top.position.y=15;arch.add(top);arch.position.set(x,0,z);arch.rotation.y=rot;scene.add(arch);
}

// Titan rig with articulated shoulders, elbows, hips, knees, hands and facial features.
const titanSkin=mat(0xb78370,.92),titanLight=mat(0xc9977e,.9),titanShade=mat(0x8a5f53,.94),titanCloth=mat(0x62554d,.96),titanEye=new THREE.MeshBasicMaterial({color:0xffc66b});
function makeTitan(x,z,scale=1,kind=0){
  const group=new THREE.Group();group.position.set(x,0,z);group.scale.setScalar(scale);group.userData.wireAttach=true;
  const torso=new THREE.Group();torso.position.y=4.2;group.add(torso);
  const chest=new THREE.Mesh(new THREE.CapsuleGeometry(.94,2.1,6,12),titanSkin);chest.scale.set(1.1,1.12,.72);chest.castShadow=true;torso.add(chest);
  const pelvis=new THREE.Mesh(new THREE.SphereGeometry(.94,14,12),titanShade);pelvis.position.y=-1.55;pelvis.scale.set(1.05,.68,.75);torso.add(pelvis);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.34,.48,.62,12),titanSkin);neck.position.y=1.55;torso.add(neck);
  const headRig=new THREE.Group();headRig.position.set(0,2.2,-.02);torso.add(headRig);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.68,18,16),titanLight);head.scale.set(.88,1.08,.88);head.castShadow=true;headRig.add(head);
  const jaw=new THREE.Mesh(new THREE.SphereGeometry(.43,12,10),titanSkin);jaw.position.set(0,-.34,-.12);jaw.scale.set(1,.55,.85);headRig.add(jaw);
  const nose=new THREE.Mesh(new THREE.ConeGeometry(.12,.32,8),titanShade);nose.position.set(0,-.03,-.62);nose.rotation.x=-Math.PI/2;headRig.add(nose);
  const mouth=new THREE.Mesh(new THREE.BoxGeometry(.31,.045,.04),new THREE.MeshBasicMaterial({color:0x573b38}));mouth.position.set(0,-.42,-.5);headRig.add(mouth);
  for(const side of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),titanEye);eye.position.set(side*.24,.12,-.59);headRig.add(eye);const brow=new THREE.Mesh(new THREE.BoxGeometry(.21,.07,.07),titanShade);brow.position.set(side*.24,.23,-.58);headRig.add(brow);}
  const arms=[],legs=[];
  for(const side of [-1,1]){
    const shoulder=new THREE.Group();shoulder.position.set(side*1.05,1.02,0);torso.add(shoulder);arms.push({rig:shoulder,side});
    const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.98,5,10),titanSkin);upper.position.y=-.64;upper.rotation.z=-side*.08;shoulder.add(upper);
    const elbow=new THREE.Group();elbow.position.set(0,-1.26,0);shoulder.add(elbow);shoulder.userData.elbow=elbow;
    const lower=new THREE.Mesh(new THREE.CapsuleGeometry(.28,.88,5,10),titanLight);lower.position.y=-.53;elbow.add(lower);
    const palm=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),titanSkin);palm.position.set(0,-1.08,-.04);palm.scale.set(.8,1.12,.6);elbow.add(palm);
    for(let f=0;f<4;f++){const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.055,.25,3,6),titanSkin);finger.position.set((f-1.5)*.105,-1.32,-.12);elbow.add(finger);}
    const hip=new THREE.Group();hip.position.set(side*.48,-1.5,0);group.add(hip);legs.push({rig:hip,side});
    const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.39,1.1,5,10),titanShade);thigh.position.y=-.72;hip.add(thigh);
    const knee=new THREE.Group();knee.position.y=-1.38;hip.add(knee);hip.userData.knee=knee;
    const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.29,.98,5,10),titanSkin);shin.position.y=-.62;knee.add(shin);
    const foot=new THREE.Mesh(new THREE.BoxGeometry(.52,.28,.78),titanShade);foot.position.set(0,-1.25,-.18);knee.add(foot);
  }
  const loin=new THREE.Mesh(new THREE.BoxGeometry(1.25,.58,.82),titanCloth);loin.position.set(0,-1.6,0);group.add(loin);
  // Distinctive original titan silhouettes: shoulder ridges, back plates and hair-like crest.
  for(const side of [-1,1]){const plate=new THREE.Mesh(new THREE.SphereGeometry(.52,12,10),titanShade);plate.position.set(side*1.03,5.05,.02);plate.scale.set(1.15,.62,.9);torso.add(plate);for(let r=0;r<3;r++){const ridge=new THREE.Mesh(new THREE.BoxGeometry(.12,.72,.18),titanLight);ridge.position.set(side*(.72+r*.18),3.9,.58);ridge.rotation.z=side*.18;torso.add(ridge);}}
  const crest=new THREE.Group();crest.position.set(0,2.78,.02);headRig.add(crest);for(let k=0;k<5;k++){const tuft=new THREE.Mesh(new THREE.ConeGeometry(.13,.62+(k%2)*.18,6),titanShade);tuft.position.set((k-2)*.17,.2,.1);tuft.rotation.z=(k-2)*-.17;crest.add(tuft);}
  if(kind%3===1){const hornMat=titanShade.clone();const h1=new THREE.Mesh(new THREE.ConeGeometry(.18,.72,7),hornMat),h2=h1.clone();h1.position.set(-.42,2.72,-.02);h2.position.set(.42,2.72,-.02);h1.rotation.z=-.38;h2.rotation.z=.38;headRig.add(h1,h2);}else if(kind%3===2){const mantle=new THREE.Mesh(new THREE.BoxGeometry(1.8,.42,.95),titanCloth);mantle.position.set(0,1.15,.36);torso.add(mantle);}
  const skinVariant=titanSkin.clone();skinVariant.color.setHex([0xb78370,0xa97865,0x9b806f][kind%3]);chest.material=skinVariant;
  scene.add(group);
  const titan={group,torso,headRig,arms,legs,hp:100+kind%3*12,maxHp:100+kind%3*12,stun:0,phase:rng()*6,walk:0,attackTimer:randRange(rng,1,2),dead:false,fall:0,scale,kind,state:'idle',baseX:x,baseZ:z};titans.push(titan);return titan;
}
const titanSpawns=[[-72,-92,1.05], [95,-82,1.25],[-142,78,.9],[145,116,1.1],[28,-185,1.35],[-205,20,1],[200,-168,1.2],[64,188,.95],[-170,-170,1.15],[176,28,.9],[12,145,1.05],[-36,205,1.25],[112,42,1.42],[-112,-32,.88],[42,112,1.18],[ -42,-132,1.3]];
titanSpawns.forEach(([x,z,s],i)=>makeTitan(x,z,s,i%3));

// Friendly dispatch NPCs: talk, accept field assignments, then return for rewards.
const npcs=[];
function makeNPC(x,z,name,role,color){const g=new THREE.Group();g.position.set(x,0,z);const uniform=mat(color),coat=mat(0x465b63),face=mat(0xc99b7c),metal=mat(0xb28a4c,.35,.6);const body=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.9,4,8),uniform);body.position.y=1.05;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.27,12,10),face);head.position.y=1.86;g.add(head);const cap=new THREE.Mesh(new THREE.CylinderGeometry(.3,.32,.12,12),coat);cap.position.y=2.1;g.add(cap);for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.55,3,7),uniform);arm.position.set(side*.42,1.12,0);arm.rotation.z=side*.18;g.add(arm);}const badge=new THREE.Mesh(new THREE.BoxGeometry(.16,.2,.04),metal);badge.position.set(.12,1.42,-.29);g.add(badge);const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.25),new THREE.MeshBasicMaterial({color:0xffd36b}));marker.position.y=2.55;g.add(marker);scene.add(g);npcs.push({group:g,name,role,marker,questState:'new',phase:rng()*5});}
makeNPC(4,2,'레온','작전 담당관',0x526b80);makeNPC(-24,18,'미라','보급 담당관',0x80664c);makeNPC(28,-18,'에단','훈련 교관',0x52634e);makeNPC(115,38,'세라','동부 연락원',0x6b587b);makeNPC(-118,-42,'노아','서부 연락원',0x6d6b4d);
function saveProfile(){try{localStorage.setItem(profileKey,JSON.stringify(profile));}catch{}}
function awardXP(amount){profile.xp+=amount;while(profile.xp>=profile.level*100){profile.xp-=profile.level*100;profile.level++;profile.statPoints++;setToast(`레벨 ${profile.level} 달성! 능력치 포인트 +1`);}saveProfile();}
function nearestNPC(max=5.5){let best=null,d=max;for(const n of npcs){const nd=player.position.distanceTo(n.group.position);if(nd<d){d=nd;best=n;}}return best;}
function interactNPC(){const n=nearestNPC();if(!n){setToast('대화할 NPC가 가까이에 없습니다.');return;}if(n.questState==='new'){n.questState='active';n.questStartKills=titanKills;npcQuest=n;updateMissionHUD();setToast(`${n.name}: 주변 구역의 거인 활동을 확인하고 돌아와 주세요.`);}else if(n.questState==='active'){if(titanKills>(n.questStartKills||0)){n.questState='done';npcQuest=null;updateMissionHUD();awardXP(90);profile.statPoints++;saveProfile();setToast(`${n.name}: 임무 완료! 경험치와 능력치 포인트를 받았습니다.`);}else setToast(`${n.name}: 거인 활동을 조사한 뒤 다시 와 주세요.`);}else{profile.statPoints++;saveProfile();setToast(`${n.name}: 훈련 보상으로 능력치 포인트 +1`);}}
function allocateStat(stat){if(profile.statPoints<=0){setToast('사용 가능한 능력치 포인트가 없습니다.');return;}if(!['power','agility','control'].includes(stat))return;profile[stat]++;profile.statPoints--;saveProfile();setToast(`${stat==='power'?'힘':stat==='agility'?'민첩': '기동 제어'} 능력치 상승!`);refreshHUD();}


// Detailed first-person ODM equipment, arms, hands, reels, blade housings and animation pivots.
const cameraRig=new THREE.Group();camera.add(cameraRig);
const steel=mat(0x9aa8b0,.25,.86),darkSteel=mat(0x303b45,.32,.78),leather=mat(0x4a3328,.92),brass=mat(0xb58d4c,.28,.72),cloth=mat(0x3c5148,.94),skin=mat(0xb98c75,.9),glove=mat(0x292b2d,.8);
const armRigs=[],reelSpools=[];
for(const side of [-1,1]){
  const pod=new THREE.Group();pod.position.set(side*.48,-.34,-.66);cameraRig.add(pod);
  const shell=new THREE.Mesh(new THREE.BoxGeometry(.25,.36,.5),darkSteel);pod.add(shell);
  const cover=new THREE.Mesh(new THREE.BoxGeometry(.27,.08,.42),steel);cover.position.y=.19;pod.add(cover);
  const spool=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.26,16),steel);spool.rotation.z=Math.PI/2;pod.add(spool);reelSpools.push(spool);
  for(const x of [-.145,.145]){const ring=new THREE.Mesh(new THREE.TorusGeometry(.13,.022,7,18),brass);ring.rotation.y=Math.PI/2;ring.position.x=x;pod.add(ring);}
  const gauge=new THREE.Mesh(new THREE.CircleGeometry(.055,14),new THREE.MeshBasicMaterial({color:0x79c9e8}));gauge.position.set(side*.12,.07,-.255);pod.add(gauge);
  const grip=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.27,4,8),leather);grip.position.set(side*.06,-.34,.05);grip.rotation.z=side*.22;pod.add(grip);
  const blade=new THREE.Mesh(new THREE.BoxGeometry(.045,.055,.76),steel);blade.position.set(side*.07,-.27,-.38);blade.rotation.x=-.08;pod.add(blade);
  const guard=new THREE.Mesh(new THREE.BoxGeometry(.22,.045,.11),brass);guard.position.set(side*.07,-.27,-.08);pod.add(guard);
  const rig=new THREE.Group();rig.position.set(side*.37,-.46,-.42);camera.add(rig);armRigs.push({rig,side});
  const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.39,4,9),cloth);upper.position.set(side*.04,-.2,0);upper.rotation.z=side*.32;rig.add(upper);
  const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.125,.125,.1,12),brass);cuff.position.set(side*.09,-.4,-.02);cuff.rotation.z=side*.3;rig.add(cuff);
  const forearm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.34,4,9),skin);forearm.position.set(side*.13,-.57,-.11);forearm.rotation.z=side*.22;rig.add(forearm);
  const palm=new THREE.Mesh(new THREE.BoxGeometry(.17,.18,.12),glove);palm.position.set(side*.17,-.79,-.19);rig.add(palm);
  for(let f=0;f<4;f++){const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.025,.09,2,5),skin);finger.position.set(side*.17+(f-1.5)*.04,-.91,-.24);rig.add(finger);}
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
function releaseAll(){const had=hooks.some(Boolean);releaseHook(0);releaseHook(1);swingVelocity.multiplyScalar(.88);reelHeld=false;reelBoostToggle=false;if(had)sound(210,.09,'sawtooth',.018);}
function fireHook(i){
  if(!started||paused||titanForm){if(titanForm)setToast('거인 모드에서는 입체기동 장비를 사용할 수 없습니다.');return;}
  if(gas<2){setToast('가스가 부족합니다.');return;}
  camera.updateMatrixWorld();const x=i===0?-.035:.035;raycaster.setFromCamera(new THREE.Vector2(x,0),camera);
  const targets=[buildingInstances,...scene.children.filter(o=>o.userData?.wireAttach),...titans.filter(t=>!t.dead).map(t=>t.group)];
  const hit=raycaster.intersectObjects([...new Set(targets)],true).find(h=>h.distance<235&&h.object!==ground&&!h.object.userData?.noWire);
  if(!hit){setToast('조준점에 연결할 표면이 없습니다.');return;}
  const isInstance=!!hit.object.isInstancedMesh;const localPoint=isInstance?null:hit.object.worldToLocal(hit.point.clone());
  hooks[i]={point:hit.point.clone(),localPoint,object:isInstance?null:hit.object,ropeLength:camera.getWorldPosition(V()).distanceTo(hit.point),age:0,autoReel:true};reelBoostToggle=false;sound(620,.11,'triangle',.025);
  const v=cableVisuals[i];v.anchor.visible=true;v.muzzle.visible=true;gas=Math.max(0,gas-.8);updateWireLabel();setToast(hooks.filter(Boolean).length===2?'쌍와이어 고정 · 자동 견인 시작':'와이어 고정 · 자동 견인 시작');
}
function updateCables(dt){
  camera.updateMatrixWorld();
  for(let i=0;i<2;i++){
    const h=hooks[i],v=cableVisuals[i];if(!h){hideCable(i);continue;}
    h.age+=dt;const start=cableOrigin(v.side),end=h.object?.localToWorld&&h.localPoint?h.object.localToWorld(h.localPoint.clone()):h.point;const delta=end.clone().sub(start),length=delta.length();
    if(length<.05){hideCable(i);continue;}
    const mid=start.clone().add(end).multiplyScalar(.5);const q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),delta.clone().normalize());
    v.group.position.copy(mid);v.group.quaternion.copy(q);v.glow.scale.set(1,length,1);v.core.scale.set(1,length,1);v.anchor.position.copy(end);v.anchor.quaternion.copy(q);v.muzzle.position.copy(start);v.group.visible=true;v.anchor.visible=true;v.muzzle.visible=true;
  }
}

// Titan HUD, combat, abilities and transformation.
const slashFx=new THREE.Group();camera.add(slashFx);const slashArc=new THREE.Mesh(new THREE.TorusGeometry(1.05,.035,6,32,Math.PI*1.25),new THREE.MeshBasicMaterial({color:0xd8f3ff,transparent:true,opacity:.9}));slashArc.position.set(0,-.1,-1.85);slashArc.rotation.z=-.55;slashFx.add(slashArc);slashFx.visible=false;
let slashFlash=0;
function refreshHUD(){
  $('#modeLabel').textContent=titanForm?'거인 모드':'인간 모드';const target=findTarget(34,.86);$('#targetLabel').textContent=target?`거인 HP ${Math.ceil(target.hp/target.maxHp*100)}%`:hooks.filter(Boolean).length?`${hooks.filter(Boolean).length}개 와이어`:'목표 없음';
  $('#healthBar').style.width=`${health}%`;$('#gasBar').style.width=`${gas}%`;$('#bladeBar').style.width=`${blade}%`;
  $('#healthText').textContent=Math.round(health);$('#gasText').textContent=Math.round(gas);$('#bladeText').textContent=Math.round(blade);
  $('#skillLabel').textContent=skillCooldown>0?`스킬 ${skillCooldown.toFixed(1)}초`:(profile.mastered.length?`계승: ${profile.mastered[inheritedSkillIndex%profile.mastered.length]}`:'스킬 준비');$('#cooldownLabel').textContent=titanForm?'E 충격파 · T 인간화':'Shift/E 부스트 · T 거인화';
  const extra=$('#progressionLabel');if(extra)extra.textContent=`Lv.${profile.level} · 힘 ${profile.power} · 민첩 ${profile.agility} · 제어 ${profile.control} · 포인트 ${profile.statPoints}`;
}
function transform(){if(!started||paused)return;titanForm=!titanForm;sound(titanForm?95:180,.42,'sawtooth',.035);if(titanForm){releaseAll();player.position.y+=.67;health=Math.min(100,health+8);player.position.y+=.0;cameraRig.visible=false;armRigs.forEach(a=>a.rig.visible=false);titanHands.visible=true;player.userData.height=2.35;setToast('거인화! 강력한 근접 액션 모드');}else{player.position.y=Math.max(EYE,player.position.y-.67);cameraRig.visible=true;armRigs.forEach(a=>a.rig.visible=true);titanHands.visible=false;player.userData.height=EYE;setToast('인간 모드 · 입체기동 장비 사용 가능');}refreshHUD();}
function findTarget(maxDistance,cone=.78){
  const origin=camera.getWorldPosition(V()),forward=camera.getWorldDirection(V());let best=null,bestD=maxDistance;
  for(const t of titans){if(t.dead||t.hp<=0)continue;const center=t.group.position.clone().add(V(0,4.1*t.scale,0));const delta=center.sub(origin),d=delta.length();if(d<bestD&&forward.dot(delta.normalize())>cone){best=t;bestD=d;}}
  return best;
}
function doSlash(){
  if(!started||paused||slashCooldown>0)return;
  if(!titanForm&&blade<8){setToast('블레이드 에너지가 부족합니다.');return;}
  slashCooldown=titanForm?.82:.48;sound(titanForm?115:540,.16,'sawtooth',.03);if(!titanForm)blade=Math.max(0,blade-8);slashFlash=.2;slashFx.visible=true;slashArc.scale.setScalar(titanForm?1.65:1);
  const target=findTarget(titanForm?13:8,titanForm?.62:.76);
  if(target){target.hp=Math.max(0,target.hp-(titanForm?48+profile.power*4:30+profile.agility*1.5));target.stun=target.hp>0?1.0:2.0;target.state=target.hp>0?'stunned':'defeated';setToast(target.hp<=0?'거인을 제압했습니다!':'정확한 타격!');}
  else setToast('공격이 빗나갔습니다.');refreshHUD();
}
function useSkill(){
  if(!started||paused||skillCooldown>0)return;
  if(titanForm){sound(72,.32,'triangle',.045);skillCooldown=6;const target=findTarget(20,.28);const inherited=profile.mastered.length?profile.mastered[inheritedSkillIndex%profile.mastered.length]:'shock';const damage=inherited==='roar'?58:inherited==='dash'?50:42;if(target){target.hp=Math.max(0,target.hp-damage+profile.power*3);target.stun=1.7;target.state=target.hp?'stunned':'defeated';}setToast(inherited==='roar'?'계승 스킬 · 포효 충격파!':inherited==='dash'?'계승 스킬 · 돌진 충격파!':'거인 충격파!');}
  else {if(gas<14){setToast('가스가 부족합니다.');return;}sound(760,.18,'sawtooth',.025);gas-=Math.max(7,14-profile.control*.6);skillCooldown=Math.max(2.8,4.5-profile.control*.12);dashTime=.42+profile.agility*.015;const dir=camera.getWorldDirection(V());dir.y=0;dir.normalize();velocity.addScaledVector(dir,18);setToast('고속 부스트!');}
  refreshHUD();
}

// Expanded 12-stage city campaign: reconnaissance, supply routes and titan-zone checks.
const missionPoints=[
  V(0,0,-64),V(96,0,96),V(-128,0,-128),V(-96,0,32),V(160,0,-64),V(-32,0,160),
  V(64,0,-160),V(-192,0,-64),V(192,0,160),V(0,0,192),V(-192,0,160),V(192,0,-192),
  V(128,0,-128),V(-64,0,96),V(64,0,64),V(-160,0,-160),V(160,0,32),V(-32,0,-192),V(192,0,-32),V(-160,0,192)
];
const missionNames=['북부 성벽 정찰','동부 시장 지구 확인','서부 감시탑 조사','중앙 보급로 점검','동부 외곽 경계','남부 광장 확인','북부 교차로 확보','서부 골목 정찰','남동부 관문 확인','남부 성벽 순찰','서남부 감시 지점','북동부 최종 정찰','북동부 지붕길 조사','남서부 보급소 확인','중앙 분수대 점검','북서부 성벽 흔적 조사','동부 상업로 확보','북쪽 외곽 초소 확인','동남부 골목 정찰','서남부 최종 집결지 확인'];
const missionDescriptions=['북쪽 표식을 확인하세요.','동쪽 시장 지구의 표식을 확인하세요.','서쪽 감시 지점을 확인하세요.','중앙 보급로 표식을 확인하세요.','동쪽 외곽 경계 표식을 확인하세요.','남쪽 광장 표식을 확인하세요.','북부 교차로 표식을 확인하세요.','서부 골목 표식을 확인하세요.','남동부 관문 표식을 확인하세요.','남쪽 성벽 표식을 확인하세요.','서남부 감시 지점을 확인하세요.','북동부 마지막 표식을 확인하세요.','북동부 높은 지붕길의 표식을 확인하세요.','남서부 보급소 주변을 확인하세요.','중앙 분수대 근처 표식을 확인하세요.','북서부 성벽 안쪽 표식을 확인하세요.','동부 상업로의 표식을 확인하세요.','북쪽 외곽 초소를 확인하세요.','동남부 골목의 표식을 확인하세요.','서남부 집결지의 마지막 표식을 확인하세요.'];
const checkpoints=[];
missionPoints.forEach((p,i)=>{const group=new THREE.Group();const color=i===11?0x8de5ff:0xffd45d;const ring=new THREE.Mesh(new THREE.TorusGeometry(3.4,.16,10,40),new THREE.MeshBasicMaterial({color,emissive:color,emissiveIntensity:.22}));ring.rotation.x=Math.PI/2;group.add(ring);const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,4.2,10),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.38}));pillar.position.y=1.9;group.add(pillar);const halo=new THREE.Mesh(new THREE.TorusGeometry(2.1,.055,6,32),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55}));halo.rotation.x=Math.PI/2;halo.position.y=3.6;group.add(halo);group.position.copy(p).add(V(0,2.4,0));scene.add(group);checkpoints.push({group,done:false,index:i});});
let savedProgress=0;try{savedProgress=clamp(Number(localStorage.getItem(saveKey)||0),0,checkpoints.length);}catch{}
checkpoints.forEach((c,i)=>{if(i<savedProgress){c.done=true;c.group.visible=false;}});missionStage=savedProgress;
function updateMissionHUD(){const done=checkpoints.filter(c=>c.done).length;const total=checkpoints.length;$('#progressBar').style.width=`${done/total*100}%`;$('#missionTitle').textContent=done<total?`${done+1}. ${missionNames[done]}`:'도시 정찰 캠페인 완료';$('#missionText').textContent=(done<total?`${missionDescriptions[done]} 진행 ${done}/${total} · 미니맵의 금색 표식을 따라가세요.`:`전체 ${total}개 임무 완료 · 도시를 자유롭게 탐험하세요.`)+(npcQuest?` · ${npcQuest.name} 의뢰: 거인 활동 확인`:'');}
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
function startGame(){started=true;$('#startScreen').classList.add('hidden');$('#hud').classList.remove('hidden');if(isTouch)$('#mobileControls').classList.remove('hidden');else canvas.requestPointerLock?.();setToast('도시 정찰을 시작합니다.');}
$('#startButton').addEventListener('click',startGame);$('#settingsButton').addEventListener('click',()=>showSettings(false));$('#settingsPauseButton').addEventListener('click',()=>showSettings(true));$('#settingsBack').addEventListener('click',hideSettings);
$('#resumeButton').addEventListener('click',()=>{setPaused(false);if(!isTouch)canvas.requestPointerLock?.();});$('#pauseTop').addEventListener('click',()=>setPaused(!paused));
$('#quitButton').addEventListener('click',()=>{setPaused(false);started=false;$('#hud').classList.add('hidden');$('#mobileControls').classList.add('hidden');$('#startScreen').classList.remove('hidden');if(document.pointerLockElement)document.exitPointerLock();});
$('#resetSave').addEventListener('click',()=>{try{localStorage.removeItem(saveKey);localStorage.removeItem(profileKey);}catch{}profile={level:1,xp:0,statPoints:0,power:1,agility:1,control:1,mastered:[]};checkpoints.forEach(c=>{c.done=false;c.group.visible=true;});missionStage=0;updateMissionHUD();setPaused(false);setToast('저장 데이터가 초기화되었습니다.');});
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
  if(!started||paused)return;
  if(e.code==='Space'&&!e.repeat){if(hooks.some(Boolean)){reelBoostToggle=!reelBoostToggle;setToast(reelBoostToggle?'릴 가속 고정':'릴 가속 해제');}else if(grounded){velocity.y=titanForm?9.2:7.2;grounded=false;}}
  if(e.code==='Escape'){setPaused(!paused);}
  if(e.code==='KeyQ')releaseAll();if(e.code==='KeyG'&&profile.mastered.length){inheritedSkillIndex=(inheritedSkillIndex+1)%profile.mastered.length;setToast(`계승 스킬 변경: ${profile.mastered[inheritedSkillIndex]}`);}if(e.code==='KeyF')doSlash();if(e.code==='KeyT')transform();if(e.code==='KeyE'){if(nearestNPC())interactNPC();else useSkill();}if(e.code==='ShiftLeft'||e.code==='ShiftRight')useSkill();if(e.code==='Digit1')allocateStat('power');if(e.code==='Digit2')allocateStat('agility');if(e.code==='Digit3')allocateStat('control');
});
document.addEventListener('keyup',e=>{keys.delete(e.code);});
canvas.addEventListener('mousedown',e=>{if(!started||paused)return;if(e.button===0)fireHook(0);if(e.button===2)fireHook(1);});canvas.addEventListener('contextmenu',e=>e.preventDefault());

// Touch controls with independent joystick, look pointer and hold-to-reel.
const base=$('#stickBase'),knob=$('#stickKnob');let stick={x:0,y:0,id:null},lookId=null,lastLook={x:0,y:0};
function updateStick(e){const r=base.getBoundingClientRect();let dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,l=Math.hypot(dx,dy),max=45;if(l>max){dx=dx/l*max;dy=dy/l*max;}stick.x=dx/max;stick.y=dy/max;knob.style.transform=`translate(${dx}px,${dy}px)`;}
base.addEventListener('pointerdown',e=>{e.preventDefault();stick.id=e.pointerId;base.setPointerCapture(e.pointerId);updateStick(e);});base.addEventListener('pointermove',e=>{if(stick.id===e.pointerId)updateStick(e);});function resetStick(e){if(stick.id===e.pointerId){stick={x:0,y:0,id:null};knob.style.transform='translate(0,0)';}}base.addEventListener('pointerup',resetStick);base.addEventListener('pointercancel',resetStick);
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!started||paused||e.clientX<innerWidth*.38)return;lookId=e.pointerId;lastLook={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(lookId===e.pointerId){look(e.clientX-lastLook.x,e.clientY-lastLook.y);lastLook={x:e.clientX,y:e.clientY};}});function stopLook(e){if(lookId===e.pointerId)lookId=null;}canvas.addEventListener('pointerup',stopLook);canvas.addEventListener('pointercancel',stopLook);
const bindPress=(id,down,up=()=>{})=>{const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();down(e);});el.addEventListener('pointerup',e=>{e.preventDefault();up(e);});el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);};
bindPress('#jumpButton',()=>{if(hooks.some(Boolean)){reelBoostToggle=!reelBoostToggle;setToast(reelBoostToggle?'릴 가속 고정':'릴 가속 해제');}else if(grounded){velocity.y=titanForm?9.2:7.2;grounded=false;}});
bindPress('#bothHook',()=>{fireHook(0);fireHook(1);});bindPress('#leftHook',()=>fireHook(0));bindPress('#rightHook',()=>fireHook(1));bindPress('#releaseHook',releaseAll);bindPress('#slashButton',doSlash);bindPress('#transformButton',transform);bindPress('#skillButton',useSkill);bindPress('#talkButton',interactNPC);

// Audio: lightweight synthesized cues, initialized only after user gesture.
let audioCtx=null;
function sound(freq=420,duration=.08,type='sine',volume=.035){try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,audioCtx.currentTime);osc.frequency.exponentialRampToValueAtTime(Math.max(60,freq*.55),audioCtx.currentTime+duration);gain.gain.setValueAtTime(volume,audioCtx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);osc.connect(gain).connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+duration);}catch{}}
$('#startButton').addEventListener('click',()=>sound(260,.14,'triangle',.025));

// Minimap: simplified district map, objectives, titans and player heading.
const mapCanvas=$('#miniMap'),mapCtx=mapCanvas.getContext('2d');
function drawMap(){if(!mapCtx)return;const c=mapCtx,w=c.canvas.width,h=c.canvas.height,scale=w/(WORLD*2);c.clearRect(0,0,w,h);c.fillStyle='#172332';c.fillRect(0,0,w,h);c.strokeStyle='#687681';c.lineWidth=roadWidth*scale;c.beginPath();for(let i=-8;i<=8;i++){const p=w/2+i*spacing*scale;c.moveTo(p,0);c.lineTo(p,h);c.moveTo(0,p);c.lineTo(w,p);}c.stroke();c.fillStyle='#887b69';for(const b of buildings){c.fillRect(w/2+(b.x-b.w/2)*scale,h/2+(b.z-b.d/2)*scale,b.w*scale,b.d*scale);}
  checkpoints.forEach(q=>{if(!q.done){c.fillStyle='#ffd15d';c.beginPath();c.arc(w/2+q.group.position.x*scale,h/2+q.group.position.z*scale,3.5,0,Math.PI*2);c.fill();}});
  titans.forEach(t=>{if(!t.dead){c.fillStyle='#e58b76';c.beginPath();c.arc(w/2+t.group.position.x*scale,h/2+t.group.position.z*scale,2.7,0,Math.PI*2);c.fill();}});
  npcs.forEach(n=>{c.fillStyle='#7ee0bd';c.beginPath();c.arc(w/2+n.group.position.x*scale,h/2+n.group.position.z*scale,2.4,0,Math.PI*2);c.fill();});
  c.save();c.translate(w/2+player.position.x*scale,h/2+player.position.z*scale);c.rotate(-yaw);c.fillStyle='#8bdcff';c.beginPath();c.moveTo(0,-6);c.lineTo(4,5);c.lineTo(-4,5);c.closePath();c.fill();c.restore();
}

// Titan AI state machine: patrol, pursue, telegraphed swing, stagger and non-graphic defeat.
function updateTitans(dt){
  for(const t of titans){
    const toPlayer=V(player.position.x-t.group.position.x,0,player.position.z-t.group.position.z);const dist=toPlayer.length();
    if(t.hp<=0&&!t.dead){t.dead=true;t.state='defeated';t.fall=0;titanKills++;awardXP(35);if(!profile.mastered.length){const skill=['shock','roar','dash'][t.kind%3];profile.mastered.push(skill);saveProfile();setToast(`거인 능력 계승: ${skill==='roar'?'포효':skill==='dash'?'돌진':'충격파'} 스킬 해금!`);}else if(titanKills%3===0){const skill=['shock','roar','dash'][t.kind%3];if(!profile.mastered.includes(skill)){profile.mastered.push(skill);saveProfile();setToast('새로운 거인 계승 능력을 해금했습니다!');}}}
    if(!t.dead){
      if(t.stun>0){t.stun=Math.max(0,t.stun-dt);t.state='stunned';}
      else if(t.state==='windup'){
        t.windup-=dt;t.walk+=dt*.25;
        if(t.windup<=0){t.state='attack';t.attackTimer=.42;if(dist<11&&invuln<=0){health=Math.max(0,health-(titanForm?7:13));sound(82,.2,'triangle',.035);invuln=1.05;setToast('거인의 공격을 피하거나 거리를 벌리세요.');if(health<=0){health=55;player.position.set(0,EYE,4);velocity.set(0,0,0);releaseAll();setToast('재정비 지점으로 이동했습니다.');}}}
      }else if(t.state==='attack'){
        t.attackTimer-=dt;if(t.attackTimer<=0){t.state=dist<56?'chase':'patrol';t.attackTimer=2.6;}t.walk+=dt*.35;
      }else if(dist<58){
        const dir=toPlayer.clone().normalize();const targetYaw=Math.atan2(dir.x,dir.z)+Math.PI;const diff=THREE.MathUtils.euclideanModulo(targetYaw-t.group.rotation.y+Math.PI,Math.PI*2)-Math.PI;t.group.rotation.y+=diff*Math.min(1,dt*4.8);
        if(dist<10){t.state='windup';t.windup=.72;t.walk+=dt*.3;}
        else {t.state='chase';const speed=t.scale>1.15?2.25:1.8;const nx=t.group.position.x+dir.x*dt*speed,nz=t.group.position.z+dir.z*dt*speed;let blocked=false;for(const b of blockers){if(nx>b.x-b.hw-1.5&&nx<b.x+b.hw+1.5&&nz>b.z-b.hd-1.5&&nz<b.z+b.hd+1.5){blocked=true;break;}}if(!blocked)t.group.position.set(nx,0,nz);else t.group.rotation.y+=Math.sin(elapsed+t.phase)*dt*1.7;t.walk+=dt*3.5;}
      }else{t.state='patrol';t.walk+=dt*.7;t.group.position.x=t.baseX+Math.sin(elapsed*.22+t.phase)*2.2;t.group.position.z=t.baseZ+Math.cos(elapsed*.18+t.phase)*2.2;t.group.rotation.y=Math.sin(elapsed*.3+t.phase)*.12;}
    }
    const stride=Math.sin(t.walk)*.43*(t.state==='chase'?1:.35),counter=Math.sin(t.walk+Math.PI)*.43;
    t.legs.forEach(({rig,side})=>{rig.rotation.x=stride*side;rig.userData.knee.rotation.x=Math.max(0,-stride*side)*.7;});
    t.arms.forEach(({rig,side})=>{const wind=t.state==='windup'?-1.0:t.state==='attack'?.48:0;rig.rotation.x=counter*side*.55+wind;rig.rotation.z=side*(.06+Math.max(0,Math.sin(t.walk+side))*.08);rig.userData.elbow.rotation.x=-.15+Math.max(0,stride*side)*.3;});
    t.torso.rotation.z=Math.sin(t.walk*2)*.018;t.headRig.rotation.x=Math.sin(elapsed*.9+t.phase)*.025;
    if(t.state==='stunned')t.group.rotation.z=Math.sin(elapsed*18)*.035;else t.group.rotation.z=damp(t.group.rotation.z,0,4,dt);
    if(t.dead){t.fall=Math.min(1,t.fall+dt*.5);t.group.rotation.x=-t.fall*.9;t.group.position.y=-t.fall*.5;}
  }
}

function updatePlayer(dt){
  const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-stick.y;
  const strafe=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+stick.x;
  const input=V(strafe,0,forward);if(input.length()>1)input.normalize();
  const speed=(titanForm?9.3:7.4)*(dashTime>0?1.65:1);const sn=Math.sin(yaw),cs=Math.cos(yaw);
  const wishX=(input.x*cs-input.z*sn)*speed,wishZ=(-input.x*sn-input.z*cs)*speed;
  const hasHooks=hooks.some(Boolean)&&!titanForm;
  if(hasHooks){for(const h of hooks){if(!h)continue;if((reelHeld||reelBoostToggle||h.autoReel)&&gas>0){const boosted=reelHeld||reelBoostToggle;h.ropeLength=Math.max(4.2,h.ropeLength-(boosted?27+profile.control:20+profile.control*.6)*dt);gas=Math.max(0,gas-(boosted?6.2:4.8)*dt);if(h.ropeLength<=4.25)h.autoReel=false;}}}
  const accel=hasHooks?4.8+profile.control*.35:24+profile.agility*.55;velocity.x=damp(velocity.x,wishX,accel,dt);velocity.z=damp(velocity.z,wishZ,accel,dt);
  if(!hasHooks&&input.lengthSq()<.01){velocity.x=damp(velocity.x,0,9,dt);velocity.z=damp(velocity.z,0,9,dt);}
  // Enforce rope length after input acceleration so outward radial velocity cannot accumulate.
  if(hasHooks){for(const h of hooks){if(!h)continue;const anchorPlayer=V(player.position.x,player.position.y-.2,player.position.z);const anchor=h.object?.localToWorld&&h.localPoint?h.object.localToWorld(h.localPoint.clone()):h.point;const rope=anchorPlayer.clone().sub(anchor);const distance=rope.length();if(distance>h.ropeLength){const n=rope.normalize();const excess=distance-h.ropeLength;player.position.addScaledVector(n,-Math.min(excess,.9));const radial=velocity.dot(n);if(radial>0)velocity.addScaledVector(n,-radial);const tension=Math.min(66+profile.control,excess*(27+profile.control*.4));velocity.addScaledVector(n,-tension*dt);}if(distance>170)releaseAll();}}
  velocity.y-= (titanForm?17:19)*dt;
  if((reelHeld||reelBoostToggle)&&hasHooks&&gas>0){velocity.y+=17*dt;}else if(hasHooks&&gas>0&&hooks.some(h=>h&&h.autoReel)){velocity.y+=8.2*dt;}
  reelSpools.forEach((spool,i)=>{if(hooks[i])spool.rotation.x+=dt*((reelHeld||reelBoostToggle)?38:22);});
  if(dashTime>0)dashTime=Math.max(0,dashTime-dt);
  const oldY=player.position.y,nextY=oldY+velocity.y*dt;const floor=floorHeightAt(player.position.x,player.position.z,oldY-(player.userData.height||EYE),nextY-(player.userData.height||EYE));
  const floorEye=floor+(player.userData.height||EYE);
  if(nextY<=floorEye){player.position.y=floorEye;velocity.y=0;grounded=true;if(swingVelocity.y<0)swingVelocity.y=0;}else{player.position.y=nextY;grounded=false;}
  moveHorizontal(velocity.x*dt,velocity.z*dt);
  // If blocked by a wall, preserve tangential motion and damp the blocked axis.
  if(!hasHooks&&grounded){velocity.x*=.985;velocity.z*=.985;}
  // Lean and roll follow the active tether side and horizontal swing direction.
  const active=hooks.filter(Boolean).length;const desiredRoll=active===1?(hooks[0]?-.24:.24):clamp(-velocity.x*.018,-.18,.18);
  leanRoll=damp(leanRoll,desiredRoll,5.2,dt);camera.rotation.z=leanRoll;
  const bob=input.lengthSq()>.02&&grounded?Math.sin(elapsed*10)*.025:Math.sin(elapsed*1.4)*.006;
  camera.position.y=bob;camera.rotation.x=clamp(pitch+clamp(-velocity.y*.005,-.12,.12),-1.5,1.5);
  cameraRig.rotation.z=leanRoll*.5;cameraRig.position.y=bob*.45;
  armRigs.forEach(({rig,side})=>{rig.rotation.x=grounded&&input.lengthSq()>.02?Math.sin(elapsed*10+side*Math.PI)*.08:Math.sin(elapsed*1.1+side)*.01;rig.rotation.z=side*.025+leanRoll*.2;});
  titanHandRigs.forEach(({rig,side})=>{rig.rotation.x=Math.sin(elapsed*2.3+side)*.045;rig.rotation.z=side*.04+leanRoll*.25;});
  if(!hasHooks&&gas<100)gas=Math.min(100,gas+dt*4.2);if(!titanForm&&blade<100&&slashCooldown<=0)blade=Math.min(100,blade+dt*1.3);
  if(grounded&&input.lengthSq()>.04){footstepTimer+=dt;if(footstepTimer>.46){footstepTimer=0;sound(105,.045,'triangle',.009);}}else footstepTimer=0;
  if(skillCooldown>0)skillCooldown=Math.max(0,skillCooldown-dt);if(slashCooldown>0)slashCooldown=Math.max(0,slashCooldown-dt);if(invuln>0)invuln=Math.max(0,invuln-dt);
  if(slashFlash>0){slashFlash-=dt;if(slashFlash<=0)slashFx.visible=false;}
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('#toast').classList.add('hidden');}
  // Mission checkpoint triggers.
  for(const c of checkpoints){if(!c.done&&player.position.distanceTo(V(c.group.position.x,player.position.y,c.group.position.z))<7.5){c.done=true;c.group.visible=false;missionStage++;try{localStorage.setItem(saveKey,String(missionStage));}catch{}updateMissionHUD();setToast(`정찰 임무 ${missionStage}/${checkpoints.length} 확인 완료!`);if(missionStage===checkpoints.length){$('#completeToast').textContent=`${checkpoints.length}개 도시 정찰 임무 완료!`;$('#completeToast').classList.remove('hidden');setTimeout(()=>$('#completeToast').classList.add('hidden'),3200);}}}
  $('#districtLabel').textContent=districtName();const near=nearestNPC();if(near&&toastTimer<=0)setToast(`${near.name} · E/스킬 버튼으로 대화`,.8);updateWireLabel();
}

function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);elapsed+=dt;
  for(const c of checkpoints){if(!c.done){const pulse=1+Math.sin(elapsed*2.4+c.index*.37)*.075;c.group.children[0].scale.setScalar(pulse);c.group.children[2].rotation.z=elapsed*.32;}}
  for(const n of npcs){n.marker.position.y=2.55+Math.sin(elapsed*2.2+n.phase)*.12;n.marker.rotation.y=elapsed*.8;n.marker.material.color.setHex(n.questState==='active'?0x78d8ff:n.questState==='done'?0x76d69a:0xffd36b);}
  const dustAttr=dustGeo.attributes.position;for(let i=0;i<dustCount;i++){dustAttr.array[i*3+1]=dustBaseY[i]+Math.sin(elapsed*.42+dustPhase[i])*.55;dustAttr.array[i*3]+=Math.sin(elapsed*.2+dustPhase[i])*.12;}dustAttr.needsUpdate=true;
  if(started&&!paused){updatePlayer(dt);updateTitans(dt);updateCables(dt);if(elapsed-stepTimer>.2){drawMap();refreshHUD();stepTimer=elapsed;}}
  renderer.render(scene,camera);
}

// Resize and startup.
function onResize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,qualitySettings[quality].pixel));}
window.addEventListener('resize',onResize);window.addEventListener('blur',()=>{keys.clear();reelHeld=false;reelBoostToggle=false;if(locked&&started)setPaused(true);});
$('#quality').value=quality;applyQuality(quality);updateMissionHUD();refreshHUD();
$('#statPower').addEventListener('click',()=>allocateStat('power'));$('#statAgility').addEventListener('click',()=>allocateStat('agility'));$('#statControl').addEventListener('click',()=>allocateStat('control'));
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
