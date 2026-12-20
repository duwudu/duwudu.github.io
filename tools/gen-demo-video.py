# -*- coding: utf-8 -*-
"""
生成「解馋罐头 · 功能演示」短片（1280x720 / 24fps / H.264 MP4）+ 封面图。
依赖：Pillow、ffmpeg（可执行文件在 PATH 或通过 --ffmpeg 指定）。
用法：python tools/gen-demo-video.py --ffmpeg /path/to/ffmpeg --out assets/media/takeout-demo.mp4 --poster assets/media/takeout-demo-poster.jpg
"""
import argparse, math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1280, 720, 24
S = 2  # 超采样倍数
DUR = 12.0
N = int(DUR * FPS)

INK = (22, 24, 29)
DARK = (13, 15, 20)
CARD = (23, 28, 38)
PAPER = (243, 239, 230)
WHITE = (255, 255, 255)
ORANGE = (255, 90, 31)
ORANGE_L = (255, 138, 76)
BLUE = (31, 79, 255)
GREEN = (14, 159, 110)
MUTED = (154, 163, 184)
GRAY = (120, 128, 144)

FONT_DIR = "C:/Windows/Fonts"
_fonts = {}


def font(kind, size):
    table = {
        "cn": ("msyh.ttc", False), "cnb": ("msyhbd.ttc", False),
        "mono": ("consolab.ttf", False), "monor": ("consola.ttf", False),
        "serif": ("georgiai.ttf", False),
    }
    path, _ = table[kind]
    key = (kind, size)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(os.path.join(FONT_DIR, path), int(size * S))
    return _fonts[key]


def sc(v):
    return int(round(v * S))


def rgba(c, a=1.0):
    return (c[0], c[1], c[2], int(max(0, min(1, a)) * 255))


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease_out(t):
    t = clamp(t)
    return 1 - (1 - t) ** 3


def ease_io(t):
    t = clamp(t)
    return 4 * t * t * t if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2


def seg(t, start, dur):
    return clamp((t - start) / dur)


def lerp(a, b, p):
    return a + (b - a) * p


