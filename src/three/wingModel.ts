import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { DesignConfig, WingPartId } from '../types';

const L = 150;
const PY = 7.2;
const ARM = 10;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

export interface BuiltWingModel {
  config: DesignConfig;
  rootGroup: THREE.Group;
  updateServoAngle: (servoDeg: number) => void;
  updateExplosion: (progress: number) => void;
  setSeeThrough: (enabled: boolean) => void;
  setWireframe: (enabled: boolean) => void;
  highlightPart: (partId: WingPartId | null, hoveredId?: WingPartId | null) => void;
  updateHighlightAnimation: (elapsedSec: number) => void;
  setPartVisibility: (partId: WingPartId, visible: boolean) => void;
  hasNaNInWingGeometry: () => boolean;
  dispose: () => void;
  stlLoadedPromise: Promise<void>;
}

interface RegisteredMeshRecord {
  partId: WingPartId;
  mesh: THREE.Mesh;
  baseMat: THREE.MeshStandardMaterial;
}

function createFloatingLabel(text: string): { sprite: THREE.Sprite; dispose: () => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 68;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(5, 8, 14, 0.90)';
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.78)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(6, 6, 348, 56, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#00E5FF';
  ctx.beginPath();
  ctx.arc(28, 34, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = 'bold 22px "Share Tech Mono", "JetBrains Mono", monospace';
  ctx.fillStyle = '#E2E8F0';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 46, 35);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(78, 14.8, 1);

  return {
    sprite,
    dispose: () => {
      texture.dispose();
      material.dispose();
    },
  };
}

function setCylinderBetween(mesh: THREE.Mesh, p0: THREE.Vector3, p1: THREE.Vector3) {
  const delta = p1.clone().sub(p0);
  const len = delta.length();
  if (!Number.isFinite(len) || len < 1e-5) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.copy(p0).add(p1).multiplyScalar(0.5);
  mesh.scale.set(1, len / (mesh.userData.len || 1), 1);
  mesh.quaternion.setFromUnitVectors(UP_AXIS, delta.divideScalar(len));
}

function computeSafeFoilNormals(geo: THREE.BufferGeometry) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const index = geo.index;
  if (!pos || !norm || !index) return;

  // Reset normals safely before accumulating face normals
  for (let i = 0; i < norm.count; i++) {
    norm.setXYZ(i, 0, 0, 0);
  }

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();

  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);

    vA.fromBufferAttribute(pos, a);
    vB.fromBufferAttribute(pos, b);
    vC.fromBufferAttribute(pos, c);

    cb.subVectors(vC, vB);
    ab.subVectors(vA, vB);
    cb.cross(ab);

    if (!Number.isFinite(cb.x) || !Number.isFinite(cb.y) || !Number.isFinite(cb.z) || cb.lengthSq() < 1e-6) {
      // Degenerate zero-area triangle (wings closed at 0 deg): use clean upward normal
      cb.set(0, 1, 0);
    } else {
      cb.normalize();
    }

    for (const idx of [a, b, c]) {
      norm.setXYZ(
        idx,
        norm.getX(idx) + cb.x,
        norm.getY(idx) + cb.y,
        norm.getZ(idx) + cb.z
      );
    }
  }

  for (let i = 0; i < norm.count; i++) {
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    const len = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(len) || len < 1e-6) {
      norm.setXYZ(i, 0, 1, 0);
    } else {
      norm.setXYZ(i, nx / len, ny / len, nz / len);
    }
  }
  norm.needsUpdate = true;
}

