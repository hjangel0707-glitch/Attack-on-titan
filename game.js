import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const $=s=>document.querySelector(s), canvas=$('#game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9bbbd0);scene.fog=new THREE.Fog(0x9bbbd0,95,390);
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.08,650);const player=new THREE.Group();player.position.set(0,1.68,16);scene.add(player);player.add(camera);
const clock=new THREE.Clock(), keys=new Set(), blockers=[], hookLines=[];let yaw=0,pitch=0,locked=false,started=false,paused=false,grounded=true,velocity=new THREE.Vector3(),swingVelocity=new THREE.Vector3(),reelHeld=false,leanRoll=0;const EYE=1.68,R=.42,worldHalf=255;
const mat=(c,r=1,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
scene.add(new THREE.HemisphereLight(0xe8f4ff,0x615748,2));const sun=new THREE.DirectionalLight(0xffe9c5,2.2);sun.position.set(-90,150,75);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-150;sun.shadow.camera.right=150;sun.shadow.camera.top=150;sun.shadow.camera.bottom=-150;scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(worldHalf*2+20,worldHalf*2+20),mat(0x66735e));ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;scene.add(ground);
const roadMat=mat(0x454b50),sideMat=mat(0x9c9687),brickPalette=[0x9d7e68,0xb5a48c,0x8a8178,0xc1ad91,0x777f80,0xa58d79,0x9a9a83,0x826d62];
function addBox(name,x,y,z,w,h,d,material,solid=true){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);o.name=name;o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);if(solid)blockers.push({x,z,hw:w/2,hd:d/2,minY:y-h/2,maxY:y+h/2});return o;}
// Large 17 x 17 district grid. Streets remain navigable and buildings are collision solids.
const roads=[];for(let i=-8;i<=8;i++){const p=i*29;const a=new THREE.Mesh(new THREE.BoxGeometry(8,.08,worldHalf*2),roadMat);a.position.set(p,-.045,0);scene.add(a);const b=new THREE.Mesh(new THREE.BoxGeometry(worldHalf*2,.08,8),roadMat);b.position.set(0,-.04,p);scene.add(b);}
const rand=(a,b)=>a+Math.random()*(b-a);
for(let gx=-8;gx<8;gx++)for(let gz=-8;gz<8;gz++){
 const cx=gx*29+14.5,cz=gz*29+14.5;const count=1+Math.floor(Math.random()*2);
 for(let k=0;k<count;k++){
  const w=rand(6.5,11),d=rand(6.5,11),x=cx+rand(-8,8),z=cz+rand(-8,8),h=rand(8,28);
  const building=addBox('building',x,h/2,z,w,h,d,mat(brickPalette[Math.floor(Math.random()*brickPalette.length)]));
  // roof cap and corner details
  const roof=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.72,2.8,4),mat(0x51483f));roof.position.set(x,h+1.35,z);roof.rotation.y=Math.PI/4;roof.castShadow=true;scene.add(roof);
  if(Math.random()>.48){const chimney=addBox('chimney',x+w*.25,h+2,z-d*.2,1.1,3,1.1,mat(0x554b44),false);}
  // Window rows, light decorative facades
  const wm=mat(0x334c5b,.45);for(let row=0;row<Math.min(7,Math.floor(h/3.2));row++)for(const side of [-1,1]){const win=new THREE.Mesh(new THREE.PlaneGeometry(.8,1.1),wm);win.position.set(x+side*(w/2+.012),2+row*3,z+(side>0?-1.4:1.4));win.rotation.y=side*Math.PI/2;scene.add(win);}
 }
}
// Outer wall and four landmark towers.
const wallMat=mat(0x777b7b);addBox('north wall',0,12,-worldHalf,worldHalf*2,24,5,wallMat);addBox('south wall',0,12,worldHalf,worldHalf*2,24,5,wallMat);addBox('east wall',worldHalf,12,0,5,24,worldHalf*2,wallMat);addBox('west wall',-worldHalf,12,0,5,24,worldHalf*2,wallMat);
for(const [x,z] of [[-worldHalf+15,-worldHalf+15],[worldHalf-15,-worldHalf+15],[-worldHalf+15,worldHalf-15],[worldHalf-15,worldHalf-15]]){addBox('watch tower',x,25,z,12,50,12,mat(0x78614f));const cap=new THREE.Mesh(new THREE.ConeGeometry(10,9,4),mat(0x453b36));cap.position.set(x,54,z);cap.rotation.y=Math.PI/4;scene.add(cap);}
// Landmark plaza fountain.
const fountain= new THREE.Mesh(new THREE.CylinderGeometry(5,5,1.2,20),mat(0xaaa99e));fountain.position.set(0,.6,0);scene.add(fountain);const water=new THREE.Mesh(new THREE.CylinderGeometry(3.7,3.7,.12,20),mat(0x5a9cae,.25,.2));water.position.set(0,1.25,0);scene.add(water);
// Distant non-hostile giant silhouettes used as scouting targets.
const titans=[];
function makeTitan(x,z){
 const g=new THREE.Group();g.position.set(x,0,z);
 const skin=mat(0xb9856e,.88),skinLight=mat(0xc9977f,.9),skinShadow=mat(0x8f6255,.92),loin=mat(0x62564f,.95),eyeMat=new THREE.MeshBasicMaterial({color:0xffc36b});
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(1.02,2.45,6,12),skin);torso.position.y=4.35;torso.scale.set(1.05,1.12,.72);torso.castShadow=true;g.add(torso);
 const pelvis=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),skinShadow);pelvis.position.set(0,2.75,0);pelvis.scale.set(1.05,.68,.72);g.add(pelvis);
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(.34,.48,.65,10),skin);neck.position.y=6.05;g.add(neck);
 const headRig=new THREE.Group();headRig.position.set(0,6.65,0);g.add(headRig);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.72,16,14),skinLight);head.scale.set(.82,1.08,.82);headRig.add(head);
 const jaw=new THREE.Mesh(new THREE.SphereGeometry(.48,12,10),skin);jaw.position.set(0,-.34,-.12);jaw.scale.set(1,.55,.85);headRig.add(jaw);
 const nose=new THREE.Mesh(new THREE.ConeGeometry(.13,.34,8),skinShadow);nose.position.set(0,-.02,-.68);nose.rotation.x=-Math.PI/2;headRig.add(nose);
 const mouth=new THREE.Mesh(new THREE.BoxGeometry(.34,.045,.035),new THREE.MeshBasicMaterial({color:0x593d39}));mouth.position.set(0,-.43,-.51);headRig.add(mouth);
 for(const side of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.075,10,8),eyeMat);eye.position.set(side*.25,.1,-.63);headRig.add(eye);const brow=new THREE.Mesh(new THREE.BoxGeometry(.22,.075,.08),skinShadow);brow.position.set(side*.25,.22,-.62);brow.rotation.z=-side*.12;headRig.add(brow);}
 const armRigs=[],legRigs=[];
 for(const side of [-1,1]){
  const shoulder=new THREE.Group();shoulder.position.set(side*1.12,5.45,0);g.add(shoulder);armRigs.push({rig:shoulder,side});
  const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.38,1.05,5,10),skin);upper.position.y=-.72;upper.rotation.z=-side*.10;shoulder.add(upper);
  const elbow=new THREE.Group();elbow.position.set(0,-1.42,0);shoulder.add(elbow);
  const lower=new THREE.Mesh(new THREE.CapsuleGeometry(.31,.95,5,10),skinLight);lower.position.y=-.58;elbow.add(lower);
  const palm=new THREE.Mesh(new THREE.SphereGeometry(.28,10,8),skin);palm.position.set(0,-1.18,-.03);palm.scale.set(.8,1.15,.55);elbow.add(palm);
  for(let f=0;f<4;f++){const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.065,.28,3,6),skin);finger.position.set((f-1.5)*.12,-1.43,-.12);elbow.add(finger);}
  shoulder.userData.elbow=elbow;
  const hip=new THREE.Group();hip.position.set(side*.52,2.65,0);g.add(hip);legRigs.push({rig:hip,side});
  const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.43,1.15,5,10),skinShadow);thigh.position.y=-.78;hip.add(thigh);
  const knee=new THREE.Group();knee.position.y=-1.48;hip.add(knee);
  const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.31,1.05,5,10),skin);shin.position.y=-.68;knee.add(shin);
  const foot=new THREE.Mesh(new THREE.BoxGeometry(.55,.3,.88),skinShadow);foot.position.set(0,-1.35,-.22);knee.add(foot);
  hip.userData.knee=knee;
 }
 const belt=new THREE.Mesh(new THREE.TorusGeometry(.82,.12,8,18),loin);belt.position.y=3.15;belt.rotation.x=Math.PI/2;g.add(belt);
 const chestMark=new THREE.Mesh(new THREE.BoxGeometry(.28,.48,.055),skinShadow);chestMark.position.set(0,4.45,-.76);g.add(chestMark);
 scene.add(g);titans.push({group:g,headRig,torso,armRigs,legRigs,scouted:false,phase:Math.random()*6,hp:100,maxHp:100,stun:0,baseX:x,baseZ:z,walk:0,dead:false});
}
[[-85,-105],[102,-88],[-130,80],[145,120],[25,-190],[-205,20],[200,-170],[65,190]].forEach(p=>makeTitan(...p));
// First-person equipment: detailed twin ODM housings, reels, blades and visible forearms.
const gearGroup=new THREE.Group();camera.add(gearGroup);
const steel=mat(0x8e9aa3,.28,.82), darkSteel=mat(0x303a43,.35,.72), leather=mat(0x4a3328), brass=mat(0xb28a48,.3,.7);
for(const side of [-1,1]){
 const pod=new THREE.Mesh(new THREE.BoxGeometry(.22,.32,.48),darkSteel);pod.position.set(side*.48,-.38,-.68);gearGroup.add(pod);
 const cylinder=new THREE.Mesh(new THREE.CylinderGeometry(.105,.105,.24,12),steel);cylinder.rotation.z=Math.PI/2;cylinder.position.set(side*.48,-.37,-.66);gearGroup.add(cylinder);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.115,.025,6,16),brass);ring.rotation.y=Math.PI/2;ring.position.set(side*.48,-.37,-.51);gearGroup.add(ring);
 const grip=new THREE.Mesh(new THREE.BoxGeometry(.12,.34,.14),leather);grip.position.set(side*.34,-.63,-.48);grip.rotation.z=side*.18;gearGroup.add(grip);
 const blade=new THREE.Mesh(new THREE.BoxGeometry(.055,.045,.72),steel);blade.position.set(side*.35,-.59,-.94);blade.rotation.x=-.12;gearGroup.add(blade);
}
const armMat=mat(0xb98e75), sleeveMat=mat(0x354b43), gloveMat=mat(0x302b28), cuffMat=mat(0x9b7848);
const armsGroup=new THREE.Group();camera.add(armsGroup);const humanArmRigs=[];
for(const side of [-1,1]){
 const rig=new THREE.Group();rig.position.set(side*.37,-.46,-.43);armsGroup.add(rig);humanArmRigs.push({rig,side});
 const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.115,.38,4,8),sleeveMat);upper.position.set(side*.045,-.20,0);upper.rotation.z=side*.32;rig.add(upper);
 const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.09,10),cuffMat);cuff.position.set(side*.09,-.40,-.02);cuff.rotation.z=side*.3;rig.add(cuff);
 const forearm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.34,4,8),armMat);forearm.position.set(side*.13,-.57,-.11);forearm.rotation.z=side*.22;rig.add(forearm);
 const palm=new THREE.Mesh(new THREE.BoxGeometry(.17,.19,.12),gloveMat);palm.position.set(side*.17,-.79,-.19);rig.add(palm);
 for(let f=0;f<4;f++){const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.025,.09,2,5),armMat);finger.position.set(side*.17+(f-1.5)*.04,-.91,-.24);rig.add(finger);}
}
// Titan-form hands and transformation state. Effects are stylized and non-graphic.
const titanHands=new THREE.Group();camera.add(titanHands);const titanSkin=mat(0x9c6657), titanKnuckle=mat(0xb47b68),titanArmRigs=[];
for(const side of [-1,1]){const rig=new THREE.Group();rig.position.set(side*.58,-.36,-.48);titanHands.add(rig);titanArmRigs.push({rig,side});const forearm=new THREE.Mesh(new THREE.CapsuleGeometry(.22,.72,5,10),titanSkin);forearm.position.y=-.43;rig.add(forearm);const cuff=new THREE.Mesh(new THREE.SphereGeometry(.28,10,8),titanSkin);cuff.position.y=-.82;rig.add(cuff);const fist=new THREE.Mesh(new THREE.BoxGeometry(.42,.38,.32),titanKnuckle);fist.position.set(0,-1.04,-.12);rig.add(fist);for(let f=0;f<4;f++){const knuckle=new THREE.Mesh(new THREE.SphereGeometry(.085,8,6),titanSkin);knuckle.position.set((f-1.5)*.105,-.89,-.28);rig.add(knuckle);}}
titanHands.visible=false;
let titanForm=false,bladeEnergy=100,gasEnergy=100,skillCooldown=0,slashCooldown=0,dashTime=0,formTime=0,transformBlend=0,hudTick=0;let slashFlash=0;
const slashFx=new THREE.Group();camera.add(slashFx);const slashArc=new THREE.Mesh(new THREE.TorusGeometry(1.05,.035,6,32,Math.PI*1.25),new THREE.MeshBasicMaterial({color:0xd8f3ff,transparent:true,opacity:.95}));slashArc.position.set(0,-.12,-2.0);slashArc.rotation.z=-.55;slashFx.add(slashArc);slashFx.visible=false;
function refreshAbilityHud(){ $('#modeLabel').textContent=titanForm?'거인 모드':'인간 모드';$('#bladeLabel').textContent=`블레이드 ${Math.round(bladeEnergy)}%`;$('#gasLabel').textContent=`가스 ${Math.round(gasEnergy)}%`;$('#skillLabel').textContent=skillCooldown>0?`스킬 ${skillCooldown.toFixed(1)}초`:'스킬 준비'; }
function transform(){if(!started||paused)return;titanForm=!titanForm;formTime=0;transformBlend=titanForm?1:0;gearGroup.visible=!titanForm;armsGroup.visible=!titanForm;titanHands.visible=titanForm;if(titanForm){releaseAll();$('#status').textContent='거인화! 강력한 근접 공격 모드';}else{$('#status').textContent='인간 모드 · 입체기동 장비 사용 가능';}refreshAbilityHud();}
function doSlash(){if(!started||paused||slashCooldown>0)return;if(!titanForm&&bladeEnergy<8){$('#status').textContent='블레이드 에너지가 부족합니다.';return;}slashCooldown=titanForm?.72:.42;if(!titanForm)bladeEnergy=Math.max(0,bladeEnergy-8);slashFlash=.18;slashFx.visible=true;slashArc.scale.setScalar(titanForm?1.55:1);const origin=camera.getWorldPosition(new THREE.Vector3());raycaster.setFromCamera(new THREE.Vector2(0,0),camera);let best=null,bestD= titanForm?11:7;for(const t of titans){if(t.hp<=0)continue;const center=t.group.position.clone().add(new THREE.Vector3(0,4.1,0));const d=origin.distanceTo(center);if(d<bestD){const dir=center.clone().sub(origin).normalize();if(dir.dot(camera.getWorldDirection(new THREE.Vector3()))>.72){best=t;bestD=d;}}}if(best){best.hp=Math.max(0,best.hp-(titanForm?55:28));best.stun=.65;best.group.scale.setScalar(best.hp===0?.92:1);$('#status').textContent=best.hp===0?'거인 제압!':'정확한 베기!';const glow=new THREE.PointLight(0xffd27a,4,9);glow.position.copy(best.group.position).add(new THREE.Vector3(0,4,0));scene.add(glow);setTimeout(()=>scene.remove(glow),130);}refreshAbilityHud();}
function useSkill(){if(!started||paused||skillCooldown>0)return;skillCooldown=5;if(titanForm){doSlash();}else{if(gasEnergy<12){$('#status').textContent='가스가 부족합니다.';return;}gasEnergy-=12;dashTime=.32;const dir=new THREE.Vector3();camera.getWorldDirection(dir);dir.y=0;dir.normalize();swingVelocity.addScaledVector(dir, titanForm?22:17);$('#status').textContent='고속 부스트 발동!';}refreshAbilityHud();}

