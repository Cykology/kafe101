import './style.css';
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const root = document.getElementById('game-root');
const overlay = document.getElementById('overlay');
const startButton = document.getElementById('start-button');
const loading = document.getElementById('loading');
const toast = document.getElementById('toast');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x241b15);
scene.fog = new THREE.Fog(0x241b15, 13, 29);

const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 70);
camera.position.set(0, 1.68, 5.25);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
root.insertBefore(renderer.domElement, root.firstChild);

const controls = new PointerLockControls(camera, document.body);
const clock = new THREE.Clock();
const colliders = [];
const idleCharacters = [];
const keys = { forward: false, backward: false, left: false, right: false, run: false };
let toastTimer = 0;
let started = false;

const mat = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const materials = {
  plaster: mat(0xbca88d), cream: mat(0xe0d0b7), darkWood: mat(0x3a2417), wood: mat(0x70482d),
  tabletop: mat(0x56331f, 0.42), chair: mat(0x5a3824), fabric: mat(0x6b3025), tile: mat(0x62584c),
  metal: mat(0x343638, 0.34, 0.72), brass: mat(0x9b713b, 0.35, 0.7), glass: new THREE.MeshStandardMaterial({ color: 0x9ab0b7, roughness: 0.22, metalness: 0.08, transparent: true, opacity: 0.42 }),
  black: mat(0x17191a, 0.42, 0.25), white: mat(0xe8dfd0), green: mat(0x314c39),
};

function addBox(name, x, y, z, sx, sy, sz, material, options = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = options.castShadow !== false;
  mesh.receiveShadow = options.receiveShadow !== false;
  scene.add(mesh);
  if (options.collider) colliders.push({ minX: x - sx / 2, maxX: x + sx / 2, minZ: z - sz / 2, maxZ: z + sz / 2, pad: options.pad ?? 0.28 });
  return mesh;
}

function addCylinder(name, x, y, z, radiusTop, radiusBottom, height, material, radial = 16) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radial), material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function addSphere(x, y, z, radius, material, scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 12), material);
  mesh.position.set(x, y, z);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}

function addTextSign(text, x, y, z, rotationY = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2a1b12'; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#bd9258'; ctx.lineWidth = 7; ctx.strokeRect(10, 10, 492, 108);
  ctx.fillStyle = '#f1d7ad'; ctx.font = 'bold 58px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 68);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.62), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }));
  sign.position.set(x, y, z); sign.rotation.y = rotationY; scene.add(sign);
  return sign;
}

// Lighting: warm ceiling lights with a soft ambient base.
scene.add(new THREE.HemisphereLight(0xffdfb5, 0x3a2a1c, 1.15));
const ambient = new THREE.AmbientLight(0xffd5a8, 0.24); scene.add(ambient);
const mainLight = new THREE.DirectionalLight(0xffd7a8, 1.25);
mainLight.position.set(-4, 8, 5); mainLight.castShadow = true;
mainLight.shadow.mapSize.set(1024, 1024); mainLight.shadow.camera.left = -10; mainLight.shadow.camera.right = 10; mainLight.shadow.camera.top = 10; mainLight.shadow.camera.bottom = -10;
scene.add(mainLight);

function pendant(x, z, intensity = 28) {
  addCylinder('Pendant stem', x, 4.65, z, 0.025, 0.025, 0.45, materials.black, 8);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.38, 0.24, 24, 1, true), mat(0x33251a, 0.45, 0.3));
  shade.position.set(x, 4.38, z); scene.add(shade);
  addSphere(x, 4.22, z, 0.11, new THREE.MeshStandardMaterial({ color: 0xffd59a, emissive: 0xffa83c, emissiveIntensity: 1.8 }));
  const light = new THREE.PointLight(0xffc984, intensity, 9, 2);
  light.position.set(x, 4.15, z); light.castShadow = false; scene.add(light);
}

