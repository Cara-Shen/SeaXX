from docx import Document
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from docx.shared import Pt

fonts = [
    "PingFang SC",
    "Hiragino Sans GB",
    "Arial Unicode MS",
    "SimSong",
    "STHeiti",
    "Heiti SC",
    "Songti SC",
    "Apple LiGothic",
]

doc = Document()
for font in fonts:
    p = doc.add_paragraph()
    r = p.add_run(f"{font} 中文字体测试 北美出海信息社区 产品总结")
    r.font.name = font
    r.font.size = Pt(16)
    rfonts = r._element.get_or_add_rPr().rFonts
    for key in ("eastAsia", "ascii", "hAnsi", "cs"):
        rfonts.set(qn(f"w:{key}"), font)

for font in ("PingFang SC", "Hiragino Sans GB", "Arial Unicode MS"):
    p = doc.add_paragraph()
    r = p.add_run(f"Hint and language {font} 中文字体测试 北美出海信息社区")
    r.font.name = font
    r.font.size = Pt(16)
    rpr = r._element.get_or_add_rPr()
    rfonts = rpr.rFonts
    for key in ("eastAsia", "ascii", "hAnsi", "cs"):
        rfonts.set(qn(f"w:{key}"), font)
    rfonts.set(qn("w:hint"), "eastAsia")
    lang = OxmlElement("w:lang")
    lang.set(qn("w:val"), "zh-CN")
    lang.set(qn("w:eastAsia"), "zh-CN")
    rpr.append(lang)
doc.save("/private/tmp/font_test.docx")
