# SeaXX Mobile

## 10 号包审查与打包准备

以 `release/build-9` 为单人复测基线。[10 号包配置](app.json)已在分支中，尚未构建。合并后、打包前分别取得以下两项批准。

1. 在 Dev 启用[活动编辑与举报回执迁移](supabase/migrations/202612140001_event_edit_receipts.sql)。核对函数权限、活动改期保留时长、原帖与活动同时保存，以及本人回执隔离。不要重放旧迁移。
2. 以 HTTPS 托管[邮箱验证页](public/email-confirmed.html)。将完整的 `https://域名/email-confirmed.html` 加入 Supabase Auth 的回跳允许列表，核对验证邮件模板沿用回跳地址，并在 [TestFlight 使用的 EAS preview 环境](eas.json)设置同一 `EXPO_PUBLIC_CONFIRMATION_URL`。本机 `.env` 不随包上传。

更换地址后使用干净的构建缓存，核对 iOS 导出资源包含预期完整地址。用新注册邮件检查电脑端验证结果、过期提示和手机登录。仅通过本机模拟或导出不能确认实际邮件回跳成功。

## 历史交付（2026-11-19）

**1.0.0(8)**已合并构建、核对实际IPA并上传；Apple确认VALID／IN_BETA_TESTING且未过期。含D-082多图／活动／主页／聊天／分享／状态精修及原7号包能力；505项回归、236项React边界检查、类型／规范和实际包检查通过。沿用原preview／SeaXX Dev、冻结签名与本人试装范围，不建组／邀请或公开发行。负责人已确认8号安装；三项准确Dev变更已于19日一起启用，数据保全及独立接口／权限／角色只读核对通过。下一步集中真机复测，[启用回执](../docs/evidence/consolidated-activation-20261119.json)。[交付回执](../docs/evidence/consolidated-delivery-20261118.json)。下方为历史记录。

## 品牌更新上传（2026-11-10）

负责人已确认公开名称SeaXX，并要求将新蓝黄配色／飘带小鱼打包上传。**1.0.0(4)**构建及上传均完成，沿用现有应用、preview环境和冻结签名，不扩大本人试装范围。实际IPA身份／配色／头像与编译后的桌面图标核对通过，385项测试与类型／代码检查通过。Apple处理／可用状态见 `../docs/evidence/brand-delivery-20261110.json`；手机外观待本人在TestFlight更新后验收。下方为此前首包准备过程，不代表当前仍需重新登录、建组或配置签名。

## TestFlight 准备（2026-10-19）

**当前状态：** 负责人已在2026-10-19确认通过TestFlight安装成功，接下来自行试用功能并反馈。本人提供的截图记录了“本人试装”内部群组及一个构建。此项关闭首包装机等待，不代表冷启动、登录恢复、发布、聊天等功能已验收；首包仍仅本人使用SeaXX Dev，后续按反馈修复与更新。下方“等待处理/建组/安装”是本轮此前阶段，已被本条更新。

负责人已报告个人开发者会员生效、App Store Connect 中创建了 SeaXX，套装 ID 为 `com.seaxx.app`。`app.json` 已同步该发行标识，首包计划为 `1.0.0 (1)`；产品公开名称仍未永久定案。

按本目录约定使用 EAS 云构建。`eas.json` 的 `testflight` profile 是 `store` 分发、Release 配置、非 development client，使用 EAS 的 `preview` 变量组；这个变量组名称不代表已建立独立内测后端。本地被忽略的 `ios/` 仍保留原开发安装工程；云端按 `app.json` 重新生成，不手改旧工程或重新安装手机。

下一步顺序：登录负责人自己的 Expo 账号 → 关联/创建 EAS 项目 → 确认后端环境并在 EAS `preview` 中配置 `EXPO_PUBLIC_SUPABASE_URL` 和 `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` → 用本人的 Apple 账号连接签名 → 构建 → 上传已有 App Store Connect 记录。这个镜像目录没有 Git 仓库，后续 CLI 命令使用 `EAS_NO_VCS=1`，不擅自初始化仓库。CLI 按本目录 AGENTS 使用 `npx eas-cli@latest …`。

云构建不能依赖被忽略的本地 `.env`。新增 pre-install 检查会拦截缺失/示例/非 HTTPS 后端配置和非公开客户端密钥格式，避免无配置时发布 fixture 版本；它不验证网络、密钥有效性、权限或真实注册送达。只允许 publishable/legacy anon key，绝不能上传 service-role/secret key。签名证书、密码和验证码不写入源码。

