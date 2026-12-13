from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt, RGBColor


ROOT = Path("/Users/carashen/.codex/.chatgpt-projects/g-p-6abbe7e6209c8191ae49abb5e8801817")
OUT_DIR = ROOT / "deliverables"
OUT_DIR.mkdir(parents=True, exist_ok=True)

FONT_CN = "Arial Unicode MS"
FONT_LATIN = "Arial Unicode MS"
BLACK = "000000"
GRAY = "666666"
DARK_BLUE = "274C77"
PALE_BLUE = "EEF4F8"
PALE_GRAY = "F7F8FA"
LIGHT_BORDER = "D9D9D9"


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=120, start=140, bottom=120, end=140):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table, color=LIGHT_BORDER, size="6"):
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = f"w:{edge}"
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), size)
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def set_row_cant_split(row):
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    cant_split.set(qn("w:val"), "true")
    tr_pr.append(cant_split)


def set_cell_width(cell, width_inches):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(int(width_inches * 1440)))
    tc_w.set(qn("w:type"), "dxa")


def set_run_font(run, size=None, bold=None, color=BLACK, italic=None):
    run.font.name = FONT_LATIN
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), FONT_CN)
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), FONT_LATIN)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), FONT_LATIN)
    run._element.get_or_add_rPr().rFonts.set(qn("w:cs"), FONT_LATIN)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    run.font.color.rgb = RGBColor.from_string(color)


def set_paragraph_font(paragraph, size=11, bold=False, color=BLACK):
    for run in paragraph.runs:
        set_run_font(run, size=size, bold=bold, color=color)


def set_cell_text(cell, text, *, bold=False, color=BLACK, size=9.5, align=WD_ALIGN_PARAGRAPH.LEFT):
    cell.text = ""
    p = cell.paragraphs[0]
    p.alignment = align
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.2
    r = p.add_run(text)
    set_run_font(r, size=size, bold=bold, color=color)
    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    set_cell_margins(cell)


def add_page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = paragraph.add_run()
    fld_char1 = OxmlElement("w:fldChar")
    fld_char1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = "PAGE"
    fld_char2 = OxmlElement("w:fldChar")
    fld_char2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char1)
    run._r.append(instr_text)
    run._r.append(fld_char2)
    set_run_font(run, size=9, color="777777")


def configure_doc(doc):
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(0.72)
    section.bottom_margin = Inches(0.68)
    section.left_margin = Inches(0.78)
    section.right_margin = Inches(0.78)

    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = FONT_LATIN
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), FONT_CN)
    normal._element.rPr.rFonts.set(qn("w:ascii"), FONT_LATIN)
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), FONT_LATIN)
    normal._element.rPr.rFonts.set(qn("w:cs"), FONT_LATIN)
    normal.font.size = Pt(10.8)
    normal.font.color.rgb = RGBColor.from_string(BLACK)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.28

    title = styles["Title"]
    title.font.name = FONT_LATIN
    title._element.rPr.rFonts.set(qn("w:eastAsia"), FONT_CN)
    title._element.rPr.rFonts.set(qn("w:ascii"), FONT_LATIN)
    title._element.rPr.rFonts.set(qn("w:hAnsi"), FONT_LATIN)
    title._element.rPr.rFonts.set(qn("w:cs"), FONT_LATIN)
    title.font.size = Pt(25)
    title.font.bold = True
    title.font.color.rgb = RGBColor.from_string(BLACK)
    title.paragraph_format.space_after = Pt(8)
    title_ppr = title._element.get_or_add_pPr()
    title_border = title_ppr.find(qn("w:pBdr"))
    if title_border is not None:
        title_ppr.remove(title_border)

    for style_name, size, before, after in (("Heading 1", 16, 18, 7), ("Heading 2", 12.5, 12, 5)):
        style = styles[style_name]
        style.font.name = FONT_LATIN
        style._element.rPr.rFonts.set(qn("w:eastAsia"), FONT_CN)
        style._element.rPr.rFonts.set(qn("w:ascii"), FONT_LATIN)
        style._element.rPr.rFonts.set(qn("w:hAnsi"), FONT_LATIN)
        style._element.rPr.rFonts.set(qn("w:cs"), FONT_LATIN)
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(BLACK)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True

    footer = section.footer
    footer_p = footer.paragraphs[0]
    footer_p.text = ""
    footer_p.paragraph_format.space_before = Pt(0)
    add_page_number(footer_p)


