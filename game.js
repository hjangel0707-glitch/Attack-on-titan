import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91b8d0);
scene.fog = new THREE.Fog(0x91b8d0, 38, 125);
const camera = new THREE.PerspectiveCamera(76, innerWidth/innerHeight, .08, 180);
const player = new THREE.Group();
player.position.set(0, 1.65, 8);
scene.add(player);
player.add(camera);
let yaw = 0, pitch = 0, locked = false, started = false;
const keys = new Set();
const blockers = [];
const clock = new THREE.Clock();
const velocity = new THREE.Vector3();
let grounded = true;
const radius = .38, eyeHeight = 1.65;

scene.add(new THREE.HemisphereLight(0xe5f3ff, 0x5c554a, 2.0));
const sun = new THREE.DirectionalLight(0xffedcf, 2.2); sun.position.set(-25,45,20); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-55;sun.shadow.camera.right=55;sun.shadow.camera.top=55;sun.shadow.camera.bottom=-55;scene.add(sun);
const mat = (color, roughness=1)=>new THREE.MeshStandardMaterial({color,roughness});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(180,180),mat(0x68765f));ground.rotation.x=-Math.PI/2;ground.position.y=-.08;ground.receiveShadow=true;scene.add(ground);
// Roads and plaza markings
const roadMat=mat(0x444b50), stoneMat=mat(0x9b9789);
function box(name,x,y,z,w,h,d,material,solid=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.name=name;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);if(solid)blockers.push({x,z,hw:w/2,hd:d/2,minY:y-h/2,maxY:y+h/2});return m;}
box('main road',0,-.035,0,12,.06,100,roadMat,false);box('cross road',0,-.03,0,100,.06,10,roadMat,false);
// City blocks with alleys; all buildings are solid collision volumes.
const palette=[0x9a7862,0xb0a18a,0x887d70,0xc0ad91,0x777d7c,0xa28b78];
for(let ix=-4;ix<=4;ix++) for(let iz=-4;iz<=4;iz++){
 if(Math.abs(ix)<=1||Math.abs(iz)<=1)continue;
 const x=ix*12+(Math.random()-.5)*1.0,z=iz*12+(Math.random()-.5)*1.0;
 const w=7.2+Math.random()*2.2,d=7.2+Math.random()*2.2,h=5.5+Math.random()*8;
 const b=box('building',x,h/2,z,w,h,d,mat(palette[Math.floor(Math.random()*palette.length)]));
 // Simple roof cap and visible dark windows; decorative pieces do not add separate collision.
 const roof=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.72,2.2,4),mat(0x51483f));roof.position.set(x,h+1,z);roof.rotation.y=Math.PI/4;roof.castShadow=true;scene.add(roof);
 const winMat=new THREE.MeshStandardMaterial({color:0x344b59,roughness:.35});
 for(let row=0;row<Math.floor(h/2.5);row++) for(let side=-1;side<=1;side+=2){
  const win=new THREE.Mesh(new THREE.PlaneGeometry(.75,1),winMat);win.position.set(x+side*(w/2+.006),1.5+row*2.3,z+(side===1?-.7:.7));win.rotation.y=side*Math.PI/2;scene.add(win);
 }
}
// Low walls and perimeter to make collision easy to notice.
box('boundary north',0,2,-58,120,4,2,mat(0x59616a));box('boundary south',0,2,58,120,4,2,mat(0x59616a));box('boundary east',58,2,0,2,4,120,mat(0x59616a));box('boundary west',-58,2,0,2,4,120,mat(0x59616a));
// A distant, non-combat landmark silhouette.
const tower=box('watch tower',0,9,-32,5,18,5,mat(0x74614f));
const roof=new THREE.Mesh(new THREE.ConeGeometry(4.5,4,4),mat(0x463c36));roof.position.set(0,20,-32);roof.rotation.y=Math.PI/4;scene.add(roof);