// Mission checkpoints
const checkpointPositions=[new THREE.Vector3(0,-65,0),new THREE.Vector3(105,0,105),new THREE.Vector3(-145,0,-116)];const checkpoints=[];const ringMat=new THREE.MeshBasicMaterial({color:0xffd34e,side:THREE.DoubleSide});checkpointPositions.forEach((p,i)=>{const ring=new THREE.Mesh(new THREE.TorusGeometry(4,.24,8,32),ringMat.clone());ring.position.set(p.x,2.5,p.z);ring.rotation.x=Math.PI/2;scene.add(ring);checkpoints.push({mesh:ring,done:false,index:i});});
const saveKey='freedom-city-v1-save';let progress=0;try{progress=Math.min(3,Math.max(0,Number(localStorage.getItem(saveKey)||0)));}catch{}checkpoints.slice(0,progress).forEach(c=>c.done=true);
function collides(nx,ny,nz){for(const b of blockers){if(ny-EYE>b.maxY||ny-EYE+1.75<b.minY)continue;const cx=THREE.MathUtils.clamp(nx,b.x-b.hw,b.x+b.hw),cz=THREE.MathUtils.clamp(nz,b.z-b.hd,b.z+b.hd);const dx=nx-cx,dz=nz-cz;if(dx*dx+dz*dz<R*R)return true;}return Math.abs(nx)>worldHalf-4||Math.abs(nz)>worldHalf-4;}
function move(dx,dz){const nx=player.position.x+dx,nz=player.position.z+dz;if(!collides(nx,player.position.y,player.position.z))player.position.x=nx;if(!collides(player.position.x,player.position.y,nz))player.position.z=nz;}
function look(dx,dy,s=.0022){yaw-=dx*s;pitch=THREE.MathUtils.clamp(pitch-dy*s,-1.48,1.48);player.rotation.y=yaw;camera.rotation.x=pitch;}
// ODM grapples: visible twin cables, anchor heads, rope-length constraint and vertical lift.
const raycaster=new THREE.Raycaster();let hooks=[null,null];
const cableMaterial=new THREE.MeshStandardMaterial({color:0xd9e5ee,metalness:.82,roughness:.24,emissive:0x405b70,emissiveIntensity:.65});
const cableGlowMaterial=new THREE.MeshBasicMaterial({color:0x8edcff,transparent:true,opacity:.22});
const cableVisuals=[-1,1].map(side=>{const group=new THREE.Group();scene.add(group);const glow=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,1,8),cableGlowMaterial);const core=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,1,8),cableMaterial);group.add(glow,core);const head=new THREE.Group();const orb=new THREE.Mesh(new THREE.SphereGeometry(.105,10,8),new THREE.MeshStandardMaterial({color:0xffd27a,metalness:.65,roughness:.25,emissive:0x5a3510}));head.add(orb);const barb=new THREE.Mesh(new THREE.ConeGeometry(.075,.24,8),steel);barb.position.y=-.13;head.add(barb);scene.add(head);group.visible=false;head.visible=false;return {group,glow,core,head,side};});
function clearHook(i){hooks[i]=null;updateHookLines();}
function releaseAll(){hooks=[null,null];swingVelocity.multiplyScalar(.82);reelHeld=false;updateHookLines();}
function fireHook(i){if(!started||paused||titanForm){if(titanForm)$('#status').textContent='거인 모드에서는 와이어를 사용할 수 없습니다.';return;}raycaster.setFromCamera(new THREE.Vector2(0,0),camera);const hits=raycaster.intersectObjects(scene.children.filter(o=>o.name==='building'||o.name==='watch tower'),false);const hit=hits.find(h=>h.distance<125);if(!hit){$('#status').textContent='와이어가 닿는 건물이 없습니다.';return;}const origin=new THREE.Vector3();player.getWorldPosition(origin);origin.y+=.15;hooks[i]={point:hit.point.clone(),object:hit.object,ropeLength:origin.distanceTo(hit.point)};updateHookLines();$('#status').textContent=hooks.filter(Boolean).length===2?'양쪽 와이어 연결 · 상승하려면 Space':'한쪽 와이어 연결 · 연결된 쪽으로 기울어집니다.';}
function updateHookLines(){cableVisuals.forEach((v,i)=>{const h=hooks[i];v.group.visible=!!h;v.head.visible=!!h;});}
function updateLines(){const camRight=new THREE.Vector3(1,0,0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));for(let i=0;i<2;i++){const h=hooks[i],v=cableVisuals[i];if(!h){v.group.visible=false;v.head.visible=false;continue;}const start=gearGroup.localToWorld(new THREE.Vector3(v.side*.48,-.37,-.42));const end=h.point;const delta=end.clone().sub(start),length=delta.length();if(length<.05)continue;const mid=start.clone().add(end).multiplyScalar(.5),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());v.group.position.copy(mid);v.group.quaternion.copy(q);v.glow.scale.set(1,length,1);v.core.scale.set(1,length,1);v.head.position.copy(end);v.head.quaternion.copy(q);v.group.visible=true;v.head.visible=true;}}
function updateHUD(){const done=checkpoints.filter(c=>c.done).length;$('#progressBar').style.width=`${done/3*100}%`;$('#missionText').textContent=done<3?`정찰 지점 ${done}/3곳 방문 · 다음 목표를 찾아가세요.`:'정찰 완료 · 도시 탐험을 계속하세요.';$('#missionTitle').textContent=done<3?'도시 정찰 임무':'임무 완료';$('#stats').textContent=`구역: ${districtName()}　|　와이어: ${hooks.some(Boolean)?'연결됨':'대기'}`;}
function districtName(){const x=player.position.x,z=player.position.z;if(Math.abs(x)<35&&Math.abs(z)<35)return '중앙 광장';if(z< -100)return '북부 지구';if(z>100)return '남부 지구';if(x< -100)return '서부 지구';if(x>100)return '동부 지구';return '상업 지구';}
function setPaused(v){paused=v;$('#pauseScreen').classList.toggle('hidden',!v);if(v&&document.pointerLockElement)document.exitPointerLock();}
$('#startButton').onclick=()=>{started=true;$('#startScreen').classList.add('hidden');if(matchMedia('(pointer:fine)').matches)canvas.requestPointerLock?.();};$('#resumeButton').onclick=()=>{setPaused(false);if(matchMedia('(pointer:fine)').matches)canvas.requestPointerLock?.();};$('#pauseTop').onclick=()=>setPaused(!paused);$('#restartMission').onclick=()=>{progress=0;checkpoints.forEach(c=>c.done=false);try{localStorage.setItem(saveKey,'0')}catch{}updateHUD();setPaused(false);};$('#resetSave').onclick=()=>{progress=0;checkpoints.forEach(c=>c.done=false);try{localStorage.removeItem(saveKey)}catch{}updateHUD();setPaused(false);};
document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement===canvas);canvas.addEventListener('click',()=>{if(started&&!paused&&matchMedia('(pointer:fine)').matches&&!locked)canvas.requestPointerLock?.();});document.addEventListener('mousemove',e=>{if(locked&&started&&!paused)look(e.movementX,e.movementY);});document.addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='Space'&&started&&!paused){if(hooks.some(Boolean)){reelHeld=true;}else if(grounded){velocity.y=7.2;grounded=false;}}if(e.code==='Escape'&&started)setPaused(!paused);if(e.code==='KeyQ')releaseAll();if(e.code==='KeyF')doSlash();if(e.code==='KeyT')transform();if(e.code==='ShiftLeft'||e.code==='ShiftRight')useSkill();if(e.code==='KeyE')useSkill();});document.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space')reelHeld=false;});canvas.addEventListener('mousedown',e=>{if(e.button===0)fireHook(0);if(e.button===2)fireHook(1);});canvas.addEventListener('contextmenu',e=>e.preventDefault());
// Mobile controls
const base=$('#stickBase'),knob=$('#stickKnob');let stick={x:0,y:0,id:null},lookId=null,lastLook={x:0,y:0};base.addEventListener('pointerdown',e=>{stick.id=e.pointerId;base.setPointerCapture(e.pointerId);updateStick(e);});base.addEventListener('pointermove',e=>{if(stick.id===e.pointerId)updateStick(e);});function updateStick(e){const r=base.getBoundingClientRect();let dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,l=Math.hypot(dx,dy),max=43;if(l>max){dx=dx/l*max;dy=dy/l*max;}stick.x=dx/max;stick.y=dy/max;knob.style.transform=`translate(${dx}px,${dy}px)`;}function resetStick(e){if(stick.id===e.pointerId){stick={x:0,y:0,id:null};knob.style.transform='translate(0,0)';}}base.addEventListener('pointerup',resetStick);base.addEventListener('pointercancel',resetStick);
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!started||paused||e.clientX<innerWidth*.38)return;lookId=e.pointerId;lastLook={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(lookId===e.pointerId){look(e.clientX-lastLook.x,e.clientY-lastLook.y,.004);lastLook={x:e.clientX,y:e.clientY};}});function stopLook(e){if(lookId===e.pointerId)lookId=null;}canvas.addEventListener('pointerup',stopLook);canvas.addEventListener('pointercancel',stopLook);
$('#jumpButton').onpointerdown=e=>{e.preventDefault();if(hooks.some(Boolean)){reelHeld=true;}else if(grounded){velocity.y=7.2;grounded=false;}};$('#jumpButton').onpointerup=$('#jumpButton').onpointercancel=()=>{reelHeld=false;};$('#leftHook').onpointerdown=e=>{e.preventDefault();fireHook(0)};$('#rightHook').onpointerdown=e=>{e.preventDefault();fireHook(1)};$('#releaseHook').onpointerdown=e=>{e.preventDefault();releaseAll()};$('#slashButton').onpointerdown=e=>{e.preventDefault();doSlash()};$('#transformButton').onpointerdown=e=>{e.preventDefault();transform()};$('#skillButton').onpointerdown=e=>{e.preventDefault();useSkill()};
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.035);if(started&&!paused){const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-stick.y;const strafe=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+stick.x;const input=new THREE.Vector2(strafe,forward);if(input.length()>1)input.normalize();const speed=(titanForm?10.5:7.2)*(dashTime>0?1.8:1),sn=Math.sin(yaw),cs=Math.cos(yaw);let dx=(input.x*cs-input.y*sn)*speed*dt,dz=(-input.x*sn-input.y*cs)*speed*dt;
  // Rope tension pulls in 3D, including upward when the anchor is above the player.
  const playerAnchor=new THREE.Vector3(player.position.x,player.position.y+.05,player.position.z);
  if(hooks.some(Boolean)&&!titanForm){for(const h of hooks){if(!h)continue;if(reelHeld)h.ropeLength=Math.max(2.8,h.ropeLength-17*dt);const fromAnchor=playerAnchor.clone().sub(h.point),dist=fromAnchor.length();if(dist>h.ropeLength){const outward=fromAnchor.normalize();const excess=dist-h.ropeLength;swingVelocity.addScaledVector(outward,-Math.min(42,excess*15)*dt);const radial=swingVelocity.dot(outward);if(radial>0)swingVelocity.addScaledVector(outward,-radial);if(excess>.02){player.position.addScaledVector(outward,-Math.min(excess,1.2));playerAnchor.copy(player.position).add(new THREE.Vector3(0,.05,0));}}if(dist>145){releaseAll();break;}}}
  swingVelocity.multiplyScalar(hooks.some(Boolean)?.996:.985);dx+=swingVelocity.x*dt;dz+=swingVelocity.z*dt;move(dx,dz);velocity.y-=19*dt;let nextY=player.position.y+(velocity.y+swingVelocity.y)*dt;if(nextY<=EYE){nextY=EYE;velocity.y=0;grounded=true;swingVelocity.y=Math.max(0,swingVelocity.y)*.25;}else grounded=false;player.position.y=nextY;
  // Lean toward the active cable side; two cables balance the body naturally.
  const activeCount=hooks.filter(Boolean).length;const desiredLean=activeCount===1?(hooks[0]?-0.22:0.22):0;leanRoll=THREE.MathUtils.damp(leanRoll,desiredLean,5.5,dt);camera.rotation.z=leanRoll;gearGroup.rotation.z=leanRoll*.55;armsGroup.rotation.z=leanRoll*.3;
  for(const c of checkpoints)if(!c.done&&player.position.distanceTo(new THREE.Vector3(c.mesh.position.x,player.position.y,c.mesh.position.z))<7){c.done=true;try{localStorage.setItem(saveKey,String(checkpoints.filter(q=>q.done).length))}catch{}if(checkpoints.every(q=>q.done)){$('#completeToast').classList.remove('hidden');setTimeout(()=>$('#completeToast').classList.add('hidden'),2800);}updateHUD();}
  titans.forEach(t=>{
   const toPlayer=player.position.clone().sub(t.group.position);toPlayer.y=0;const dist=toPlayer.length();
   if(t.hp>0&&!t.dead&&dist<48&&t.stun<=0&&dist>7){const dir=toPlayer.normalize();t.group.position.addScaledVector(dir,dt*1.35);t.group.rotation.y=Math.atan2(dir.x,dir.z)+Math.PI;t.walk+=dt*2.8;}
   else {t.walk+=dt*.45;t.group.rotation.y+=(Math.sin(clock.elapsedTime*.35+t.phase)*.08-t.group.rotation.y)*Math.min(1,dt*1.5);}
   const stride=Math.sin(t.walk)*.48*(t.hp>0?1:.12),counter=Math.sin(t.walk+Math.PI)*.48;
   t.legRigs.forEach(({rig,side})=>{rig.rotation.x=stride*side;rig.userData.knee.rotation.x=Math.max(0,-stride*side)*.72;});
   t.armRigs.forEach(({rig,side})=>{rig.rotation.x=counter*side*.62+(t.stun>0?-.45:0);rig.rotation.z=side*(.08+Math.max(0,Math.sin(t.walk+side))*.08);rig.userData.elbow.rotation.x=-.18+Math.max(0,stride*side)*.35;});
   t.torso.rotation.z=Math.sin(t.walk*2)*.025;t.headRig.rotation.x=Math.sin(clock.elapsedTime*1.1+t.phase)*.035;
   if(t.stun>0){t.stun-=dt;t.group.rotation.z=Math.sin(clock.elapsedTime*18)*.025;}else t.group.rotation.z+=(0-t.group.rotation.z)*Math.min(1,dt*5);
   if(t.hp<=0&&!t.dead){t.dead=true;t.group.userData.fall=0;}
   if(t.dead){t.group.userData.fall=Math.min(1,(t.group.userData.fall||0)+dt*.7);t.group.rotation.x=-t.group.userData.fall*.95;t.group.position.y=-t.group.userData.fall*.55;}
  });
  if(skillCooldown>0)skillCooldown=Math.max(0,skillCooldown-dt);if(slashCooldown>0)slashCooldown=Math.max(0,slashCooldown-dt);if(dashTime>0)dashTime=Math.max(0,dashTime-dt);if(slashFlash>0){slashFlash-=dt;if(slashFlash<=0)slashFx.visible=false;}if(!hooks.some(Boolean)&&gasEnergy<100)gasEnergy=Math.min(100,gasEnergy+dt*2.4);if(!titanForm&&bladeEnergy<100&&slashCooldown<=0)bladeEnergy=Math.min(100,bladeEnergy+dt*.9);const moving=input.lengthSq()>.02,stepPhase=clock.elapsedTime*10;armsGroup.position.y=-.015+(moving?Math.sin(stepPhase)*.018:Math.sin(clock.elapsedTime*1.5)*.006);armsGroup.rotation.x=moving?Math.sin(stepPhase)*.025:0;humanArmRigs.forEach(({rig,side})=>{rig.rotation.x=moving?Math.sin(stepPhase+side*Math.PI)*.09:Math.sin(clock.elapsedTime*1.3+side)*.012;rig.rotation.z=side*.025;});titanArmRigs.forEach(({rig,side})=>{rig.rotation.x=Math.sin(clock.elapsedTime*2.2+side)*.035;rig.rotation.z=side*.04;});camera.position.y=titanForm?2.25:0;hudTick+=dt;if(hudTick>.18){refreshAbilityHud();hudTick=0;}checkpoints.forEach(c=>{c.mesh.rotation.z+=dt*.5;c.mesh.position.y=2.5+Math.sin(clock.elapsedTime*2+c.index)*.25;});updateLines();$('#status').textContent=`${player.position.x.toFixed(0)}, ${player.position.z.toFixed(0)} · ${locked?'마우스 시점 활성':'화면 클릭 후 마우스 시점'} · Q 와이어 해제`;
 }renderer.render(scene,camera);}
updateHUD();refreshAbilityHud();animate();window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));});