class Canvas:
    def __init__(self):
        self.img = Image.new("RGBA", (W * S, H * S), DARK + (255,))
        self.layer = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)
        self.l = ImageDraw.Draw(self.layer)

    def flush(self):
        self.img = Image.alpha_composite(self.img, self.layer)
        self.layer = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)
        self.l = ImageDraw.Draw(self.layer)

    def bg(self, color):
        self.d.rectangle([0, 0, W * S, H * S], fill=color + (255,))

    def rr(self, box, r, fill=None, outline=None, width=0, alpha=1.0, layer=True):
        d = self.l if layer else self.d
        f = rgba(fill, alpha) if fill else None
        o = rgba(outline, alpha) if outline else None
        d.rounded_rectangle([sc(box[0]), sc(box[1]), sc(box[2]), sc(box[3])], radius=sc(r), fill=f, outline=o, width=max(1, sc(width)) if outline else 0)

    def rect(self, box, fill=None, alpha=1.0, layer=True):
        d = self.l if layer else self.d
        d.rectangle([sc(box[0]), sc(box[1]), sc(box[2]), sc(box[3])], fill=rgba(fill, alpha) if fill else None)

    def circle(self, cx, cy, r, fill=None, outline=None, width=0, alpha=1.0, layer=True):
        d = self.l if layer else self.d
        d.ellipse([sc(cx - r), sc(cy - r), sc(cx + r), sc(cy + r)], fill=rgba(fill, alpha) if fill else None,
                  outline=rgba(outline, alpha) if outline else None, width=max(1, sc(width)) if outline else 0)

    def ring(self, cx, cy, r, outline, width=2, alpha=1.0):
        self.circle(cx, cy, r, outline=outline, width=width, alpha=alpha)

    def line(self, x1, y1, x2, y2, fill, width=1, alpha=1.0):
        self.l.line([sc(x1), sc(y1), sc(x2), sc(y2)], fill=rgba(fill, alpha), width=max(1, sc(width)))

    def dashed(self, x1, y1, x2, y2, fill, width=1, dash=6, gap=5, alpha=0.35):
        length = math.hypot(x2 - x1, y2 - y1)
        if length <= 0:
            return
        ux, uy = (x2 - x1) / length, (y2 - y1) / length
        pos = 0.0
        while pos < length:
            e = min(pos + dash, length)
            self.line(x1 + ux * pos, y1 + uy * pos, x1 + ux * e, y1 + uy * e, fill, width, alpha)
            pos += dash + gap

    def _glyph_font(self, ch, kind, size):
        """西文字体缺中文字形时自动回退到中文字体，避免出现方块。"""
        cjk = ord(ch) >= 0x2E80
        if cjk and kind in ("mono", "monor"):
            return font("cnb", size * 0.94), font("cnb", size * 0.94)
        if cjk and kind == "serif":
            return font("cnb", size * 0.82), font("cnb", size * 0.82)
        f = font(kind, size)
        return f, f

    def text(self, x, y, s, kind="cn", size=24, fill=PAPER, alpha=1.0, anchor="la", spacing=0, layer=True):
        d = self.l if layer else self.d
        s = str(s)
        # 逐字确定字体（只有西文字体处理中文时才需要分段）
        runs = []  # (char, font)
        prev_kind = None
        for ch in s:
            cjk = ord(ch) >= 0x2E80
            if kind in ("mono", "monor", "serif") and cjk:
                k = ("cnb", round(size * (0.94 if kind != "serif" else 0.82)))
            else:
                k = ("f", kind)
            if prev_kind != k:
                runs.append([k, ""])
                prev_kind = k
            runs[-1][1] += ch
        measured = []
        total = 0.0
        for k, chunk in runs:
            f = font(k[0], k[1]) if k[0] != "f" else font(k[1], size)
            w = d.textlength(chunk, font=f)
            measured.append((chunk, f))
            total += w
        total += spacing * S * max(0, len(s) - 1)
        cx = x * S
        if anchor[0] == "m":
            cx -= total / 2
        elif anchor[0] == "r":
            cx -= total
        vanchor = anchor[1] if len(anchor) > 1 else "a"
        for chunk, f in measured:
            if spacing:
                for ch in chunk:
                    d.text((cx, y * S), ch, font=f, fill=rgba(fill, alpha), anchor="l" + vanchor)
                    cx += d.textlength(ch, font=f) + spacing * S
            else:
                d.text((cx, y * S), chunk, font=f, fill=rgba(fill, alpha), anchor="l" + vanchor)
                cx += d.textlength(chunk, font=f)

    def paste_rotated(self, draw_fn, cx, cy, angle):
        tmp = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
        draw_fn(ImageDraw.Draw(tmp))
        tmp = tmp.rotate(angle, center=(sc(cx), sc(cy)), resample=Image.BICUBIC)
        self.layer = Image.alpha_composite(self.layer, tmp)
        self.l = ImageDraw.Draw(self.layer)

    def out(self):
        self.flush()
        return self.img.convert("RGB").resize((W, H), Image.LANCZOS)


# ------------------------------------------------------------------ scenes

STEPS = [
    ("01", "选菜", "左侧分类侧栏定位，右侧分组菜品流，规格弹窗联动"),
    ("02", "想吃清单", "把想吃的先放进清单，按规格、份数自由增减"),
    ("03", "仿真结算", "选券、进度动画，然后迎来「忍住」的揭示时刻"),
    ("04", "忍住凭证", "热敏小票样式，记录省下的钱、热量与积分"),
]


def draw_chrome(c, t):
    """左上角常驻标识 + 底部进度"""
    c.rr((48, 36, 60, 48), 3, fill=ORANGE)
    c.text(72, 32, "解馋罐头", "cnb", 20, PAPER)
    c.text(72 + 90, 36, "功能演示 · v6", "mono", 15, MUTED, spacing=1)
    # 底部进度线
    p = clamp(t / DUR)
    c.line(48, 688, 1232, 688, (255, 255, 255), 2, 0.12)
    c.line(48, 688, 48 + (1232 - 48) * p, 688, ORANGE, 2, 0.95)
    c.text(1232, 700, "AI HAO · DUWUDU", "mono", 12, MUTED, 0.55, anchor="ra")
    c.flush()


