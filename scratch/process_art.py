#!/usr/bin/env python3
"""Post-process generated art for The Bell of Saltmarsh:
- Unify palette, add subtle cold-press watercolor paper grain & warm sepia ink grade
- Clean flood-fill magenta chroma-key + sepia ink de-fringing for characters & icons
- Generate dialogue bust portraits from character sprites
- Output optimized assets directly to game/assets/
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

BRAIN = Path('/Users/a1/.gemini/antigravity-cli/brain/adb2fd49-1da6-491d-b7b0-be87cb217b79')
OUT = Path('/Users/a1/makefun-pointclick1206/game/assets')
OUT.mkdir(parents=True, exist_ok=True)


def make_paper_grain(h: int, w: int, seed: int) -> np.ndarray:
    """Deterministic subtle cold-press watercolor paper texture in [-1, 1]."""
    rng = np.random.default_rng(seed)
    coarse = rng.normal(0.0, 1.0, (max(1, h // 4), max(1, w // 4)))
    coarse_img = Image.fromarray(((np.clip(coarse, -3, 3) + 3) / 6 * 255).astype(np.uint8))
    coarse_up = np.asarray(coarse_img.resize((w, h), Image.Resampling.BICUBIC), dtype=np.float32) / 127.5 - 1.0
    fine = rng.normal(0.0, 0.55, (h, w)).astype(np.float32)
    return 0.65 * coarse_up + 0.35 * fine


def apply_storybook_grade(rgb: np.ndarray, seed: int, vignette: float = 0.22, grain_strength: float = 5.5) -> np.ndarray:
    """Subtle warm amber-sepia / cool-indigo storybook unification & paper texture."""
    arr = rgb.astype(np.float32)
    h, w, _ = arr.shape
    lum = (0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]) / 255.0

    # Gently warm mid-highlights and cool deepest shadows for cohesive gouache feel
    shadow_w = np.clip(1.0 - lum * 2.1, 0.0, 1.0)
    high_w = np.clip((lum - 0.35) * 1.4, 0.0, 1.0)
    arr[..., 0] += high_w * 5.0 - shadow_w * 3.0
    arr[..., 1] += high_w * 2.0 - shadow_w * 1.5
    arr[..., 2] += shadow_w * 6.0 - high_w * 4.0

    # Paper texture
    grain = make_paper_grain(h, w, seed)
    arr += grain[..., None] * grain_strength

    # Subtle painterly corner vignette
    if vignette > 0:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        nx = (xx / (w - 1) - 0.5) * 2.0
        ny = (yy / (h - 1) - 0.5) * 2.0
        dist = np.sqrt(nx * nx * 0.85 + ny * ny * 1.05)
        vig = 1.0 - vignette * np.clip((dist - 0.55) / 0.75, 0.0, 1.0) ** 1.8
        arr *= vig[..., None]

    return np.clip(arr, 0, 255).astype(np.uint8)


def process_background(src_path: Path, dst_name: str, seed: int, crop_bias_y: float = 0.5) -> None:
    """Resize 16:9 painting to 1280x656 (preserving framing), grade & save JPEG."""
    img = Image.open(src_path).convert('RGB')
    # Scale to width 1280 first
    target_w, target_h = 1280, 656
    scale = target_w / img.width
    scaled_h = int(round(img.height * scale))
    img = img.resize((target_w, scaled_h), Image.Resampling.LANCZOS)
    if scaled_h > target_h:
        excess = scaled_h - target_h
        top = int(round(excess * crop_bias_y))
        img = img.crop((0, top, target_w, top + target_h))
    elif scaled_h < target_h:
        img = img.resize((target_w, target_h), Image.Resampling.LANCZOS)

    arr = apply_storybook_grade(np.asarray(img), seed=seed, vignette=0.20, grain_strength=4.8)
    out_img = Image.fromarray(arr)
    out_img = ImageEnhance.Contrast(out_img).enhance(1.04)
    out_path = OUT / dst_name
    out_img.save(out_path, format='JPEG', quality=88, optimize=True, progressive=True)
    print(f'Saved {out_path.name}: {out_img.size}, {out_path.stat().st_size} bytes')


def chroma_key_magenta(img: Image.Image) -> Image.Image:
    """Flood-fill outer magenta chroma-key removal with smooth anti-aliased ink de-fringe."""
    rgba = np.asarray(img.convert('RGBA'), dtype=np.float32)
    h, w, _ = rgba.shape
    r, g, b = rgba[..., 0], rgba[..., 1], rgba[..., 2]

    # Magenta distance: high R, high B, low G
    magenta_excess = np.minimum(r, b) - g
    is_bg_seed = (magenta_excess > 45.0) & (r > 135.0) & (b > 135.0) & (g < 140.0)

    # Flood-fill from all 4 borders so enclosed pockets near border clear cleanly
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg_seed[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg_seed[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_seed[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg_seed[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    # Also detect large interior magenta holes (e.g., between legs / arms / tuning fork prongs)
    # Any pixel with VERY strong pure magenta (excess > 110, r > 190, b > 190, g < 90) is background too
    strong_bg = (magenta_excess > 95.0) & (r > 180.0) & (b > 180.0) & (g < 105.0)
    ys, xs = np.where(strong_bg & ~visited)
    for y, x in zip(ys.tolist(), xs.tolist()):
        visited[y, x] = True
        q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                if is_bg_seed[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    # Build soft alpha mask: erode background boundary slightly for anti-aliased edge pixels
    alpha = np.where(visited, 0.0, 255.0).astype(np.float32)

    # Find 2-pixel rim adjacent to background to de-fringe magenta spill into dark sepia ink
    bg_pil = Image.fromarray((visited.astype(np.uint8)) * 255)
    dilated_1 = np.asarray(bg_pil.filter(ImageFilter.MaxFilter(3))) > 0
    dilated_2 = np.asarray(bg_pil.filter(ImageFilter.MaxFilter(5))) > 0
    rim = dilated_2 & ~visited

    # Soften alpha on rim pixels that still lean magenta
    rim_mag = np.clip((magenta_excess - 10.0) / 55.0, 0.0, 1.0)
    alpha = np.where(dilated_1 & ~visited, 255.0 * (1.0 - rim_mag * 0.85), alpha)
    alpha = np.where(rim & ~dilated_1, 255.0 * (1.0 - rim_mag * 0.35), alpha)

    # De-fringe magenta spill on rim pixels: replace excess magenta with sepia ink (#261d17)
    spill = np.clip((magenta_excess - 4.0) / 70.0, 0.0, 1.0)
    mask_spill = rim & (spill > 0.0)
    rgba[..., 0] = np.where(mask_spill, rgba[..., 0] * (1.0 - spill) + 38.0 * spill, rgba[..., 0])
    rgba[..., 1] = np.where(mask_spill, rgba[..., 1] * (1.0 - spill) + 29.0 * spill, rgba[..., 1])
    rgba[..., 2] = np.where(mask_spill, rgba[..., 2] * (1.0 - spill) + 23.0 * spill, rgba[..., 2])

    # Zero out RGB on fully transparent pixels for clean compression
    transparent = alpha < 6.0
    alpha[transparent] = 0.0
    rgba[transparent, :3] = 0.0
    rgba[..., 3] = np.clip(alpha, 0, 255)

    return Image.fromarray(rgba.astype(np.uint8), mode='RGBA')


def trim_and_fit(img: Image.Image, target_h: int, pad: int = 8) -> Image.Image:
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    scale = (target_h - 2 * pad) / img.height
    new_w = max(1, int(round(img.width * scale)))
    new_h = max(1, int(round(img.height * scale)))
    resized = img.resize((new_w, new_h), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (new_w + 2 * pad, target_h), (0, 0, 0, 0))
    canvas.paste(resized, (pad, pad))
    return canvas


def make_portrait(sprite: Image.Image, dst_name: str, head_frac: float = 0.36) -> None:
    """Crop bust portrait centered on character's head/shoulders for dialogue medallion."""
    bbox = sprite.getbbox()
    if bbox:
        sprite = sprite.crop(bbox)
    w, h = sprite.size
    crop_h = int(h * head_frac)
    crop_w = crop_h
    # Center horizontally around upper-body center of mass
    top_slice = np.asarray(sprite.crop((0, 0, w, crop_h)))[..., 3]
    xs = np.where(top_slice > 40)[1]
    cx = int(np.median(xs)) if len(xs) > 0 else w // 2
    left = max(0, min(w - crop_w, cx - crop_w // 2))
    top = 0
    # Handle case where sprite is narrower than crop_h
    if crop_w > w:
        canvas = Image.new('RGBA', (crop_w, crop_h), (0, 0, 0, 0))
        sub = sprite.crop((0, 0, w, crop_h))
        canvas.paste(sub, ((crop_w - w) // 2, 0))
        port = canvas
    else:
        port = sprite.crop((left, top, left + crop_w, top + crop_h))
    port = port.resize((96, 96), Image.Resampling.LANCZOS)
    out_path = OUT / dst_name
    port.save(out_path, format='PNG', optimize=True)
    print(f'Saved {out_path.name}: {port.size}, {out_path.stat().st_size} bytes')


def process_character(src_path: Path, dst_name: str, portrait_name: str, target_h: int, seed: int) -> None:
    raw = Image.open(src_path).convert('RGBA')
    cut = chroma_key_magenta(raw)
    # Apply subtle paper grain to opaque interior only
    arr = np.asarray(cut)
    graded_rgb = apply_storybook_grade(arr[..., :3], seed=seed, vignette=0.0, grain_strength=3.2)
    out_arr = np.dstack([graded_rgb, arr[..., 3]])
    out_arr[arr[..., 3] == 0, :3] = 0
    cut = Image.fromarray(out_arr, mode='RGBA')

    make_portrait(cut, portrait_name)
    fitted = trim_and_fit(cut, target_h=target_h, pad=6)
    out_path = OUT / dst_name
    fitted.save(out_path, format='PNG', optimize=True)
    print(f'Saved {out_path.name}: {fitted.size}, {out_path.stat().st_size} bytes')


def process_items(src_path: Path) -> None:
    raw = Image.open(src_path).convert('RGBA')
    w, h = raw.size
    mx, my = w // 2, h // 2
    quads = [
        ('item-fork.png', (0, 0, mx, my)),
        ('item-lens.png', (mx, 0, w, my)),
        ('item-striker.png', (0, my, mx, h)),
        ('item-ember.png', (mx, my, w, h)),
    ]
    for name, box in quads:
        sub = raw.crop(box)
        cut = chroma_key_magenta(sub)
        bbox = cut.getbbox()
        if bbox:
            cut = cut.crop(bbox)
        # Fit neatly in 112x112 with 10px margin
        size = 112
        inner = size - 16
        scale = min(inner / cut.width, inner / cut.height)
        nw, nh = max(1, int(round(cut.width * scale))), max(1, int(round(cut.height * scale)))
        resized = cut.resize((nw, nh), Image.Resampling.LANCZOS)
        tile = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        tile.paste(resized, ((size - nw) // 2, (size - nh) // 2))
        out_path = OUT / name
        tile.save(out_path, format='PNG', optimize=True)
        print(f'Saved {out_path.name}: {tile.size}, {out_path.stat().st_size} bytes')


def main() -> None:
    process_background(BRAIN / 'bg_pier_1796632395654.jpg', 'bg-pier.jpg', seed=101, crop_bias_y=0.58)
    process_background(BRAIN / 'bg_belfry_1796632396134.jpg', 'bg-belfry.jpg', seed=202, crop_bias_y=0.52)
    process_background(BRAIN / 'bg_charthouse_clean_1796632421274.jpg', 'bg-charthouse.jpg', seed=303, crop_bias_y=0.55)

    process_character(BRAIN / 'maren_voss_sprite_1796632437948.jpg', 'char-maren.png', 'portrait-maren.png', target_h=340, seed=401)
    process_character(BRAIN / 'char_bram_clean_1796632414144.jpg', 'char-bram.png', 'portrait-bram.png', target_h=365, seed=402)
    process_character(BRAIN / 'char_sera_1796632393333.jpg', 'char-sera.png', 'portrait-sera.png', target_h=345, seed=403)

    process_items(BRAIN / 'items_sheet_1796632394554.jpg')
    total = sum(p.stat().st_size for p in OUT.iterdir() if p.is_file())
    print(f'Total game/assets size: {total / 1024:.1f} KiB')


if __name__ == '__main__':
    main()
