from PIL import Image, ImageDraw, ImageFont
import json, os

ROOT = r"D:\xuexi\26年下\现代软件工程\wenyuan"
FONT_PATH = r"C:\Windows\Fonts\msyhbd.ttc"

pages = {
    "home": {
        "image": "docs-home.png", "buttons": "docs-home-buttons.json",
        "items": [
            (1, "学习概览", "right"), (2, "我的资料", "right"), (3, "知识图谱", "right"),
            (4, "训练报告", "right"), (5, "复习计划", "right"), (6, "偏好设置", "right"),
            (7, "帮助", "inside"), (8, "添加资料", "inside"), (9, "开始一次抽查", "inside"),
            (10, "直接体验示例", "right"), (11, "继续抽查", "inside"),
            (12, "快重传 连续", "left"), (13, "快恢复 与", "left"), (14, "拥塞窗口 概念", "left"),
            (15, "针对薄弱点开始抽查", "inside"), (16, "查看全部", "right"),
            (17, "NET 计算机网络", "top"), (18, "SE 软件工程", "top"), (19, "MAR 马克思主义", "top"),
        ],
    },
    "upload": {
        "image": "docs-upload.png", "buttons": "docs-upload-buttons.json",
        "items": [(1, "选择文件", "inside"), (2, "使用示例资料", "inside")],
    },
    "knowledge": {
        "image": "docs-knowledge.png", "buttons": "docs-knowledge-buttons.json",
        "items": [
            (1, "全选", "right"), (2, "清空", "right"),
            (3, "01 慢启动", "inside"), (4, "02 拥塞避免", "inside"), (5, "03 快重传", "inside"),
            (6, "04 快恢复", "inside"), (7, "05 超时重传", "inside"), (8, "06 拥塞窗口", "inside"),
            (9, "选择薄弱点", "right"), (10, "下一步：设置训练", "inside"), (11, "查看知识图谱", "inside"),
        ],
    },
    "setup": {
        "image": "docs-setup.png", "buttons": "docs-setup-buttons.json",
        "items": [
            (1, "逐字背诵", "inside"), (2, "理解复述", "inside"), (3, "随机抽查", "inside"), (4, "连续追问", "inside"),
            (5, "4 题", "inside"), (6, "6 题", "inside"), (7, "8 题", "inside"), (8, "10 题", "inside"),
            (9, "基础", "inside"), (10, "中等", "inside"), (11, "挑战", "inside"),
            (12, "开始抽查", "inside"), (13, "返回知识点选择", "inside"),
        ],
    },
    "quiz": {
        "image": "docs-quiz.png", "buttons": "docs-quiz-buttons.json",
        "items": [
            (1, "问", "inside"), (2, "退出训练", "inside"), (3, "语音作答", "right"),
            (4, "填入示例回答", "right"), (5, "查看提示", "inside"), (6, "提交回答", "inside"),
        ],
    },
    "feedback": {
        "image": "docs-feedback.png", "buttons": "docs-feedback-buttons.json",
        "items": [
            (1, "问", "inside"), (2, "退出训练", "inside"), (3, "在原文中定位", "right"),
            (4, "填入示例回答", "right"), (5, "提交追问", "inside"), (6, "重新作答", "inside"), (7, "下一题", "inside"),
        ],
    },
    "report": {
        "image": "docs-report.png", "buttons": "docs-report-buttons.json",
        "items": [
            (1, "再抽查一次", "inside"), (2, "回到概览", "inside"),
            (3, "复习慢启动", "right"), (4, "复习拥塞避免", "right"), (5, "复习快重传", "right"), (6, "复习快恢复", "right"),
            (7, "针对薄弱点再练", "inside"),
        ],
    },
    "graph": {
        "image": "docs-graph.png", "buttons": "docs-graph-buttons.json",
        "items": [
            (1, "manual", (325, 135, 85, 10), "right"), (2, "课程全景", "inside"),
            (3, "第一课", "inside"), (4, "第二课", "inside"), (5, "第三课", "inside"), (6, "第四课", "inside"),
            (7, "manual", (819, 135, 128, 10), "right"), (8, "AI 生成图谱", "inside"),
            (9, "manual", (974, 133, 92, 15), "right"),
            (10, "缩小", "inside"), (11, "放大", "inside"), (12, "重置缩放", "inside"),
            (13, "全部", "inside"), (14, "薄弱点", "inside"), (15, "待巩固", "inside"), (16, "已掌握", "inside"),
            (17, "manual", (466, 489, 74, 23), "top"), (18, "生产力与生产关系", "right"),
            (19, "加入本次抽查", "inside"), (20, "查看原文第 3 页", "inside"), (21, "从薄弱点开始", "inside"),
        ],
    },
}

def get_box(data, key):
    if key == "manual":
        return None
    for b in data:
        if b["text"].startswith(key):
            return (b["x"], b["y"], b["w"], b["h"])
    raise KeyError(key)

def badge_pos(box, anchor):
    x, y, w, h = box
    if anchor == "inside":
        return x + w - 11, y + 11
    if anchor == "right":
        return x + w + 12, y + h / 2
    if anchor == "left":
        return x - 12, y + h / 2
    if anchor == "top":
        return x + w / 2, max(12, y - 12)
    return x + w / 2, y + h / 2

font = ImageFont.truetype(FONT_PATH, 16)
out_files = []
for name, cfg in pages.items():
    img = Image.open(os.path.join(ROOT, cfg["image"])).convert("RGBA")
    data = json.load(open(os.path.join(ROOT, cfg["buttons"]), encoding="utf-8"))
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for item in cfg["items"]:
        num, key, anchor = item[0], item[1], item[2]
        if key == "manual":
            box = item[2]
            anchor = item[3]
        else:
            box = get_box(data, key)
        cx, cy = badge_pos(box, anchor)
        r = 12
        draw.ellipse((cx-r-2, cy-r-2, cx+r+2, cy+r+2), fill=(255,255,255,235))
        draw.ellipse((cx-r, cy-r, cx+r, cy+r), fill=(31,77,67,245), outline=(255,255,255,255), width=2)
        text = str(num)
        bbox = draw.textbbox((0,0), text, font=font)
        tw, th = bbox[2]-bbox[0], bbox[3]-bbox[1]
        draw.text((cx-tw/2, cy-th/2-1), text, font=font, fill=(255,255,255,255))
    out = Image.alpha_composite(img, overlay).convert("RGB")
    out_path = os.path.join(ROOT, f"guide-{name}.png")
    out.save(out_path, quality=95)
    out_files.append(out_path)
print("\n".join(out_files))