// Room shell: 16 x 13 metres, entrance opening at the front.
addBox('Floor', 0, -0.16, 0, 16, 0.32, 13, materials.tile, { castShadow: false });
// Subtle floor tile seams.
const seamMat = new THREE.MeshStandardMaterial({ color: 0x51483e, roughness: 0.95, transparent: true, opacity: 0.48 });
for (let x = -7.5; x <= 7.5; x += 1.5) addBox('Floor grout', x, 0.006, 0, 0.018, 0.008, 13, seamMat, { castShadow: false });
for (let z = -6; z <= 6; z += 1.5) addBox('Floor grout', 0, 0.006, z, 16, 0.008, 0.018, seamMat, { castShadow: false });

// Outer walls.
addBox('Back wall', 0, 2.55, -6.45, 16, 5.1, 0.25, materials.plaster, { collider: true, pad: 0.2 });
addBox('Left wall', -7.95, 2.55, 0, 0.25, 5.1, 13, materials.plaster, { collider: true, pad: 0.2 });
addBox('Right wall', 7.95, 2.55, 0, 0.25, 5.1, 13, materials.plaster, { collider: true, pad: 0.2 });
// Front wall segments leave a 2.1 m entrance gap.
addBox('Front wall left', -5.05, 2.55, 6.45, 5.9, 5.1, 0.25, materials.plaster, { collider: true, pad: 0.2 });
addBox('Front wall right', 5.05, 2.55, 6.45, 5.9, 5.1, 0.25, materials.plaster, { collider: true, pad: 0.2 });
addBox('Front lintel', 0, 4.85, 6.45, 4.2, 0.5, 0.25, materials.plaster);
// Ceiling and wooden beams.
addBox('Ceiling', 0, 5.18, 0, 16, 0.22, 13, mat(0x3b3025), { castShadow: false });
for (const z of [-5.7, -2.0, 1.7, 5.2]) addBox('Ceiling beam', 0, 5.02, z, 16, 0.18, 0.22, materials.darkWood);
// Timber skirting around the room.
addBox('Back skirting', 0, 0.18, -6.27, 15.8, 0.35, 0.1, materials.darkWood);
addBox('Left skirting', -7.77, 0.18, 0, 0.1, 0.35, 12.8, materials.darkWood);
addBox('Right skirting', 7.77, 0.18, 0, 0.1, 0.35, 12.8, materials.darkWood);

// Front entrance door frame and door kept open.
addBox('Door frame left', -1.12, 1.6, 6.28, 0.13, 3.2, 0.25, materials.darkWood);
addBox('Door frame right', 1.12, 1.6, 6.28, 0.13, 3.2, 0.25, materials.darkWood);
addBox('Door threshold', 0, 0.07, 6.22, 2.25, 0.12, 0.42, materials.wood);

// Right wall window panels and wood frames.
for (const z of [-3.5, -0.2, 3.1]) {
  addBox('Window glass', 7.79, 2.75, z, 0.025, 1.75, 2.25, materials.glass, { castShadow: false });
  addBox('Window upper frame', 7.72, 3.67, z, 0.12, 0.12, 2.42, materials.darkWood);
  addBox('Window lower frame', 7.72, 1.83, z, 0.12, 0.12, 2.42, materials.darkWood);
  addBox('Window divider', 7.72, 2.75, z, 0.12, 1.95, 0.1, materials.darkWood);
}

// Back wall sign and decorative shelves.
addTextSign('KAHVEHANE', 0, 3.9, -6.29);
addBox('Wall shelf 1', -4.9, 2.65, -6.22, 2.7, 0.13, 0.42, materials.darkWood);
addBox('Wall shelf 2', -4.9, 3.55, -6.22, 2.7, 0.13, 0.42, materials.darkWood);
for (let i = 0; i < 5; i++) {
  const x = -5.9 + i * 0.5;
  addCylinder('Shelf jar', x, 2.98, -6.0, 0.14, 0.15, 0.48, i % 2 ? materials.green : materials.brass, 12);
  addCylinder('Upper shelf cup', x, 3.83, -6.0, 0.12, 0.16, 0.27, materials.white, 12);
}

