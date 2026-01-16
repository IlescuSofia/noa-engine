import { MeshBuilder, StandardMaterial, Color3 } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';

let noa = null;
let scene = null;
const mobs = [];

export const MOB_TYPES = {
    desert: {
        biome: 'desert',
        color: new Color3(0.95, 0.85, 0.55),
        clusterSize: [3, 6],
        temperament: null, // assigned once per world

        baseSpeed: null,
        scale: null,
    },
    plains: {
        biome: 'plains',
        color: new Color3(0.6, 0.4, 0.8),
        clusterSize: [4, 8],
        temperament: null,

        baseSpeed: null,
        scale: null,
    },
    forest: {
        biome: 'forest',
        color: new Color3(0.2, 0.7, 0.3),
        clusterSize: [2, 5],
        temperament: null,
    
        baseSpeed: null,
        scale: null,
    },
};

export function initMobSystem(noaEngine) {
    noa = noaEngine;
    scene = noa.rendering.getScene();

    for (const key in MOB_TYPES) {
        const species = MOB_TYPES[key];

        // 🎭 Temperament (1–3)
        species.temperament = 1 + Math.floor(Math.random() * 3);

        // 🏃 Species-wide speed
        species.baseSpeed = 0.02 + Math.random() * 0.06; // 0.02 → 0.06

        // 📦 Species-wide body shape
        const shapeType = Math.floor(Math.random() * 4);

        switch (shapeType) {
            case 0: // Tall
                species.scale = { x: 0.7, y: 2.2, z: 0.7 };
                break;
            case 1: // Squarish
                species.scale = { x: 1.1, y: 1.1, z: 1.1 };
                break;
            case 2: // Tiny
                species.scale = { x: 0.5, y: 0.6, z: 0.5 };
                break;
            case 3: // Bulky
                species.scale = { x: 1.4, y: 1.6, z: 1.4 };
                break;
        }

        console.log(
            `[MobSystem] ${key}`,
            'temperament:', species.temperament,
            'speed:', species.baseSpeed.toFixed(3),
            'scale:', species.scale
        );
    }

    noa.on('tick', onTick);
    console.log('[DEBUG] Mob system initialized');
}


    function getMobHalfHeight(mobType) {
    return mobType.scale.y / 2;
}


/**
 * Find the ground Y coordinate at (x, z)
 */
function findGroundY(x, z) {
    for (let y = 50; y > 0; y--) {
        if (noa.getBlock(x, y, z) !== 0) return y + 1;
    }
    return 10;
}

// AI constants
const GRAVITY = -0.2;
const TERMINAL_V = -0.5;
const MAX_STEP = 1.0;

// -------------------------
// Mob spawn function
// -------------------------
export function spawnMob(x, z, mobType) {
    if (!mobType) {
        console.warn('[MobSystem] spawnMob called without mobType');
        return;
    }

    const halfHeight = getMobHalfHeight(mobType);
const mobY = findGroundY(x, z) + halfHeight;


    // 🎭 Random temperament if not provided
    const finalTemperament = mobType.temperament; // 1 = Aggressive, 2 = Passive, 3 = Flee
    console.log('[DEBUG] Spawning', mobType.biome, 'mob at', x, mobY, z, 'temperament:', finalTemperament);

    // -------------------------
    // Visual mesh
    // -------------------------
    const box = MeshBuilder.CreateBox('mob-box', { size: 1 }, scene);
    const s = mobType.scale;
    box.scaling.set(s.x, s.y, s.z);


    const mat = noa.rendering.makeStandardMaterial('mobMat');
    mat.diffuseColor = mobType.color.clone();
    mat.emissiveColor = mobType.color.scale(0.3);
    box.material = mat;

    // -------------------------
    // NOA entity (no physics)
    // -------------------------
    const mob = noa.entities.add([x + 0.5, mobY, z + 0.5], 0.8, 1.8);
    noa.entities.addComponent(mob, 'mesh', { mesh: box });

    // -------------------------
    // AI data
    // -------------------------
    mobs.push({
        id: mob,
        targetX: x + 0.5,
        targetZ: z + 0.5,
        speed: mobType.baseSpeed,
        waitTime: 0,
        vy: 0, // vertical physics
        temperament: finalTemperament,
        radius: 25,
        biome: mobType.biome,
        species: mobType,
    });

    console.log('[DEBUG] Mob added:', mobs[mobs.length - 1]);
}

// -------------------------
// AI tick
// -------------------------
function onTick() {
    const playerPos = noa.entities.getPosition(noa.playerEntity);

    for (const mobData of mobs) {
        const pos = noa.entities.getPosition(mobData.id);

        // Wait timer
        if (mobData.waitTime > 0) {
            mobData.waitTime--;
            continue;
        }

        let targetX = mobData.targetX;
        let targetZ = mobData.targetZ;

        const dxP = playerPos[0] - pos[0];
        const dzP = playerPos[2] - pos[2];
        const distP = Math.sqrt(dxP * dxP + dzP * dzP);

        // --- TEMPERAMENT LOGIC ---
        switch (mobData.temperament) {
            case 1: // Aggressive
                if (distP <= mobData.radius) {
                    targetX = playerPos[0];
                    targetZ = playerPos[2];
                }
                break;
            case 2: // Passive (ignore player)
                break;
            case 3: // Flee
                if (distP <= mobData.radius) {
                    targetX = pos[0] - dxP;
                    targetZ = pos[2] - dzP;
                }
                break;
        }

        // --- Wander target selection if close ---
        const dx = targetX - pos[0];
        const dz = targetZ - pos[2];
        const dist = Math.sqrt(dx * dx + dz * dz);

        if (dist < 0.3) {
            const angle = Math.random() * Math.PI * 2;
            const radius = 1 + Math.random() * 3;
            mobData.targetX = pos[0] + Math.cos(angle) * radius;
            mobData.targetZ = pos[2] + Math.sin(angle) * radius;
            mobData.waitTime = 20 + Math.floor(Math.random() * 40);
            continue;
        }

        // --- Horizontal movement ---
        const speed = mobData.speed;
        const nextX = pos[0] + (dx / dist) * speed;
        const nextZ = pos[2] + (dz / dist) * speed;

        // --- Ground height at new position ---
        const halfHeight = mobData.species.scale.y / 2;
        const groundY = findGroundY(Math.floor(nextX), Math.floor(nextZ)) + halfHeight;


        // --- STEP / FALL logic ---
        let newY = pos[1];

        if (groundY > pos[1] && groundY - pos[1] <= MAX_STEP) {
            newY = groundY;
            mobData.vy = 0;
        } else if (groundY < pos[1] - 0.01) {
            mobData.vy += GRAVITY;
            if (mobData.vy < TERMINAL_V) mobData.vy = TERMINAL_V;
            newY += mobData.vy;
            if (newY <= groundY) {
                newY = groundY;
                mobData.vy = 0;
            }
        } else {
            mobData.vy = 0;
            newY = groundY;
        }

        // --- Update position ---
        noa.entities.setPosition(mobData.id, [nextX, newY, nextZ]);
    }
}