def scene_intro(c, t):
    lt = t
    c.bg(DARK)
    # 右侧橙色大圆
    p = ease_out(seg(lt, 0.0, 0.8))
    cx, cy, r = 980, 400, 300 * p
    c.circle(cx, cy, r, fill=ORANGE)
    c.ring(cx, cy, 250, INK, 3, 0.55 * p)
    c.circle(cx, cy, 180, outline=WHITE, width=2, alpha=0.25 * p)
    c.text(cx, cy - 6, "忍住", "cnb", 132, INK, p, anchor="mm")
    # 虚线环
    if p > 0.5:
        for k in range(28):
            a = k / 28 * math.tau + lt * 0.5
            c.circle(cx + math.cos(a) * 336, cy + math.sin(a) * 336, 3, fill=ORANGE_L, alpha=0.75)

    # 左侧文字
    a1 = ease_out(seg(lt, 0.15, 0.5))
    c.text(80, 150 + (1 - a1) * 20, "WECHAT MINI PROGRAM · PRODUCT DEMO", "mono", 17, ORANGE_L, a1, spacing=2)
    a2 = ease_out(seg(lt, 0.3, 0.6))
    c.text(72, 236 + (1 - a2) * 34, "解馋罐头", "cnb", 150, PAPER, a2)
    a3 = ease_out(seg(lt, 0.5, 0.5))
    c.text(80, 430 + (1 - a3) * 18, "用沉浸式「假下单」化解点外卖冲动", "cnb", 40, PAPER, a3)
    a4 = ease_out(seg(lt, 0.68, 0.5))
    c.text(80, 502, "零真实支付  ·  零真实下单  ·  只化解冲动", "mono", 21, MUTED, a4)
    a5 = ease_out(seg(lt, 0.85, 0.5))
    c.rr((80, 566, 340, 618), 26, fill=None, outline=ORANGE_L, width=2, alpha=a5)
    c.text(210, 592, "功能演示 · v6 第四轮优化", "cn", 20, ORANGE_L, a5, anchor="mm")
    c.flush()
    draw_chrome(c, t)


def phone_frame(c, t):
    # 外壳
    c.rr((764, 58, 1136, 706), 50, fill=(8, 10, 14), outline=(255, 255, 255), width=2, alpha=1.0)
    c.rr((778, 72, 1122, 692), 38, fill=(247, 245, 240))


def phone_header(c, title, sub):
    c.rr((778, 72, 1122, 150), 38, fill=WHITE)
    c.rect((778, 112, 1122, 150), fill=WHITE)
    c.text(800, 88, title, "cnb", 21, INK)
    c.text(1100, 94, sub, "cn", 13, GRAY, anchor="ra")