// Main 101 table: four seats around a rectangular wooden table.
const table = new THREE.Group(); table.name = '101 Okey Table'; scene.add(table);
const top = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.16, 1.85), materials.tabletop);
top.position.set(0, 0.83, 0); top.castShadow = true; top.receiveShadow = true; table.add(top);
const inset = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.025, 1.62), mat(0x6c4930, 0.52));
inset.position.set(0, 0.925, 0); table.add(inset);
for (const x of [-1.2, 1.2]) for (const z of [-0.7, 0.7]) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.78, 0.13), materials.darkWood);
  leg.position.set(x, 0.39, z); leg.castShadow = true; table.add(leg);
}
// Four wooden chairs, each with a seat, back and legs.
function chair(x, z, rotationY = 0, seatColor = materials.fabric) {
  const group = new THREE.Group(); group.position.set(x, 0, z); group.rotation.y = rotationY; scene.add(group);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.82), seatColor); seat.position.y = 0.52; seat.castShadow = true; group.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.95, 0.13), materials.chair); back.position.set(0, 1.02, -0.36); back.castShadow = true; group.add(back);
  for (const lx of [-0.34, 0.34]) for (const lz of [-0.29, 0.29]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.5, 0.09), materials.darkWood); leg.position.set(lx, 0.25, lz); leg.castShadow = true; group.add(leg);
  }
  colliders.push({ minX: x - 0.58, maxX: x + 0.58, minZ: z - 0.58, maxZ: z + 0.58, pad: 0.22 });
  return group;
}
chair(0, 1.55, Math.PI);
chair(0, -1.55, 0);
chair(2.12, 0, -Math.PI / 2);
chair(-2.12, 0, Math.PI / 2);
colliders.push({ minX: -1.48, maxX: 1.48, minZ: -0.98, maxZ: 0.98, pad: 0.15 });

// Main table details: a small tile tray and a few placeholder Okey tiles for atmosphere.
addBox('Tile tray', 0, 0.99, -0.02, 1.35, 0.07, 0.36, materials.darkWood);
const tileColors = [0xc84c3d, 0xe1d5bd, 0x3c765d, 0xd5b04e];
for (let i = 0; i < 8; i++) {
  const tileMesh = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.105, 0.16), mat(tileColors[i % 4], 0.45));
  tileMesh.position.set(-0.53 + i * 0.15, 1.08, -0.02); tileMesh.rotation.y = (i % 2) * 0.05; tileMesh.castShadow = true; scene.add(tileMesh);
}

// Peripheral tables and chairs.
function smallCafeTable(x, z) {
  addCylinder('Cafe table top', x, 0.78, z, 0.65, 0.65, 0.12, materials.wood, 32);
  addCylinder('Cafe table stem', x, 0.4, z, 0.11, 0.14, 0.68, materials.darkWood, 16);
  addCylinder('Cafe table base', x, 0.08, z, 0.43, 0.43, 0.12, materials.black, 24);
  colliders.push({ minX: x - 0.73, maxX: x + 0.73, minZ: z - 0.73, maxZ: z + 0.73, pad: 0.08 });
  chair(x + 1.05, z, -Math.PI / 2, materials.green);
  chair(x - 1.05, z, Math.PI / 2, materials.green);
}
smallCafeTable(-4.7, 1.0);
smallCafeTable(4.5, 1.3);

// Tea counter at the rear right.
addBox('Tea counter body', 5.25, 0.66, -4.7, 3.45, 1.32, 1.05, materials.darkWood, { collider: true, pad: 0.22 });
addBox('Tea counter top', 5.25, 1.36, -4.7, 3.62, 0.12, 1.18, materials.tabletop);
for (let i = 0; i < 3; i++) {
  addBox('Counter cabinet', 4.25 + i * 1.0, 0.65, -4.15, 0.82, 0.92, 0.06, materials.wood);
  addBox('Cabinet handle', 4.25 + i * 1.0, 0.69, -4.1, 0.16, 0.035, 0.035, materials.brass);
}
// Cups on counter.
for (let i = 0; i < 4; i++) {
  const cx = 4.15 + i * 0.63;
  addCylinder('Tea glass', cx, 1.57, -4.65, 0.095, 0.075, 0.23, new THREE.MeshStandardMaterial({ color: 0xe8d6b9, transparent: true, opacity: 0.48, roughness: 0.18 }));
  addCylinder('Tea liquid', cx, 1.53, -4.65, 0.075, 0.065, 0.13, new THREE.MeshStandardMaterial({ color: 0x9b4d20, roughness: 0.25 }));
}

