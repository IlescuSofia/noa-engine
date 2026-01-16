from __future__ import annotations
import json
from pathlib import Path
from dataclasses import dataclass
from typing import Dict, Sequence

from PIL import Image
import torch
from torch.utils.data import Dataset
import torchvision.transforms as T


# ───────────────────────────────
# VOCAB LISTS
# ───────────────────────────────

PLANET_TYPES = [
    "tropical", "volcanic", "crystal", "toxic", "frozen",
    "desert", "nebular", "fungal", "aquatic", "metallic",
    "lush", "arctic", "synthetic", "forest", "pond", "beach", "caves"
]

COLOR_WORDS = [
    "green", "brown", "blue", "cyan", "purple", "yellow",
    "orange", "red", "grey", "black", "white", "gold",
    "teal", "magenta", "beige", "ochre", "rust", 
]

MICROSTRUCTURES = [
    "smooth", "rough", "fibrous", "porous", "crystalline",
    "bubbly", "frosted", "sandy", "dusty", "metallic",
    "leafy", "organic", "gel", "grainy"
]

TOPO_PATTERNS = [
    "flat", "cracked", "layered", "rippled",
    "veins", "cells", "hex", "fractured", "bands", "circle"
]

FINISHES = ["matte", "semi-gloss", "glossy", "wet"]
CONTEXTS = ["ground", "surface", "terrain", "tree"]


# ───────────────────────────────
# VOCAB CLASSES
# ───────────────────────────────

@dataclass(frozen=True)
class FieldVocab:
    tokens: Sequence[str]
    lookup: Dict[str, int]

    @property
    def size(self): return len(self.tokens)

    def to_dict(self):
        return {"tokens": list(self.tokens)}


@dataclass(frozen=True)
class ConditionVocab:
    biome: FieldVocab
    color: FieldVocab
    micro: FieldVocab
    topo: FieldVocab
    finish: FieldVocab
    context: FieldVocab

    @property
    def total_dim(self):
        return (
            self.biome.size + self.color.size + self.micro.size +
            self.topo.size + self.finish.size + self.context.size
        )

    def to_dict(self):
        return {
            "biome": self.biome.to_dict(),
            "color": self.color.to_dict(),
            "micro": self.micro.to_dict(),
            "topo": self.topo.to_dict(),
            "finish": self.finish.to_dict(),
            "context": self.context.to_dict(),
        }


def _make_vocab(tokens):
    return FieldVocab(tokens, {t:i for i, t in enumerate(tokens)})


def load_condition_vocab():
    return ConditionVocab(
        biome=_make_vocab(PLANET_TYPES),
        color=_make_vocab(COLOR_WORDS),
        micro=_make_vocab(MICROSTRUCTURES),
        topo=_make_vocab(TOPO_PATTERNS),
        finish=_make_vocab(FINISHES),
        context=_make_vocab(CONTEXTS),
    )


def condition_vocab_from_dict(d):
    return ConditionVocab(
        biome=_make_vocab(d["biome"]["tokens"]),
        color=_make_vocab(d["color"]["tokens"]),
        micro=_make_vocab(d["micro"]["tokens"]),
        topo=_make_vocab(d["topo"]["tokens"]),
        finish=_make_vocab(d["finish"]["tokens"]),
        context=_make_vocab(d["context"]["tokens"]),
    )


# ───────────────────────────────
# META → CONDITION VECTOR
# ───────────────────────────────

def _one_hot(idx, size):
    v = torch.zeros(size)
    v[idx] = 1
    return v


def _match(word, vocab: FieldVocab):
    if not word:
        return 0
    w = word.lower()
    if w in vocab.lookup:
        return vocab.lookup[w]
    for tok in vocab.tokens:
        if w in tok or tok in w:
            return vocab.lookup[tok]
    return 0


def clean_meta(meta):
    return {
        "biome": meta.get("biome", "tropical"),
        "color": meta.get("color", "green"),
        "micro": meta.get("micro", "smooth"),
        "topo": meta.get("topo", "flat"),
        "finish": meta.get("finish", "matte"),
        "context": meta.get("context", "ground"),
    }


def build_condition_vector(meta, vocab: ConditionVocab):
    meta = clean_meta(meta)
    parts = [
        _one_hot(_match(meta["biome"], vocab.biome), vocab.biome.size),
        _one_hot(_match(meta["color"], vocab.color), vocab.color.size),
        _one_hot(_match(meta["micro"], vocab.micro), vocab.micro.size),
        _one_hot(_match(meta["topo"], vocab.topo), vocab.topo.size),
        _one_hot(_match(meta["finish"], vocab.finish), vocab.finish.size),
        _one_hot(_match(meta["context"], vocab.context), vocab.context.size),
    ]
    return torch.cat(parts)


# ───────────────────────────────
# FINAL WORKING DATASET
# ───────────────────────────────

class TextureDataset(Dataset):
    def __init__(self, root, img_size=256, vocab=None):
        self.root = Path(root)
        self.vocab = vocab or load_condition_vocab()
        self.img_size = img_size

        self.t = T.Compose([
            T.Resize((img_size, img_size)),
            T.ToTensor(),
        ])

        self.samples = []
        for folder in sorted(self.root.glob("mat_*")):
            # find all albedo_*.png in the folder
            for alb_path in sorted(folder.glob("albedo*.png")):
                self.samples.append((folder, alb_path))


    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        folder, alb_path = self.samples[idx]
        albedo = self.t(Image.open(alb_path).convert("RGB"))

        meta_file = folder / "meta.json"
        meta = json.load(open(meta_file)) if meta_file.exists() else {}
        meta = clean_meta(meta)
        cond = build_condition_vector(meta, self.vocab)

        return {
            "albedo": albedo,
            "input": albedo,
            "cond": cond,
            "meta": meta
        }
