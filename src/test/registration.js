import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Vector3, Matrix } from '@babylonjs/core/Maths/math'
import { Engine } from 'noa-engine'
import { createNoise3D } from 'simplex-noise'
import { StandardMaterial, Texture } from '@babylonjs/core/Materials'
import { spawnMob, initMobSystem } from './mobs/mobManager'
import { MOB_TYPES } from './mobs/mobManager'



const opts = {
    debug: true,
    showFPS: true,
    chunkSize: 32,
    chunkAddDistance: 2.5,
    chunkRemoveDistance: 10.5,
}
const noa = new Engine(opts)
const scene = noa.rendering.getScene()
const terrainNoise = createNoise3D()
const noise3D = createNoise3D()
initMobSystem(noa)

// --- WORLD CONSTANTS ---
const SEA_LEVEL = 2.5


import grassURL from '../public/assets/grass.png'
import leavesURL from '../public/assets/leaves.png'
import waterURL from '../public/assets/water.png' 
import sandURL from '../public/assets/sand.png' 
import treeLogURL from '../public/assets/tree_log.png' 

import stoneURL from '../public/assets/stone.png' 
import purpleGrassURL from '../public/assets/purple_grass.png'
import dirtURL from '../public/assets/dirt.png' 

import iceURL from '../public/assets/ice.png'
import snowURL from '../public/assets/snow.png'
import treeTopURL from '../public/assets/tree_top.png'
import brownMushroomURL from '../public/assets/brown_mushroom.png'
import redMushroomURL from '../public/assets/red_mushroom.png'
import stemMushroomURL from '../public/assets/stem_mushroom.png'
import cactusURL from '../public/assets/cacti.png'




// -------------------------
// Materials (Материалы)
// -------------------------

noa.registry.registerMaterial('grass', { textureURL: grassURL })
noa.registry.registerMaterial('dirt', { textureURL: dirtURL })
noa.registry.registerMaterial('leaves', { textureURL: leavesURL })
noa.registry.registerMaterial('water', { textureURL: waterURL })
noa.registry.registerMaterial('stone', { textureURL: stoneURL })
noa.registry.registerMaterial('wood',  { textureURL: treeLogURL })
noa.registry.registerMaterial('grass2',{ textureURL: purpleGrassURL })
noa.registry.registerMaterial('sand',  { textureURL: sandURL })
noa.registry.registerMaterial('ice', { textureURL: iceURL })
noa.registry.registerMaterial('snow', { textureURL: snowURL })
noa.registry.registerMaterial('tree_top', { textureURL: treeTopURL })
noa.registry.registerMaterial('brown_mushroom', { textureURL: brownMushroomURL })
noa.registry.registerMaterial('red_mushroom', { textureURL: redMushroomURL })
noa.registry.registerMaterial('stem_mushroom', { textureURL: stemMushroomURL })
noa.registry.registerMaterial('cactus', { textureURL: cactusURL })


// -------------------------

// -------------------------
// Block Registration
// -------------------------
const dirtID = noa.registry.registerBlock(1, { material: 'dirt' })
const grassID = noa.registry.registerBlock(2, { material: 'grass' })
const stoneID = noa.registry.registerBlock(3, { material: 'stone' })
const waterID = noa.registry.registerBlock(4, { material: 'water', fluid: true })
const leavesID = noa.registry.registerBlock(5, { material: 'leaves'})
const woodID = noa.registry.registerBlock(6, { material: ['tree_top', 'wood']})
const grass2ID = noa.registry.registerBlock(7, { material: 'grass2' })
const sandID = noa.registry.registerBlock(8, { material: 'sand' })
const iceID = noa.registry.registerBlock(9, { material: 'ice' })
const snowID = noa.registry.registerBlock(10, { material: 'snow' })
const brownMushroomID = noa.registry.registerBlock(12, { material: 'brown_mushroom' })
const redMushroomID = noa.registry.registerBlock(13, { material: 'red_mushroom' })
const stemMushroomID = noa.registry.registerBlock(14, { material: 'stem_mushroom' })
const cactusID = noa.registry.registerBlock(15, { material: 'cactus' })


