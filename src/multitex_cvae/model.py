from __future__ import annotations
import torch
import torch.nn as nn


def conv_block(in_c, out_c):
    return nn.Sequential(
        nn.Conv2d(in_c, out_c, 4, 2, 1),
        nn.BatchNorm2d(out_c),
        nn.LeakyReLU(0.2, inplace=True),
    )


def deconv_block(in_c, out_c):
    return nn.Sequential(
        nn.ConvTranspose2d(in_c, out_c, 4, 2, 1),
        nn.BatchNorm2d(out_c),
        nn.ReLU(inplace=True),
    )


class CondEncoder(nn.Module):
    """
    Encoder that returns (mu, logvar). We clamp logvar here to avoid exp overflow
    during reparameterization.
    """
    def __init__(self, in_channels=3, z_dim=128, cond_dim=13, image_size=256, base_channels=96, logvar_clamp=10.0):
        super().__init__()
        c1, c2, c3, c4 = base_channels, base_channels * 2, base_channels * 4, base_channels * 8

        self.conv = nn.Sequential(
            conv_block(in_channels, c1),
            conv_block(c1, c2),
            conv_block(c2, c3),
            conv_block(c3, c4),
        )

        self.spatial = max(1, image_size // 16)
        hidden = c4 * self.spatial * self.spatial + cond_dim

        self.fc_mu = nn.Linear(hidden, z_dim)
        self.fc_logvar = nn.Linear(hidden, z_dim)

        # clamp bounds for logvar (positive/negative)
        self.logvar_clamp = float(logvar_clamp)

    def forward(self, x, cond):
        h = self.conv(x).view(x.size(0), -1)
        h = torch.cat([h, cond], dim=1)
        mu = self.fc_mu(h)
        logvar = self.fc_logvar(h)

        # clamp logvar to stable range to avoid exp overflow
        logvar = torch.clamp(logvar, min=-self.logvar_clamp, max=self.logvar_clamp)
        return mu, logvar


class CondDecoder(nn.Module):
    def __init__(self, z_dim=128, cond_dim=13, base_channels=96, start_spatial=16):
        super().__init__()
        self.c4 = base_channels * 8
        c3, c2, c1 = base_channels * 4, base_channels * 2, base_channels

        self.fc = nn.Linear(z_dim + cond_dim, self.c4 * start_spatial * start_spatial)
        self.start = start_spatial

        self.up = nn.Sequential(
            deconv_block(self.c4, c3),
            deconv_block(c3, c2),
            deconv_block(c2, c1),
            deconv_block(c1, c1),
        )

    def forward(self, z, cond):
        h = self.fc(torch.cat([z, cond], dim=1))
        h = h.view(z.size(0), self.c4, self.start, self.start)
        return self.up(h)


class MultiTexCVAE(nn.Module):
    """
    CVAE which clamps logvar in encoder (via CondEncoder), uses stable reparameterization,
    and clamps decoder output to [0,1] to avoid super-large losses.
    """
    def __init__(self, in_channels=3, z_dim=128, cond_dim=13, image_size=256, base_channels=96, logvar_clamp=10.0):
        super().__init__()
        # pass logvar_clamp into encoder
        self.encoder = CondEncoder(in_channels, z_dim, cond_dim, image_size, base_channels, logvar_clamp)
        start = max(1, image_size // 16)
        self.decoder = CondDecoder(z_dim, cond_dim, base_channels, start)

        # note: input channels to albedo_head must equal the last deconv's channels (base_channels)
        self.albedo_head = nn.Sequential(
            nn.Conv2d(base_channels, 3, 3, 1, 1),
            nn.Sigmoid(),  # keep Sigmoid if your images are in [0,1]
        )

    def encode(self, x, cond):
        mu, logvar = self.encoder(x, cond)
        # logvar already clamped inside encoder; do final safety clamp
        logvar = torch.clamp(logvar, min=-10.0, max=10.0)

        # safe std computation
        std = torch.exp(0.5 * logvar)
        # reparameterize with noise scaled by std
        eps = torch.randn_like(std)
        z = mu + eps * std
        return z, mu, logvar

    def decode(self, z, cond):
        h = self.decoder(z, cond)
        out = self.albedo_head(h)
        # clamp decoder output to valid image range
        out = torch.clamp(out, 0.0, 1.0)
        return {"albedo": out}

    def forward(self, x, cond):
        z, mu, logvar = self.encode(x, cond)
        out = self.decode(z, cond)
        out["mu"] = mu
        out["logvar"] = logvar
        return out