def add_title_block(doc, title, subtitle, meta):
    p = doc.add_paragraph(style="Title")
    p.paragraph_format.keep_with_next = True
    r = p.add_run(title)
    set_run_font(r, size=25, bold=True)

    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(subtitle)
    set_run_font(r, size=11.5, color=GRAY)

    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(16)
    r = p.add_run(meta)
    set_run_font(r, size=9.5, color="777777")


def add_body(doc, text, *, bold_lead=None, keep_with_next=False):
    p = doc.add_paragraph()
    p.paragraph_format.keep_with_next = keep_with_next
    if bold_lead and text.startswith(bold_lead):
        r1 = p.add_run(bold_lead)
        set_run_font(r1, size=10.8, bold=True)
        r2 = p.add_run(text[len(bold_lead):])
        set_run_font(r2, size=10.8)
    else:
        r = p.add_run(text)
        set_run_font(r, size=10.8)
    return p


def add_bullet(doc, text, level=0):
    p = doc.add_paragraph(style="List Bullet" if level == 0 else "List Bullet 2")
    p.paragraph_format.left_indent = Inches(0.24 + 0.22 * level)
    p.paragraph_format.first_line_indent = Inches(-0.14)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.2
    r = p.add_run(text)
    set_run_font(r, size=10.6)
    return p


def add_numbered(doc, text):
    p = doc.add_paragraph(style="List Number")
    p.paragraph_format.left_indent = Inches(0.28)
    p.paragraph_format.first_line_indent = Inches(-0.18)
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run(text)
    set_run_font(r, size=10.6)
    return p