def phone_menu(c, lt):
    phone_header(c, "解馋罐头", "朝阳门店")
    # 侧栏
    c.rr((778, 150, 858, 692), 0, fill=(238, 234, 224))
    c.rect((778, 640, 858, 692), fill=(238, 234, 224))
    cats = ["招牌", "粉面", "汉堡", "炸鸡", "甜品", "饮品"]
    for i, name in enumerate(cats):
        y = 176 + i * 46
        active = i == 1
        if active:
            c.rr((788, y - 8, 852, y + 28), 10, fill=WHITE)
            c.rr((788, y - 2, 792, y + 22), 2, fill=ORANGE)
        c.text(802 if active else 820, y + 10, name, "cnb" if active else "cn", 16, INK if active else GRAY, anchor="mm" if not active else "lm")
    # 菜品卡片
    dishes = [
        ("螺蛳粉", "¥16 起", (255, 205, 168), "粉"),
        ("火鸡面", "¥13 起", (255, 224, 150), "面"),
        ("酸辣粉", "¥14 起", (255, 190, 170), "粉"),
        ("肥汁米线", "¥18 起", (206, 222, 255), "线"),
    ]
    for i, (name, price, col, glyph) in enumerate(dishes):
        col_x = i % 2
        row_y = i // 2
        x = 870 + col_x * 122
        y = 164 + row_y * 152
        c.rr((x, y, x + 112, y + 140), 14, fill=WHITE)
        c.rr((x + 6, y + 6, x + 106, y + 78), 10, fill=col)
        c.text(x + 56, y + 42, glyph, "cnb", 30, INK, 0.32, anchor="mm")
        c.text(x + 10, y + 88, name, "cnb", 15, INK)
        c.text(x + 10, y + 112, price, "cnb", 14, ORANGE)
        c.circle(x + 94, y + 120, 11, fill=ORANGE)
        c.text(x + 94, y + 119, "+", "cnb", 16, WHITE, anchor="mm")
    # 点击指示（第二张卡片 + 号）
    tx, ty = 870 + 122 + 94, 164 + 120
    pulse = lt % 0.7 / 0.7
    c.circle(tx, ty, 16 + pulse * 22, outline=ORANGE, width=2, alpha=(1 - pulse) * 0.8)
    c.circle(tx, ty, 6, fill=ORANGE)
    # 底部购物车条
    c.rr((858, 640, 1122, 692), 0, fill=WHITE)
    c.circle(884, 666, 17, fill=INK)
    c.text(884, 665, "2", "cnb", 15, PAPER, anchor="mm")
    c.text(912, 656, "想吃清单 ¥25", "cnb", 15, INK)
    c.rr((1010, 648, 1108, 684), 18, fill=ORANGE)
    c.text(1059, 666, "去结算", "cnb", 14, WHITE, anchor="mm")


def phone_cart(c, lt):
    phone_header(c, "想吃清单", "共 3 件")
    rows = [
        ("螺蛳粉", "原味 · 中份", "¥16", (255, 205, 168)),
        ("冰激凌", "双球", "¥9", (255, 224, 150)),
        ("炸鸡桶", "6 块", "¥39", (255, 190, 170)),
    ]
    for i, (name, spec, price, col) in enumerate(rows):
        y = 170 + i * 96
        c.rr((794, y, 1106, y + 84), 16, fill=WHITE)
        c.rr((806, y + 14, 862, y + 70), 12, fill=col)
        c.text(834, y + 42, name[0], "cnb", 22, INK, 0.35, anchor="mm")
        c.text(876, y + 18, name, "cnb", 17, INK)
        c.text(876, y + 44, spec, "cn", 12, GRAY)
        c.text(1092, y + 18, price, "cnb", 17, ORANGE, anchor="ra")
        # 步进器
        c.circle(956, y + 60, 9, outline=(210, 205, 195), width=1.5)
        c.text(956, y + 59, "−", "cnb", 14, INK, anchor="mm")
        c.text(980, y + 60, "1", "cnb", 14, INK, anchor="mm")
        c.circle(1004, y + 60, 9, fill=ORANGE)
        c.text(1004, y + 59, "+", "cnb", 14, WHITE, anchor="mm")
    c.rr((794, 470, 1106, 560), 16, fill=(255, 244, 236))
    c.text(812, 488, "今日已忍住 2 次 · 省下 ¥38", "cn", 13, (160, 90, 50))
    c.text(812, 514, "再坚持 1 天，可解锁「三日坚持券」", "cn", 13, (160, 90, 50))
    # 底栏
    c.rr((778, 626, 1122, 692), 0, fill=WHITE)
    c.text(800, 646, "合计", "cn", 14, GRAY)
    c.text(838, 638, "¥64", "cnb", 26, INK)
    c.rr((966, 636, 1104, 680), 22, fill=ORANGE)
    c.text(1035, 658, "去结算 →", "cnb", 16, WHITE, anchor="mm")