2026-10-19 后续：负责人完成浏览器授权，EAS CLI 25.2.0 已在本机登录；在当前个人账号 `carashen` 下创建并关联 [@carashen/seaxx](https://expo.dev/accounts/carashen/projects/seaxx)，项目 ID `380b3f4e-f0ee-4f4b-aea5-34369ef662a9` 已由 CLI 写入 `app.json`，同时设置现有项目图标。负责人随后选择首包沿用 SeaXX Dev、仅本人试装；两个公开客户端参数已保存到 EAS `preview`，使用 sensitive 可见性，只读回查与本机获选值相同，未输出值或改变数据库。

新增 `.easignore`，在继承原排除项的基础上去掉 QA记录、数据库操作文件与编辑器配置；只保留必需的构建前检查脚本。EAS 实际生成的190文件上传预览 `/private/tmp/seaxx-eas-upload-final-20261019` 核对通过：源码/资源/依赖锁/配置/构建检查存在，环境文件、旧原生工程、签名文件和测试/运营记录排除。实际 CLI 的 CNG/标识解析确认忽略旧开发工程、使用 `com.seaxx.app`；类型/代码检查通过。

负责人已在终端完成 Apple 发行证书与 active 描述文件配置；EAS 非交互启动复用它们，不更换签名、也不冒充重新查询 Apple 验证。本轮按现有 HTTPS/WSS/标准认证用途、未启用应用自有加密/SQLCipher 的代码检查，设置 `ios.config.usesNonExemptEncryption:false`；SDK57 Info.plist 内省与类型/代码检查通过，未来新增加密能力/依赖时需重评。

首个 `1.0.0 (1)` [构建](https://expo.dev/accounts/carashen/projects/seaxx/builds/0d550c23-8656-4db1-a61e-450158e48c7c) 已成功完成。实际24,775,898字节IPA检查通过：`com.seaxx.app`、版本/构建号正确、含Release JavaScript与选定Dev后端，最低iOS16.4；签名私钥文件未进入IPA。包检查不等于真机运行。

负责人提供 ASC 数字ID `6824757123`，并在终端生成/关联 APP_MANAGER 上传Key；提交profile绑定该记录及既有团队。已用该授权完成 [EAS Submit上传](https://expo.dev/accounts/carashen/projects/seaxx/submissions/c0c1792b-e130-4bc3-8729-5987934de404)，状态FINISHED。随后Apple只读查询成功，但当时TestFlight构建列表仍为空，不能宣称Apple处理/安装已通过。状态回执见 `../docs/evidence/testflight-first-build-20261019.json`，不含Key私有材料。没有创建测试组、邀请用户或公开发行。下一步等待Apple可见构建、由本人创建仅自己的内部测试组并在TestFlight安装，继续核对冷启动、登录/恢复、发布与双账户聊天。新 `com.seaxx.app` 与旧 `dev.seaxx.preview` 为独立安装，本机登录/草稿不自动迁移。SeaXX Dev 没有因此获批外部内测使用。

## MVP v1 current baseline

2026-10-15负责人确认第一版基线并存档。当前入口是[项目记录](../docs/README.md)、[MVP第一版存档](../docs/zh-CN/MVP第一版存档.md)与[第二阶段计划](../docs/zh-CN/第二阶段计划.md)。下方旧日期功能/启用/验收描述保留为开发历史，不是当前能力总表；例如首页已为双列、发布/活动独立、草稿显式保存、评论互动及私聊图文等已有实现。未实测手机/真实流程继续记录，不等于公开发行。此文档确认不修改现有App版本或安装。

SeaXX 的 iOS-first Demo。客户端使用 React Native、Expo SDK 57、TypeScript 和 Expo Router；后端方案使用 Supabase PostgreSQL、Auth、Storage、RLS 与 PGroonga。

## 本地环境

- Node.js 24.19.0（见 `.nvmrc`；最低兼容基线为 Expo SDK 57 要求的 Node 22.13）
- npm
- iOS Simulator 或安装了 development build 的测试设备

## 启动

```bash
nvm use
npm install
cp .env.example .env
npx expo start --dev-client
```

在 `.env` 中填写 Supabase 项目的公开 URL 和 publishable key。不要在客户端环境变量中放入 service role key 或其他服务端密钥。未配置时应用自动使用本地 fixtures；配置后读取、搜索和详情请求只走 Supabase，不会在请求失败时静默回退。开发机当前已连接到独立的 `SeaXX Dev` 项目；`.env` 已被 Git 忽略。

## 常用命令

```bash
npm run ios
npm run web
npm run typecheck
npm run lint
npm run check
npx expo-doctor
```

## 目录

- `src/app/`：Expo Router 页面与导航
- `src/components/`：可复用界面组件
- `src/auth/`：Supabase 身份状态、登录、注册和退出边界
- `src/data/fixtures.ts`：未配置云端环境时使用的真实感演示数据
- `src/data/content-repository.ts`：fixture / Supabase 可切换数据仓库
- `src/data/supabase.ts`：Supabase 客户端入口
- `supabase/migrations/`：数据库迁移和 RLS 策略
- `supabase/seed.sql`：初始主题和受控标签

## 当前范围

现阶段主导航为首页、社区、发布、消息和我的；搜索通过顶部入口进入。图片帖子、正方形首图、公开用户主页、权威 Event 发布/发现、个人资料、收藏、评论和本人帖子标题/正文编辑均已连接 Supabase。文字私聊客户端已有，2026-10-08 获批启用 SeaXX Dev，云端权限/实时发布配置和客户端空状态读取通过，不再显示本地虚构会话；真实双账户送达验收未完成。

账户恢复页面与可选的话题/标签编辑已实现；`202610050001_owned_post_taxonomy.sql` 已获批应用到 SeaXX Dev，云端事务已验证联合保存与搜索同步，测试结束全部回滚，未修改现有帖子。网页点击保存的完整链路仍待验收，云端恢复回跳配置尚待授权。分类联合保存使用单个本人权限事务；仅改标题正文仍沿用现有可用路径。本人编辑现有未保存提醒，不代表持久草稿。数据库类型生成、审核运营、真实消息双账户/原生验收仍未完成。

## 首页与帖子社交阅读（2026-10-08）

验收清单见 [首页与帖子互动验收](../docs/zh-CN/首页与帖子互动验收.md)。

首页为单列白色方形媒体卡片，顶部提供推荐、同城、关注与搜索，不再显示“最新”和大段引导。详情使用作者/关注/分享顶栏、正文时间、头像评论和固定底部操作；阅读标签是蓝色可搜索 #文字。单向关注不影响聊天资格，同城手动匹配作者公开地区、不请求定位，“不喜欢”只隐藏本人首页帖子并可在详情恢复。点赞只显示服务端真实数量。

`202610080001_social_feed.sql` 已在隔离空白库通过回滚测试，**SeaXX Dev 启用待单独批准**。缺失时明确提示，不能宣称关注或点赞已保存。99 项本机回归、类型/代码检查及 iOS 导出通过，不代替真实互动持久化、双账户或 iPhone 验收。`tests/social-feed.sql` 仅用于空白本地测试库，不在云端运行；当前不增加好友、关注通知、定位、评论点赞/回复或公共分享网站。

## 搜索、同城和评论扩展（2026-10-08）

搜索先显示本次内存历史（账户隔离、最多八条、确认清除）及关键词提示，提交后再筛选帖子/用户/活动。城市由中文/英文名称或别名查找并点选，当前六城；洛杉矶映射 `Los Angeles, CA`，仍按作者公开地区匹配，不采集定位。未来帖子同城开放/定位授权另行设计。

评论 @ 选择公开同行并插入用户名文字，+ 可引用公开帖子标题与 `seaxx://post/UUID` 链接，不复制全文、不发通知；沿用文字评论存储和 3000 字限制。图片/拍照/群聊链接/地点明确暂未开放。108 项回归、类型/代码检查和 iOS 导出通过，桌面插入/草稿保留已验证；真实提交/链接和原生键盘仍待验收，未启用社交迁移。无需新增原生依赖，已安装开发版刷新后可检查界面。

## 文字私聊启用与验收记录

`202610070002_direct_messaging.sql` 已于 **2026-10-08 获批应用**到 SeaXX Dev。按事务新增两人会话/成员/消息/拉黑/举报五张私有表、成员权限函数及 Realtime 发布表；只读权限检查通过、五张表全部为空，不改旧内容、不创建账户或发送消息。其他环境需执行前单独确认。真实双账户与原生验收仍待完成，详见 `../docs/QA_DIRECT_MESSAGING.md` 与 `../docs/zh-CN/私聊闭环验收.md`。

- 用户主页“聊聊”读取预览或已有会话，第一次发消息才创建；无需互关。单向关注已确认，不改变聊天资格；未来好友/关注通知与长期隐私政策仍待定。当前不做群、推送、附件、在线状态或自动删除。
- 失败的发送沿用本次 UUID/文字手动重试，数据库按发送人/编号去重。可见消息才同步已读，失败可重试；返回/前台/实时重连补读，旧历史和会话分页加载。
- “更多”提供举报/拉黑，服务端校验；操作人需另行指定，受限后台可人工审查 `dm_reports`，普通客户端无修改状态权限。
- `tests/direct-messaging.sql` 只允许空白本地 UTF-8 测试库，拒绝既有应用表，最终回滚；**不得在云端运行**。82 项 Node 回归及 SQL 权限/持久化检查通过，不代表双账户实时送达/网络失败/真机验收通过。
- Supabase Postgres Changes 订阅仍需发布表与 RLS 检查；无可用云端服务时明确提示“尚未启用”，不静默退回 fake data。实现依据：[Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)、[数据库行权限](https://supabase.com/docs/guides/database/postgres/row-level-security)、[Expo SDK 57 Router](https://docs.expo.dev/versions/v57.0.0/sdk/router/)。

## 账户恢复与编辑验收

- 返回首页/社区/公开详情/搜索时重新读取；“我的”刷新资料、数量和发布/收藏列表，但打开的资料表单和保存过程不被刷新覆盖。离开页面后忽略该次请求的晚到结果。详情评论与收藏状态随页面返回更新；不做后台轮询或实时订阅。61 项测试及代码检查、iOS bundle 导出通过；已验证跨页保留合成草稿且未保存，真实写入后的同步及真机验收仍待完成。
- 2026-10-07：发布/本人编辑已换用紧凑话题标签组件；标题/正文在本地推荐话题，手动选择优先，编辑旧帖只提示推荐。支持 `#` 自定义、正文标签点选及“其它”。`202610070001_custom_post_tags.sql` 已获批以事务应用到 SeaXX Dev，能力函数及登录/匿名执行权限通过只读验证，客户端未获得全局标签表直接插入权限；其他环境未启用时，发布前只读检查仍拦截自定义标签，不创建草稿或上传媒体。本次迁移没有写入帖子或标签数据，真实自定义标签发布/编辑/搜索联调仍待完成。已有预设标签和文字编辑路径仍可用。可在空白 UTF-8 本地库运行 `tests/custom-post-tags.sql` 验证；不要在云端执行测试脚本。审核/频率限制仍是上线前工作。
- 在 Supabase Authentication → URL Configuration 的 Redirect URLs 添加 `http://localhost:8081/reset-password` 和 `seaxx://reset-password`，保留现有配置；不要用宽泛通配符代替已知开发地址。正式网页域名另行确定后再配置。
- 原生恢复使用已安装的 development/production build 和现有 `seaxx` scheme，不以 Expo Go 的不稳定链接作为验收依据。网页恢复邮件需在同一台运行开发服务器的电脑上打开；手机上的 localhost 不是开发电脑。
- 本 slice 保留现有 implicit Auth 配置，只接受恢复类型的 URL fragment，先通过 Auth 校验账户再建立会话；不在 Router 参数中主动传递凭证，不持久化额外的恢复标记。刷新重置页后需重新申请链接。此表单门禁是客户端流程保护，不代替 Supabase Auth 的授权。
- 在可控的测试邮箱实测送达、链接失效/重复使用与密码更新，最后一步由账户持有人操作；不要对真实用户批量发送邮件。当前尚未执行真实恢复邮件或改密测试。
- 应用话题编辑迁移后，使用测试帖验证话题/标签联合保存、全部取消标签、详情和搜索同步；不得为演示修改其他用户的帖子。
- `npm test` 运行回归测试。SQL 检查用 `psql -d <空白测试库> -f tests/owned-post-taxonomy.sql`，脚本拒绝已有应用表，所有测试对象与数据最终回滚；不在云端执行此测试脚本。
- `node scripts/test-event-group-concurrency.cjs` 单独运行八项群聊真实并发事务检查；需要本机已安装 PostgreSQL 15（可用 `SEAXX_QA_PG_BIN` 指定工具目录），不会安装依赖。脚本只启动全新临时库、仅开放本机 Unix 套接字，使用实际群迁移、合成资料和活动；观察数据库真实锁等待后提交，不以定时顺序假装并发。完成/异常时关闭测试库，保留临时数据和日志供检查，不连接 Supabase、不使用应用账户或配置。此专项不并入 `npm test` 的 165 项，也不替代云端/真机/弱网验收。
- `tests/hosted-owned-post-smoke.sql` 是独立的 SeaXX Dev QA 回滚验证，不创建测试表；使用指定测试帖和已登录角色检查文字、话题、标签及搜索同步后执行 ROLLBACK。不要替换成真实用户帖子或删掉回滚；它不是生产迁移。
- 个人资料使用独立临时表单，取消不会把未保存内容当成已保存资料；取消/退出前提醒，切换导航保留当前输入，失败保留表单且错误靠近保存按钮。加载失败先重试，不用空表单覆盖资料；切换账户不保留前一账户的私有列表。未加入持久草稿。
- 发布页动态/活动分别保留当前账户本次输入，切换模式/导航不覆盖；分类重试、校验/提交失败保留表单，提交中锁定输入并防止重复请求。成功只清空对应模式，用 push 打开详情以保留另一模式；移除发布页面前提醒。没有持久或云端草稿，刷新/关闭/切换账户不保证恢复；不自动重试或发布。

实现依据：[Supabase 密码恢复](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail)、[原生回跳](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)、[Expo SDK 57 Linking](https://docs.expo.dev/versions/v57.0.0/sdk/linking/)。

## 查看当前进度

最快方式是运行 `npm run web` 并打开 `http://localhost:8081`。网页预览使用同一个 Supabase 开发项目，适合快速检查页面、注册登录和数据闭环。

需要验证 iOS 原生体验时，先在本机终端完成 Xcode 许可确认，再运行 `npx expo run:ios` 创建并启动 development build。首次原生构建会比网页预览慢。

## 免费 iPhone 本机测试（2026-10-08）

当前先使用普通 Apple 账号的 Personal Team，在 Xcode 本机构建并安装，不申请付费会员、不上传 EAS 构建、不提交 App Store。`ios.bundleIdentifier` 暂用 `dev.seaxx.preview`，只是可调整的开发安装标识，不代表最终产品名、公司主体或正式发行标识。

本机已检查 Xcode 27 初始化；构建工具安装为 Homebrew Node 24.21.0 和 CocoaPods 1.17.0。Node 24 使用单次命令的 PATH，不替换全局 Node，也不更改 `.nvmrc` 的版本记录。Homebrew 安装时自动更新了所需依赖，并清理旧版工具及下载缓存；项目源码未删除。

1. 在 Xcode → Settings → Apple Accounts 登录自己的 Apple 账号，密码/验证码由本人输入。
2. 用数据线连接、解锁 iPhone 并信任电脑。Xcode 27 的配对入口是 Xcode → Open Developer Tool → Device Hub；选中实体手机，必要时由本人点击 Pair。不要把同名 Simulator 当作实体设备。
3. 按手机提示开启开发者模式并重启、解锁、确认。这是设备安全设置，由本人决定和操作。
4. 工程由 Expo 生成，原生依赖安装成功后打开 `ios/SeaXX.xcworkspace`，在 Signing & Capabilities 选择自己的 Personal Team，选择实体 iPhone 作为运行目标。证书/描述文件创建、钥匙串授权和安装确认由本人处理，不记录凭证到源码。
5. 使用 Node 24 的命令环境运行 `npm run ios:device`，或在 Xcode 中 Run。保留已运行的网页服务；手机开发版连接 Mac 的 Metro，不把手机上的 `localhost` 当作 Mac。首次本地网络访问授权由本人确认。

免费描述文件通常在签发 7 天后到期，需要重新构建/安装。首次运行后仍需逐项记录安全区、键盘、照片选择、返回手势及聊天弱网结果；生成工程或编译通过均不代表安装/真机验收完成。当前进度见 [iPhone 本机验收](../docs/QA_IOS_DEVICE.md)。

本次设备查询已确认 SeaXX 1.0.0（1）安装成功，但首次启动被 iOS 的签名/权限/开发者信任门禁拒绝。电脑端签名与基础描述文件检查通过，不等于手机端信任通过。本人需先点开 App 确认提示；如为未受信任，仅在“设置 → 通用 → VPN 与设备管理”信任自己的开发者 App 身份。找不到条目或提示不同则继续排查，不自动修改安全设置。

依据：[Apple 免费测试限制](https://developer.apple.com/support/compare-memberships/)、[Device Hub 配对](https://developer.apple.com/documentation/xcode/pairing-your-devices-with-your-mac)、[Expo 本机构建](https://docs.expo.dev/guides/local-app-development/)。

## 其他已知开发环境事项

- 本机首次运行 Apple 构建工具前，需要由开发者执行 `sudo xcodebuild -license` 并阅读、接受 Xcode 许可协议。
- 2026-10-02 的 `npm audit --omit=dev` 报告 16 个 Expo 工具链及其传递依赖告警。npm 给出的自动修复会把 Expo 降到不兼容的旧主版本，因此未执行 `npm audit fix --force`；在发布构建前应跟随 Expo 兼容版本继续复核和升级。
