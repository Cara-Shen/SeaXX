import importlib.util
import sys


PACKAGED_RENDERER = "/Users/carashen/.codex/plugins/cache/openai-primary-runtime/documents/26.905.11957/skills/documents/render_docx.py"
CJK_LIBREOFFICE = "/private/tmp/LibreOfficeDev-cjk.app/Contents/MacOS/soffice"

spec = importlib.util.spec_from_file_location("packaged_render_docx", PACKAGED_RENDERER)
renderer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(renderer)
renderer._resolve_soffice = lambda: CJK_LIBREOFFICE

if __name__ == "__main__":
    renderer.main()