def add_relationship_table(doc):
    rows = [
        ("微信", "即时沟通和熟人关系承接", "群内信息易被淹没，难以长期搜索和复用", "平台沉淀公开信息并帮助发现资源；深入沟通可继续通过微信、LinkedIn 或邮件完成"),
        ("一亩三分地", "高信噪比内容、结构化标签、长期搜索", "不照搬传统论坛板块、复杂权限和社区机制", "保留可搜索、可沉淀的底层逻辑，并强化服务商和本地资源目录"),
        ("小红书", "推荐信息流和低门槛浏览体验", "不照搬以图片和生活方式为中心的内容逻辑", "首页采用轻量信息流，卡片突出标题、标签、作者身份和实际信息价值"),
    ]
    table = doc.add_table(rows=1, cols=4)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    widths = [1.0, 1.55, 1.75, 2.65]
    headers = ["参考对象", "值得借鉴", "需要避免", "本产品的处理方式"]
    for i, (cell, label, width) in enumerate(zip(table.rows[0].cells, headers, widths)):
        set_cell_width(cell, width)
        set_cell_shading(cell, DARK_BLUE)
        set_cell_text(cell, label, bold=True, color="FFFFFF", size=9.2, align=WD_ALIGN_PARAGRAPH.CENTER)
    set_repeat_table_header(table.rows[0])
    for idx, row in enumerate(rows):
        cells = table.add_row().cells
        for i, (cell, text, width) in enumerate(zip(cells, row, widths)):
            set_cell_width(cell, width)
            if idx % 2 == 1:
                set_cell_shading(cell, PALE_BLUE)
            set_cell_text(cell, text, bold=(i == 0), size=9.0, align=WD_ALIGN_PARAGRAPH.CENTER if i == 0 else WD_ALIGN_PARAGRAPH.LEFT)
        set_row_cant_split(table.rows[-1])
    set_table_borders(table)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def add_ia_table(doc):
    rows = [
        ("首页", "推荐信息流", "打开后直接看到有价值的行业内容，不再重复设置大块快捷入口"),
        ("发现", "主题和分类发现", "按主题、热门话题和需求主动找内容，保留此前更清晰的发现页方向"),
        ("发布", "内容贡献", "支持经验、提问、踩坑、资源推荐、行业动态和活动等内容类型"),
        ("资源", "结构化资源库", "查找服务商、从业者、公司、活动和工具，并按地区、行业和服务类型筛选"),
        ("我的", "个人资产", "管理收藏、帖子、关注主题、个人资料和联系方式"),
        ("全局搜索", "跨对象检索", "同时返回内容、服务商、人、公司和活动，成为平台的基础能力"),
    ]
    table = doc.add_table(rows=1, cols=3)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    widths = [1.05, 1.55, 4.35]
    headers = ["模块", "主要职责", "当前方向"]
    for cell, label, width in zip(table.rows[0].cells, headers, widths):
        set_cell_width(cell, width)
        set_cell_shading(cell, DARK_BLUE)
        set_cell_text(cell, label, bold=True, color="FFFFFF", size=9.4, align=WD_ALIGN_PARAGRAPH.CENTER)
    set_repeat_table_header(table.rows[0])
    for idx, row in enumerate(rows):
        cells = table.add_row().cells
        for i, (cell, text, width) in enumerate(zip(cells, row, widths)):
            set_cell_width(cell, width)
            if idx % 2 == 1:
                set_cell_shading(cell, PALE_BLUE)
            set_cell_text(cell, text, bold=(i == 0), size=9.2, align=WD_ALIGN_PARAGRAPH.CENTER if i < 2 else WD_ALIGN_PARAGRAPH.LEFT)
        set_row_cant_split(table.rows[-1])
    set_table_borders(table)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def add_mvp_table(doc):
    table = doc.add_table(rows=1, cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    headers = ["第一版优先完成", "第一版暂不投入"]
    widths = [3.42, 3.53]
    for cell, label, width in zip(table.rows[0].cells, headers, widths):
        set_cell_width(cell, width)
        set_cell_shading(cell, DARK_BLUE)
        set_cell_text(cell, label, bold=True, color="FFFFFF", size=9.6, align=WD_ALIGN_PARAGRAPH.CENTER)
    set_repeat_table_header(table.rows[0])
    row = table.add_row().cells
    left = "注册登录、内容浏览、发布、评论、收藏、搜索、标签、基础资源目录、服务商详情、个人或公司主页、外部联系方式"
    right = "复杂私信和群聊、直播、积分等级和勋章、复杂社区权限、站内交易和撮合闭环"
    for i, (cell, text, width) in enumerate(zip(row, (left, right), widths)):
        set_cell_width(cell, width)
        if i == 1:
            set_cell_shading(cell, PALE_GRAY)
        set_cell_text(cell, text, size=9.5)
    set_row_cant_split(table.rows[-1])
    set_table_borders(table)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def create_summary():
    doc = Document()
    configure_doc(doc)
    add_title_block(
        doc,
        "北美出海信息社区与资源平台 产品讨论总结",
        "供内部方向确认与后续原型讨论使用",
        "版本 0.1    2026年10月",
    )

    add_body(
        doc,
        "当前建议将产品定义为面向北美出海从业者的信息社区与资源平台，第一阶段聚焦中国消费品牌和跨境电商团队。平台优先解决微信群信息难沉淀、行业经验难搜索、本地资源依赖熟人介绍的问题。产品的核心不是聊天，而是让用户更快找到可信信息、相关经验和可联系的资源。",
    )

    doc.add_heading("产品定位", level=1)
    add_body(
        doc,
        "一句话定位  面向进入或拓展北美市场的中国品牌和跨境电商团队，提供可搜索的行业信息、可沉淀的实操经验，以及可验证和可联系的本地资源。",
        bold_lead="一句话定位  ",
    )
    add_body(
        doc,
        "产品以信息为入口，以资源发现为延伸。用户可以从一条经验、问题或行业动态出发，找到相关主题、从业者、公司和服务商，再通过微信、LinkedIn 或邮件继续沟通。平台暂不承担完整即时通讯或交易闭环。",
    )

    doc.add_heading("目标用户", level=1)
    add_bullet(doc, "已经在北美开展业务的中国企业团队，包括运营、商务拓展、市场、供应链和管理人员。")
    add_bullet(doc, "准备进入北美市场的中国品牌方、跨境电商卖家和相关创业团队。")
    add_bullet(doc, "为出海企业提供本地服务的从业者和机构，包括律师、会计师、物流仓储、营销、渠道、招聘和软件工具服务商。")
    add_body(
        doc,
        "第一阶段建议聚焦北美消费品牌和跨境电商场景，优先覆盖 Amazon、TikTok Shop、Shopify、Walmart、线下渠道、营销、物流、财税和法务。待内容和资源密度形成后，再扩展到 SaaS、AI 和 B2B 等其他出海行业。",
    )

    doc.add_heading("核心价值", level=1)
    add_numbered(doc, "信息发现  通过推荐、分类和搜索，让用户快速获得平台规则、市场变化、实操经验、踩坑案例和活动信息。")
    add_numbered(doc, "经验沉淀  通过标签和结构化字段保存内容，使今天分享的经验在数月后仍能被检索和复用。")
    add_numbered(doc, "资源连接  将内容、作者、公司和服务关联起来，帮助用户判断谁做过相关事情、能提供什么服务，以及如何联系。")
    add_body(
        doc,
        "平台的长期价值来自持续积累的内容和资源关系。内容帮助建立信任，资源解决实际问题，搜索把两者连接起来。",
    )

    doc.add_heading("与微信 一亩三分地和小红书的关系", level=1)
    add_relationship_table(doc)
    add_body(
        doc,
        "整体产品可以采用小红书式的低门槛浏览体验、一亩三分地式的结构化信息沉淀，并建立面向北美出海行业的资源库。微信继续承接熟人关系和后续沟通。",
    )

    doc.add_heading("信息架构", level=1)
    add_ia_table(doc)
    add_body(
        doc,
        "底部导航暂定为首页、发现、发布、资源和我的。首页负责被动推荐，发现负责主动探索，资源负责解决具体需求。三个入口的职责应保持清晰，避免多个页面展示相同的信息流。",
    )

    doc.add_heading("MVP方向", level=1)
    add_mvp_table(doc)
    doc.add_heading("内容与资源范围", level=2)
    add_bullet(doc, "内容类型优先覆盖经验分享、提问、踩坑、行业动态、资源推荐和活动。")
    add_bullet(doc, "资源类型优先覆盖物流仓储、财税、法律、营销、平台服务、渠道、招聘、支付、软件工具和展会活动。")
    add_bullet(doc, "服务商详情应展示服务范围、覆盖地区、适用客户、相关内容、评价或推荐信息和外部联系方式，避免做成只有名单的黄页。")
    doc.add_heading("冷启动方式", level=2)
    add_body(
        doc,
        "产品冷启动应利用老板已有的行业信任和资源网络，先整理一批可信服务商、从业者、常见问题和实操经验，再邀请已有关系中的专业人士持续贡献内容。第一版不应依赖陌生用户自然发帖。",
    )

    doc.add_heading("设计原则", level=1)
    add_bullet(doc, "手机 App 优先，用户进入后应在短时间内理解平台有什么、能找到什么以及下一步点哪里。")
    add_bullet(doc, "界面保持简洁，减少层级和复杂社区机制，信息密度适中。")
    add_bullet(doc, "搜索和标签是基础能力，资源入口应清晰，内容与个人或公司身份保持关联。")
    add_bullet(doc, "首页采用推荐信息流，不再重复底部导航已有的大块快捷入口。")
    add_bullet(doc, "现阶段只确认产品方向，首页单双列、卡片样式、标签体系和服务商详情字段在原型阶段比较后确定。")

    doc.add_heading("下一步建议", level=1)
    add_body(
        doc,
        "建议先完成低保真原型，再进入 Demo 开发。低保真原型可以用较低成本验证首页、发现、资源和搜索之间的分工，也便于老板和团队在开发前确认范围。若直接开发 Demo，团队容易过早投入视觉和技术细节，并把尚未确认的信息架构固化为代码。",
    )
    add_body(
        doc,
        "原型建议覆盖首页、发现、资源列表、资源详情、帖子详情、发布、搜索和个人主页等核心页面。此阶段重点验证导航、信息层级和关键任务流程，不追求完整视觉效果。原型确认后，再确定首页单双列、标签体系和详情字段，并据此进入 Demo 开发。",
    )

    path = OUT_DIR / "北美出海信息社区与资源平台_产品讨论总结.docx"
    doc.save(path)
    return path


def add_change_stage(doc, number, title, added, adjusted, confirmed):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(5)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(f"阶段{number}  {title}")
    set_run_font(r, size=13.5, bold=True)

    stage_items = (("新增", added), ("调整", adjusted), ("已确认方向", confirmed))
    for idx, (label, text) in enumerate(stage_items):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(0.16)
        p.paragraph_format.first_line_indent = Inches(-0.16)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.22
        p.paragraph_format.keep_with_next = idx < len(stage_items) - 1
        r1 = p.add_run(f"{label}  ")
        set_run_font(r1, size=10.5, bold=True, color=DARK_BLUE)
        r2 = p.add_run(text)
        set_run_font(r2, size=10.5)


def create_changelog():
    doc = Document()
    configure_doc(doc)
    add_title_block(
        doc,
        "北美出海平台 本轮讨论进度记录",
        "仅记录本轮新增内容和方向调整",
        "版本 0.1    2026年10月",
    )
    add_body(
        doc,
        "本记录用于向管理层说明本轮讨论推进了什么。内容按阶段列出新增、调整和已确认方向，不重复完整产品方案。完整结论见《北美出海信息社区与资源平台 产品讨论总结》。",
    )

    add_change_stage(
        doc,
        "一",
        "产品范围收敛",
        "补充了项目起点：老板已有行业信任和资源网络，平台将把个人关系中的信息与资源转化为可复用的行业基础设施。",
        "从宽泛的北美出海社区收敛到中国消费品牌和跨境电商团队，并把服务商纳入核心用户范围。",
        "产品以信息社区和资源平台为主，不以聊天或泛社交为核心。",
    )
    add_change_stage(
        doc,
        "二",
        "参考产品关系明确",
        "补充了微信、一亩三分地和小红书在产品中的不同参考价值。",
        "不再把产品理解为跨境版微信，也不照搬传统论坛或图片社区；改为借鉴微信的关系承接、一亩三分地的信息沉淀和小红书的浏览体验。",
        "平台负责公开信息、搜索发现和资源匹配；深入沟通继续由微信、LinkedIn 或邮件承接。",
    )
    add_change_stage(
        doc,
        "三",
        "首页和信息架构调整",
        "明确了首页、发现、发布、资源和我的五个底部导航角色，并把全局搜索列为基础能力。",
        "首页从大块快捷入口调整为推荐信息流；发现页恢复更适合主题分类、热门话题和主动查找的方向。",
        "首页负责被动推荐，发现负责主动探索，资源负责解决具体需求，发布负责贡献内容，我的负责个人资产。",
    )
    add_change_stage(
        doc,
        "四",
        "MVP边界补充",
        "补充了资源目录、服务商详情、标签和跨内容与资源搜索等第一版能力，也补充了利用现有行业网络进行内容冷启动的思路。",
        "搜索从单纯搜帖子扩展为同时搜索内容、服务商、人、公司和活动；资源页从名单调整为与内容和身份关联的可信资源库。",
        "第一版优先完成浏览、发布、评论、收藏、搜索、标签、资源目录和基础主页；复杂私信、群聊、积分、直播和交易系统暂缓。",
    )
    add_change_stage(
        doc,
        "五",
        "设计推进方式确认",
        "补充了手机 App 优先、少层级、易上手、搜索和标签要强、资源入口清晰等设计原则。",
        "本阶段停止继续细化卡片样式、单双列、标签体系和服务商字段，将这些选择移到原型比较阶段。",
        "下一步先做低保真原型，不直接开发 Demo。先验证信息架构和关键流程，确认后再进入视觉设计和技术实现。",
    )

    doc.add_heading("当前待原型验证事项", level=1)
    add_bullet(doc, "首页采用双列瀑布流还是单列高密度卡片。")
    add_bullet(doc, "首页、发现和资源之间的跳转与搜索结果组织方式。")
    add_bullet(doc, "标签层级、资源筛选项和服务商详情字段。")

    path = OUT_DIR / "北美出海平台_本轮讨论进度记录.docx"
    doc.save(path)
    return path


if __name__ == "__main__":
    p1 = create_summary()
    p2 = create_changelog()
    print(p1)
    print(p2)