def phone_checkout(c, lt, dur=1.4):
    phone_header(c, "确认订单", "仿真流程")
    c.rr((794, 164, 1106, 356), 16, fill=WHITE)
    lines = [("商品小计", "¥64"), ("包装费", "¥2"), ("配送费", "¥0"), ("新人解馋券", "-¥7")]
    for i, (k, v) in enumerate(lines):
        y = 182 + i * 32
        c.text(812, y, k, "cn", 14, GRAY)
        c.text(1088, y, v, "cnb" if i == 3 else "cn", 14, ORANGE if i == 3 else INK, anchor="ra")
    c.dashed(808, 316, 1092, 316, (0, 0, 0), 1, 5, 4, 0.18)
    c.text(812, 326, "应付", "cnb", 15, INK)
    c.text(1088, 322, "¥59", "cnb", 22, ORANGE, anchor="ra")

    # 支付按钮 → 忍住揭示
    p = seg(lt, 0.55, 0.3)
    if p < 1:
        c.rr((794, 386, 1106, 444), 29, fill=INK)
        if p <= 0:
            c.text(950, 415, "确认支付 ¥59", "cnb", 18, PAPER, anchor="mm")
        else:
            c.rr((816, 410, 1084, 420), 5, fill=(255, 255, 255), alpha=0.18)
            c.rr((816, 410, 816 + 268 * p, 420), 5, fill=ORANGE_L)
            c.text(950, 398, "正在处理…", "cn", 12, MUTED, anchor="mm")
    else:
        c.rr((794, 386, 1106, 560), 22, fill=(232, 247, 240))
        c.circle(834, 426, 18, fill=GREEN)
        c.line(826, 426, 832, 432, WHITE, 2.6)
        c.line(832, 432, 842, 419, WHITE, 2.6)
        c.text(862, 412, "忍住了！", "cnb", 24, (10, 92, 64))
        c.text(862, 446, "这单没有支付，你省下了 ¥59", "cn", 14, (30, 110, 84))
        c.text(816, 488, "+10 积分   +1 次忍住   掉落「自律加码券」", "cn", 13, (10, 92, 64))
        c.text(816, 514, "完成忍住后，积分与券才会真正入账", "cn", 12, (90, 120, 108), 0.9)
    c.text(950, 606, "※ 仿真流程，不调用任何支付接口", "cn", 13, GRAY, anchor="mm")
    c.text(950, 632, "不产生真实订单与扣款", "cn", 13, GRAY, anchor="mm")


def phone_receipt(c, lt):
    phone_header(c, "我的", "成就 · 图鉴 · 小票")
    # 小票纸张
    c.rr((806, 162, 1094, 676), 10, fill=(255, 253, 247), outline=(230, 224, 212), width=1)
    c.text(950, 182, "忍 住 凭 证", "cnb", 24, INK, anchor="mm")
    c.text(950, 218, "NO. 20261112-0086  ·  朝阳门店", "mono", 11, GRAY, anchor="mm")
    c.dashed(826, 238, 1074, 238, INK, 1, 5, 4, 0.25)
    items = [("螺蛳粉（原味·中份）", "×1", "¥16"), ("冰激凌（双球）", "×1", "¥9"), ("炸鸡桶（6块）", "×1", "¥39"), ("新人解馋券", "满20减7", "-¥7"), ("包装费 / 配送费", "", "¥2 / ¥0")]
    for i, (k, mid, v) in enumerate(items):
        y = 254 + i * 30
        c.text(826, y, k, "cn", 13, INK)
        if mid:
            c.text(952, y + 2, mid, "cn", 10, GRAY)
        c.text(1074, y, v, "mono", 13, ORANGE if v.startswith("-") else INK, anchor="ra")
    c.dashed(826, 414, 1074, 414, INK, 1, 5, 4, 0.25)
    c.text(826, 430, "应付", "cnb", 14, INK)
    c.text(1074, 424, "¥59", "cnb", 24, INK, anchor="ra")
    c.text(826, 462, "本单实付", "cn", 12, GRAY)
    c.text(1074, 462, "¥0.00", "cnb", 14, GREEN, anchor="ra")
    c.dashed(826, 492, 1074, 492, INK, 1, 5, 4, 0.25)
    c.text(826, 504, "本次省下", "cn", 13, GRAY)
    c.text(1074, 502, "¥59", "cnb", 16, ORANGE, anchor="ra")
    c.text(826, 530, "总热量", "cn", 13, GRAY)
    c.text(1074, 530, "1340 kcal", "cnb", 13, INK, anchor="ra")
    c.text(826, 556, "获得积分", "cn", 13, GRAY)
    c.text(1074, 556, "+10 分", "cnb", 13, INK, anchor="ra")
    c.dashed(826, 588, 1074, 588, INK, 1, 5, 4, 0.25)
    c.text(950, 606, "※ 本单未真实下单，未产生任何扣款", "cn", 11, GRAY, anchor="mm")
    c.text(950, 628, "※ 券与积分均为工具内虚拟奖励", "cn", 11, GRAY, anchor="mm")
    c.text(950, 654, "解馋罐头 · 忍住凭证", "mono", 11, (170, 160, 145), anchor="mm")
    # 印章：盖在小票右上角（略微旋转）
    if lt > 0.35:
        a = ease_out(seg(lt, 0.35, 0.25))
        s = 0.82 + 0.18 * a

        def stamp(draw):
            cx0, cy0, rr0 = 1076 * S, 186 * S, 38 * S * s
            draw.ellipse([cx0 - rr0, cy0 - rr0, cx0 + rr0, cy0 + rr0], outline=rgba(ORANGE, 0.92 * a), width=sc(3))
            draw.ellipse([cx0 - rr0 + sc(6), cy0 - rr0 + sc(6), cx0 + rr0 - sc(6), cy0 + rr0 - sc(6)], outline=rgba(ORANGE, 0.55 * a), width=sc(1.5))
            f1 = font("cnb", 17)
            f2 = font("cnb", 15)
            draw.text((cx0, cy0 - sc(11)), "已", font=f1, fill=rgba(ORANGE, 0.92 * a), anchor="mm")
            draw.text((cx0, cy0 + sc(11)), "忍住", font=f2, fill=rgba(ORANGE, 0.92 * a), anchor="mm")
        c.paste_rotated(stamp, 1076, 186, 12)