// Block IDs
const blockIDs = {
    dirt: dirtID,
    grass: grassID,
    stone: stoneID,
    water: waterID,
    leaves: leavesID,
    wood: woodID,
    grass2: grass2ID,
    sand: sandID,

    ice: iceID,
    snow: snowID,
    brown_mushroom: brownMushroomID,
    red_mushroom: redMushroomID,
    stem_mushroom: stemMushroomID,
    cacti: cactusID
}

// -------------------------
// World generation helpers
// -------------------------
function getHeightMap(x, z) {
    const baseHeight = 8

    // Smooth noise
    let smooth = 0
    let count = 0
    for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
            smooth += noise3D((x + dx) * 0.02, 0, (z + dz) * 0.02)
            count++
        }
    }
    let n = smooth / count

    const w = getBiomeWeights(x, z)

    // Biome amplitudes
    const desertAmp = 6  // VERY FLAT
    const plainsAmp = 10
    const forestAmp = 20
    const mountainAmp = 60

    let amplitude =
        desertAmp * w.desert +
        plainsAmp * w.plains +
        forestAmp * w.forest +
        mountainAmp * w.mountains

    // 🔒 Extra desert flattening
    n *= (1 - w.desert * 0.65)

    if (w.mountains > 0) {
        const ridge = Math.abs(noise3D(x * 0.01, 0, z * 0.01))
        n += ridge * 1.8 * w.mountains
    }

    return baseHeight + n * amplitude
}


function warp(x, z) {
    const wx = biomeNoise(x * 0.002, 0, z * 0.002) * 50
    const wz = biomeNoise(x * 0.002, 100, z * 0.002) * 50
    return [x + wx, z + wz]
}

function getClimate(x, z) {
    const [wx, wz] = warp(x, z)

    const temperature = biomeNoise(wx * 0.0015, 0, wz * 0.0015)
    const humidity    = biomeNoise(wx * 0.0015, 100, wz * 0.0015)

    return { temperature, humidity }
}


function decideBlock(x, y, z, height, biome) {
    const caveNoise = noise3D(x*0.08, y*0.08, z*0.08)
    let blockID = 0
    // Prevent caves in shallow terrain / under SEA_LEVEL
    if (y < height - 5 && y < SEA_LEVEL - 1 && caveNoise > 0.55) {
        return 0 // cave
    }
    
    // 🌵 DESERT: sand → stone ONLY
    if (biome === 'desert') {
        if (y > height) return 0

        if (y >= height - 8) {
            return blockIDs.sand   // 8-block sand layer
        }

        return blockIDs.stone
    }

    // 🏔️ MOUNTAINS: stone + snow
     if (biome === 'mountains') {
        if (y < height - 4) return blockIDs.stone
        if (y <= height) return blockIDs.snow   // ❄ real snow
        return 0
    }

    // 🌲 NON-DESERT BIOMES
    if (y < height - 4) return blockIDs.stone
    if (y < height - 1) return blockIDs.dirt

    if (Math.floor(y) === Math.floor(height)) {
        if (height <= SEA_LEVEL) return blockIDs.sand

        if (biome === 'forest') return blockIDs.grass
        if (biome === 'plains') return blockIDs.grass2
    }

    return blockID
}

/**
 * Plants a simple tree structure.
 * @param {number} x World X coordinate of the grass block
 * @param {number} y World Y coordinate of the grass block
 * @param {number} z World Z coordinate of the grass block
 */


const biomeNoise = createNoise3D()

function getBiomeValue(x, z) {
    // 🌍 Larger-scale domain warp
    const warpX = biomeNoise(x * 0.008, 0, z * 0.008) * 50
    const warpZ = biomeNoise(x * 0.008, 100, z * 0.008) * 50

    const nx = (x + warpX) * 0.001
    const nz = (z + warpZ) * 0.001

    const v = biomeNoise(nx, 0, nz)
    return Math.tanh(v * 1.6)
}

