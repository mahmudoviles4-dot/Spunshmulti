import * as THREE from 'three';
import type {
  CharacterAnimState,
  CharacterCustomization,
  ItemId,
} from '../shared/types.ts';
import {
  createFaceTexture,
  createNameTagTexture,
  createShirtTexture,
} from './textures.ts';

/**
 * Composite cartoon 3D character rig with full customization, animated facial
 * expressions, procedural locomotion/ragdoll/emote animations, and held item meshes.
 */
export class CartoonCharacter {
  public readonly root = new THREE.Group();
  public readonly bodyPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private hairGroup = new THREE.Group();
  private hatGroup = new THREE.Group();
  private glassesGroup = new THREE.Group();
  private accessoryGroup = new THREE.Group();
  private itemGroup = new THREE.Group();
  private balloonMesh: THREE.Mesh | null = null;
  private rocketGroup: THREE.Group | null = null;
  private nameSprite: THREE.Sprite | null = null;

  private skinMat: THREE.MeshStandardMaterial;
  private shirtMat: THREE.MeshStandardMaterial;
  private pantsMat: THREE.MeshStandardMaterial;
  private shoesMat: THREE.MeshStandardMaterial;
  private faceMat: THREE.MeshBasicMaterial;

  private customization: CharacterCustomization;
  private activeFaceOverride: 'ouch' | 'victory' | null = null;
  private currentItem: ItemId | null = null;
  private phaseOffset = Math.random() * Math.PI * 2;
  private lastName = '';

