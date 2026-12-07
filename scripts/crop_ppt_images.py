from pathlib import Path

from PIL import Image

# 从 docs/screens/ 下的整页截图裁出 PPT 用的局部图，输出到 docs/ppt/
BASE = Path(__file__).resolve().parent.parent
SRC = BASE / 'docs' / 'screens'
OUT = BASE / 'docs' / 'ppt'
OUT.mkdir(parents=True, exist_ok=True)

crops = {
    'ppt-home-crop.png': ('03-dashboard.png', (230, 60, 1406, 1239)),
    'ppt-graph-crop.png': ('05-graph.png', (230, 60, 1406, 993)),
    'ppt-quiz-crop.png': ('07-quiz.png', (30, 0, 1406, 903)),
    'ppt-feedback-crop.png': ('08-feedback.png', (30, 0, 1406, 940)),
}

for out, (src, box) in crops.items():
    image = Image.open(SRC / src)
    image.crop(box).save(OUT / out)
    print(out, Image.open(OUT / out).size)
