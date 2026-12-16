# 10 号包体验修复

分支 `codex/build-10-experience`。按 10 号包本地复测合并处理，Claude 交叉审查。保留旧服务兼容，不在 Dev 执行 SQL，不打包。

1. 修复弹窗安全区、深色背景、日历七列 → 验证：`mobile/tests/experience-states.test.mjs`，新包真机复测返回、主题切换和跨月。
2. 稳定搜索分类，发帖和改帖共用自适应正文 → 验证：搜索切换、长文增删、标签、键盘及草稿恢复。
3. 分开举报预设原因和补充说明，合并校验和提交 → 验证：单独输入、同时输入、500 字上限、重试不变。
4. 黑名单补公开资料，回执显示对象说明 → 验证：本机 PostgreSQL 验证本人范围、遮蔽、撤权与旧接口兼容。不得显示消息正文或私有资料。

预期文件在 `mobile/src/app/`、`mobile/src/components/`、`mobile/src/data/`、`mobile/supabase/migrations/`、`mobile/tests/`、`mobile/scripts/`，同步决策记录与进度。运行 npm run check、npm test 和本地模拟检查。