  constructor(customization: CharacterCustomization, name?: string) {
    this.customization = { ...customization };
    this.root.add(this.bodyPivot);

    this.skinMat = new THREE.MeshStandardMaterial({
      color: customization.skinColor,
      roughness: 0.55,
      metalness: 0.0,
    });
    this.shirtMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: createShirtTexture(customization.shirtColor, customization.shirtPattern),
      roughness: 0.65,
      metalness: 0.05,
    });
    this.pantsMat = new THREE.MeshStandardMaterial({
      color: customization.pantsColor,
      roughness: 0.72,
      metalness: 0.02,
    });
    this.shoesMat = new THREE.MeshStandardMaterial({
      color: customization.shoesColor,
      roughness: 0.35,
      metalness: 0.12,
    });
    this.faceMat = new THREE.MeshBasicMaterial({
      map: createFaceTexture(customization.faceStyle, null),
      transparent: true,
      depthWrite: false,
    });

    this.buildBody();
    this.applyCustomization(customization, name);
  }

  private buildBody(): void {
    // Grounded at bottom-center (legs touch y = 0 when bodyPivot.position.y = 0)
    // Hips / Shorts
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.39, 0.28, 16), this.pantsMat);
    hips.position.y = 0.62;
    hips.castShadow = true;
    hips.receiveShadow = true;
    this.bodyPivot.add(hips);

    // Torso (rounded bean/capsule torso for lovable cartoon silhouette)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.36, 10, 18), this.shirtMat);
    torso.position.y = 1.0;
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.bodyPivot.add(torso);

    // Belt accent
    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(0.405, 0.05, 8, 24),
      new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.4, metalness: 0.25 }),
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.72;
    this.bodyPivot.add(belt);

    // Head
    this.headGroup.position.set(0, 1.56, 0);
    this.bodyPivot.add(this.headGroup);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.39, 20, 18), this.skinMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    this.headGroup.add(headMesh);

    // Ears
    const earGeo = new THREE.SphereGeometry(0.085, 10, 10);
    const earL = new THREE.Mesh(earGeo, this.skinMat);
    earL.position.set(-0.39, -0.02, 0);
    const earR = new THREE.Mesh(earGeo, this.skinMat);
    earR.position.set(0.39, -0.02, 0);
    this.headGroup.add(earL, earR);

    // Nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), this.skinMat);
    nose.position.set(0, -0.02, 0.38);
    this.headGroup.add(nose);

    // Curved face decal centered on front (+Z, phi = PI/2)
    const faceGeo = new THREE.SphereGeometry(0.396, 20, 16, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.26, Math.PI * 0.48);
    const faceMesh = new THREE.Mesh(faceGeo, this.faceMat);
    this.headGroup.add(faceMesh);

    this.headGroup.add(this.hairGroup, this.hatGroup, this.glassesGroup);
    this.bodyPivot.add(this.accessoryGroup);

    // Arms
    this.leftArm.position.set(-0.5, 1.16, 0);
    this.rightArm.position.set(0.5, 1.16, 0);
    const sleeveGeo = new THREE.CapsuleGeometry(0.125, 0.28, 6, 12);
    const handGeo = new THREE.SphereGeometry(0.12, 12, 10);

    const lSleeve = new THREE.Mesh(sleeveGeo, this.shirtMat);
    lSleeve.position.y = -0.18;
    lSleeve.castShadow = true;
    const lHand = new THREE.Mesh(handGeo, this.skinMat);
    lHand.position.y = -0.4;
    lHand.castShadow = true;
    this.leftArm.add(lSleeve, lHand);

    const rSleeve = new THREE.Mesh(sleeveGeo, this.shirtMat);
    rSleeve.position.y = -0.18;
    rSleeve.castShadow = true;
    const rHand = new THREE.Mesh(handGeo, this.skinMat);
    rHand.position.y = -0.4;
    rHand.castShadow = true;
    this.rightArm.add(rSleeve, rHand, this.itemGroup);
    this.itemGroup.position.set(0.05, -0.42, 0.16);

    this.bodyPivot.add(this.leftArm, this.rightArm);

    // Legs
    this.leftLeg.position.set(-0.2, 0.56, 0);
    this.rightLeg.position.set(0.2, 0.56, 0);
    const legGeo = new THREE.CapsuleGeometry(0.13, 0.24, 6, 12);
    const shoeGeo = new THREE.BoxGeometry(0.24, 0.16, 0.34);

    const lLegMesh = new THREE.Mesh(legGeo, this.pantsMat);
    lLegMesh.position.y = -0.22;
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(shoeGeo, this.shoesMat);
    lShoe.position.set(0, -0.46, 0.06);
    lShoe.castShadow = true;
    this.leftLeg.add(lLegMesh, lShoe);

    const rLegMesh = new THREE.Mesh(legGeo, this.pantsMat);
    rLegMesh.position.y = -0.22;
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(shoeGeo, this.shoesMat);
    rShoe.position.set(0, -0.46, 0.06);
    rShoe.castShadow = true;
    this.rightLeg.add(rLegMesh, rShoe);

    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Giant balloon buff (hidden until active)
    const bGeo = new THREE.SphereGeometry(0.75, 16, 14);
    const bMat = new THREE.MeshPhysicalMaterial({
      color: '#FF70A6',
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 0.9,
    });
    this.balloonMesh = new THREE.Mesh(bGeo, bMat);
    this.balloonMesh.position.set(0, 2.95, 0);
    this.balloonMesh.visible = false;
    this.root.add(this.balloonMesh);

    // Rocket pack buff (hidden until active)
    this.rocketGroup = new THREE.Group();
    const rCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.15, 0.55, 12),
      new THREE.MeshStandardMaterial({ color: '#FB8500', roughness: 0.35, metalness: 0.5 }),
    );
    rCyl.position.set(-0.16, 1.0, -0.48);
    const rCyl2 = rCyl.clone();
    rCyl2.position.x = 0.16;
    const coneMat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.3 });
    const cone1 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 12), coneMat);
    cone1.position.set(-0.16, 1.38, -0.48);
    const cone2 = cone1.clone();
    cone2.position.x = 0.16;
    this.rocketGroup.add(rCyl, rCyl2, cone1, cone2);
    this.rocketGroup.visible = false;
    this.bodyPivot.add(this.rocketGroup);
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      const child = g.children[0];
      g.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }
  }

  public applyCustomization(c: CharacterCustomization, name?: string): void {
    this.customization = { ...c };
    this.skinMat.color.set(c.skinColor);
    if (this.shirtMat.map) this.shirtMat.map.dispose();
    this.shirtMat.map = createShirtTexture(c.shirtColor, c.shirtPattern);
    this.shirtMat.needsUpdate = true;
    this.pantsMat.color.set(c.pantsColor);
    this.shoesMat.color.set(c.shoesColor);
    this.updateFaceTexture(this.activeFaceOverride);

    this.buildHair(c);
    this.buildHat(c);
    this.buildGlasses(c);
    this.buildAccessory(c);

    if (name !== undefined && name !== this.lastName) {
      this.setNameTag(name, c.shirtColor);
    }
  }

  public setNameTag(name: string, accentColor = '#FFFFFF'): void {
    this.lastName = name;
    if (this.nameSprite) {
      this.nameSprite.material.map?.dispose();
      this.nameSprite.material.dispose();
      this.root.remove(this.nameSprite);
      this.nameSprite = null;
    }
    if (!name) return;
    const tex = createNameTagTexture(name, accentColor);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(0, 2.55, 0);
    sprite.scale.set(2.2, 0.55, 1);
    this.nameSprite = sprite;
    this.root.add(sprite);
  }

  private updateFaceTexture(override: 'ouch' | 'victory' | null): void {
    if (this.faceMat.map) this.faceMat.map.dispose();
    this.faceMat.map = createFaceTexture(this.customization.faceStyle, override);
    this.faceMat.needsUpdate = true;
  }

  private buildHair(c: CharacterCustomization): void {
    this.clearGroup(this.hairGroup);
    if (c.hairStyle === 'bald') return;
    const mat = new THREE.MeshStandardMaterial({ color: c.hairColor, roughness: 0.78 });
    if (c.hairStyle === 'afro') {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.47, 16, 14), mat);
      m.position.set(0, 0.16, -0.04);
      m.castShadow = true;
      this.hairGroup.add(m);
    } else if (c.hairStyle === 'spiky') {
      for (let i = 0; i < 6; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 8), mat);
        const a = (i / 6) * Math.PI * 2;
        spike.position.set(Math.cos(a) * 0.18, 0.38, Math.sin(a) * 0.18);
        spike.rotation.z = -Math.cos(a) * 0.45;
        spike.rotation.x = Math.sin(a) * 0.45;
        this.hairGroup.add(spike);
      }
    } else if (c.hairStyle === 'mohawk') {
      for (let i = -2; i <= 2; i++) {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 6), mat);
        fin.position.set(0, 0.4 - Math.abs(i) * 0.05, i * 0.12);
        fin.rotation.x = i * 0.25;
        this.hairGroup.add(fin);
      }
    } else if (c.hairStyle === 'ponytail') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
      cap.position.y = 0.05;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 10), mat);
      tail.position.set(0, 0.05, -0.52);
      tail.rotation.x = -2.2;
      this.hairGroup.add(cap, tail);
    } else if (c.hairStyle === 'curly') {
      for (let i = 0; i < 8; i++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat);
        const a = (i / 8) * Math.PI * 2;
        puff.position.set(Math.cos(a) * 0.26, 0.3, Math.sin(a) * 0.22);
        this.hairGroup.add(puff);
      }
    }
  }

  private buildHat(c: CharacterCustomization): void {
    this.clearGroup(this.hatGroup);
    if (c.hatStyle === 'none') return;
    const mat = new THREE.MeshStandardMaterial({ color: c.hatColor, roughness: 0.48, metalness: 0.08 });
    if (c.hatStyle === 'cap') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.41, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mat);
      dome.position.y = 0.08;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.36), mat);
      brim.position.set(0, 0.12, 0.35);
      brim.rotation.x = 0.1;
      this.hatGroup.add(dome, brim);
    } else if (c.hatStyle === 'bucket') {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.28, 16), mat);
      top.position.y = 0.34;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.05, 18), mat);
      brim.position.y = 0.22;
      this.hatGroup.add(top, brim);
    } else if (c.hatStyle === 'chef') {
      const white = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.7 });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.35, 0.2, 16), white);
      band.position.y = 0.32;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), white);
      puff.position.y = 0.52;
      puff.scale.set(1.15, 0.85, 1.15);
      this.hatGroup.add(band, puff);
    } else if (c.hatStyle === 'crown') {
      const gold = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.22, metalness: 0.85 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.22, 8), gold);
      base.position.y = 0.34;
      this.hatGroup.add(base);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const pt = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), gold);
        pt.position.set(Math.cos(a) * 0.28, 0.52, Math.sin(a) * 0.28);
        this.hatGroup.add(pt);
      }
    } else if (c.hatStyle === 'wizard') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.06, 16), mat);
      brim.position.y = 0.26;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.78, 12), mat);
      cone.position.set(0, 0.65, -0.05);
      cone.rotation.x = -0.18;
      this.hatGroup.add(brim, cone);
    } else if (c.hatStyle === 'viking') {
      const steel = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.3, metalness: 0.75 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), steel);
      dome.position.y = 0.1;
      const hornMat = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.45 });
      const hL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 8), hornMat);
      hL.position.set(-0.46, 0.32, 0);
      hL.rotation.z = 1.0;
      const hR = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 8), hornMat);
      hR.position.set(0.46, 0.32, 0);
      hR.rotation.z = -1.0;
      this.hatGroup.add(dome, hL, hR);
    }
  }

  private buildGlasses(c: CharacterCustomization): void {
    this.clearGroup(this.glassesGroup);
    if (c.glassesStyle === 'none') return;
    const frameMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.3, metalness: 0.5 });
    if (c.glassesStyle === 'shades') {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.08), frameMat);
      l.position.set(-0.14, 0.05, 0.38);
      const r = l.clone();
      r.position.x = 0.14;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.05), frameMat);
      bridge.position.set(0, 0.07, 0.39);
      this.glassesGroup.add(l, r, bridge);
    } else if (c.glassesStyle === 'nerd') {
      const rim = new THREE.TorusGeometry(0.11, 0.025, 8, 16);
      const l = new THREE.Mesh(rim, frameMat);
      l.position.set(-0.14, 0.05, 0.39);
      const r = l.clone();
      r.position.x = 0.14;
      this.glassesGroup.add(l, r);
    } else if (c.glassesStyle === 'cyclops') {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.13, 0.16),
        new THREE.MeshStandardMaterial({ color: '#00F5D4', roughness: 0.15, metalness: 0.7, emissive: '#0891B2', emissiveIntensity: 0.4 }),
      );
      visor.position.set(0, 0.05, 0.35);
      this.glassesGroup.add(visor);
    } else if (c.glassesStyle === 'star') {
      const starMat = new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.25, metalness: 0.5 });
      const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), starMat);
      l.position.set(-0.14, 0.05, 0.39);
      l.scale.z = 0.35;
      const r = l.clone();
      r.position.x = 0.14;
      this.glassesGroup.add(l, r);
    }
  }

  private buildAccessory(c: CharacterCustomization): void {
    this.clearGroup(this.accessoryGroup);
    if (c.accessoryStyle === 'none') return;
    if (c.accessoryStyle === 'backpack') {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.55, 0.28),
        new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.65 }),
      );
      pack.position.set(0, 1.02, -0.45);
      pack.castShadow = true;
      this.accessoryGroup.add(pack);
    } else if (c.accessoryStyle === 'bowtie') {
      const mat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.5 });
      const l = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 6), mat);
      l.position.set(-0.11, 1.24, 0.39);
      l.rotation.z = -Math.PI / 2;
      const r = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 6), mat);
      r.position.set(0.11, 1.24, 0.39);
      r.rotation.z = Math.PI / 2;
      this.accessoryGroup.add(l, r);
    } else if (c.accessoryStyle === 'cape') {
      const cape = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.85, 0.06),
        new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.85 }),
      );
      cape.position.set(0, 0.9, -0.45);
      cape.rotation.x = 0.16;
      this.accessoryGroup.add(cape);
    } else if (c.accessoryStyle === 'duck') {
      const yellow = new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.35 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), yellow);
      body.position.set(0.38, 1.38, -0.1);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), yellow);
      head.position.set(0.38, 1.54, -0.04);
      const beak = new THREE.Mesh(
        new THREE.ConeGeometry(0.045, 0.1, 6),
        new THREE.MeshStandardMaterial({ color: '#FB8500', roughness: 0.4 }),
      );
      beak.position.set(0.38, 1.53, 0.08);
      beak.rotation.x = Math.PI / 2;
      this.accessoryGroup.add(body, head, beak);
    } else if (c.accessoryStyle === 'halo') {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.045, 10, 24),
        new THREE.MeshStandardMaterial({ color: '#FDE047', emissive: '#FACC15', emissiveIntensity: 0.65, roughness: 0.2, metalness: 0.8 }),
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 2.15, 0);
      this.accessoryGroup.add(halo);
    }
  }

  public setItem(item: ItemId | null, timer: number): void {
    if (this.balloonMesh) this.balloonMesh.visible = item === 'balloon' && timer > 0;
    if (this.rocketGroup) this.rocketGroup.visible = item === 'rocket' && timer > 0;

    if (item === this.currentItem) return;
    this.currentItem = item;
    this.clearGroup(this.itemGroup);
    if (!item || item === 'balloon' || item === 'rocket' || item === 'spring-boots') return;

    if (item === 'hammer') {
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.72, 8),
        new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.4 }),
      );
      handle.rotation.x = Math.PI / 2;
      handle.position.z = 0.25;
      const head = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.56, 12),
        new THREE.MeshStandardMaterial({ color: '#FF4D6D', roughness: 0.3 }),
      );
      head.rotation.z = Math.PI / 2;
      head.position.z = 0.65;
      this.itemGroup.add(handle, head);
    } else if (item === 'boxing-glove') {
      const glove = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 12, 10),
        new THREE.MeshStandardMaterial({ color: '#E63946', roughness: 0.35 }),
      );
      glove.position.z = 0.2;
      glove.scale.set(1.05, 0.9, 1.2);
      this.itemGroup.add(glove);
    } else if (item === 'water-gun') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.22, 0.52),
        new THREE.MeshStandardMaterial({ color: '#00B4D8', roughness: 0.3 }),
      );
      body.position.z = 0.22;
      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.3 }),
      );
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.z = 0.52;
      this.itemGroup.add(body, nozzle);
    } else if (item === 'banana') {
      const ban = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.07, 8, 12, Math.PI * 1.1),
        new THREE.MeshStandardMaterial({ color: '#FFD60A', roughness: 0.4 }),
      );
      ban.rotation.x = 0.5;
      this.itemGroup.add(ban);
    } else if (item === 'sticky-bomb') {
      const bomb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 10),
        new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.3, metalness: 0.6 }),
      );
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#EF4444', emissive: '#EF4444', emissiveIntensity: 1.5 }),
      );
      tip.position.y = 0.24;
      this.itemGroup.add(bomb, tip);
    }
  }

  public animate(
    time: number,
    anim: CharacterAnimState,
    ragdollPitch = 0,
    ragdollRoll = 0,
    hitFlash = 0,
  ): void {
    const t = time + this.phaseOffset;

    // Face emotion override
    const wantOverride: 'ouch' | 'victory' | null =
      anim === 'ragdoll' ? 'ouch' : anim === 'victory' ? 'victory' : null;
    if (wantOverride !== this.activeFaceOverride) {
      this.activeFaceOverride = wantOverride;
      this.updateFaceTexture(wantOverride);
    }

    // Hit flash tint
    if (hitFlash > 0.05) {
      this.skinMat.emissive.set('#FFFFFF');
      this.skinMat.emissiveIntensity = hitFlash * 0.7;
    } else {
      this.skinMat.emissiveIntensity = 0;
    }

    // Reset baseline transforms
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.scale.set(1, 1, 1);
    this.headGroup.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0.12);
    this.rightArm.rotation.set(0, 0, -0.12);
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);

    if (anim === 'ragdoll') {
      this.bodyPivot.position.y = 0.9;
      this.bodyPivot.rotation.set(ragdollPitch, 0, ragdollRoll);
      this.leftArm.rotation.set(-2.2, 0, 0.8);
      this.rightArm.rotation.set(1.8, 0, -0.9);
      this.leftLeg.rotation.set(0.8, 0, 0.4);
      this.rightLeg.rotation.set(-0.9, 0, -0.35);
      return;
    }

    if (anim === 'getup') {
      this.bodyPivot.rotation.x = Math.sin(t * 14) * 0.35;
      this.bodyPivot.position.y = Math.abs(Math.sin(t * 9)) * 0.12;
      this.leftArm.rotation.x = -0.9;
      this.rightArm.rotation.x = -0.9;
      return;
    }

    if (anim === 'walk' || anim === 'run') {
      const spd = anim === 'run' ? 14 : 9.5;
      const amp = anim === 'run' ? 0.95 : 0.62;
      const swing = Math.sin(t * spd) * amp;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.95;
      this.rightArm.rotation.x = swing * 0.95;
      this.bodyPivot.position.y = Math.abs(Math.cos(t * spd)) * (anim === 'run' ? 0.16 : 0.08);
      this.bodyPivot.rotation.x = anim === 'run' ? 0.22 : 0.08;
      this.bodyPivot.rotation.z = Math.sin(t * spd) * 0.06;
    } else if (anim === 'jump') {
      this.bodyPivot.scale.set(0.92, 1.12, 0.92);
      this.leftArm.rotation.x = -2.4;
      this.rightArm.rotation.x = -2.4;
      this.leftLeg.rotation.x = -0.4;
      this.rightLeg.rotation.x = 0.35;
    } else if (anim === 'fall') {
      this.leftArm.rotation.set(-2.5, 0, 0.55 + Math.sin(t * 18) * 0.35);
      this.rightArm.rotation.set(-2.5, 0, -0.55 - Math.sin(t * 18) * 0.35);
      this.leftLeg.rotation.x = Math.sin(t * 16) * 0.5;
      this.rightLeg.rotation.x = -Math.sin(t * 16) * 0.5;
    } else if (anim === 'grab') {
      this.leftArm.rotation.x = -1.45;
      this.rightArm.rotation.x = -1.45;
      this.bodyPivot.rotation.x = 0.2;
    } else if (anim === 'victory' || anim === 'emote-wave') {
      this.bodyPivot.position.y = Math.abs(Math.sin(t * 7)) * 0.28;
      this.rightArm.rotation.set(0, 0, -2.5 + Math.sin(t * 14) * 0.45);
      this.leftArm.rotation.set(0, 0, anim === 'victory' ? 2.5 - Math.sin(t * 14) * 0.45 : 0.2);
      this.headGroup.rotation.z = Math.sin(t * 7) * 0.14;
    } else if (anim === 'emote-spin') {
      this.bodyPivot.rotation.y = t * 12;
      this.leftArm.rotation.z = 1.5;
      this.rightArm.rotation.z = -1.5;
    } else if (anim === 'emote-dance') {
      this.bodyPivot.position.y = Math.abs(Math.sin(t * 10)) * 0.2;
      this.bodyPivot.rotation.z = Math.sin(t * 5) * 0.22;
      this.leftArm.rotation.set(-0.9, 0, 1.2 + Math.sin(t * 10) * 0.7);
      this.rightArm.rotation.set(-0.9, 0, -1.2 + Math.sin(t * 10) * 0.7);
      this.leftLeg.rotation.z = Math.sin(t * 5) * 0.18;
      this.rightLeg.rotation.z = -Math.sin(t * 5) * 0.18;
    } else if (anim === 'emote-laugh') {
      this.bodyPivot.rotation.x = -0.25 + Math.sin(t * 20) * 0.12;
      this.leftArm.rotation.set(-1.1, 0, -0.4);
      this.rightArm.rotation.set(-1.1, 0, 0.4);
    } else {
      // Funny bouncy idle
      this.bodyPivot.position.y = Math.sin(t * 3.4) * 0.04;
      this.headGroup.rotation.z = Math.sin(t * 2.2) * 0.06;
      this.leftArm.rotation.z = 0.15 + Math.sin(t * 3.4) * 0.06;
      this.rightArm.rotation.z = -0.15 - Math.sin(t * 3.4) * 0.06;
    }
  }

  public dispose(): void {
    this.clearGroup(this.hairGroup);
    this.clearGroup(this.hatGroup);
    this.clearGroup(this.glassesGroup);
    this.clearGroup(this.accessoryGroup);
    this.clearGroup(this.itemGroup);
    if (this.nameSprite) {
      this.nameSprite.material.map?.dispose();
      this.nameSprite.material.dispose();
    }
    this.shirtMat.map?.dispose();
    this.shirtMat.dispose();
    this.skinMat.dispose();
    this.pantsMat.dispose();
    this.shoesMat.dispose();
    this.faceMat.map?.dispose();
    this.faceMat.dispose();
  }
}
