import sys
from pathlib import Path
import torch
import torchvision.utils as vutils


# ─────────────────────────────
# Ensure src/ is in Python path
# ─────────────────────────────
SRC_DIR = Path(__file__).resolve().parent.parent  # src/test -> src
sys.path.insert(0, str(SRC_DIR))
# Now Python can see multitex_cvae inside src/
from multitex_cvae.model import MultiTexCVAE
from multitex_cvae.data import condition_vocab_from_dict, build_condition_vector


# ─────────────────────────────
# Optional: debug imports
# ─────────────────────────────
import os
print("Python path:", sys.path)
print("src contents:", os.listdir(SRC_DIR))
# ─────────────────────────────
# CONFIG
# ─────────────────────────────
CHECKPOINT = SRC_DIR / "checkpoints" / "multitex_cvae.pth"
ASSET_DIR = SRC_DIR / "public/assets"
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
NUM_CANDIDATES = 4  # generate N candidates per texture

# Define the meta information for each texture
TEXTURE_MANIFEST = {
    "grass": {
        "biome": "forest",
        "color": "green",
        "micro": "leafy",
        "topo": "cells",
        "context": "ground",
        "finish": "matte"
    },
    "purple_grass": {
        "biome": "fungal",
        "color": "purple",
        "micro": "leafy",
        "topo": "cells",
        "context": "ground",
        "finish": "matte"
    },
    "dirt": {
        "biome": "forest",
        "color": "brown",
        "micro": "dusty",
        "topo": "flat",
        "context": "ground",
        "finish": "matte"
    },
    "stone": {
        "biome": "caves",
        "color": "grey",
        "micro": "grainy",
        "topo": "fractured",
        "context": "ground",
        "finish": "matte"
    },
    "ice": {
        "biome": "arctic",
        "color": "white",
        "micro": "smooth",
        "topo": "flat",
        "context": "ground",
        "finish": "glossy"
    },
    "leaves": {
        "biome": "forest",
        "color": "green",
        "micro": "leafy",
        "topo": "cells",
        "context": "tree",
        "finish": "matte"
    },
    "sand": {
        "biome": "beach",
        "color": "yellow",
        "micro": "sandy",
        "topo": "rippled",
        "context": "ground",
        "finish": "matte"
    },
    "snow": {
        "biome": "arctic",
        "color": "white",
        "micro": "frosted",
        "topo": "flat",
        "context": "ground",
        "finish": "matte"
    },
    "tree_log": {
        "biome": "forest",
        "color": "brown",
        "micro": "rough",
        "topo": "layered",
        "context": "tree",
        "finish": "matte"
    },
    "tree_top": {
        "biome": "forest",
        "color": "brown",
        "micro": "grainy",
        "topo": "circle",
        "context": "tree",
        "finish": "matte"
    },
    "water": {
        "biome": "aquatic",
        "color": "blue",
        "micro": "smooth",
        "topo": "rippled",
        "context": "surface",
        "finish": "wet"
    },
    "brown_mushroom": {
        "biome": "fungal",
        "color": "brown",
        "micro": "organic",
        "topo": "cells",
        "context": "ground",
        "finish": "matte"
    },
    "red_mushroom": {
        "biome": "fungal",
        "color": "red",
        "micro": "organic",
        "topo": "cells",
        "context": "ground",
        "finish": "matte"
    },
    "stem_mushroom": {
        "biome": "fungal",
        "color": "beige",
        "micro": "fibrous",
        "topo": "layered",
        "context": "ground",
        "finish": "matte"
    },
    "cacti": {
        "biome": "desert",
        "color": "green",
        "micro": "spiny",
        "topo": "layered",
        "context": "ground",
        "finish": "matte"
    }
}

# ─────────────────────────────
# LOAD MODEL
# ─────────────────────────────
print("📦 Loading checkpoint:", CHECKPOINT)
ckpt = torch.load(CHECKPOINT, map_location=DEVICE)
vocab = condition_vocab_from_dict(ckpt["vocab"])
cfg = ckpt["config"]

model = MultiTexCVAE(
    in_channels=3,
    z_dim=cfg["z_dim"],
    cond_dim=vocab.total_dim,
    base_channels=cfg["base_channels"],
    image_size=cfg["img_size"],
).to(DEVICE)

model.load_state_dict(ckpt["model_state"])
model.eval()

ASSET_DIR.mkdir(parents=True, exist_ok=True)

print("🎨 Generating textures...\n")

# ─────────────────────────────
# GENERATE TEXTURES
# ─────────────────────────────
for name, meta in TEXTURE_MANIFEST.items():
    print(f"→ {name}")
    cond = build_condition_vector(meta, vocab).unsqueeze(0).to(DEVICE)

    candidates = []
    for i in range(NUM_CANDIDATES):
        z = torch.randn(1, cfg["z_dim"], device=DEVICE)
        with torch.no_grad():
            out = model.decode(z, cond)
            img = out["albedo"]
        candidates.append(img)

    # Pick first candidate (or you can implement selection logic here)
    final_img = candidates[0]

    out_path = ASSET_DIR / f"{name}.png"
    vutils.save_image(final_img, out_path, normalize=True)

    print(f"   ✅ saved {out_path}")