// biome helpers
function getBiomeWeights(x, z) {
    const v = getBiomeValue(x, z)

    const desert = Math.max(0, 1 - Math.abs(v * 1.4))
    const forest = Math.max(0, (v - 0.2) / 0.6)
    const plains = Math.max(0, (-v - 0.2) / 0.6)

    const mountains = Math.max(0, Math.abs(v) - 0.65) * 2.5

    const sum = desert + forest + plains + mountains|| 1

    return {
        desert: desert / sum,
        forest: forest / sum,
        plains: plains / sum,
        mountains: mountains / sum
    }
}


function getBiome(x, z) {
    const v = getBiomeValue(x, z)

    if (Math.abs(v) > 0.75) return 'mountains'
    if (v > 0.35) return 'forest'
    if (v < -0.35) return 'plains'
    
    return 'desert'
}

// --- L-System Trees for chunks ---
function plantLSystemTreeInChunkFixed(x, y, z, data, baseX, baseY, baseZ, sizeX, sizeY, sizeZ) {
    const trunk = blockIDs.wood;
    const leaf = blockIDs.leaves;

    // 1️⃣ Plant base trunk 3-4 blocks high
    const trunkHeight = 3 + Math.floor(Math.random() * 2); // 3-4
    const placeBlock = (id, wx, wy, wz) => {
        const lx = Math.floor(wx) - baseX;
        const ly = Math.floor(wy) - baseY;
        const lz = Math.floor(wz) - baseZ;
        if (lx >= 0 && lx < sizeX && ly >= 0 && ly < sizeY && lz >= 0 && lz < sizeZ) {
            data.set(lx, ly, lz, id);
        }
    };
    for (let i = 0; i < trunkHeight; i++) placeBlock(trunk, x, y + i, z);

    // 2️⃣ Generate L-system string
    const axiom = 'F';
    const rules = { 'F': 'F[+F]F[-F]F' };
    const iterations = 1;
    const lsysStr = expandLSystem(axiom, rules, iterations);

    // 3️⃣ Interpret L-system
    const stack = [];
    let state = {
        x: x + 0.5,
        y: y + trunkHeight,
        z: z + 0.5,
        yaw: Math.random() * 360,
        pitch: 45 + Math.random() * 30 // branches angled 45-75°
    };
    const step = 1;
    const angle = 25;

    const placeLeavesSphere = (cx, cy, cz, radius = 2) => {
        for (let dx = -radius; dx <= radius; dx++)
            for (let dy = -radius; dy <= radius; dy++)
                for (let dz = -radius; dz <= radius; dz++)
                    if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) <= radius + 1)
                        placeBlock(leaf, cx + dx, cy + dy, cz + dz);
    };

    const dirFromAngles = (yaw, pitch) => {
        const radYaw = (yaw / 180) * Math.PI;
        const radPitch = (pitch / 180) * Math.PI;
        return {
            dx: Math.round(Math.cos(radPitch) * Math.sin(radYaw)),
            dy: Math.round(Math.sin(radPitch)),
            dz: Math.round(Math.cos(radPitch) * Math.cos(radYaw))
        };
    };

    for (const ch of lsysStr) {
        switch (ch) {
            case 'F': {
                const d = dirFromAngles(state.yaw, state.pitch);
                state.x += d.dx * step;
                state.y += d.dy * step;
                state.z += d.dz * step;
                placeBlock(trunk, state.x, state.y, state.z);

                // Place leaves along branch
                if (Math.random() < 0.8) placeLeavesSphere(state.x, state.y, state.z, 2);
                break;
            }
            case '[':
                stack.push({ ...state });
                break;
            case ']':
                state = stack.pop();
                break;
            case '+':
                state.yaw += angle;
                break;
            case '-':
                state.yaw -= angle;
                break;
        }
    }
}