// Traditional stove near the left wall.
addBox('Stove body', -5.65, 0.74, -2.25, 1.35, 1.45, 1.35, materials.black, { collider: true, pad: 0.2 });
addBox('Stove door surround', -5.65, 0.56, -1.55, 0.72, 0.72, 0.09, materials.metal);
addBox('Stove glass', -5.65, 0.56, -1.49, 0.53, 0.5, 0.035, new THREE.MeshStandardMaterial({ color: 0x30160c, emissive: 0xb74612, emissiveIntensity: 0.45, roughness: 0.4 }));
addBox('Stove fire glow', -5.65, 0.55, -1.45, 0.27, 0.22, 0.025, new THREE.MeshStandardMaterial({ color: 0xff8427, emissive: 0xff4b00, emissiveIntensity: 2.1 }));
addCylinder('Stove chimney', -5.65, 2.45, -2.55, 0.16, 0.19, 2.0, materials.metal, 16);
addCylinder('Chimney collar', -5.65, 3.3, -2.55, 0.22, 0.22, 0.12, materials.black, 16);
// Kettle on top.
addSphere(-5.45, 1.62, -2.2, 0.25, materials.metal, [1.2, 0.85, 1]);
addCylinder('Kettle neck', -5.45, 1.9, -2.2, 0.09, 0.11, 0.16, materials.metal, 14);
const kettleHandle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 20, Math.PI), materials.metal);
kettleHandle.position.set(-5.45, 1.82, -2.2); kettleHandle.rotation.z = Math.PI; scene.add(kettleHandle);
const stoveLight = new THREE.PointLight(0xff7228, 3.4, 4.2, 2); stoveLight.position.set(-5.65, 0.65, -1.4); scene.add(stoveLight);

// Wall art, clock, and small decoration.
addBox('Picture frame', 5.95, 3.45, -6.28, 1.15, 1.25, 0.09, materials.darkWood);
addBox('Picture canvas', 5.95, 3.45, -6.22, 0.98, 1.08, 0.025, mat(0x8a6744));
addCylinder('Wall clock rim', -2.45, 3.55, -6.23, 0.47, 0.47, 0.12, materials.darkWood, 32);
addCylinder('Wall clock face', -2.45, 3.55, -6.15, 0.39, 0.39, 0.035, materials.white, 32);
addBox('Clock hand vertical', -2.45, 3.67, -6.11, 0.025, 0.22, 0.018, materials.black);
addBox('Clock hand horizontal', -2.34, 3.55, -6.11, 0.22, 0.025, 0.018, materials.black);

// Warm pendant lamps.
pendant(-3.2, -2.1, 25);
pendant(0.0, -0.9, 30);
pendant(3.5, 0.0, 25);
pendant(4.8, -4.0, 18);

// Entry mat and a little exterior glimpse beyond the entrance.
addBox('Entry mat', 0, 0.015, 5.5, 1.85, 0.025, 1.0, mat(0x513326));
addBox('Exterior ground', 0, -0.25, 8.0, 6.5, 0.2, 4.0, mat(0x393c31), { castShadow: false });

// Four supplied character models. This is a local visual preview; multiplayer
// seat ownership and unique assignment will be connected in the multiplayer stage.
const characterRoster = [
  { id: 'bear', name: 'Ayı', file: '/characters/bear.glb', targetHeight: 1.70, position: [-3.35, 0, -1.75], rotation: -Math.PI / 2 },
  { id: 'dwarf', name: 'Cüce', file: '/characters/dwarf.glb', targetHeight: 0.95, position: [3.35, 0, -1.75], rotation: Math.PI / 2 },
  { id: 'hulk', name: 'Hulk', file: '/characters/hulk.glb', targetHeight: 1.85, position: [-3.35, 0, 2.8], rotation: -Math.PI / 2 },
  { id: 'panda', name: 'Panda', file: '/characters/panda.glb', targetHeight: 1.25, position: [3.35, 0, 2.8], rotation: Math.PI / 2 },
];