export function buildWingModel(
  config: DesignConfig,
  onStlError?: (msg: string) => void
): BuiltWingModel {
  const rootGroup = new THREE.Group();
  rootGroup.name = `FoilFoldingWing_${config.id}`;

  const disposables: (() => void)[] = [];
  const meshRecords: RegisteredMeshRecord[] = [];
  const partGroups = new Map<WingPartId, THREE.Group>();

  const registerGroup = (id: WingPartId) => {
    const g = new THREE.Group();
    g.name = id;
    partGroups.set(id, g);
    rootGroup.add(g);
    return g;
  };

  const trackMesh = (partId: WingPartId, mesh: THREE.Mesh, mat: THREE.MeshStandardMaterial) => {
    mesh.userData.partId = partId;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    meshRecords.push({ partId, mesh, baseMat: mat });
  };

  // Shared materials
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8b95a5, roughness: 0.45, metalness: 0.2 });
  const servoMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.38, metalness: 0.15 });
  const servoSplineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.8 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.25 });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.35, metalness: 0.35 });
  const foilMat = new THREE.MeshStandardMaterial({
    color: 0xd6dce5,
    metalness: 0.72,
    roughness: 0.32,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  disposables.push(
    () => postMat.dispose(),
    () => servoMat.dispose(),
    () => servoSplineMat.dispose(),
    () => hubMat.dispose(),
    () => rodMat.dispose(),
    () => foilMat.dispose()
  );

  // Fuselage materials & STL/Box builders
  const hullMats: THREE.MeshStandardMaterial[] = [];
  let boxMat: THREE.MeshStandardMaterial | null = null;
  let stlLoadedPromise: Promise<void> = Promise.resolve();

  if (config.fuselageType === 'stl') {
    const upperHullMat = new THREE.MeshStandardMaterial({
      color: 0xc2cde0,
      roughness: 0.42,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const lowerHullMat = new THREE.MeshStandardMaterial({
      color: 0x9aa8be,
      roughness: 0.48,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.25 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a024, roughness: 0.3, metalness: 0.85 });

    hullMats.push(upperHullMat, lowerHullMat);
    disposables.push(
      () => upperHullMat.dispose(),
      () => lowerHullMat.dispose(),
      () => padMat.dispose(),
      () => brassMat.dispose()
    );

    const upperGroup = registerGroup('fuselage-upper');
    const lowerGroup = registerGroup('fuselage-lower');

    const cqToThree = new THREE.Matrix4().set(
      0, 1, 0, 0,
      0, 0, 1, 0,
      1, 0, 0, 0,
      0, 0, 0, 1
    );

    const stlLoader = new STLLoader();
    const baseUrl = import.meta.env.BASE_URL || '/';

    const loadStlInto = (
      filename: string,
      group: THREE.Group,
      partId: WingPartId,
      material: THREE.MeshStandardMaterial
    ) =>
      new Promise<void>((resolve) => {
        stlLoader.load(
          `${baseUrl}models/${filename}`,
          (geometry) => {
            geometry.applyMatrix4(cqToThree);
            geometry.computeVertexNormals();
            const mesh = new THREE.Mesh(geometry, material);
            trackMesh(partId, mesh, material);
            group.add(mesh);
            disposables.push(() => geometry.dispose());
            resolve();
          },
          undefined,
          (err) => {
            const msg = `Failed to load STL ${filename}: ${err instanceof Error ? err.message : String(err)}`;
            console.error(msg);
            onStlError?.(msg);
            resolve();
          }
        );
      });

    stlLoadedPromise = Promise.all([
      loadStlInto('fuselage_upper.stl', upperGroup, 'fuselage-upper', upperHullMat),
      loadStlInto('fuselage_lower.stl', lowerGroup, 'fuselage-lower', lowerHullMat),
    ]).then(() => undefined);

    const bellyGroup = registerGroup('belly-pad');
    const padGeo = new THREE.BoxGeometry(30, 5, 30);
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.set(0, -4.5, 80);
    trackMesh('belly-pad', padMesh, padMat);
    bellyGroup.add(padMesh);
    disposables.push(() => padGeo.dispose());

    const insertGeo = new THREE.CylinderGeometry(2.1, 2.1, 5.4, 16);
    disposables.push(() => insertGeo.dispose());
    for (const dx of [-10, 10]) {
      for (const dz of [-10, 10]) {
        const ins = new THREE.Mesh(insertGeo, brassMat);
        ins.position.set(dx, -4.6, 80 + dz);
        trackMesh('belly-pad', ins, brassMat);
        bellyGroup.add(ins);
      }
    }
  } else {
    boxMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      roughness: 0.45,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    disposables.push(() => boxMat!.dispose());

    const boxGroup = registerGroup('box-fuselage');
    const boxGeo = new THREE.BoxGeometry(32, 24, 200);
    const boxMesh = new THREE.Mesh(boxGeo, boxMat);
    boxMesh.position.set(0, 12, 70);
    boxMesh.castShadow = false;
    boxMesh.userData.partId = 'box-fuselage';
    boxMesh.receiveShadow = true;
    meshRecords.push({ partId: 'box-fuselage', mesh: boxMesh, baseMat: boxMat });
    boxGroup.add(boxMesh);
    disposables.push(() => boxGeo.dispose());
  }

  // Wing End Posts
  const postsGroup = registerGroup('rear-posts');
  const postCapGeo = new THREE.CylinderGeometry(config.postRadius, config.postRadius, config.postHeight, 24);
  const postSocketGeo = new THREE.CylinderGeometry(1.1, 1.1, 1.4, 16);
  disposables.push(() => postCapGeo.dispose(), () => postSocketGeo.dispose());
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(postCapGeo, postMat);
    post.position.set(s * PY, config.postY, config.endPostZ);
    trackMesh('rear-posts', post, postMat);
    postsGroup.add(post);

    const sock = new THREE.Mesh(postSocketGeo, rodMat);
    sock.position.set(s * PY, config.postY + config.postHeight / 2 + 0.4, config.endPostZ);
    trackMesh('rear-posts', sock, rodMat);
    postsGroup.add(sock);
  }

  // Twin SG90 Micro Servos
  const servosGroup = registerGroup('servos');
  const servoHeight = config.id === 'original' ? 23 : 22.7;
  const servoBodyGeo = new THREE.BoxGeometry(12.2, servoHeight, 23);
  const servoEarGeo = new THREE.BoxGeometry(12.2, 2.5, 32);
  const servoCapGeo = new THREE.CylinderGeometry(5.8, 5.8, 4, 24);
  const splineGeo = new THREE.CylinderGeometry(2.3, 2.3, 4, 16);
  disposables.push(
    () => servoBodyGeo.dispose(),
    () => servoEarGeo.dispose(),
    () => servoCapGeo.dispose(),
    () => splineGeo.dispose()
  );

  for (const s of [-1, 1]) {
    const body = new THREE.Mesh(servoBodyGeo, servoMat);
    body.position.set(s * PY, config.servoY, 5.5);
    trackMesh('servos', body, servoMat);
    servosGroup.add(body);

    const ear = new THREE.Mesh(servoEarGeo, servoMat);
    ear.position.set(s * PY, config.servoY + 5.5, 5.5);
    trackMesh('servos', ear, servoMat);
    servosGroup.add(ear);

    const cap = new THREE.Mesh(servoCapGeo, servoMat);
    cap.position.set(s * PY, config.servoY + 11.4, 0);
    trackMesh('servos', cap, servoMat);
    servosGroup.add(cap);

    const spline = new THREE.Mesh(splineGeo, servoSplineMat);
    spline.position.set(s * PY, config.servoY + 14.0, 0);
    trackMesh('servos', spline, servoSplineMat);
    servosGroup.add(spline);
  }

  // Wing Pivot Hubs
  const hubsGroup = registerGroup('wing-hubs');
  const hubGeo = new THREE.CylinderGeometry(6.5, 6.5, config.hubHeight, 24);
  disposables.push(() => hubGeo.dispose());

  let bearingMat: THREE.MeshStandardMaterial | null = null;
  if (config.hasLink) {
    bearingMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.2, metalness: 0.9 });
    const bossRingGeo = new THREE.CylinderGeometry(5, 5, 3.5, 24);
    const bearingGeo = new THREE.CylinderGeometry(4, 4, 3, 20);
    const boltHeadGeo = new THREE.CylinderGeometry(2.6, 2.6, 2.5, 6);
    disposables.push(
      () => bearingMat!.dispose(),
      () => bossRingGeo.dispose(),
      () => bearingGeo.dispose(),
      () => boltHeadGeo.dispose()
    );

    for (const s of [-1, 1]) {
      const boss = new THREE.Mesh(bossRingGeo, postMat);
      boss.position.set(s * PY, 35.7, config.pivotZ);
      trackMesh('wing-hubs', boss, postMat);
      hubsGroup.add(boss);

      const bearing = new THREE.Mesh(bearingGeo, bearingMat);
      bearing.position.set(s * PY, 38.2, config.pivotZ);
      trackMesh('wing-hubs', bearing, bearingMat);
      hubsGroup.add(bearing);

      const bolt = new THREE.Mesh(boltHeadGeo, bearingMat);
      bolt.position.set(s * PY, 40.3, config.pivotZ);
      trackMesh('wing-hubs', bolt, bearingMat);
      hubsGroup.add(bolt);
    }
  }

  for (const s of [-1, 1]) {
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.set(s * PY, config.hubY, config.pivotZ);
    trackMesh('wing-hubs', hub, hubMat);
    hubsGroup.add(hub);
  }

  // Parallelogram Drive Linkage (wind-tunnel only)
  let linkageGroup: THREE.Group | null = null;
  let linkMat: THREE.MeshStandardMaterial | null = null;
  if (config.hasLink) {
    linkMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.45 });
    disposables.push(() => linkMat!.dispose());
    linkageGroup = registerGroup('drive-linkage');
  }

  const makeLinkCyl = (r: number, len: number) => {
    const g = new THREE.CylinderGeometry(r, r, len, 12);
    disposables.push(() => g.dispose());
    const m = new THREE.Mesh(g, linkMat!);
    m.userData.len = len;
    trackMesh('drive-linkage', m, linkMat!);
    linkageGroup!.add(m);
    return m;
  };

  // Shared Wing Geometry: Carbon Rods & Foil Panels
  const rodsGroup = registerGroup('carbon-rods');
  const foilGroup = registerGroup('foil-panels');

  const rodGeo = new THREE.CylinderGeometry(1.0, 1.0, L, 12);
  const sparGeo = new THREE.CylinderGeometry(1.5, 1.5, L, 12);
  disposables.push(() => rodGeo.dispose(), () => sparGeo.dispose());

  interface WingSideRefs {
    s: number;
    rods: THREE.Mesh[];
    foilGeo: THREE.BufferGeometry;
    horn?: THREE.Mesh;
    link?: THREE.Mesh;
    hubArm?: THREE.Mesh;
  }

  const wings: WingSideRefs[] = [-1, 1].map((s) => {
    const rods = [0, 1, 2, 3].map((k) => {
      const m = new THREE.Mesh(k === 0 || k === 3 ? sparGeo : rodGeo, rodMat);
      m.userData.len = L;
      trackMesh('carbon-rods', m, rodMat);
      rodsGroup.add(m);
      return m;
    });

    const foilGeo = new THREE.BufferGeometry();
    foilGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3));
    const initialNormals = new Float32Array(36);
    for (let i = 0; i < 12; i++) initialNormals[i * 3 + 1] = 1;
    foilGeo.setAttribute('normal', new THREE.BufferAttribute(initialNormals, 3));
    foilGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]);
    const foilMesh = new THREE.Mesh(foilGeo, foilMat);
    foilMesh.frustumCulled = false;
    trackMesh('foil-panels', foilMesh, foilMat);
    foilGroup.add(foilMesh);
    disposables.push(() => foilGeo.dispose());

    if (config.hasLink) {
      return {
        s,
        rods,
        foilGeo,
        horn: makeLinkCyl(1.3, ARM),
        link: makeLinkCyl(0.85, 20),
        hubArm: makeLinkCyl(1.3, ARM),
      };
    }

    return { s, rods, foilGeo };
  });

  // Exploded View Leader Lines & Labels
  const leaderGroup = new THREE.Group();
  leaderGroup.name = 'ExplodeLeaders';
  leaderGroup.visible = false;
  rootGroup.add(leaderGroup);

  const leaderMat = new THREE.LineDashedMaterial({
    color: 0x00e5ff,
    dashSize: 5,
    gapSize: 3.5,
    transparent: true,
    opacity: 0.78,
  });
  disposables.push(() => leaderMat.dispose());

  interface LeaderSpec {
    partId: WingPartId;
    anchor: THREE.Vector3;
    label: string;
    labelOffset: THREE.Vector3;
  }

  const explodeOffsets: Partial<Record<WingPartId, THREE.Vector3>> =
    config.id === 'wind-tunnel'
      ? {
          'fuselage-upper': new THREE.Vector3(0, 62, 0),
          'fuselage-lower': new THREE.Vector3(0, -52, 0),
          'belly-pad': new THREE.Vector3(0, -105, 0),
          'servos': new THREE.Vector3(0, 32, -26),
          'drive-linkage': new THREE.Vector3(0, 96, -8),
          'wing-hubs': new THREE.Vector3(0, 128, 12),
          'rear-posts': new THREE.Vector3(0, 102, 16),
          'carbon-rods': new THREE.Vector3(0, 160, 0),
          'foil-panels': new THREE.Vector3(0, 196, 0),
        }
      : {
          'box-fuselage': new THREE.Vector3(0, -45, 0),
          'servos': new THREE.Vector3(0, 26, -24),
          'wing-hubs': new THREE.Vector3(0, 88, 0),
          'rear-posts': new THREE.Vector3(0, 84, 12),
          'carbon-rods': new THREE.Vector3(0, 128, 0),
          'foil-panels': new THREE.Vector3(0, 164, 0),
        };

  const leaderSpecs: LeaderSpec[] =
    config.id === 'wind-tunnel'
      ? [
          { partId: 'fuselage-upper', anchor: new THREE.Vector3(0, 28, 70), label: 'Upper Hull', labelOffset: new THREE.Vector3(-42, 32, 0) },
          { partId: 'fuselage-lower', anchor: new THREE.Vector3(0, 8, 70), label: 'Lower Hull', labelOffset: new THREE.Vector3(-42, 0, 0) },
          { partId: 'belly-pad', anchor: new THREE.Vector3(0, -4, 80), label: 'Belly Pad', labelOffset: new THREE.Vector3(38, -6, 0) },
          { partId: 'servos', anchor: new THREE.Vector3(7.2, 22, 5), label: 'SG90 Servos', labelOffset: new THREE.Vector3(46, 22, -10) },
          { partId: 'drive-linkage', anchor: new THREE.Vector3(-7.2, 38, 10), label: 'Drive Links', labelOffset: new THREE.Vector3(-56, 38, -10) },
          { partId: 'wing-hubs', anchor: new THREE.Vector3(7.2, 38, 20), label: 'Hubs & MR83ZZ', labelOffset: new THREE.Vector3(56, 38, 10) },
          { partId: 'rear-posts', anchor: new THREE.Vector3(7.2, 38, 170), label: 'Rear Posts', labelOffset: new THREE.Vector3(48, 38, 170) },
          { partId: 'carbon-rods', anchor: new THREE.Vector3(-75, 38.5, 65), label: 'Carbon Rods', labelOffset: new THREE.Vector3(-95, 42, 75) },
          { partId: 'foil-panels', anchor: new THREE.Vector3(75, 38.5, 85), label: 'Foil Panels', labelOffset: new THREE.Vector3(95, 42, 85) },
        ]
      : [
          { partId: 'box-fuselage', anchor: new THREE.Vector3(0, 12, 70), label: 'Box Fuselage', labelOffset: new THREE.Vector3(-46, 0, 60) },
          { partId: 'servos', anchor: new THREE.Vector3(7.2, 19, 5.5), label: 'SG90 Servos', labelOffset: new THREE.Vector3(48, 19, -10) },
          { partId: 'wing-hubs', anchor: new THREE.Vector3(7.2, 35.5, 0), label: 'Wing Hubs (Shaft)', labelOffset: new THREE.Vector3(56, 36, 0) },
          { partId: 'rear-posts', anchor: new THREE.Vector3(7.2, 30.5, 150), label: 'End Posts', labelOffset: new THREE.Vector3(48, 32, 150) },
          { partId: 'carbon-rods', anchor: new THREE.Vector3(-75, 37, 50), label: 'Spars & Ribs', labelOffset: new THREE.Vector3(-95, 40, 65) },
          { partId: 'foil-panels', anchor: new THREE.Vector3(75, 37, 70), label: 'Foil Panels', labelOffset: new THREE.Vector3(95, 40, 75) },
        ];

  const leaderItems = leaderSpecs.map((spec) => {
    const geo = new THREE.BufferGeometry().setFromPoints([spec.anchor.clone(), spec.anchor.clone()]);
    const line = new THREE.Line(geo, leaderMat);
    line.computeLineDistances();
    const { sprite, dispose } = createFloatingLabel(spec.label);
    leaderGroup.add(line, sprite);
    disposables.push(() => {
      geo.dispose();
      dispose();
    });
    return { spec, geo, line, sprite };
  });

  let currentServo = 90;
  let currentExplode = 0;

  const updateServoAngle = (servoDeg: number) => {
    currentServo = Number.isFinite(servoDeg) ? Math.max(0, Math.min(90, servoDeg)) : 90;
    const phi = ((90 - currentServo) * Math.PI) / 180;
    const angles = [0, 1, 2, 3].map((k) => phi + ((Math.PI / 2 - phi) * k) / 3);

    const pt = (s: number, ang: number, r: number, dy = 0, z0 = config.pivotZ) =>
      new THREE.Vector3(s * (PY + r * Math.cos(ang)), config.wingPlaneY + dy, z0 + r * Math.sin(ang));

    for (const w of wings) {
      w.rods.forEach((rod, k) => {
        setCylinderBetween(rod, pt(w.s, angles[k], 0), pt(w.s, angles[k], L));
      });

      const pos = w.foilGeo.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < 3; k++) {
        const gap = ((angles[k + 1] - angles[k]) * 180) / Math.PI;
        // Maintain a small minimum alternating Y separation to prevent z-fighting near 0 degrees
        const mag = Math.max(0.45, 3 * Math.min(gap / 30, 1));
        const dz = mag * (k % 2 ? 1 : -1);
        const quad = [
          pt(w.s, angles[k], 12),
          pt(w.s, angles[k], L),
          pt(w.s, angles[k + 1], L),
          pt(w.s, angles[k + 1], 12),
        ];
        quad.forEach((v, i) => pos.setXYZ(k * 4 + i, v.x, v.y + dz, v.z));
      }
      pos.needsUpdate = true;
      computeSafeFoilNormals(w.foilGeo);

      if (config.hasLink && w.horn && w.hubArm && w.link) {
        const y = 37.8;
        const s0 = new THREE.Vector3(w.s * PY, y, 0);
        const t1 = pt(w.s, phi, ARM, 0, 0);
        const t1y = new THREE.Vector3(t1.x, y, t1.z);
        const s2 = new THREE.Vector3(w.s * PY, y + 1.2, config.pivotZ);
        const t2 = pt(w.s, phi, ARM, 0, config.pivotZ);
        const t2y = new THREE.Vector3(t2.x, y + 1.2, t2.z);

        setCylinderBetween(w.horn, s0, t1y);
        setCylinderBetween(w.hubArm, s2, t2y);
        setCylinderBetween(w.link, t1y, t2y);
      }
    }
  };

  const updateExplosion = (progress: number) => {
    currentExplode = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
    const ease = 1 - Math.pow(1 - currentExplode, 3);

    (Object.keys(explodeOffsets) as WingPartId[]).forEach((id) => {
      const grp = partGroups.get(id);
      const off = explodeOffsets[id];
      if (grp && off) {
        grp.position.copy(off).multiplyScalar(ease);
      }
    });

    const showLeaders = currentExplode > 0.04;
    leaderGroup.visible = showLeaders;
    if (showLeaders) {
      leaderItems.forEach(({ spec, geo, line, sprite }) => {
        const offset = (explodeOffsets[spec.partId] || new THREE.Vector3()).clone().multiplyScalar(ease);
        const endPt = spec.anchor.clone().add(offset);
        const attr = geo.attributes.position as THREE.BufferAttribute;
        attr.setXYZ(0, spec.anchor.x, spec.anchor.y, spec.anchor.z);
        attr.setXYZ(1, endPt.x, endPt.y, endPt.z);
        attr.needsUpdate = true;
        line.computeLineDistances();

        sprite.position.set(
          spec.labelOffset.x + offset.x * 0.45,
          endPt.y + 8,
          spec.labelOffset.z + offset.z * 0.45
        );
      });
    }
  };

  const setSeeThrough = (enabled: boolean) => {
    hullMats.forEach((m) => {
      m.transparent = enabled;
      m.opacity = enabled ? 0.24 : 1.0;
      m.depthWrite = !enabled;
      m.needsUpdate = true;
    });
    if (boxMat) {
      boxMat.transparent = true;
      boxMat.opacity = enabled ? 0.14 : 0.35;
      boxMat.depthWrite = false;
      boxMat.needsUpdate = true;
    }
  };

  const setWireframe = (enabled: boolean) => {
    meshRecords.forEach(({ baseMat }) => {
      baseMat.wireframe = enabled;
    });
  };

  let activeSelected: WingPartId | null = null;
  let activeHovered: WingPartId | null = null;

  const highlightPart = (partId: WingPartId | null, hoveredId?: WingPartId | null) => {
    activeSelected = partId;
    if (hoveredId !== undefined) activeHovered = hoveredId;
    meshRecords.forEach(({ partId: pid, baseMat }) => {
      if (pid === activeSelected) {
        baseMat.emissive.setHex(0x0088aa);
        baseMat.emissiveIntensity = 0.65;
      } else if (pid === activeHovered) {
        baseMat.emissive.setHex(0x005577);
        baseMat.emissiveIntensity = 0.4;
      } else {
        baseMat.emissive.setHex(0x000000);
        baseMat.emissiveIntensity = 0;
      }
    });
  };

  const updateHighlightAnimation = (elapsedSec: number) => {
    if (!activeSelected) return;
    const pulse = 0.48 + 0.22 * Math.sin(elapsedSec * 4.0);
    meshRecords.forEach(({ partId, baseMat }) => {
      if (partId === activeSelected) {
        baseMat.emissiveIntensity = pulse;
      }
    });
  };

  const setPartVisibility = (partId: WingPartId, visible: boolean) => {
    const grp = partGroups.get(partId);
    if (grp) grp.visible = visible;
  };

  const hasNaNInWingGeometry = () => {
    for (const w of wings) {
      const posArr = (w.foilGeo.attributes.position as THREE.BufferAttribute).array as Float32Array;
      const normArr = (w.foilGeo.attributes.normal as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < posArr.length; i++) {
        if (!Number.isFinite(posArr[i]) || !Number.isFinite(normArr[i])) return true;
      }
      for (const r of w.rods) {
        const p = r.position;
        const q = r.quaternion;
        const sc = r.scale;
        if (
          !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z) ||
          !Number.isFinite(q.x) || !Number.isFinite(q.y) || !Number.isFinite(q.z) || !Number.isFinite(q.w) ||
          !Number.isFinite(sc.y)
        ) {
          return true;
        }
      }
    }
    return false;
  };

  updateServoAngle(90);
  updateExplosion(0);

  return {
    config,
    rootGroup,
    updateServoAngle,
    updateExplosion,
    setSeeThrough,
    setWireframe,
    highlightPart,
    updateHighlightAnimation,
    setPartVisibility,
    hasNaNInWingGeometry,
    dispose: () => disposables.forEach((fn) => fn()),
    stlLoadedPromise,
  };
}