function plantBigTreeInChunk(x, y, z, data, baseX, baseY, baseZ, sizeX, sizeY, sizeZ) {
    const trunk = blockIDs.wood;
    const leaf = blockIDs.leaves;

    // --- 2x2 trunk height 8–12
    const trunkHeight = 10 + Math.floor(Math.random() * 5); // taller than before
    for (let i = 0; i < trunkHeight; i++) {
        for (let dx = 0; dx < 2; dx++)
            for (let dz = 0; dz < 2; dz++) {
                const lx = Math.floor(x) - baseX + dx;
                const ly = Math.floor(y) - baseY + i;
                const lz = Math.floor(z) - baseZ + dz;
                if (lx >= 0 && lx < sizeX && ly >= 0 && ly < sizeY && lz >= 0 && lz < sizeZ) {
                    data.set(lx, ly, lz, trunk);
                }
            }
    }

    // --- flatter, layered leaf canopy
    const leafBaseY = y + trunkHeight;   // bottom of canopy
    const canopyHeight = 3 + Math.floor(Math.random() * 2); // 3-4 layers
    const maxRadius = 3 + Math.floor(Math.random() * 2); // max radius at bottom layer

    for (let layer = 0; layer < canopyHeight; layer++) {
        const radius = maxRadius - layer; // taper upwards
        const ly = leafBaseY + layer;
        for (let dx = -radius; dx <= radius; dx++) {
            for (let dz = -radius; dz <= radius; dz++) {
                if (Math.abs(dx) + Math.abs(dz) <= radius + 1) {
                    const lx = Math.floor(x) - baseX + dx;
                    const lz = Math.floor(z) - baseZ + dz;
                    if (lx >= 0 && lx < sizeX && ly >= 0 && ly < sizeY && lz >= 0 && lz < sizeZ) {
                        data.set(lx, ly, lz, leaf);
                    }
                }
            }
        }
    }
}