def scene_demo(c, t):
    lt = t - 2.6
    c.bg(DARK)
    # 背景光晕
    c.circle(930, 380, 380, fill=ORANGE, alpha=0.07)
    c.circle(120, 690, 300, fill=BLUE, alpha=0.08)
    # 左侧步骤
    c.text(64, 96, "PRODUCT DEMO · 四步走完一次「忍住」", "mono", 17, ORANGE_L, spacing=2)
    c.text(60, 134, "把外卖冲动，", "cnb", 56, PAPER)
    c.text(60, 202, "消化在付款之前。", "cnb", 56, PAPER)

    step_len = 1.4
    cur = min(3, int(lt / step_len))
    for i, (num, title, desc) in enumerate(STEPS):
        y = 300 + i * 86
        active = i == cur
        done = i < cur
        a = 1.0 if active else (0.70 if done else 0.32)
        if active:
            bar = ease_out(seg(lt - cur * step_len, 0, 0.25))
            c.rr((60, y - 8, 64, y - 8 + 66 * bar), 2, fill=ORANGE)
            c.rr((80, y - 14, 690, y + 62), 14, fill=(255, 255, 255), alpha=0.055)
        col_num = ORANGE if active else (MUTED if done else (110, 118, 134))
        c.text(100, y - 2, num, "mono", 17, col_num, a)
        c.text(142, y - 10, title, "cnb", 25, PAPER, a)
        c.text(142, y + 24, desc, "cn", 14.5, MUTED if active else GRAY, a)
    c.text(64, 652, "※ 画面为界面示意，文案与交互逻辑来自 v6 实际版本", "cn", 14, GRAY, 0.9)

    # 手机
    phone_frame(c, t)
    if cur == 0:
        phone_menu(c, lt)
    elif cur == 1:
        phone_cart(c, lt - step_len)
    elif cur == 2:
        phone_checkout(c, lt - step_len * 2, step_len)
    else:
        phone_receipt(c, lt - step_len * 3)
    c.flush()
    draw_chrome(c, t)