function shuffledCharacters(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Procedural starter rig for the supplied single-mesh GLB characters.
// The head region receives a dedicated bone so it can look toward the player.
function createStarterRig(model) {
  let sourceMesh = null;
  model.traverse((child) => { if (!sourceMesh && child.isMesh) sourceMesh = child; });
  if (!sourceMesh || sourceMesh.isSkinnedMesh) return null;

  const geometry = sourceMesh.geometry.clone();
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  const height = Math.max(bounds.max.y - bounds.min.y, 0.001);
  const headPivotY = bounds.min.y + height * 0.82;
  const spinePivotY = bounds.min.y + height * 0.43;
  const neckPivotY = bounds.min.y + height * 0.70;
  const positions = geometry.attributes.position;
  const skinIndices = [];
  const skinWeights = [];

  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const headWeight = THREE.MathUtils.smoothstep(y, bounds.min.y + height * 0.72, bounds.min.y + height * 0.86);
    const spineWeight = (1 - headWeight) * THREE.MathUtils.smoothstep(y, bounds.min.y + height * 0.22, bounds.min.y + height * 0.52);
    const rootWeight = Math.max(0, 1 - headWeight - spineWeight);
    skinIndices.push(0, 1, 2, 0);
    skinWeights.push(rootWeight, spineWeight, headWeight, 0);
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  const rootBone = new THREE.Bone(); rootBone.name = 'Root'; rootBone.position.y = bounds.min.y;
  const spineBone = new THREE.Bone(); spineBone.name = 'Spine'; spineBone.position.y = spinePivotY - bounds.min.y;
  const neckBone = new THREE.Bone(); neckBone.name = 'Neck'; neckBone.position.y = neckPivotY - spinePivotY;
  const headBone = new THREE.Bone(); headBone.name = 'Head'; headBone.position.y = headPivotY - neckPivotY;
  rootBone.add(spineBone); spineBone.add(neckBone); neckBone.add(headBone);

  const skinnedMesh = new THREE.SkinnedMesh(geometry, sourceMesh.material);
  skinnedMesh.name = sourceMesh.name || 'CharacterSkinnedMesh';
  skinnedMesh.position.copy(sourceMesh.position);
  skinnedMesh.quaternion.copy(sourceMesh.quaternion);
  skinnedMesh.scale.copy(sourceMesh.scale);
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;
  const parent = sourceMesh.parent;
  parent.add(rootBone);
  parent.add(skinnedMesh);
  parent.remove(sourceMesh);
  model.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton([rootBone, spineBone, neckBone, headBone]);
  skinnedMesh.bind(skeleton);
  skinnedMesh.frustumCulled = false;
  return { rootBone, spineBone, neckBone, headBone, skinnedMesh, height };
}

async function loadCharacterPreview() {
  const loader = new GLTFLoader();
  const assigned = shuffledCharacters(characterRoster);
  const loaded = await Promise.allSettled(assigned.map(async (character) => {
    const gltf = await loader.loadAsync(character.file);
    const model = gltf.scene;
    model.name = `Character-${character.id}`;
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    bounds.getSize(size);
    const scale = character.targetHeight / Math.max(size.y, 0.001);
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);
    const scaledBounds = new THREE.Box3().setFromObject(model);
    model.position.set(...character.position);
    model.position.y -= scaledBounds.min.y;
    model.rotation.y = character.rotation;
    model.traverse((child) => {
      if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; }
    });
    scene.add(model);
    const rig = createStarterRig(model);
    idleCharacters.push({
      model,
      rig,
      baseY: model.position.y,
      baseRotationZ: model.rotation.z,
      phase: Math.random() * Math.PI * 2,
    });

    // Give each static character a simple walk-blocking footprint.
    // The player controller uses axis-aligned collision checks in the X/Z plane.
    model.updateMatrixWorld(true);
    const worldBounds = new THREE.Box3().setFromObject(model);
    const footprintX = Math.max(0.34, Math.min(0.62, (worldBounds.max.x - worldBounds.min.x) * 0.34));
    const footprintZ = Math.max(0.34, Math.min(0.62, (worldBounds.max.z - worldBounds.min.z) * 0.34));
    colliders.push({
      minX: model.position.x - footprintX,
      maxX: model.position.x + footprintX,
      minZ: model.position.z - footprintZ,
      maxZ: model.position.z + footprintZ,
      pad: 0.22,
    });
    return character.name;
  }));
  const count = loaded.filter((item) => item.status === 'fulfilled').length;
  if (count !== 4) console.error('Karakter yükleme hataları:', loaded.filter((item) => item.status === 'rejected'));
  if (count === 4) showToast('4 karakter modeli yüklendi');
  else showToast(`${count}/4 karakter modeli yüklendi. Konsolu kontrol edin.`);
}