// --- World generation update ---
noa.world.on('worldDataNeeded', (id, data, baseX, baseY, baseZ) => {
    const sizeX = data.shape[0];
    const sizeY = data.shape[1];
    const sizeZ = data.shape[2];

    // 1️⃣ Fill terrain normally
    for (let i = 0; i < sizeX; i++) {
        for (let k = 0; k < sizeZ; k++) {
            const x = baseX + i;
            const z = baseZ + k;
            const height = getHeightMap(x, z);
            const biome = getBiome(x, z);

            for (let j = 0; j < sizeY; j++) {
                const y = baseY + j;
                const blockID = decideBlock(x, y, z, height, biome);
                data.set(i, j, k, blockID);
            }
        }
    }

    // 2️⃣ Water filling: **skip deserts for creating water sources**
    // 2️⃣ Water filling + mountain freezing
for (let i = 0; i < sizeX; i++) {
    for (let k = 0; k < sizeZ; k++) {
        const worldX = baseX + i
        const worldZ = baseZ + k
        const biome = getBiome(worldX, worldZ)

        for (let j = 0; j < sizeY; j++) {
            const worldY = baseY + j

            if (worldY <= SEA_LEVEL && data.get(i, j, k) === 0) {
                // ❄ Freeze water in mountains
                if (biome === 'mountains') {
                    data.set(i, j, k, blockIDs.ice)
                } else {
                    data.set(i, j, k, blockIDs.water)
                }
            }
        }
    }
}


    for (let repeat = 0; repeat < 2; repeat++) {
        for (let i = 0; i < sizeX; i++) {
            for (let k = 0; k < sizeZ; k++) {
                for (let j = 0; j < sizeY; j++) {
                    if (data.get(i, j, k) !== 0) continue
                    const worldY = baseY + j
                    if (worldY > SEA_LEVEL) continue

                    const neighbors = [
                        [i + 1, j, k],
                        [i - 1, j, k],
                        [i, j, k + 1],
                        [i, j, k - 1],
                    ]
                    let adjacentWater = false
                    for (const [nx, ny, nz] of neighbors) {
                        if (nx < 0 || nx >= sizeX || nz < 0 || nz >= sizeZ) continue
                        if (data.get(nx, ny, nz) === blockIDs.water) {
                            adjacentWater = true
                            break
                        }
                    }
                    if (adjacentWater) data.set(i, j, k, blockIDs.water)
                }
            }
        }
    }

    // 3️⃣ Desert top layer: sand remains, but don't remove any existing water
    for (let i = 0; i < sizeX; i++) {
        for (let k = 0; k < sizeZ; k++) {
            const biome = getBiome(baseX + i, baseZ + k);
            if (biome !== 'desert') continue;

            for (let j = sizeY - 1; j >= 0; j--) {
                const block = data.get(i, j, k);
                if (block !== 0) {
                    // Top block is always sand
                    data.set(i, j, k, blockIDs.sand);
                    break;
                }
            }
        }
    }

    // 3. Collect top grass positions
    const grassPositions = [];
    for (let i = 0; i < sizeX; i++) {
        for (let k = 0; k < sizeZ; k++) {
            for (let j = sizeY - 1; j >= 0; j--) {
                if (data.get(i, j, k) === blockIDs.grass) {
                    grassPositions.push([baseX + i, baseY + j, baseZ + k]);
                    break;
                }
            }
        }
    }

    // 🌵 Cactus generation (desert only)
    for (let i = 0; i < sizeX; i++) {
        for (let k = 0; k < sizeZ; k++) {
            for (let j = sizeY - 1; j >= 0; j--) {
                if (data.get(i, j, k) === blockIDs.sand) {
                    const worldY = baseY + j
                    if (worldY <= SEA_LEVEL) break

                    if (Math.random() < 0.001) { // density
                        plantCactus(data, i, j, k, sizeX, sizeY, sizeZ)
                    }
                    break
                }
            }
        }
    }

    // 🍄 Mushroom generation
    for (let i = 0; i < sizeX; i++) {
        for (let k = 0; k < sizeZ; k++) {
            for (let j = sizeY - 1; j >= 0; j--) {
                if (data.get(i, j, k) === blockIDs.grass2) {
                    const worldY = baseY + j

                    // avoid underwater mushrooms
                    if (worldY <= SEA_LEVEL + 1) break

                    // spawn chance
                    if (Math.random() < 0.002) {
                        if (Math.random() < 0.5) {
                            plantBrownMushroom(data, i, j, k, sizeX, sizeY, sizeZ)
                        } else {
                            plantRedMushroom(data, i, j, k, sizeX, sizeY, sizeZ)
                        }
                    }
                    break
                }
            }
        }
    }

    // 4. Plant L-system trees
    const treesPerChunk = Math.min(3, grassPositions.length);
    for (let t = 0; t < treesPerChunk; t++) {
        const idx = Math.floor(Math.random() * grassPositions.length);
        const [x, y, z] = grassPositions.splice(idx, 1)[0];

        if (Math.random() < 0.85) {
            // normal L-system tree
            plantLSystemTreeInChunkFixed(x, y, z, data, baseX, baseY, baseZ, sizeX, sizeY, sizeZ);
        } else {
            // big 2x2 tree
            plantBigTreeInChunk(x, y, z, data, baseX, baseY, baseZ, sizeX, sizeY, sizeZ);
        }
    }

    // 🐾 Mob spawning per chunk
    if (Math.random() < 0.15) { // chunk spawn chance
        const cx = baseX + Math.floor(sizeX / 2)
        const cz = baseZ + Math.floor(sizeZ / 2)

        const biome = getBiome(cx, cz)

        spawnMobCluster(cx, cz, biome)
    }

    // 5. Commit chunk
    noa.world.setChunkData(id, data);
});

// -------------------------
// Player (Игрок)
// -------------------------
const player = noa.playerEntity
const dat = noa.entities.getPositionData(player)

const playerMesh = CreateBox('player-mesh', {}, scene)
playerMesh.scaling.x = dat.width
playerMesh.scaling.z = dat.width
playerMesh.scaling.y = dat.height
playerMesh.material = noa.rendering.makeStandardMaterial('playerMat')

