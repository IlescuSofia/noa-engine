
import { noa } from './engine'
import { blockIDs } from './registration'
import { encode, decode } from 'voxel-crunch'
import { createNoise3D } from 'simplex-noise'

const noise3D = createNoise3D()



const SEA_LEVEL = 2.5
// -------------------------------
// Tree positions (computed once)
// -------------------------------
var treePositions = null


/*
 * 
 * 
 *		testbed world generation
 * 
 * 
*/


// this module implements two "worlds" of voxel data
var WORLD1 = 'world1'
var WORLD2 = 'world2'

// storage for data from voxels that were unloaded

var storage = {}
var chunkIsStored = (id) => { return !!storage[id] }
var storeChunk = (id, arr) => { storage[id] = encode(arr.data) }
var retrieveChunk = (id, arr) => { decode(storage[id], arr.data) }




// init world name and add binding to swap it    
noa.worldName = WORLD1
noa.inputs.bind('swap-world', 'KeyO')
noa.inputs.down.on('swap-world', function () {
    noa.worldName = (noa.worldName === WORLD1) ? WORLD2 : WORLD1
})


// catch engine's chunk removal event, and store the data
noa.world.on('chunkBeingRemoved', function (id, array, userData) {
    storeChunk(id, array)
})


/**
 * 
 *    Here is the core worldgen handler - it catches `worldDataNeeded` 
 *    events and pushes them to a queue, and then in a setInterval 
 *    handles each request and calls `world.setChunkData`.
 * 
 */

var requestQueue = []
noa.world.on('worldDataNeeded', function (id, array, x, y, z, worldName) {
    requestQueue.push({ id, array, x, y, z, worldName })
})

setInterval(function () {
    for (var i = 0; i < 10; i++) {
        if (requestQueue.length === 0) return
        var req = requestQueue.shift()
        if (chunkIsStored(req.id)) {
            retrieveChunk(req.id, req.array)
        } else {
            // skip out of generating very high or low chunks
            if (req.y < -50 || req.y > 50) {
                var fillVoxel = (req.y >= 0) ? 0 : blockIDs.stone
                return noa.world.setChunkData(req.id, req.array, null, fillVoxel)
            }
            // real worldgen:
            generateChunk(req.array, req.x, req.y, req.z, req.worldName)
        }
        // pass the finished data back to the game engine
        noa.world.setChunkData(req.id, req.array)
    }
}, 10)





/**
 * 
 *      World gen logic - two versions, to test world data swapping.
 * 
 */

// `data` is an ndarray - see https://github.com/scijs/ndarray
function generateChunk(array, x, y, z, worldName) {
    if (worldName === WORLD1) generateChunk1(array, x, y, z)
    if (worldName === WORLD2) generateChunk2(array, x, y, z)
}

