from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SOURCE = Path('/Users/carashen/Desktop/SeaXX/deliverables/prototype-screens')
OUTPUT = SOURCE / '00-prototype-overview.png'

items = [
    ('01-home.png', '首页'),
    ('02-discover.png', '发现页'),
    ('03-resources.png', '资源页'),
    ('04-global-search.png', '全站搜索'),
    ('05-topic-exploration.png', '主题探索'),
    ('06-resource-search.png', '资源内搜索'),
    ('07-post-detail.png', '内容详情'),
    ('08-resource-detail.png', '资源详情'),
    ('09-publish.png', '发布'),
    ('10-profile.png', '个人中心'),
]

font_paths = [
    '/System/Library/Fonts/PingFang.ttc',
    '/System/Library/Fonts/Supplemental/Arial Unicode.ttf',
]
font_path = next((Path(p) for p in font_paths if Path(p).exists()), None)
title_font = ImageFont.truetype(str(font_path), 36) if font_path else ImageFont.load_default()
label_font = ImageFont.truetype(str(font_path), 25) if font_path else ImageFont.load_default()

thumb_width = 390
gap_x = 42
gap_y = 70
outer = 64
header = 105
columns = 3

loaded = []
for filename, label in items:
    image = Image.open(SOURCE / filename).convert('RGB')
    ratio = thumb_width / image.width
    thumb = image.resize((thumb_width, round(image.height * ratio)), Image.Resampling.LANCZOS)
    loaded.append((thumb, label))

rows = (len(loaded) + columns - 1) // columns
row_heights = []
for row in range(rows):
    group = loaded[row * columns:(row + 1) * columns]
    row_heights.append(max(image.height for image, _ in group) + 42)

canvas_width = outer * 2 + columns * thumb_width + (columns - 1) * gap_x
canvas_height = outer + header + sum(row_heights) + (rows - 1) * gap_y + outer
canvas = Image.new('RGB', (canvas_width, canvas_height), '#F2F1ED')
draw = ImageDraw.Draw(canvas)
draw.text((outer, outer), '北美出海平台 · 低保真原型页面合集', fill='#242421', font=title_font)

y = outer + header
index = 0
for row in range(rows):
    for column in range(columns):
        if index >= len(loaded):
            break
        image, label = loaded[index]
        x = outer + column * (thumb_width + gap_x)
        canvas.paste(image, (x, y))
        draw.text((x, y + image.height + 10), f'{index + 1:02d}  {label}', fill='#4C4B47', font=label_font)
        index += 1
    y += row_heights[row] + gap_y

canvas.save(OUTPUT, quality=94)
print(OUTPUT)
