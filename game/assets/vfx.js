(function () {
  'use strict';

  const MAX_WALL_MARKS = 120;
  const MAX_FLOOR_MARKS = 28;

  let T = null;       // { Group, Mesh, Plane, Box, Ico, Geo, Attr, Mat, Texture, Vec3, Quat }
  let vfxRoot = null; // Group added to q0.floorObjs (auto-cleared on floor change)
  let warmGroup = null;
  let wallH = 3.0;
  let texCache = null;
  let geoCache = null;
  let wallMatCache = null;
  let warmSampleMats = null;
  const floorMatCache = new Map();

  const wallMarks = [];
  let wallCursor = 0;
  const floorMarks = [];
  let floorCursor = 0;
  const activeFx = [];
  let frameParity = 0;

  // Safe raycast wrapper: Nd.ray requires a mutable 8th hitOut object
  function safeRay(lv, x, y, z, dx, dy, dz, maxDist) {
    if (!lv?.level?.ray) return null;
    try {
      return lv.level.ray(x, y, z, dx, dy, dz, maxDist, {});
    } catch {
      return null;
    }
  }

  // Segment-to-point distance squared in XZ (prevents fast projectiles tunneling through foes)
  function segDistSq(ax, az, bx, bz, cx, cz) {
    const abx = bx - ax, abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1e-8) return (cx - ax) ** 2 + (cz - az) ** 2;
    const t = Math.max(0, Math.min(1, ((cx - ax) * abx + (cz - az) * abz) / lenSq));
    const px = ax + abx * t, pz = az + abz * t;
    return (cx - px) ** 2 + (cz - pz) ** 2;
  }

  // Create a 128x128 procedural CanvasTexture without mipmap upload stalls
  function makeTex(TextureCtor, size, drawFn) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    drawFn(g, size);
    const tx = new TextureCtor(c);
    tx.generateMipmaps = false;
    tx.minFilter = 1006; // LinearFilter
    tx.magFilter = 1006;
    tx.needsUpdate = true;
    return tx;
  }

  function ensureTextures() {
    if (texCache || !T) return;
    const Tx = T.Texture;

    // 1) Realistic bullet hole: charred metal/concrete pit + radial fractures + gunpowder soot
    const bullet = makeTex(Tx, 128, (g, S) => {
      const m = S / 2;
      const soot = g.createRadialGradient(m, m, 4, m, m, m * 0.92);
      soot.addColorStop(0, 'rgba(8, 10, 10, 0.96)');
      soot.addColorStop(0.24, 'rgba(18, 20, 20, 0.85)');
      soot.addColorStop(0.55, 'rgba(26, 28, 26, 0.38)');
      soot.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = soot;
      g.fillRect(0, 0, S, S);

      g.strokeStyle = 'rgba(10, 12, 12, 0.82)';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + (i % 2 ? 0.18 : -0.14);
        const len = 18 + (i % 3) * 11;
        g.lineWidth = i % 2 ? 2.1 : 1.4;
        g.beginPath();
        g.moveTo(m + Math.cos(a) * 5, m + Math.sin(a) * 5);
        g.lineTo(m + Math.cos(a + 0.12) * (len * 0.55), m + Math.sin(a + 0.12) * (len * 0.55));
        g.lineTo(m + Math.cos(a - 0.08) * len, m + Math.sin(a - 0.08) * len);
        g.stroke();
      }

      g.strokeStyle = 'rgba(215, 225, 220, 0.42)';
      g.lineWidth = 2.2;
      g.beginPath();
      g.arc(m, m, 9.5, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = '#040606';
      g.beginPath();
      g.arc(m, m, 7.2, 0, Math.PI * 2);
      g.fill();
    });

    // 2) Scorch / burn / explosion blast mark
    const scorch = makeTex(Tx, 128, (g, S) => {
      const m = S / 2;
      const rg = g.createRadialGradient(m, m, 2, m, m, m * 0.95);
      rg.addColorStop(0, 'rgba(5, 5, 6, 0.96)');
      rg.addColorStop(0.32, 'rgba(16, 12, 10, 0.86)');
      rg.addColorStop(0.64, 'rgba(28, 18, 12, 0.45)');
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, S, S);

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.2;
        g.strokeStyle = 'rgba(10, 8, 7, 0.6)';
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(m + Math.cos(a) * 10, m + Math.sin(a) * 10);
        g.lineTo(m + Math.cos(a) * (36 + (i % 3) * 10), m + Math.sin(a) * (36 + (i % 3) * 10));
        g.stroke();
      }
    });

    // 3) Frost / rime crystal floor & wall mark
    const frost = makeTex(Tx, 128, (g, S) => {
      const m = S / 2;
      const rg = g.createRadialGradient(m, m, 4, m, m, m * 0.94);
      rg.addColorStop(0, 'rgba(205, 248, 255, 0.72)');
      rg.addColorStop(0.35, 'rgba(100, 215, 255, 0.46)');
      rg.addColorStop(0.75, 'rgba(40, 145, 215, 0.16)');
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, S, S);

      g.strokeStyle = 'rgba(220, 252, 255, 0.8)';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(m, m);
        g.lineTo(m + Math.cos(a) * 48, m + Math.sin(a) * 48);
        g.stroke();
        g.lineWidth = 1.4;
        const bx = m + Math.cos(a) * 28, by = m + Math.sin(a) * 28;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx + Math.cos(a + 0.65) * 13, by + Math.sin(a + 0.65) * 13);
        g.moveTo(bx, by);
        g.lineTo(bx + Math.cos(a - 0.65) * 13, by + Math.sin(a - 0.65) * 13);
        g.stroke();
      }
    });

    // 4) Soft volumetric glow sprite (AdditiveBlending)
    const glow = makeTex(Tx, 128, (g, S) => {
      const m = S / 2;
      const rg = g.createRadialGradient(m, m, 0, m, m, m);
      rg.addColorStop(0, 'rgba(255, 255, 255, 1)');
      rg.addColorStop(0.22, 'rgba(255, 255, 255, 0.72)');
      rg.addColorStop(0.55, 'rgba(255, 255, 255, 0.22)');
      rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, S, S);
    });

    // 5) Crisp shockwave ring (AdditiveBlending)
    const ring = makeTex(Tx, 128, (g, S) => {
      const m = S / 2;
      g.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(m, m, 46, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      g.lineWidth = 14;
      g.beginPath();
      g.arc(m, m, 46, 0, Math.PI * 2);
      g.stroke();
    });

    // 6) Spell seal / tactical rune circle
    const seal = makeTex(Tx, 128, (g, S) => {
      const m = S / 2;
      g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      g.lineWidth = 3;
      g.beginPath(); g.arc(m, m, 52, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(m, m, 42, 0, Math.PI * 2); g.stroke();
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const x = m + Math.cos(a) * 42, y = m + Math.sin(a) * 42;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
      g.stroke();
    });

    texCache = { bullet, scorch, frost, glow, ring, seal };
  }

  function ensureSharedWallMats() {
    if (wallMatCache || !T || !texCache) return;
    const mk = (map) => new T.Mat({
      map,
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
      fog: false,
      side: 2
    });
    wallMatCache = {
      bullet: mk(texCache.bullet),
      scorch: mk(texCache.scorch),
      frost: mk(texCache.frost)
    };
  }

  function getFloorMarkMat(kind, colorHex, additive) {
    const key = `${kind}:${colorHex}:${additive ? 1 : 0}`;
    let mat = floorMatCache.get(key);
    if (!mat) {
      mat = new T.Mat({
        map: texCache[kind] || texCache.scorch,
        color: colorHex,
        transparent: true,
        opacity: additive ? 0.78 : 0.88,
        blending: additive ? 2 : 1,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
        fog: false,
        side: 2
      });
      floorMatCache.set(key, mat);
    }
    return mat;
  }

  function buildSpikeGeo(sides, radius, height, irregular) {
    const pos = [];
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2;
      const a1 = ((i + 1) / sides) * Math.PI * 2;
      const r0 = radius * (irregular ? (0.82 + ((i * 37) % 10) * 0.036) : 1);
      const r1 = radius * (irregular ? (0.82 + (((i + 1) * 37) % 10) * 0.036) : 1);
      const x0 = Math.cos(a0) * r0, z0 = Math.sin(a0) * r0;
      const x1 = Math.cos(a1) * r1, z1 = Math.sin(a1) * r1;
      pos.push(x0, 0, z0, x1, 0, z1, 0, height, 0);
    }
    const geo = new T.Geo();
    geo.setAttribute('position', new T.Attr(pos, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function buildBladeGeo() {
    const pos = [
      0, 0.035, 0.52, -0.09, 0, 0.14, 0, 0, -0.46,
      0, 0.035, 0.52, 0, 0, -0.46, 0.09, 0, 0.14,
      0, -0.035, 0.52, 0, 0, -0.46, -0.09, 0, 0.14,
      0, -0.035, 0.52, 0.09, 0, 0.14, 0, 0, -0.46
    ];
    const geo = new T.Geo();
    geo.setAttribute('position', new T.Attr(pos, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function buildPillarGeo(sides) {
    const pos = [];
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2;
      const a1 = ((i + 1) / sides) * Math.PI * 2;
      const b0x = Math.cos(a0) * 0.55, b0z = Math.sin(a0) * 0.55;
      const b1x = Math.cos(a1) * 0.55, b1z = Math.sin(a1) * 0.55;
      const t0x = Math.cos(a0) * 0.24, t0z = Math.sin(a0) * 0.24;
      const t1x = Math.cos(a1) * 0.24, t1z = Math.sin(a1) * 0.24;
      pos.push(b0x, 0, b0z, b1x, 0, b1z, t1x, 1, t1z);
      pos.push(b0x, 0, b0z, t1x, 1, t1z, t0x, 1, t0z);
    }
    const geo = new T.Geo();
    geo.setAttribute('position', new T.Attr(pos, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function ensureGeos() {
    if (geoCache || !T) return;
    geoCache = {
      plane: new T.Plane(1, 1),
      ico: new T.Ico(0.36, 1),
      iceLance: buildSpikeGeo(6, 0.19, 1.85, false),
      rockSpike: buildSpikeGeo(5, 0.34, 1.95, true),
      blade: buildBladeGeo(),
      pillar: buildPillarGeo(8)
    };
  }

  function makeGlowMat(r, g, b, texName, opacity = 0.9, additive = true) {
    const mat = new T.Mat({
      map: texName ? texCache[texName] : null,
      color: 0xffffff,
      transparent: true,
      opacity,
      blending: additive ? 2 : 1,
      depthWrite: false,
      fog: false,
      side: 2
    });
    mat.color.setRGB(r, g, b);
    return mat;
  }

  function disposeObj(obj, uniqueMats) {
    if (!obj) return;
    if (obj.parent) obj.parent.remove(obj);
    if (uniqueMats) {
      for (const m of uniqueMats) m?.dispose?.();
    }
  }

  // Create tiny off-camera warm-up meshes covering every VFX shader + texture variant
  function buildWarmGroup() {
    if (!T || !texCache || !geoCache || !wallMatCache) return null;
    if (!warmSampleMats) {
      warmSampleMats = {
        glow: makeGlowMat(1, 1, 1, 'glow', 0.1, true),
        ring: makeGlowMat(1, 1, 1, 'ring', 0.1, true),
        seal: makeGlowMat(1, 1, 1, 'seal', 0.1, true),
        addNoMap: makeGlowMat(1, 1, 1, null, 0.1, true),
        solidNoMap: new T.Mat({ color: 0x3b3532, transparent: true, opacity: 0.96, fog: false, side: 2 })
      };
    }
    const g = new T.Group();
    const samples = [
      [geoCache.plane, wallMatCache.bullet],
      [geoCache.plane, wallMatCache.scorch],
      [geoCache.plane, wallMatCache.frost],
      [geoCache.plane, warmSampleMats.glow],
      [geoCache.plane, warmSampleMats.ring],
      [geoCache.plane, warmSampleMats.seal],
      [geoCache.iceLance, warmSampleMats.addNoMap],
      [geoCache.rockSpike, warmSampleMats.solidNoMap]
    ];
    for (const [geo, mat] of samples) {
      const m = new T.Mesh(geo, mat);
      m.position.set(0, -50, 0);
      m.scale.setScalar(0.01);
      m.frustumCulled = false;
      g.add(m);
    }
    return g;
  }

  function clearWarm() {
    if (!warmGroup) return;
    // Keep warmSampleMats un-disposed so Three.js never evicts/deletes compiled WebGLPrograms between casts
    warmGroup.parent?.remove(warmGroup);
    warmGroup = null;
  }

  // Called once per floor inside T0.setFloor so VFX Group is owned by floorObjs
  function setupFloor(plan, wh, threeRefs) {
    if (threeRefs) T = threeRefs;
    if (!T) return null;
    wallH = wh || 3.0;
    ensureTextures();
    ensureGeos();
    ensureSharedWallMats();

    // Clear previous pools & active spells safely (shared mats stay cached!)
    wallMarks.length = 0;
    wallCursor = 0;
    floorMarks.length = 0;
    floorCursor = 0;
    for (const fx of activeFx) {
      try { fx.cleanup?.(); } catch {}
    }
    activeFx.length = 0;
    clearWarm();

    vfxRoot = new T.Group();
    warmGroup = buildWarmGroup();
    if (warmGroup) vfxRoot.add(warmGroup);
    return vfxRoot;
  }

  // Leave persistent bullet holes or scorch/frost craters on walls, doors, crates, and floors
  function addWallMark(x, y, z, nx, ny, nz, kind = 'bullet', scale = 1) {
    if (!vfxRoot || !T || !texCache || !geoCache || !wallMatCache) return;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;

    let l = Math.hypot(nx || 0, ny || 0, nz || 0);
    let dx = nx || 0, dy = ny || 0, dz = nz || 1;
    if (l < 1e-4) { dx = 0; dy = 0; dz = 1; l = 1; }
    dx /= l; dy /= l; dz /= l;

    if (Math.abs(dy) < 0.3) {
      y = Math.max(0.18, Math.min(wallH - 0.18, y));
    }

    const wantMat = wallMatCache[kind] || wallMatCache.bullet;
    let mesh;
    if (wallMarks.length < MAX_WALL_MARKS) {
      mesh = new T.Mesh(geoCache.plane, wantMat);
      mesh.renderOrder = 2;
      mesh.frustumCulled = false;
      vfxRoot.add(mesh);
      wallMarks.push(mesh);
    } else {
      mesh = wallMarks[wallCursor % MAX_WALL_MARKS];
      wallCursor++;
      if (mesh.material !== wantMat) mesh.material = wantMat;
    }

    const sz = (kind === 'scorch' ? 0.65 : kind === 'frost' ? 0.85 : 0.23) * scale * (0.85 + Math.random() * 0.32);
    mesh.scale.set(sz, sz, sz);
    mesh.position.set(x + dx * 0.022, y + dy * 0.022, z + dz * 0.022);

    const vZ = new T.Vec3(0, 0, 1);
    const vN = new T.Vec3(dx, dy, dz);
    const q = new T.Quat().setFromUnitVectors(vZ, vN);
    const qRoll = new T.Quat().setFromAxisAngle(vZ, Math.random() * Math.PI * 2);
    mesh.quaternion.copy(q).multiply(qRoll);
  }

  // Place persistent or temporary flat decals (frost rime, magma scorch, rune circles) on floor
  function addFloorMark(x, z, kind = 'scorch', radius = 1.6, colorHex = 0xffffff, additive = false) {
    if (!vfxRoot || !T || !texCache || !geoCache) return;
    const mat = getFloorMarkMat(kind, colorHex, additive);
    let mesh;
    if (floorMarks.length < MAX_FLOOR_MARKS) {
      mesh = new T.Mesh(geoCache.plane, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 2;
      mesh.frustumCulled = false;
      vfxRoot.add(mesh);
      floorMarks.push(mesh);
    } else {
      mesh = floorMarks[floorCursor % MAX_FLOOR_MARKS];
      floorCursor++;
      if (mesh.material !== mat) mesh.material = mat;
    }
    const d = radius * 2;
    mesh.scale.set(d, d, 1);
    mesh.position.set(x, 0.03 + (floorCursor % 7) * 0.002, z);
    mesh.rotation.z = Math.random() * Math.PI * 2;
    return mesh;
  }

  // Spawn an expanding glowing shockwave ring on floor
  function spawnShockRing(x, y, z, maxR, r, g, b, dur = 0.42) {
    if (!vfxRoot || !T || !texCache || !geoCache) return;
    const mat = makeGlowMat(r, g, b, 'ring', 0.95, true);
    const mesh = new T.Mesh(geoCache.plane, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.renderOrder = 5;
    mesh.frustumCulled = false;
    vfxRoot.add(mesh);

    let t = 0;
    activeFx.push({
      update(dt) {
        t += dt;
        const k = Math.min(1, t / dur);
        const s = 0.25 + (maxR * 2) * (1 - (1 - k) * (1 - k));
        mesh.scale.set(s, s, 1);
        mat.opacity = 0.95 * (1 - k * k);
        return t < dur;
      },
      cleanup() { disposeObj(mesh, [mat]); }
    });
  }

  // Spawn a rising molten Flame Pillar from a glowing ground rune seal
  function spawnFlamePillar(lv, x, z, radius = 2.0, dmg = 38, applyHit) {
    if (!vfxRoot || !T || !texCache || !geoCache) return;
    addFloorMark(x, z, 'scorch', radius * 0.95, 0xffffff, false);
    spawnShockRing(x, 0.07, z, radius * 1.15, 2.2, 0.95, 0.25, 0.45);

    const sealMat = makeGlowMat(2.4, 0.85, 0.18, 'seal', 0.9, true);
    const sealMesh = new T.Mesh(geoCache.plane, sealMat);
    sealMesh.rotation.x = -Math.PI / 2;
    sealMesh.position.set(x, 0.05, z);
    sealMesh.scale.set(radius * 1.9, radius * 1.9, 1);
    sealMesh.renderOrder = 4;

    const outerMat = makeGlowMat(2.2, 0.62, 0.12, null, 0.72, true);
    const outerMesh = new T.Mesh(geoCache.pillar, outerMat);
    outerMesh.position.set(x, 0.02, z);
    outerMesh.renderOrder = 5;

    const innerMat = makeGlowMat(2.8, 2.1, 0.85, null, 0.9, true);
    const innerMesh = new T.Mesh(geoCache.pillar, innerMat);
    innerMesh.position.set(x, 0.02, z);
    innerMesh.renderOrder = 6;

    [sealMesh, outerMesh, innerMesh].forEach((m) => { m.frustumCulled = false; vfxRoot.add(m); });

    lv.fx.flash?.(x, 1.2, z, 2.2, 0.85, 0.22, 6.5, 0.4);
    lv.fx.sparks?.(x, 0.5, z, 0, 1, 0, 10, 7.0, 1.2, [2.0, 1.0, 0.25]);
    lv.sfxGap?.('explode_small', x, z, 0.8, 0.06);

    if (applyHit) {
      lv.breakage?.blast(x, 0.6, z, radius, 95, 5);
      for (const f of lv.foes) {
        if (!f.alive || f.hidden) continue;
        const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz);
        if (d <= radius + f.radius) {
          applyHit(f, dmg, dx / (d || 1), dz / (d || 1), 0.7);
        }
      }
    }

    let t = 0;
    const dur = 1.0;
    activeFx.push({
      update(dt) {
        t += dt;
        const rise = Math.min(1, t / 0.16);
        const fade = t > 0.52 ? Math.max(0, 1 - (t - 0.52) / (dur - 0.52)) : 1;
        const h = (3.3 * (1 - (1 - rise) ** 3)) * (0.85 + 0.15 * Math.sin(t * 28));
        const w = radius * 0.72 * fade;
        outerMesh.scale.set(w, h, w);
        outerMesh.rotation.y += dt * 4.5;
        innerMesh.scale.set(w * 0.55, h * 0.9, w * 0.55);
        innerMesh.rotation.y -= dt * 7;
        outerMat.opacity = 0.72 * fade;
        innerMat.opacity = 0.9 * fade;
        sealMesh.rotation.z += dt * 1.4;
        sealMat.opacity = 0.9 * fade;
        if (t < 0.65 && Math.random() < dt * 10) {
          lv.fx.puff?.(0, x + (Math.random() - 0.5) * 0.5, 0.3 + Math.random() * 1.4, z + (Math.random() - 0.5) * 0.5, {
            vy: 3.2, size: 0.22, grow: 0.42, life: 0.3, heat: 0.95, drag: 2
          });
        }
        return t < dur;
      },
      cleanup() {
        disposeObj(sealMesh);
        disposeObj(outerMesh);
        disposeObj(innerMesh, [sealMat, outerMat, innerMat]);
      }
    });
  }

  // Helper to apply damage/stun safely across solo & Co-op Host/Guest
  function makeDamageFn(lv) {
    return (target, dmg, dx, dz, stunSec) => {
      if (!target || !target.alive) return;
      if (window.__HC_COOP?.isGuest) {
        window.__HC_COOP.sendHitFoe(lv, target, dmg, dx, dz);
        target.flash = 0.85;
      } else {
        if (target.damage(lv, dmg, dx, dz)) lv.onKill(target, true);
        else if (stunSec) target.stun(stunSec);
      }
    };
  }

  // Helper: score nearby wall burn mark on explosion/meteor/fireball
  function scorchNearbyWall(lv, x, y, z, kind = 'scorch') {
    if (!lv?.level?.ray) return;
    for (const [rx, rz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const m = safeRay(lv, x, y, z, rx, 0, rz, 1.85);
      if (m && m.what !== 'none' && m.t < 1.85) {
        addWallMark(m.x, y, m.z, m.nx, m.ny, m.nz, kind, 1.3);
      }
    }
  }

  // -------------------------------------------------------------------------
  // SPELL 1: ICE LANCES (cryo_nova) - Erupting Crystalline Ice Lances + Frost Seal
  // -------------------------------------------------------------------------
  function castIceLances(lv, sx, sz, yaw, slotIdx, doDmg) {
    const mult = slotIdx === 2 ? 1.5 : 1;
    const rad = 9.5 * (slotIdx === 2 ? 1.3 : 1);
    const upg = doDmg ? (window.__HC_SHOP?.getPowerMultById?.('cryo_nova') || 1) : 1;
    const dmg = 65 * mult * upg * (doDmg ? (1 + 0.18 * (lv.player?.imp?.('target') || 0)) : 1);
    const hit = doDmg ? makeDamageFn(lv) : null;

    addFloorMark(sx, sz, 'frost', rad * 0.52, 0xd8faff, false);
    spawnShockRing(sx, 0.08, sz, rad * 0.95, 0.55, 1.9, 2.5, 0.5);
    lv.fx.flash?.(sx, 1.0, sz, 0.45, 1.6, 2.2, 8, 0.42);
    lv.fx.glitch?.(sx, sz, 2.1, [0.45, 1.45, 2.0], 0.5);
    lv.sfx?.('arc', sx, sz, 1);

    const targets = lv.foes
      .filter((f) => f.alive && !f.hidden && Math.hypot(f.x - sx, f.z - sz) <= rad)
      .sort((a, b) => Math.hypot(a.x - sx, a.z - sz) - Math.hypot(b.x - sx, b.z - sz));

    if (hit) {
      for (const f of targets) {
        const dx = f.x - sx, dz = f.z - sz, d = Math.hypot(dx, dz) || 1;
        lv.fx.sparks?.(f.x, f.cy, f.z, 0, 1, 0, 8, 6, 1.1, [0.6, 1.8, 2.3]);
        hit(f, dmg, dx / d, dz / d, 3.2 * mult);
        if (f.alive && f.def) lv.fx.crawl?.(f.x, Math.max(0, f.cy - f.def.half), f.z, f.radius * 1.15, f.def.half * 2, 1.8, f);
      }
    }

    if (!vfxRoot || !T || !geoCache) return;

    const lances = [];
    const ringN = slotIdx === 2 ? 8 : 6;
    for (let i = 0; i < ringN; i++) {
      const a = yaw + (i / ringN) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const dist = 1.6 + (i % 2) * 1.45;
      const lx = sx - Math.sin(a) * dist;
      const lz = sz - Math.cos(a) * dist;
      if (lv.level && !lv.level.free(lx, lz, 0.25)) continue;
      lances.push({ x: lx, z: lz, ax: -Math.cos(a) * 0.45, az: Math.sin(a) * 0.45, delay: (i % 3) * 0.04, scale: 1.08 + (i % 2) * 0.35 });
    }
    for (let i = 0; i < Math.min(3, targets.length); i++) {
      const f = targets[i];
      lances.push({ x: f.x, z: f.z, ax: (Math.random() - 0.5) * 0.35, az: (Math.random() - 0.5) * 0.35, delay: 0.05 + i * 0.035, scale: 1.35 });
    }
    if (!lances.length) return;

    // Share 2 materials across all lances in this cast
    const shellMat = makeGlowMat(0.45, 1.55, 2.2, null, 0.78, true);
    const coreMat = makeGlowMat(1.8, 2.4, 2.6, null, 0.95, true);

    const meshes = lances.map((cfg) => {
      const grp = new T.Group();
      const shell = new T.Mesh(geoCache.iceLance, shellMat);
      const core = new T.Mesh(geoCache.iceLance, coreMat);
      core.scale.set(0.5, 0.88, 0.5);
      shell.frustumCulled = false;
      core.frustumCulled = false;
      grp.add(shell, core);
      grp.position.set(cfg.x, -0.2, cfg.z);
      grp.rotation.set(cfg.ax, Math.random() * 6.28, cfg.az);
      grp.scale.setScalar(0.001);
      vfxRoot.add(grp);
      return { grp, cfg, burst: false };
    });

    let t = 0;
    const dur = 1.3;
    activeFx.push({
      update(dt) {
        t += dt;
        const gFade = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / (dur - 0.72)) : 1;
        shellMat.opacity = 0.78 * gFade;
        coreMat.opacity = 0.95 * gFade;
        for (const it of meshes) {
          const lt = t - it.cfg.delay;
          if (lt <= 0) continue;
          if (!it.burst) {
            it.burst = true;
            lv.fx.puff?.(1, it.cfg.x, 0.35, it.cfg.z, { size: 0.3, grow: 0.85, life: 0.45, r: 0.55, g: 0.88, b: 1.0 });
          }
          const pop = Math.min(1, lt / 0.09);
          const s = it.cfg.scale * (1 - (1 - pop) ** 3) * (0.4 + 0.6 * gFade);
          it.grp.position.y = -0.15 + 0.15 * pop;
          it.grp.scale.setScalar(Math.max(0.001, s));
        }
        return t < dur;
      },
      cleanup() {
        for (const it of meshes) disposeObj(it.grp);
        shellMat.dispose?.();
        coreMat.dispose?.();
      }
    });
  }

  // -------------------------------------------------------------------------
  // SPELL 2: SPIRIT BLADES (aegis_pulse) - Emerald Ward + Hovering Launching Blades
  // -------------------------------------------------------------------------
  function castSpiritBlades(lv, sx, sz, yaw, slotIdx, doDmg) {
    const mult = slotIdx === 2 ? 1.5 : 1;
    const hit = doDmg ? makeDamageFn(lv) : null;

    if (doDmg && lv.player) {
      lv.player.ghostT = Math.max(lv.player.ghostT || 0, 1.8 * mult);
      lv.player.armor = Math.min(100, (lv.player.armor || 0) + Math.round(25 * mult));
      lv.player.heal?.(Math.round(15 * mult));
      const bl = lv.bullets?.list || [];
      const step = Math.max(1, Math.floor(bl.length / 10));
      for (let i = 0; i < bl.length; i += step) {
        const b = bl[i];
        lv.fx.sparks?.(b.x, b.y, b.z, 0, 1, 0, 2, 3.5, 1, [0.4, 2.0, 1.3]);
      }
      lv.bullets?.clear?.();
    }

    spawnShockRing(sx, 0.1, sz, 4.5, 0.35, 2.2, 1.35, 0.45);
    lv.fx.flash?.(sx, 1.15, sz, 0.35, 2.0, 1.25, 7, 0.38);
    lv.sfx?.('implant', sx, sz, 0.9);

    if (!vfxRoot || !T || !geoCache) return;

    const count = slotIdx === 2 ? 9 : 7;
    const upg = doDmg ? (window.__HC_SHOP?.getPowerMultById?.('aegis_pulse') || 1) : 1;
    const dmgPerBlade = 48 * mult * upg * (doDmg ? (1 + 0.18 * (lv.player?.imp?.('target') || 0)) : 1);
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);

    // Share 2 materials across all blades in this cast
    const bladeMat = makeGlowMat(0.35, 2.2, 1.45, null, 0.92, true);
    const coreMat = makeGlowMat(1.6, 2.6, 2.2, null, 0.95, true);

    const blades = [];
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      let hx = sx - fx * 0.45 + rx * u * 1.15;
      let hz = sz - fz * 0.45 + rz * u * 1.15;
      if (lv.level && !lv.level.free(hx, hz, 0.16)) { hx = sx; hz = sz; }
      const hy = 1.65 + (1 - Math.abs(u)) * 0.65;

      const grp = new T.Group();
      const mesh = new T.Mesh(geoCache.blade, bladeMat);
      const core = new T.Mesh(geoCache.blade, coreMat);
      core.scale.set(0.55, 0.7, 0.85);
      mesh.frustumCulled = false; core.frustumCulled = false;
      grp.add(mesh, core);
      grp.position.set(hx, hy, hz);
      grp.scale.setScalar(1.35);
      vfxRoot.add(grp);

      blades.push({
        grp,
        x: hx, y: hy, z: hz,
        launchAt: 0.14 + i * 0.055,
        flightT: 0,
        launched: false,
        done: false,
        vx: fx * 26, vy: -0.4, vz: fz * 26,
        target: null,
        life: 0.9
      });
    }

    const scanTargets = (ox, oz) => {
      const arr = lv.foes
        .filter((f) => f.alive && !f.hidden && Math.hypot(f.x - ox, f.z - oz) < 26)
        .sort((a, b) => {
          const alos = lv.level?.los?.(ox, 1.15, oz, a.x, 1.15, a.z) ? 0 : 1;
          const blos = lv.level?.los?.(ox, 1.15, oz, b.x, 1.15, b.z) ? 0 : 1;
          if (alos !== blos) return alos - blos;
          return Math.hypot(a.x - ox, a.z - oz) - Math.hypot(b.x - ox, b.z - oz);
        });
      return arr;
    };

    let t = 0;
    let livingCache = scanTargets(sx, sz);
    let nextScanAt = 0.12;
    activeFx.push({
      update(dt) {
        t += dt;
        let aliveCount = 0;
        const pNow = lv.player;
        const pxNow = doDmg && pNow ? pNow.x : sx;
        const pzNow = doDmg && pNow ? pNow.z : sz;
        if (t >= nextScanAt) {
          nextScanAt = t + 0.12;
          livingCache = scanTargets(pxNow, pzNow);
        }
        const emitTracer = (frameParity & 1) === 0;

        for (let i = 0; i < blades.length; i++) {
          const b = blades[i];
          if (b.done) continue;
          aliveCount++;
          if (t < b.launchAt) {
            const u = (i / (blades.length - 1 || 1)) * 2 - 1;
            let hx = pxNow - fx * 0.45 + rx * u * 1.15;
            let hz = pzNow - fz * 0.45 + rz * u * 1.15;
            if (lv.level && !lv.level.free(hx, hz, 0.16)) { hx = pxNow; hz = pzNow; }
            b.x = hx;
            b.y = 1.65 + (1 - Math.abs(u)) * 0.65 + Math.sin(t * 9 + i) * 0.08;
            b.z = hz;
            b.grp.position.set(b.x, b.y, b.z);
            const tgt = livingCache.length ? livingCache[i % livingCache.length] : null;
            const tx = tgt ? tgt.x : pxNow + fx * 10;
            const ty = tgt ? tgt.cy : 1.05;
            const tz = tgt ? tgt.z : pzNow + fz * 10;
            b.grp.lookAt(tx, ty, tz);
            continue;
          }
          if (!b.launched) {
            b.launched = true;
            // Ensure blade never launches from inside a wall behind player
            if (lv.level && !lv.level.free(b.x, b.z, 0.14)) {
              b.x = pxNow;
              b.z = pzNow;
            }
            const tgt = livingCache.length ? livingCache[i % livingCache.length] : null;
            b.target = tgt;
            const tx = tgt ? tgt.x : b.x + fx * 14;
            const ty = tgt ? tgt.cy : 1.05;
            const tz = tgt ? tgt.z : b.z + fz * 14;
            const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z;
            const d = Math.hypot(dx, dy, dz) || 1;
            const spd = 29;
            b.vx = dx / d * spd; b.vy = dy / d * spd; b.vz = dz / d * spd;
            b.grp.lookAt(tx, ty, tz);
            lv.sfxGap?.('zap', b.x, b.z, 0.45, 0.04);
          }

          b.flightT += dt;
          b.life -= dt;
          if (!b.target || !b.target.alive) {
            if (!livingCache.length) livingCache = scanTargets(b.x, b.z);
            b.target = livingCache.find((f) => f.alive && !f.hidden) || null;
          }
          if (b.target && b.target.alive) {
            const dx = b.target.x - b.x, dy = b.target.cy - b.y, dz = b.target.z - b.z;
            const d = Math.hypot(dx, dy, dz) || 1;
            const spd = 30;
            b.vx = dx / d * spd; b.vy = dy / d * spd; b.vz = dz / d * spd;
            b.grp.lookAt(b.target.x, b.target.cy, b.target.z);
          }

          const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, nz = b.z + b.vz * dt;
          if (emitTracer) lv.fx.tracer?.(b.x, b.y, b.z, nx, ny, nz, [0.4, 2.2, 1.35], 0.08);

          let hitFoe = null;
          let bestHitD2 = Infinity;
          for (const f of lv.foes) {
            if (!f.alive || f.hidden) continue;
            const rHit = f.radius + 0.65;
            const d2 = segDistSq(b.x, b.z, nx, nz, f.x, f.z);
            if (d2 <= rHit * rHit && d2 < bestHitD2) { bestHitD2 = d2; hitFoe = f; }
          }
          if (hitFoe) {
            const hd = Math.hypot(b.vx, b.vz) || 1;
            lv.fx.sparks?.(hitFoe.x, hitFoe.cy, hitFoe.z, -b.vx / hd, 0.5, -b.vz / hd, 8, 6.0, 1.1, [0.4, 2.4, 1.4]);
            lv.fx.flash?.(hitFoe.x, hitFoe.cy, hitFoe.z, 0.4, 2.1, 1.3, 4.5, 0.16);
            hit?.(hitFoe, dmgPerBlade, b.vx / hd, b.vz / hd, 0.5);
            b.done = true;
            b.grp.visible = false;
            continue;
          }

          const wallBlocked = b.flightT > 0.06 && lv.level && !lv.level.free(nx, nz, 0.12);
          if (wallBlocked || b.life <= 0 || ny <= 0.08) {
            if (wallBlocked && lv.level?.ray) {
              const spd = Math.hypot(b.vx, b.vz) || 1;
              const m = safeRay(lv, b.x, Math.max(0.4, b.y), b.z, b.vx / spd, 0, b.vz / spd, 1.5);
              if (m && m.what !== 'none') {
                addWallMark(m.x, Math.max(0.4, b.y), m.z, m.nx, m.ny, m.nz, 'scorch', 0.9);
                lv.fx.sparks?.(m.x + m.nx * 0.05, Math.max(0.4, b.y), m.z + m.nz * 0.05, m.nx, 0.4, m.nz, 6, 5.2, 1, [0.4, 2.2, 1.3]);
              }
            }
            b.done = true;
            b.grp.visible = false;
            continue;
          }

          b.x = nx; b.y = ny; b.z = nz;
          b.grp.position.set(b.x, b.y, b.z);
        }
        return aliveCount > 0;
      },
      cleanup() {
        for (const b of blades) disposeObj(b.grp);
        bladeMat.dispose?.();
        coreMat.dispose?.();
      }
    });
  }

  // -------------------------------------------------------------------------
  // SPELL 3: FIREBALL & FLAME PILLAR (plasma_barrage)
  // -------------------------------------------------------------------------
  function castFireballPillar(lv, sx, sz, yaw, slotIdx, doDmg) {
    const mult = slotIdx === 2 ? 1.5 : 1;
    const upg = doDmg ? (window.__HC_SHOP?.getPowerMultById?.('plasma_barrage') || 1) : 1;
    const dmg = 78 * mult * upg * (doDmg ? (1 + 0.18 * (lv.player?.imp?.('target') || 0)) : 1);
    const hit = doDmg ? makeDamageFn(lv) : null;
    const angles = slotIdx === 2 ? [-0.36, -0.12, 0.12, 0.36] : [-0.26, 0, 0.26];

    lv.sfx?.('flare_throw', sx, sz, 1);
    lv.fx.flash?.(sx - Math.sin(yaw) * 0.6, 1.15, sz - Math.cos(yaw) * 0.6, 2.0, 0.85, 0.22, 6, 0.25);

    if (!vfxRoot || !T || !geoCache) return;

    const outerMat = makeGlowMat(2.2, 0.72, 0.16, null, 0.82, true);
    const coreMat = makeGlowMat(2.8, 2.2, 1.0, null, 0.98, true);
    const haloMat = makeGlowMat(2.2, 0.85, 0.2, 'glow', 0.8, true);

    const balls = angles.map((off) => {
      const a = yaw + off;
      const dx = -Math.sin(a), dz = -Math.cos(a);
      const grp = new T.Group();
      const outer = new T.Mesh(geoCache.ico, outerMat);
      const core = new T.Mesh(geoCache.ico, coreMat);
      core.scale.setScalar(0.58);
      const halo = new T.Mesh(geoCache.plane, haloMat);
      halo.scale.setScalar(1.9);
      halo.rotation.x = -Math.PI / 2;
      outer.frustumCulled = false; core.frustumCulled = false; halo.frustumCulled = false;
      grp.add(outer, core, halo);
      const bx = sx + dx * 0.28, by = 1.08, bz = sz + dz * 0.28;
      grp.position.set(bx, by, bz);
      vfxRoot.add(grp);
      return { grp, outer, x: bx, y: by, z: bz, dx, dz, speed: 23, age: 0, done: false };
    });

    activeFx.push({
      update(dt) {
        let anyAlive = false;
        let explodedThisFrame = 0;
        const emitTracer = (frameParity & 1) === 0;
        for (const b of balls) {
          if (b.done) continue;
          anyAlive = true;
          b.age += dt;
          b.outer.rotation.y += dt * 11;
          b.outer.rotation.x += dt * 7;

          const nx = b.x + b.dx * b.speed * dt;
          const nz = b.z + b.dz * b.speed * dt;
          if (emitTracer) lv.fx.tracer?.(b.x, b.y, b.z, nx, b.y, nz, [2.2, 0.95, 0.28], 0.1);
          if (Math.random() < dt * 20) {
            lv.fx.puff?.(0, b.x, b.y, b.z, { size: 0.24, grow: 0.5, life: 0.24, heat: 1, drag: 3 });
          }

          let impactHit = false;
          for (const f of lv.foes) {
            if (!f.alive || f.hidden) continue;
            const rHit = f.radius + 0.6;
            if (segDistSq(b.x, b.z, nx, nz, f.x, f.z) <= rHit * rHit) { impactHit = true; break; }
          }

          const m = safeRay(lv, b.x, b.y, b.z, b.dx, 0, b.dz, b.speed * dt + 0.35);
          const hitWall = !impactHit && b.age > 0.03 && m && m.what !== 'none' && m.t <= b.speed * dt + 0.25;

          if (impactHit || hitWall || b.age >= 0.58) {
            b.done = true;
            b.grp.visible = false;
            const ex = hitWall ? m.x - b.dx * 0.25 : nx;
            const ez = hitWall ? m.z - b.dz * 0.25 : nz;
            if (hitWall) addWallMark(m.x, b.y, m.z, m.nx, m.ny, m.nz, 'scorch', 1.45);
            scorchNearbyWall(lv, ex, b.y, ez, 'scorch');
            if (explodedThisFrame < 2) {
              lv.fx.explode?.(ex, 0.4, ez, { r: 1.15, fire: true, shake: 0.008 });
              explodedThisFrame++;
            }
            spawnFlamePillar(lv, ex, ez, 2.2 * (slotIdx === 2 ? 1.2 : 1), dmg, hit);
            continue;
          }

          b.x = nx; b.z = nz;
          b.grp.position.set(b.x, b.y, b.z);
        }
        return anyAlive;
      },
      cleanup() {
        for (const b of balls) disposeObj(b.grp);
        outerMat.dispose?.();
        coreMat.dispose?.();
        haloMat.dispose?.();
      }
    });
  }

  // -------------------------------------------------------------------------
  // SPELL 4: ROCK SPIKE WAVE (emp_shock) - Erupting Basalt Spikes + Magma Seams
  // -------------------------------------------------------------------------
  function castRockSpikeWave(lv, sx, sz, yaw, slotIdx, doDmg) {
    const mult = slotIdx === 2 ? 1.5 : 1;
    const upg = doDmg ? (window.__HC_SHOP?.getPowerMultById?.('emp_shock') || 1) : 1;
    const dmg = 85 * mult * upg * (doDmg ? (1 + 0.18 * (lv.player?.imp?.('target') || 0)) : 1);
    const hit = doDmg ? makeDamageFn(lv) : null;
    const hitFoes = new Set();

    lv.sfx?.('ram_crash', sx, sz, 1);
    lv.fx.flash?.(sx, 0.9, sz, 2.0, 0.95, 0.35, 7, 0.32);
    lv.fx.shake?.(0.012, 0.28);

    // Immediate point-blank quake hit so nearby enemies right in front/around Rin never get skipped
    if (hit) {
      const fx0 = -Math.sin(yaw), fz0 = -Math.cos(yaw);
      for (const f of lv.foes) {
        if (!f.alive || f.hidden || hitFoes.has(f)) continue;
        if (Math.hypot(f.x - sx, f.z - sz) <= f.radius + 1.65) {
          hitFoes.add(f);
          hit(f, dmg, fx0, fz0, 2.4 * mult);
        }
      }
    }

    if (!vfxRoot || !T || !geoCache) return;

    const lanes = slotIdx === 2 ? [-0.28, 0, 0.28] : [0];
    const perLane = slotIdx === 2 ? 5 : 7;
    const stepDist = slotIdx === 2 ? 1.65 : 1.35;
    const spikes = [];

    // Share 2 materials across all spikes in this cast (instead of 66 separate T.Mats!)
    const rockMat = new T.Mat({ color: 0x3b3532, transparent: true, opacity: 0.96, fog: false, side: 2 });
    const magmaMat = makeGlowMat(2.4, 0.95, 0.22, null, 0.9, true);

    for (const off of lanes) {
      const a = yaw + off;
      const fx = -Math.sin(a), fz = -Math.cos(a);
      const rx = Math.cos(a), rz = -Math.sin(a);
      let wallStop = 0;
      for (let i = 0; i < perLane; i++) {
        const dist = 1.05 + i * stepDist;
        const jitter = (Math.random() - 0.5) * 0.42;
        const px = sx + fx * dist + rx * jitter;
        const pz = sz + fz * dist + rz * jitter;
        if (lv.level && !lv.level.free(px, pz, 0.16)) {
          const m = safeRay(lv, px - fx * 0.8, 0.85, pz - fz * 0.8, fx, 0, fz, 1.3);
          if (m && m.what !== 'none') addWallMark(m.x, 0.75, m.z, m.nx, m.ny, m.nz, 'scorch', 1.25);
          wallStop++;
          if (wallStop >= 2) break;
          continue;
        }
        wallStop = 0;
        const grp = new T.Group();
        const rock = new T.Mesh(geoCache.rockSpike, rockMat);
        const magma = new T.Mesh(geoCache.rockSpike, magmaMat);
        magma.scale.set(0.58, 1.03, 0.58);
        rock.frustumCulled = false; magma.frustumCulled = false;
        grp.add(rock, magma);
        const sc = 0.72 + (i / perLane) * 0.75 + Math.random() * 0.2;
        grp.position.set(px, -0.2, pz);
        grp.rotation.set(-fz * 0.25 + (Math.random() - 0.5) * 0.2, Math.random() * 6.28, fx * 0.25 + (Math.random() - 0.5) * 0.2);
        grp.scale.setScalar(0.001);
        vfxRoot.add(grp);

        spikes.push({
          grp,
          idx: i,
          x: px, z: pz, fx, fz, scale: sc,
          delay: i * 0.036,
          triggered: false
        });
      }
    }

    if (!spikes.length) {
      rockMat.dispose?.();
      magmaMat.dispose?.();
      return;
    }

    let t = 0;
    const dur = 1.25;
    activeFx.push({
      update(dt) {
        t += dt;
        const gFade = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / (dur - 0.72)) : 1;
        magmaMat.opacity = 0.9 * gFade;
        rockMat.opacity = 0.96 * gFade;

        for (const sp of spikes) {
          const lt = t - sp.delay;
          if (lt <= 0) continue;
          if (!sp.triggered) {
            sp.triggered = true;
            if ((sp.idx & 1) === 0) addFloorMark(sp.x, sp.z, 'scorch', 0.7 * sp.scale, 0xffffff, false);
            lv.fx.dust?.(sp.x, sp.z, 2, 0.42, 2.0, 0, 0);
            lv.fx.sparks?.(sp.x, 0.45, sp.z, 0, 1, 0, 4, 5.2, 1, [2.2, 1.0, 0.25]);
            if (doDmg) {
              if (sp.idx % 3 === 0) lv.breakage?.blast(sp.x, 0.5, sp.z, 1.8, 120, 5);
              for (const f of lv.foes) {
                if (!f.alive || f.hidden || hitFoes.has(f)) continue;
                if (Math.hypot(f.x - sp.x, f.z - sp.z) <= f.radius + 1.25) {
                  hitFoes.add(f);
                  hit(f, dmg, sp.fx, sp.fz, 2.4 * mult);
                }
              }
            }
          }
          const pop = Math.min(1, lt / 0.075);
          const s = sp.scale * (1 - (1 - pop) ** 3) * (0.2 + 0.8 * gFade);
          sp.grp.position.y = -0.15 + 0.15 * pop - (1 - gFade) * 0.45;
          sp.grp.scale.setScalar(Math.max(0.001, s));
        }
        return t < dur;
      },
      cleanup() {
        for (const sp of spikes) disposeObj(sp.grp);
        rockMat.dispose?.();
        magmaMat.dispose?.();
      }
    });
  }

  // -------------------------------------------------------------------------
  // SPELL 5: ARCANE MISSILES (fury_boost) - Rapid Fire + Orbiting Homing Missiles
  // -------------------------------------------------------------------------
  function castArcaneMissiles(lv, sx, sz, yaw, slotIdx, doDmg) {
    const mult = slotIdx === 2 ? 1.5 : 1;
    const hit = doDmg ? makeDamageFn(lv) : null;

    if (doDmg && lv.player) {
      lv.player.mag[lv.player.gun] = lv.player.magSize(lv.player.gun);
      lv.player.gunState = 'ready';
      lv.boost = 'pRapid';
      lv.boostT = Math.round(7 * mult);
    }

    lv.sfx?.('pick_power', sx, sz, 1);
    lv.fx.flash?.(sx, 1.2, sz, 1.4, 0.65, 2.3, 6.5, 0.35);

    if (!vfxRoot || !T || !geoCache) return;

    const count = slotIdx === 2 ? 7 : 5;
    const upg = doDmg ? (window.__HC_SHOP?.getPowerMultById?.('fury_boost') || 1) : 1;
    const dmg = 52 * mult * upg * (doDmg ? (1 + 0.18 * (lv.player?.imp?.('target') || 0)) : 1);
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);

    const living = lv.foes
      .filter((f) => f.alive && !f.hidden && Math.hypot(f.x - sx, f.z - sz) < 25)
      .sort((a, b) => Math.hypot(a.x - sx, a.z - sz) - Math.hypot(b.x - sx, b.z - sz));

    const wallTarget = safeRay(lv, sx, 1.05, sz, fx, 0, fz, 14);
    const savedWall = wallTarget && wallTarget.what !== 'none'
      ? { x: wallTarget.x, z: wallTarget.z, nx: wallTarget.nx, ny: wallTarget.ny, nz: wallTarget.nz }
      : null;

    const coreMat = makeGlowMat(2.5, 1.8, 2.8, null, 0.96, true);
    const haloMat = makeGlowMat(1.6, 0.55, 2.6, 'glow', 0.9, true);

    const missiles = [];
    for (let i = 0; i < count; i++) {
      const grp = new T.Group();
      const orb = new T.Mesh(geoCache.ico, coreMat);
      orb.scale.setScalar(0.38);
      const halo = new T.Mesh(geoCache.plane, haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.scale.setScalar(1.1);
      orb.frustumCulled = false; halo.frustumCulled = false;
      grp.add(orb, halo);
      vfxRoot.add(grp);

      const tgt = living.length ? living[i % living.length] : null;
      const endX = tgt ? tgt.x : (savedWall ? savedWall.x : sx + fx * 11);
      const endY = tgt ? tgt.cy : 1.05;
      const endZ = tgt ? tgt.z : (savedWall ? savedWall.z : sz + fz * 11);

      const launchAt = 0.18 + i * 0.085;
      const sideSign = i % 2 ? 1 : -1;
      const p1Off = 1.6 + (i % 3) * 0.45;
      missiles.push({
        grp,
        tgt,
        endX, endY, endZ,
        p0x: sx, p0y: 1.8, p0z: sz,
        p1x: sx + rx * sideSign * p1Off, p1y: 2.8 + (i % 2) * 0.5, p1z: sz + rz * sideSign * p1Off,
        p2x: endX - fx * 1.4 + rx * sideSign * 1.1, p2y: 2.2, p2z: endZ - fz * 1.4 + rz * sideSign * 1.1,
        prevX: sx, prevY: 1.8, prevZ: sz,
        launchAt,
        flightDur: 0.38,
        sideSign,
        hitWallInfo: !tgt ? savedWall : null,
        done: false
      });
    }

    let t = 0;
    activeFx.push({
      update(dt) {
        t += dt;
        let aliveCount = 0;
        const pNow = lv.player;
        const cx = doDmg && pNow ? pNow.x : sx;
        const cz = doDmg && pNow ? pNow.z : sz;
        const emitTracer = (frameParity & 1) === 0;

        for (let i = 0; i < missiles.length; i++) {
          const m = missiles[i];
          if (m.done) continue;
          aliveCount++;

          if (t < m.launchAt) {
            const ang = (i / count) * Math.PI * 2 + t * 5.2;
            const r = 0.65;
            const x = cx + Math.cos(ang) * r;
            const y = 1.75 + Math.sin(t * 6 + i) * 0.14;
            const z = cz + Math.sin(ang) * r;
            m.p0x = x; m.p0y = y; m.p0z = z;
            m.p1x = x + (-Math.sin(yaw + m.sideSign * 0.9)) * 2.2;
            m.p1y = y + 1.2;
            m.p1z = z + (-Math.cos(yaw + m.sideSign * 0.9)) * 2.2;
            m.prevX = x; m.prevY = y; m.prevZ = z;
            m.grp.position.set(x, y, z);
            continue;
          }

          if (!m.tgt || !m.tgt.alive) {
            let bestF = null, bestD = 24;
            for (const f of lv.foes) {
              if (!f.alive || f.hidden) continue;
              const d = Math.hypot(f.x - m.prevX, f.z - m.prevZ);
              if (d < bestD) { bestD = d; bestF = f; }
            }
            if (bestF) m.tgt = bestF;
          }
          if (m.tgt && m.tgt.alive) {
            m.endX = m.tgt.x; m.endY = m.tgt.cy; m.endZ = m.tgt.z;
          }
          const u = Math.min(1, (t - m.launchAt) / m.flightDur);
          const k = u * u * (1.5 - 0.5 * u);
          const a = 1 - k;
          const x = a * a * a * m.p0x + 3 * a * a * k * m.p1x + 3 * a * k * k * m.p2x + k * k * k * m.endX;
          const y = a * a * a * m.p0y + 3 * a * a * k * m.p1y + 3 * a * k * k * m.p2y + k * k * k * m.endY;
          const z = a * a * a * m.p0z + 3 * a * a * k * m.p1z + 3 * a * k * k * m.p2z + k * k * k * m.endZ;

          if (emitTracer) lv.fx.tracer?.(m.prevX, m.prevY, m.prevZ, x, y, z, [1.8, 0.75, 2.5], 0.08);
          m.prevX = x; m.prevY = y; m.prevZ = z;
          m.grp.position.set(x, y, z);

          if (u >= 1) {
            m.done = true;
            m.grp.visible = false;
            lv.fx.flash?.(x, y, z, 1.5, 0.65, 2.3, 4.5, 0.16);
            lv.fx.sparks?.(x, y, z, 0, 1, 0, 6, 5.5, 1, [1.8, 0.8, 2.5]);
            lv.sfxGap?.('arc', x, z, 0.45, 0.05);
            if (m.tgt && m.tgt.alive) {
              const dx = m.tgt.x - cx, dz = m.tgt.z - cz, d = Math.hypot(dx, dz) || 1;
              hit?.(m.tgt, dmg, dx / d, dz / d, 0.35);
            } else if (hit) {
              for (const f of lv.foes) {
                if (!f.alive || f.hidden) continue;
                const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz);
                if (d <= 1.85 + f.radius) { hit(f, dmg * 0.85, dx / (d || 1), dz / (d || 1), 0.35); }
              }
              if (m.hitWallInfo) {
                const w = m.hitWallInfo;
                addWallMark(w.x, Math.max(0.4, y), w.z, w.nx, w.ny, w.nz, 'scorch', 0.95);
              }
            }
          }
        }
        return aliveCount > 0;
      },
      cleanup() {
        for (const m of missiles) disposeObj(m.grp);
        coreMat.dispose?.();
        haloMat.dispose?.();
      }
    });
  }

  // -------------------------------------------------------------------------
  // SPELL 6: SKY METEOR (orbital_strike) - Giant Blazing Meteors + Shockwave Craters
  // -------------------------------------------------------------------------
  function castSkyMeteor(lv, sx, sz, yaw, slotIdx, doDmg) {
    const mult = slotIdx === 2 ? 1.5 : 1;
    const upg = doDmg ? (window.__HC_SHOP?.getPowerMultById?.('orbital_strike') || 1) : 1;
    const dmg = 160 * mult * upg * (doDmg ? (1 + 0.18 * (lv.player?.imp?.('target') || 0)) : 1);
    const hit = doDmg ? makeDamageFn(lv) : null;
    const count = slotIdx === 2 ? 4 : 3;

    lv.sfx?.('overdrive', sx, sz, 0.9);

    if (!vfxRoot || !T || !geoCache) return;

    const living = lv.foes
      .filter((f) => f.alive && !f.hidden && Math.hypot(f.x - sx, f.z - sz) < 26)
      .sort((a, b) => {
        const alos = lv.level?.los?.(sx, 1.15, sz, a.x, 1.15, a.z) ? 0 : 1;
        const blos = lv.level?.los?.(sx, 1.15, sz, b.x, 1.15, b.z) ? 0 : 1;
        if (alos !== blos) return alos - blos;
        return Math.hypot(a.x - sx, a.z - sz) - Math.hypot(b.x - sx, b.z - sz);
      });

    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rockMat = new T.Mat({ color: 0x30140a, transparent: true, opacity: 0.98, fog: false });
    const glowMat = makeGlowMat(2.5, 0.92, 0.22, null, 0.92, true);
    const coronaMat = makeGlowMat(2.2, 0.55, 0.15, 'glow', 0.85, true);
    const warnMat = makeGlowMat(2.4, 0.6, 0.18, 'seal', 0.88, true);

    const meteors = [];
    for (let i = 0; i < count; i++) {
      const f = living.length ? living[i % living.length] : null;
      let tx = f ? f.x : sx + fx * (5.5 + i * 2.6);
      let tz = f ? f.z : sz + fz * (5.5 + i * 2.6);
      if (!f && lv.level && !lv.level.free(tx, tz, 0.3)) {
        const m = safeRay(lv, sx, 1.0, sz, fx, 0, fz, 12);
        if (m && m.what !== 'none') { tx = m.x - fx * 0.6; tz = m.z - fz * 0.6; }
      }

      const startX = tx + 4.8, startY = 14.5, startZ = tz - 6.8;
      const grp = new T.Group();
      const body = new T.Mesh(geoCache.ico, rockMat);
      body.scale.setScalar(1.35);
      const molten = new T.Mesh(geoCache.ico, glowMat);
      molten.scale.setScalar(1.44);
      const corona = new T.Mesh(geoCache.plane, coronaMat);
      corona.scale.setScalar(3.4);
      corona.rotation.x = -Math.PI / 2;
      body.frustumCulled = false; molten.frustumCulled = false; corona.frustumCulled = false;
      grp.add(body, molten, corona);
      grp.position.set(startX, startY, startZ);
      vfxRoot.add(grp);

      const warn = new T.Mesh(geoCache.plane, warnMat);
      warn.rotation.x = -Math.PI / 2;
      warn.position.set(tx, 0.05, tz);
      warn.scale.setScalar(4.8);
      warn.frustumCulled = false;
      vfxRoot.add(warn);

      meteors.push({
        grp, warn, tgt: f,
        tx, tz, startX, startY, startZ,
        prevX: startX, prevY: startY, prevZ: startZ,
        delay: i * 0.16,
        fallDur: 0.32,
        hitDone: false
      });
    }

    let t = 0;
    activeFx.push({
      update(dt) {
        t += dt;
        let pending = 0;
        warnMat.opacity = 0.55 + 0.35 * Math.sin(t * 14);
        const emitTracer = (frameParity & 1) === 0;

        for (const mt of meteors) {
          if (mt.hitDone) continue;
          pending++;
          const lt = t - mt.delay;
          if (mt.tgt && mt.tgt.alive && lt < mt.fallDur * 0.45) {
            mt.tx = mt.tgt.x;
            mt.tz = mt.tgt.z;
            mt.startX = mt.tx + 4.8;
            mt.startZ = mt.tz - 6.8;
            mt.warn.position.set(mt.tx, 0.05, mt.tz);
          }
          mt.warn.rotation.z += dt * 2.2;
          if (lt < 0) {
            mt.grp.visible = false;
            continue;
          }
          mt.grp.visible = true;
          const u = Math.min(1, lt / mt.fallDur);
          const k = u * u;
          const x = mt.startX + (mt.tx - mt.startX) * k;
          const y = mt.startY + (0.38 - mt.startY) * k;
          const z = mt.startZ + (mt.tz - mt.startZ) * k;

          mt.grp.position.set(x, y, z);
          mt.grp.rotation.x += dt * 8;
          mt.grp.rotation.y += dt * 10;
          if (emitTracer) lv.fx.tracer?.(mt.prevX, mt.prevY, mt.prevZ, x, y, z, [2.6, 1.15, 0.32], 0.2);
          if (Math.random() < dt * 18) lv.fx.puff?.(0, x, y, z, { size: 0.4, grow: 0.85, life: 0.32, heat: 1, drag: 2.5 });
          mt.prevX = x; mt.prevY = y; mt.prevZ = z;

          if (u >= 1) {
            mt.hitDone = true;
            mt.grp.visible = false;
            mt.warn.visible = false;

            const rad = 3.4 * (slotIdx === 2 ? 1.2 : 1);
            lv.whiteFlash = Math.max(lv.whiteFlash || 0, 0.11);
            lv.fx.shake?.(0.016, 0.36);
            lv.fx.explode?.(mt.tx, 0.45, mt.tz, { r: 1.75, fire: true, shake: 0.014 });
            lv.fx.flash?.(mt.tx, 1.2, mt.tz, 2.5, 1.1, 0.35, 9, 0.42);
            lv.fx.sparks?.(mt.tx, 0.6, mt.tz, 0, 1, 0, 14, 8.0, 1.3, [2.4, 1.1, 0.3]);
            lv.sfxGap?.('explode_big', mt.tx, mt.tz, 0.9, 0.08);

            addFloorMark(mt.tx, mt.tz, 'scorch', rad * 0.85, 0xffffff, false);
            spawnShockRing(mt.tx, 0.09, mt.tz, rad * 1.4, 2.5, 1.05, 0.28, 0.52);
            scorchNearbyWall(lv, mt.tx, 0.95, mt.tz, 'scorch');

            if (doDmg) {
              lv.breakage?.blast(mt.tx, 0.5, mt.tz, rad, 180, 6);
              for (const f of lv.foes) {
                if (!f.alive || f.hidden) continue;
                const dx = f.x - mt.tx, dz = f.z - mt.tz, d = Math.hypot(dx, dz);
                if (d <= rad + f.radius) {
                  hit(f, dmg, dx / (d || 1), dz / (d || 1), 1.0);
                }
              }
            }
          }
        }
        return pending > 0;
      },
      cleanup() {
        for (const mt of meteors) {
          disposeObj(mt.grp);
          disposeObj(mt.warn);
        }
        rockMat.dispose?.();
        glowMat.dispose?.();
        coronaMat.dispose?.();
        warnMat.dispose?.();
      }
    });
  }

  function castSpell(lv, id, slotIdx, doDmg = true) {
    if (!lv || !lv.player) return false;
    const p = lv.player;
    const yaw = typeof p.shownYaw === 'function' ? p.shownYaw() : p.yaw;
    return playAt(lv, id, p.x, p.z, yaw, slotIdx, doDmg);
  }

  function playAt(lv, id, x, z, yaw, slotIdx, doDmg = false) {
    if (id === 'cryo_nova') { castIceLances(lv, x, z, yaw, slotIdx, doDmg); return true; }
    if (id === 'aegis_pulse') { castSpiritBlades(lv, x, z, yaw, slotIdx, doDmg); return true; }
    if (id === 'plasma_barrage') { castFireballPillar(lv, x, z, yaw, slotIdx, doDmg); return true; }
    if (id === 'emp_shock') { castRockSpikeWave(lv, x, z, yaw, slotIdx, doDmg); return true; }
    if (id === 'fury_boost') { castArcaneMissiles(lv, x, z, yaw, slotIdx, doDmg); return true; }
    if (id === 'orbital_strike') { castSkyMeteor(lv, x, z, yaw, slotIdx, doDmg); return true; }
    return false;
  }

  function tick(dt, lv) {
    frameParity++;
    if (warmGroup) clearWarm();
    if (!activeFx.length || !lv) return;
    for (let i = activeFx.length - 1; i >= 0; i--) {
      let keep = false;
      try {
        keep = activeFx[i].update(dt);
      } catch (err) {
        console.error('[VFX] spell update error:', err);
        keep = false;
      }
      if (!keep) {
        try { activeFx[i].cleanup?.(); } catch {}
        activeFx.splice(i, 1);
      }
    }
  }

  window.__HC_VFX = {
    setupFloor,
    clearWarm,
    setVisible: (v) => { if (vfxRoot) vfxRoot.visible = !!v; },
    addWallMark,
    addFloorMark,
    castSpell,
    playPeerSpell: (lv, id, x, z, yaw, slot) => playAt(lv, id, x, z, yaw, slot || 0, false),
    tick
  };
})();