function generateChunk1(array, cx, cy, cz) {
    const size = array.shape[0];

    // Fill terrain
    for (let i = 0; i < size; ++i) {
        const x = cx + i;
        for (let k = 0; k < size; ++k) {
            const z = cz + k;
             // very rare
        if (Math.random() > 0.004) continue

        const y = Math.floor(getHeightMap(x, z))
        const ly = y - cy

        if (ly < 0 || ly >= size) continue

        // only grow on grass
        if (array.get(i, ly, k) !== blockIDs.grass) continue

        // avoid underwater mushrooms
        if (y <= SEA_LEVEL + 1) continue

        // choose type
        if (Math.random() < 0.5) {
            plantBrownMushroom(array, i, ly, k, size)
        } else {
            plantRedMushroom(array, i, ly, k, size)
        }

            // compute the terrain height
            let height = getHeightMap(x, z, 18, 22);
            height += getHeightMap(x, z + 50, 9, 6) / 2;

            for (let j = 0; j < size; ++j) {
                const y = cy + j;
                const b = decideBlock(x, y, z, height);
                if (b) array.set(i, j, k, b);
            }
        }
    }

    // Plant procedural trees
    for (let i = 0; i < size; ++i) {
        const x = cx + i;
        for (let k = 0; k < size; ++k) {
            const z = cz + k;

            const y = Math.floor(getHeightMap(x, z)); // <--- define y properly
            if (Math.random() < 0.02 && y > 2) {
                const localY = y - cy;
                if (localY >= 0 && localY < size && array.get(i, localY, k) === blockIDs.grass) {
                    // place trunk
                    const trunkHeight = 3;
                    for (let h = 1; h <= trunkHeight; h++) {
                        const ly = localY + h;
                        if (ly < size) array.set(i, ly, k, blockIDs.wood);
                    }

                    // place leaves
                    const leafBaseY = localY + trunkHeight + 1;
                    for (let lx = -1; lx <= 1; lx++) {
                        for (let ly = 0; ly <= 2; ly++) {
                            for (let lz = -1; lz <= 1; lz++) {
                                const wx = i + lx;
                                const wy = leafBaseY + ly - cy;
                                const wz = k + lz;
                                if (wx >= 0 && wx < size &&
                                    wy >= 0 && wy < size &&
                                    wz >= 0 && wz < size) {
                                    if (array.get(wx, wy, wz) === 0) {
                                        array.set(wx, wy, wz, blockIDs.leaves);
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}



function generateChunk2(array, x, y, z) {
    for (var i = 0; i < array.shape[0]; ++i) {
        for (var k = 0; k < array.shape[2]; ++k) {
            var height = getHeightMap(x + i, z + k, 20, 40)
            for (var j = 0; j < array.shape[1]; ++j) {
                var b = decideBlock(x + i, y + j, z + k, height)
                if (b === blockIDs.grass) b = blockIDs.stone
                if (b) array.set(i, j, k, b)
            }
        }
    }
}





// helpers

// worldgen - return a heightmap for a given [x,z]
function getHeightMap(x, z, xsize, zsize) {
    const scale = 0.02       // масштаб шума — регулируй
    const amplitude = 20     // амплитуда — высота гор
    const baseHeight = 8     // базовая высота

    // основной шум по XZ
    const n = noise3D(x * scale, 0, z * scale)
    return baseHeight + n * amplitude
}


function getCloudHt(x, z, xsize, zsize) {
    // можно тут тоже шумом управлять, но пока простая версия
    const scale = 0.015
    const n = noise3D(x * scale, 0, z * scale)
    // если шум выше порога — образуется облако
    return (n > 0.5) ? 30 + n * 10 : -1
}


function decideBlock(x, y, z, height) {
    // пещеры: пустота, если шум
    const caveNoise = noise3D(x * 0.08, y * 0.08, z * 0.08)
    if (y < height - 5 && caveNoise > 0.55) return 0  // пустота

    // камень внизу
    if (y < height - 4) return blockIDs.stone

    // земля выше камня
    if (y < height - 1) return blockIDs.dirt

    // трава на вершине
    if (Math.floor(y) === Math.floor(height)) return blockIDs.grass

    // вода под определённым уровнем
    if (y <= SEA_LEVEL && y > Math.floor(height)) return blockIDs.water

    return 0 // воздух
}


function makeColumn(ht, x, y, z, block) {
    for (var i = 0; i < ht; i++) {
        noa.setBlock(block, x, y + i, z)
    }
}

function makeCross(length, x, y, z, axis, block) {
    for (var i = 0; i < length; i++) {
        var px = (axis === 0) ? x : x + i
        var py = (axis === 1) ? y : y + i
        var pz = (axis === 2) ? z : z + i
        noa.setBlock(block, px, py, pz)
        if (axis === 0) py = y + length - i
        if (axis === 1) px = x + length - i
        if (axis === 2) px = x + length - i
        noa.setBlock(block, px, py, pz)
    }
}
// ---------------------------
// L-system tree generation (оптимизировано)
// ---------------------------

function expandLSystem(axiom, rules, iterations) {
    var s = axiom
    for (var it = 0; it < iterations; ++it) {
        var next = ''
        for (var i = 0; i < s.length; ++i) {
            var ch = s[i]
            next += rules[ch] !== undefined ? rules[ch] : ch
        }
        s = next
    }
    return s
}

function interpretLSystem(axiomString, worldX, worldY, worldZ, params) {
    var trunk = params.blockTrunk
    var leaf = params.blockLeaf
    var step = 1

    function State(x, y, z, yaw, pitch) {
        this.x = x; this.y = y; this.z = z
        this.yaw = yaw || 0
        this.pitch = pitch || 90
    }

    function dirFromAngles(yaw, pitch) {
        if (pitch > 60) return { dx: 0, dy: 1, dz: 0 }
        if (pitch < 30) return { dx: 0, dy: 0, dz: 1 }
        var y = ((yaw % 360) + 360) % 360
        if (y < 90) return { dx: 1, dy: 0, dz: 0 }
        if (y < 180) return { dx: 0, dy: 0, dz: 1 }
        if (y < 270) return { dx: -1, dy: 0, dz: 0 }
        return { dx: 0, dy: 0, dz: -1 }
    }

    function placeBlock(id, x, y, z) {
        if (y < 1 || y > 60) return
        noa.setBlock(id, Math.floor(x), Math.floor(y), Math.floor(z))
    }

    function placeLeaves(cx, cy, cz) {
        for (var ox = -1; ox <= 1; ox++) {
            for (var oy = -1; oy <= 1; oy++) {
                for (var oz = -1; oz <= 1; oz++) {
                    if (Math.abs(ox) + Math.abs(oy) + Math.abs(oz) <= 2) {
                        placeBlock(leaf, cx + ox, cy + oy, cz + oz)
                    }
                }
            }
        }
    }

    var state = new State(worldX, worldY, worldZ, 0, 90)
    var stack = []

    for (var i = 0; i < axiomString.length; i++) {
        var ch = axiomString[i]
        switch (ch) {
            case 'F':
                var d = dirFromAngles(state.yaw, state.pitch)
                state.x += d.dx * step
                state.y += d.dy * step
                state.z += d.dz * step
                placeBlock(trunk, state.x, state.y, state.z)
                break
            case '[':
                stack.push(new State(state.x, state.y, state.z, state.yaw, state.pitch))
                break
            case ']':
                if (stack.length > 0) state = stack.pop()
                break
            case '+':
                state.yaw += params.angle || 20
                break
            case '-':
                state.yaw -= params.angle || 20
                break
            case 'L':
                placeLeaves(Math.round(state.x), Math.round(state.y), Math.round(state.z))
                break
        }
    }
}

function plantLTreeAt(worldX, worldZ, opts) {
    opts = opts || {}
    var height = Math.floor(getHeightMap(worldX, worldZ, 20, 20))
    if (height < 2 || height > 40) return

    var axiom = 'X'
    var rules = {
        'X': 'F[+X][-X]FL',
        'F': 'FF'
    }

    var expanded = expandLSystem(axiom, rules, 3)

    interpretLSystem(expanded, worldX, height + 1, worldZ, {
        blockTrunk: blockIDs.wood || blockIDs.stone,
        blockLeaf: blockIDs.leaves || blockIDs.grass,
        angle: 25
    })
}


// ------------------------------------
// 🍄 Mushroom generation helpers
// ------------------------------------

function placeIfInsideChunk(array, lx, ly, lz, size, block) {
    if (
        lx >= 0 && lx < size &&
        ly >= 0 && ly < size &&
        lz >= 0 && lz < size
    ) {
        if (array.get(lx, ly, lz) === 0) {
            array.set(lx, ly, lz, block)
        }
    }
}

// 🍄 Brown mushroom (flat cap)
function plantBrownMushroom(array, lx, ly, lz, size) {
    const stem = blockIDs.wood
    const cap = blockIDs.leaves

    const height = 3 + Math.floor(Math.random() * 2)

    // Stem
    for (let i = 1; i <= height; i++) {
        placeIfInsideChunk(array, lx, ly + i, lz, size, stem)
    }

    // Cap (flat 5x5)
    const capY = ly + height + 1
    for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
            if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue
            placeIfInsideChunk(array, lx + dx, capY, lz + dz, size, cap)
        }
    }
}

// 🍄 Red mushroom (rounded cap)
function plantRedMushroom(array, lx, ly, lz, size) {
    const stem = blockIDs.wood
    const cap = blockIDs.leaves

    const height = 4

    // Stem
    for (let i = 1; i <= height; i++) {
        placeIfInsideChunk(array, lx, ly + i, lz, size, stem)
    }

    const capY = ly + height + 1

    // Dome cap
    const layers = [
        { y: 0, r: 2 },
        { y: 1, r: 1 }
    ]

    for (const layer of layers) {
        for (let dx = -layer.r; dx <= layer.r; dx++) {
            for (let dz = -layer.r; dz <= layer.r; dz++) {
                if (Math.abs(dx) + Math.abs(dz) <= layer.r + 1) {
                    placeIfInsideChunk(
                        array,
                        lx + dx,
                        capY + layer.y,
                        lz + dz,
                        size,
                        cap
                    )
                }
            }
        }
    }
}