def generate_textures():
    import sys
    from pathlib import Path
    import torch
    import torchvision.utils as vutils

    PROJECT_ROOT = Path(__file__).resolve().parent.parent
    SRC_DIR = PROJECT_ROOT / "src"
    sys.path.insert(0, str(SRC_DIR))

    from multitex_cvae.model import MultiTexCVAE
    from multitex_cvae.data import condition_vocab_from_dict, build_condition_vector

    CHECKPOINT = PROJECT_ROOT / "checkpoints/multitex_cvae.pth"
    ASSET_DIR = PROJECT_ROOT / "public/assets"
    DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
    NUM_CANDIDATES = 4

    TEXTURE_MANIFEST = {
    "grass": {
        "biome": "forest",
        "color": "green",
        "micro": "leafy",
        "topo": "cells",
        "context": "ground",
        "finish": "matte"
    },
    "purple_grass": {
        "biome": "fungal",
        "color": "purple",
        "micro": "leafy",
        "topo": "cells",
        "context": "ground",
        "finish": "matte"
    },
    "dirt": {
        "biome": "forest",
        "color": "brown",
        "micro": "dusty",
        "topo": "flat",
        "context": "ground",
        "finish": "matte"
    },
    "stone": {
        "biome": "caves",
        "color": "grey",
        "micro": "grainy",
        "topo": "fractured",
        "context": "ground",
        "finish": "matte"
    },
    "ice": {
        "biome": "arctic",
        "color": "white",
        "micro": "smooth",
        "topo": "flat",
        "context": "ground",
        "finish": "glossy"
    },
    "leaves": {
        "biome": "forest",
        "color": "green",
        "micro": "leafy",
        "topo": "cells",
        "context": "tree",
        "finish": "matte"
    },
    "sand": {
        "biome": "beach",
        "color": "yellow",
        "micro": "sandy",
        "topo": "rippled",
        "context": "ground",
        "finish": "matte"
    },
    "snow": {
        "biome": "arctic",
        "color": "white",
        "micro": "frosted",
        "topo": "flat",
        "context": "ground",
        "finish": "matte"
    },
    "tree_log": {
        "biome": "forest",
        "color": "brown",
        "micro": "rough",
        "topo": "layered",
        "context": "tree",
        "finish": "matte"
    },
    "tree_top": {
        "biome": "forest",
        "color": "brown",
        "micro": "grainy",
        "topo": "circle",
        "context": "tree",
        "finish": "matte"
    },
    "water": {
        "biome": "aquatic",
        "color": "blue",
        "micro": "smooth",
        "topo": "rippled",
        "context": "surface",
        "finish": "wet"
    },
    "brown_mushroom": {
        "biome": "fungal",
        "color": "brown",
        "micro": "organic",
        "topo": "cells",
        "context": "ground",
        "finish": "matte"
    },
    "red_mushroom": {
        "biome": "fungal",
        "color": "red",
        "micro": "organic",
        "topo": "cells",
        "context": "ground",
        "finish": "matte"
    },
    "stem_mushroom": {
        "biome": "fungal",
        "color": "beige",
        "micro": "fibrous",
        "topo": "layered",
        "context": "ground",
        "finish": "matte"
    },
    "cacti": {
        "biome": "desert",
        "color": "green",
        "micro": "spiny",
        "topo": "layered",
        "context": "ground",
        "finish": "matte"
    }
}

    print("📦 Loading checkpoint:", CHECKPOINT)
    ckpt = torch.load(CHECKPOINT, map_location=DEVICE)
    vocab = condition_vocab_from_dict(ckpt["vocab"])
    cfg = ckpt["config"]

    model = MultiTexCVAE(
        in_channels=3,
        z_dim=cfg["z_dim"],
        cond_dim=vocab.total_dim,
        base_channels=cfg["base_channels"],
        image_size=cfg["img_size"],
    ).to(DEVICE)
    model.load_state_dict(ckpt["model_state"])
    model.eval()

    ASSET_DIR.mkdir(parents=True, exist_ok=True)

    print("🎨 Generating textures...\n")

    for name, meta in TEXTURE_MANIFEST.items():
        print(f"→ {name}")
        cond = build_condition_vector(meta, vocab).unsqueeze(0).to(DEVICE)

        candidates = []
        for i in range(NUM_CANDIDATES):
            z = torch.randn(1, cfg["z_dim"], device=DEVICE)
            with torch.no_grad():
                out = model.decode(z, cond)
                img = out["albedo"]
            candidates.append(img)

        final_img = candidates[0]
        out_path = ASSET_DIR / f"{name}.png"
        vutils.save_image(final_img, out_path, normalize=True)
        print(f"   ✅ saved {out_path}")

    print("\n✨ All textures generated successfully.")

print("\n✨ All textures generated successfully.")