// Collision helper: move axis-by-axis to slide along furniture.
function collides(x, z) {
  if (x < -7.45 || x > 7.45 || z < -5.95 || z > 6.15) return true;
  for (const c of colliders) {
    if (x > c.minX - c.pad && x < c.maxX + c.pad && z > c.minZ - c.pad && z < c.maxZ + c.pad) return true;
  }
  return false;
}

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2400);
}

function showPause() {
  if (!started) return;
  overlay.classList.add('visible');
  startButton.textContent = 'DEVAM ET';
}
controls.addEventListener('lock', () => { overlay.classList.remove('visible'); started = true; });
controls.addEventListener('unlock', showPause);
startButton.addEventListener('click', () => { controls.lock(); });

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyW' || event.code === 'ArrowUp') keys.forward = true;
  if (event.code === 'KeyS' || event.code === 'ArrowDown') keys.backward = true;
  if (event.code === 'KeyA' || event.code === 'ArrowLeft') keys.left = true;
  if (event.code === 'KeyD' || event.code === 'ArrowRight') keys.right = true;
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.run = true;
});
window.addEventListener('keyup', (event) => {
  if (event.code === 'KeyW' || event.code === 'ArrowUp') keys.forward = false;
  if (event.code === 'KeyS' || event.code === 'ArrowDown') keys.backward = false;
  if (event.code === 'KeyA' || event.code === 'ArrowLeft') keys.left = false;
  if (event.code === 'KeyD' || event.code === 'ArrowRight') keys.right = false;
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.run = false;
});
window.addEventListener('blur', () => { Object.keys(keys).forEach((key) => keys[key] = false); });

function updateMovement(delta) {
  if (!controls.isLocked) return;
  const forward = Number(keys.forward) - Number(keys.backward);
  const right = Number(keys.right) - Number(keys.left);
  if (!forward && !right) return;
  const speed = keys.run ? 5.3 : 3.15;
  const length = Math.hypot(forward, right) || 1;
  const f = forward / length * speed * delta;
  const r = right / length * speed * delta;
  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction);
  direction.y = 0; direction.normalize();
  const rightVector = new THREE.Vector3().crossVectors(direction, camera.up).normalize();
  const dx = direction.x * f + rightVector.x * r;
  const dz = direction.z * f + rightVector.z * r;
  const current = camera.position;
  if (!collides(current.x + dx, current.z)) current.x += dx;
  if (!collides(current.x, current.z + dz)) current.z += dz;
  current.y = 1.68;
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  for (const character of idleCharacters) {
    const t = elapsed * 0.8 + character.phase;
    character.model.position.y = character.baseY + Math.sin(t) * 0.006;
    character.model.rotation.z = character.baseRotationZ + Math.sin(t * 0.65) * 0.004;
    if (character.rig?.headBone) {
      const target = character.model.worldToLocal(camera.position.clone());
      const dx = target.x;
      const dz = target.z;
      const distance = Math.hypot(dx, dz);
      const desiredYaw = distance < 5.5 ? Math.atan2(dx, dz) : Math.sin(t * 0.35) * 0.10;
      character.rig.headBone.rotation.y = THREE.MathUtils.damp(
        character.rig.headBone.rotation.y,
        THREE.MathUtils.clamp(desiredYaw, -0.62, 0.62),
        3.2,
        delta
      );
    }
  }
  updateMovement(delta);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
});

// Load the four supplied character models for the current visual prototype.
loadCharacterPreview().catch((error) => { console.error('Karakterler yüklenemedi:', error); showToast('Karakter modelleri yüklenemedi'); });

// Remove the loading curtain after the first scene frame.
renderer.render(scene, camera);
loading.classList.add('done');
setTimeout(() => loading.remove(), 500);
animate();