def scene_stats(c, t):
    lt = t - 8.2
    c.bg(DARK)
    c.circle(1150, 120, 320, fill=ORANGE, alpha=0.10)
    c.circle(80, 660, 260, fill=BLUE, alpha=0.10)
    a = ease_out(seg(lt, 0.0, 0.45))
    c.text(64, 86, "BY THE NUMBERS · 一点点把它做完整", "mono", 17, ORANGE_L, a, spacing=2)
    c.text(60, 128 + (1 - a) * 16, "一个人，六轮迭代，", "cnb", 54, PAPER, a)
    c.text(60, 196 + (1 - a) * 16, "把细节磨到能用。", "cnb", 54, ORANGE_L, a)

    stats = [("16", "道菜品与完整规格体系"), ("12", "枚成就徽章 · 4 大分类"), ("6", "种优惠券 · 积分与掉落"), ("138", "条断言 · 全部通过")]
    for i, (num, label) in enumerate(stats):
        p = ease_out(seg(lt, 0.35 + i * 0.12, 0.45))
        x = 60 + i * 292
        y = 320 + (1 - p) * 34
        c.rr((x, y, x + 272, y + 210), 26, fill=CARD, outline=(255, 255, 255), width=1.5, alpha=1.0)
        c.text(x + 28, y + 34, num, "serif", 86, ORANGE_L, p)
        c.text(x + 28, y + 150, label, "cn", 18, PAPER, p)
    a3 = ease_out(seg(lt, 0.95, 0.5))
    c.rr((60, 584, 1220, 644), 30, fill=(255, 255, 255), alpha=0.05)
    c.text(640, 614, "0 真实支付     0 真实下单     100% 原生小程序 · 云开发不可用自动降级本地", "mono", 19, MUTED, a3, anchor="mm")
    c.flush()
    draw_chrome(c, t)


def scene_outro(c, t):
    lt = t - 10.4
    c.bg(ORANGE)
    c.circle(1180, 640, 300, fill=(255, 255, 255), alpha=0.10)
    c.circle(60, 60, 220, fill=INK, alpha=0.06)
    p = ease_out(seg(lt, 0.0, 0.4))
    c.text(640, 250, "解馋罐头", "cnb", 96, INK, p, anchor="mm")
    c.text(640, 356, "忍住，也是一种下单。", "serif", 58, INK, p, anchor="mm")
    p2 = ease_out(seg(lt, 0.25, 0.4))
    c.rr((350, 430, 930, 492), 31, fill=INK, alpha=p2)
    c.text(640, 461, "github.com/duwudu/takeout-craving-blocker", "mono", 21, PAPER, p2, anchor="mm")
    c.text(640, 540, "微信小程序 · 原生开发 · 云开发 · 零依赖测试  |  Made by Ai Hao", "cn", 19, INK, p2 * 0.8, anchor="mm")
    c.flush()


def render_frame(t):
    c = Canvas()
    if t < 2.6:
        scene_intro(c, t)
    elif t < 8.2:
        scene_demo(c, t)
    elif t < 10.4:
        scene_stats(c, t)
    else:
        scene_outro(c, t)
    # 全局淡入淡出
    fade = 1.0
    if t < 0.25:
        fade = t / 0.25
    if t > DUR - 0.3:
        fade = max(0.0, (DUR - t) / 0.3)
    im = c.out()
    if fade < 1.0:
        black = Image.new("RGB", im.size, (0, 0, 0))
        im = Image.blend(black, im, max(0.0, fade))
    return im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ffmpeg", default="ffmpeg")
    ap.add_argument("--out", default="assets/media/takeout-demo.mp4")
    ap.add_argument("--poster", default="assets/media/takeout-demo-poster.jpg")
    ap.add_argument("--poster-at", type=float, default=3.35)
    args = ap.parse_args()

    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    cmd = [args.ffmpeg, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-c:v", "libx264", "-preset", "medium", "-crf", "25", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", args.out]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    poster_t = args.poster_at
    for i in range(N):
        t = i / FPS
        im = render_frame(t)
        if abs(t - poster_t) < 0.5 / FPS:
            im.save(args.poster, quality=88)
        proc.stdin.write(im.tobytes())
        if i % 24 == 0:
            print(f"frame {i}/{N}  t={t:.2f}s", flush=True)
    proc.stdin.close()
    rc = proc.wait()
    if rc != 0:
        print("ffmpeg failed", rc)
        sys.exit(rc)
    print("done:", args.out, os.path.getsize(args.out), "bytes")


if __name__ == "__main__":
    main()