// ----------------------------------------------------
// NOTE: Removed redundant plantTreesInChunk and chunkAdded listener.
// The tree generation logic is now correctly handled in worldDataNeeded.
// ----------------------------------------------------

function expandLSystem(axiom, rules, iterations) {
    let s = axiom
    for (let i = 0; i < iterations; i++) {
        let next = ''
        for (const ch of s) next += rules[ch] || ch
        s = next
    }
    return s
}

function placeIfInsideChunk(data, lx, ly, lz, sizeX, sizeY, sizeZ, block) {
    if (
        lx >= 0 && lx < sizeX &&
        ly >= 0 && ly < sizeY &&
        lz >= 0 && lz < sizeZ
    ) {
        if (data.get(lx, ly, lz) === 0) {
            data.set(lx, ly, lz, block)
        }
    }
}

function placeIfInsideChunkSafe(data, lx, ly, lz, sizeX, sizeY, sizeZ, block) {
    if (
        lx >= 0 && lx < sizeX &&
        ly >= 0 && ly < sizeY &&
        lz >= 0 && lz < sizeZ &&
        data.get(lx, ly, lz) === 0
    ) {
        data.set(lx, ly, lz, block)
        return true
    }
    return false
}

function hasNearbyCactus(data, lx, ly, lz, sizeX, sizeY, sizeZ, radius, cactusID) {
    for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
            for (let dz = -radius; dz <= radius; dz++) {
                const x = lx + dx
                const y = ly + dy
                const z = lz + dz

                if (
                    x >= 0 && x < sizeX &&
                    y >= 0 && y < sizeY &&
                    z >= 0 && z < sizeZ
                ) {
                    if (data.get(x, y, z) === cactusID) {
                        return true
                    }
                }
            }
        }
    }
    return false
}

// -------------------------
// Mushroom generation
// -------------------------
function plantBrownMushroom(data, lx, ly, lz, sizeX, sizeY, sizeZ) {
    const stem = blockIDs.stem_mushroom
    const cap = blockIDs.brown_mushroom
    const height = 5 + Math.floor(Math.random() * 2)

    for (let i = 1; i <= height; i++) {
        placeIfInsideChunk(data, lx, ly + i, lz, sizeX, sizeY, sizeZ, stem)
    }

    const capY = ly + height + 1
    for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
            if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue
            placeIfInsideChunk(
                data,
                lx + dx,
                capY,
                lz + dz,
                sizeX,
                sizeY,
                sizeZ,
                cap
            )
        }
    }
}

function plantRedMushroom(data, lx, ly, lz, sizeX, sizeY, sizeZ) {
    const stem = blockIDs.stem_mushroom
    const cap = blockIDs.red_mushroom
    const height = 4

    for (let i = 1; i <= height; i++) {
        placeIfInsideChunk(data, lx, ly + i, lz, sizeX, sizeY, sizeZ, stem)
    }

    const capY = ly + height + 1
    const layers = [
        { y: 0, r: 2 },
        { y: 1, r: 1 }
    ]

    for (const layer of layers) {
        for (let dx = -layer.r; dx <= layer.r; dx++) {
            for (let dz = -layer.r; dz <= layer.r; dz++) {
                if (Math.abs(dx) + Math.abs(dz) <= layer.r + 1) {
                    placeIfInsideChunk(
                        data,
                        lx + dx,
                        capY + layer.y,
                        lz + dz,
                        sizeX,
                        sizeY,
                        sizeZ,
                        cap
                    )
                }
            }
        }
    }
}