function collides(nx,nz){
 for(const b of blockers){
  if(player.position.y-eyeHeight > b.maxY || player.position.y < b.minY)continue;
  const cx=Math.max(b.x-b.hw,Math.min(nx,b.x+b.hw));
  const cz=Math.max(b.z-b.hd,Math.min(nz,b.z+b.hd));
  const dx=nx-cx,dz=nz-cz;
  if(dx*dx+dz*dz<radius*radius)return true;
 }
 return false;
}
function moveWithCollision(dx,dz){
 const nx=player.position.x+dx,nz=player.position.z+dz;
 // Axis-separated resolution lets the player slide along walls instead of sticking.
 if(!collides(nx,player.position.z))player.position.x=nx;
 if(!collides(player.position.x,nz))player.position.z=nz;
}
function setLook(dx,dy,sensitivity=.0022){yaw-=dx*sensitivity;pitch-=dy*sensitivity;pitch=Math.max(-1.48,Math.min(1.48,pitch));player.rotation.y=yaw;camera.rotation.x=pitch;}

const startScreen=document.querySelector('#startScreen');
document.querySelector('#startButton').addEventListener('click',()=>{started=true;startScreen.style.display='none';if(matchMedia('(pointer:fine)').matches)canvas.requestPointerLock?.();});
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;});
canvas.addEventListener('click',()=>{if(started&&matchMedia('(pointer:fine)').matches&&!locked)canvas.requestPointerLock?.();});
document.addEventListener('mousemove',e=>{if(locked)setLook(e.movementX,e.movementY);});
document.addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='Space'&&grounded&&started){velocity.y=6.2;grounded=false;}});
document.addEventListener('keyup',e=>keys.delete(e.code));

// Mobile virtual joystick + right-side drag look.
const base=document.querySelector('#stickBase'),knob=document.querySelector('#stickKnob');
let stick={x:0,y:0,id:null},lookPointer=null,lastLook={x:0,y:0};
base.addEventListener('pointerdown',e=>{stick.id=e.pointerId;base.setPointerCapture(e.pointerId);updateStick(e);});
base.addEventListener('pointermove',e=>{if(stick.id===e.pointerId)updateStick(e);});
function updateStick(e){const r=base.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const max=43,len=Math.hypot(dx,dy);if(len>max){dx=dx/len*max;dy=dy/len*max;}stick.x=dx/max;stick.y=dy/max;knob.style.transform=`translate(${dx}px,${dy}px)`;}
function resetStick(e){if(stick.id===e.pointerId){stick={x:0,y:0,id:null};knob.style.transform='translate(0,0)';}}
base.addEventListener('pointerup',resetStick);base.addEventListener('pointercancel',resetStick);
canvas.addEventListener('pointerdown',e=>{if(!started||e.pointerType==='mouse')return;if(e.clientX>innerWidth*.38){lookPointer=e.pointerId;lastLook={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}});
canvas.addEventListener('pointermove',e=>{if(lookPointer===e.pointerId){setLook(e.clientX-lastLook.x,e.clientY-lastLook.y,.004);lastLook={x:e.clientX,y:e.clientY};}});
function stopLook(e){if(lookPointer===e.pointerId)lookPointer=null;}canvas.addEventListener('pointerup',stopLook);canvas.addEventListener('pointercancel',stopLook);
document.querySelector('#jumpButton').addEventListener('pointerdown',e=>{e.preventDefault();if(grounded){velocity.y=6.2;grounded=false;}});

function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);
 if(started){
  const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-stick.y;
  const strafe=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+stick.x;
  const input=new THREE.Vector2(strafe,forward);if(input.length()>1)input.normalize();
  const speed=6.0, sin=Math.sin(yaw),cos=Math.cos(yaw);
  const dx=(input.x*cos-input.y*sin)*speed*dt,dz=(-input.x*sin-input.y*cos)*speed*dt;
  moveWithCollision(dx,dz);
  velocity.y-=17*dt;player.position.y+=velocity.y*dt;
  if(player.position.y<=eyeHeight){player.position.y=eyeHeight;velocity.y=0;grounded=true;}
  document.querySelector('#status').textContent=`위치 ${player.position.x.toFixed(1)}, ${player.position.z.toFixed(1)} · ${locked?'마우스 고정됨':'마우스 클릭으로 시점 조작'}`;
 }
 renderer.render(scene,camera);
}
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));});
animate();