// -------------------------
// Cactus generation
// -------------------------
function plantCactus(data, lx, ly, lz, sizeX, sizeY, sizeZ) {
    const cactus = blockIDs.cacti // cactus block

    // 🚫 Prevent overlap: check 2-block radius
    if (hasNearbyCactus(
        data,
        lx,
        ly,
        lz,
        sizeX,
        sizeY,
        sizeZ,
        2,
        cactus
    )) return

    // 🌵 Taller cactus
    const height = 4 + Math.floor(Math.random() * 4) // 4–7 blocks

    // --- main vertical trunk ---
    for (let i = 1; i <= height; i++) {
        if (!placeIfInsideChunkSafe(
            data,
            lx,
            ly + i,
            lz,
            sizeX,
            sizeY,
            sizeZ,
            cactus
        )) return
    }

    // --- branches only if tall enough ---
    if (height < 5) return
    if (Math.random() > 0.65) return

    const armCount = 1 + Math.floor(Math.random() * 2)

    for (let a = 0; a < armCount; a++) {
        const dir = Math.floor(Math.random() * 4)
        const dx = dir === 0 ? 1 : dir === 1 ? -1 : 0
        const dz = dir === 2 ? 1 : dir === 3 ? -1 : 0

        // only 3rd or 4th block
        const armBaseY = ly + (Math.random() < 0.5 ? 3 : 4)

        // horizontal block #1
        if (!placeIfInsideChunkSafe(
            data,
            lx + dx,
            armBaseY,
            lz + dz,
            sizeX,
            sizeY,
            sizeZ,
            cactus
        )) continue

        // horizontal block #2
        if (!placeIfInsideChunkSafe(
            data,
            lx + dx * 2,
            armBaseY,
            lz + dz * 2,
            sizeX,
            sizeY,
            sizeZ,
            cactus
        )) continue

        // vertical arm
        const armHeight = 2 + Math.floor(Math.random() * 3)
        for (let i = 1; i <= armHeight; i++) {
            placeIfInsideChunkSafe(
                data,
                lx + dx * 2,
                armBaseY + i,
                lz + dz * 2,
                sizeX,
                sizeY,
                sizeZ,
                cactus
            )
        }
    }
}




// -------------------------
// Spawn a mob cluster
// -------------------------
function spawnMobCluster(baseX, baseZ, biome) {
    const mobTypeMap = {
        desert: 'desert',
        plains: 'plains',
        forest: 'forest'
    }

    const typeKey = mobTypeMap[biome]
    if (!typeKey) return

    const mobType = MOB_TYPES[typeKey]

    const count =
        mobType.clusterSize[0] +
        Math.floor(Math.random() * (mobType.clusterSize[1] - mobType.clusterSize[0]))

    for (let i = 0; i < count; i++) {
        const ox = Math.floor(Math.random() * 8 - 4)
        const oz = Math.floor(Math.random() * 8 - 4)

        spawnMob(
            baseX + ox,
            baseZ + oz,
            mobType
        )
    }
}

// -------------------------
// Initial player-adjacent mob spawn
// -------------------------
const playerPos = noa.entities.getPositionData(noa.playerEntity).position
const px = Math.floor(playerPos[0])
const pz = Math.floor(playerPos[2])




// -------------------------
// PLAYER INTERACTIONS
// -------------------------

let pickedID = blockIDs.dirt // default selected block
let paused = false

// Break block (LMB / fire)
noa.inputs.down.on('fire', () => {
    const t = noa.targetedBlock
    if (t) {
        const pos = t.position
        noa.setBlock(0, pos[0], pos[1], pos[2])
    }
})

// Place block (RMB / alt-fire)
noa.inputs.down.on('alt-fire', () => {
    const t = noa.targetedBlock
    if (t) {
        const pos = t.adjacent
        noa.addBlock(pickedID, pos[0], pos[1], pos[2])
    }
})

// Pick block (MMB / mid-fire)
noa.inputs.down.on('mid-fire', () => {
    const t = noa.targetedBlock
    if (t) pickedID = t.blockID
})

// Pause game (P)
noa.inputs.bind('pause', 'KeyP')
noa.inputs.down.on('pause', () => {
    paused = !paused
    noa.setPaused(paused)
})

// Invert mouse (I)
noa.inputs.bind('invert-mouse', 'KeyI')
noa.inputs.down.on('invert-mouse', () => {
    noa.camera.inverseY = !noa.camera.inverseY
})



// -------------------------
// ✅ EXPORT noa and blockIDs
// -------------------------
export { noa, blockIDs }
