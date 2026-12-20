# 夜桥补丁 v2.4.1 · 一个人怎样走完两种岗位

周五要给玩家交付一个中画质补丁。镜头横移时，细栏杆不能时隐时现。40 帧的**模型 P95 要 ≤ 16.7 ms**。我用一个账号，按身份写评论。这里的 C++ 程序真的渲染像素，毫秒数来自可重复的采样成本模型。它不能用来评价任何显卡。

[画面对照](https://irk2wd.github.io/framepacer-lab/night/) · [复测手册](https://github.com/Irk2wd/framepacer-lab/wiki/Night-Scene-Check) · [任务列表](https://github.com/Irk2wd/framepacer-lab/milestone/2) · [CI](https://github.com/Irk2wd/framepacer-lab/actions/workflows/night-ci.yml) · [发布检查](https://github.com/Irk2wd/framepacer-lab/actions/workflows/night-release.yml)

## 一、我是项目经理，今天要给谁派活？

1. 为了知道本周承诺了什么，我在 [夜景补丁看板](https://github.com/users/Irk2wd/projects/1/views/2) 看四张卡。看板属于仓库所有者，其他读者可查上面的公开任务列表。#8 给出了复测方法。#7 等 #6 的安装包。#9 是高画质优化。
2. 我只承诺修中画质。打开 [#9](https://github.com/Irk2wd/framepacer-lab/issues/9)，右侧 **Milestone** 取消勾选 v2.4.1，保留 Issue 打开。回到[本版未完成](https://github.com/users/Irk2wd/projects/1/views/3)，应只剩 #6 和 #7。移出范围能让进度反映本周实际承诺。
3. 在 [#6](https://github.com/Irk2wd/framepacer-lab/issues/6) 和 [#7](https://github.com/Irk2wd/framepacer-lab/issues/7) 右侧 **Assignees → assign yourself**。我在 #6 评论「工程师先交一个候选包，附运行链接和提交号」，在 #7 评论「我按 #8 的手册验收，只收同一包」。把 #6 拖进 **In Progress**，#7 暂留 **Todo**。本项目把 Done 与关闭任务关联，我等结果出来再关。
4. 我读 [#8](https://github.com/Irk2wd/framepacer-lab/issues/8) 指向的 Wiki。手册定义相同镜头、时间点和判据。每次验证结论写在 #7，避免临时修改验收标准。

## 二、我是渲染工程师，怎样交第一包？

1. 在 [Code](https://github.com/Irk2wd/framepacer-lab) 的分支下拉框从 main 创建 `lab/night-bridge`，确保文件页上方显示新分支。这样我始终有一份未修复的对照。新分支若先触发 Full 构建，预算失败符合预期。
2. 打开该分支的 [quality.h](https://github.com/Irk2wd/framepacer-lab/blob/lab/night-bridge/night/src/quality.h)，点击铅笔，只把最后一行 `kMedium = Sampling::Full;` 中的 `Full` 改成 `Point`。选择 **Commit changes → 直接提交到 lab/night-bridge**，填写 `Try single sample for Medium (#6)`。保留枚举、测试和预算。
3. 在 **Actions → Night Bridge CI** 选中这个分支和刚才的提交。打开 Job 顺着看编译、CTest、打包、上传、预算。每次分支推送触发一次工作流，严格预算用于练习分支和手动运行。main 自动运行用于保留问题样本，会给出超支警告。
4. **Summary** 应显示 Point、14.1 ms。记录地址栏 `/actions/runs/` 后的数字，称为 **Run ID**。把摘要的「交包」行贴到 #6 评论，按 **Close as completed** 关闭 #6。现在测试手上有一个可下载的具体构建。

## 三、我是项目经理，为什么绿灯还要返工？

1. 将 #7 置于 In Progress。打开同一次运行底部 **Artifacts → night-bridge-运行ID**，解压下载文件，再解压里面的 `NightBridge-win64.zip`。打开 `index.html`，先核对页脚的运行 ID 和提交号。网页演示供预习，验收用候选包。
2. 点击「定位 12 秒」，再「下一帧」数次并播放。看局部放大里的细竖线。Point 的细杆忽隐忽现，耗时虽然过线，画面仍不合格。我在 #7 单独一行写 `REJECT 运行ID`（用真实数字），另起一行写明现象，保持 #7 打开。重开 #6 并拖回 In Progress，把 #7 退回 Todo。
3. 想看到发布如何被拦，我在 **Night Bridge Release → Run workflow** 选择 **main**，填第一包的 Run ID 和 `check`。点进新运行的 Summary 读 **HOLD** 及理由。绿色只说明核对流程执行完成。

## 四、我是工程师，如何证明我已修好？

1. 回到**同一分支同一文件**，把 `Point` 改成 `Coverage`，提交 `Preserve subpixel bridge rails (#6)`。这条路径计算栏杆在像素中覆盖的部分。CI 会用原规则跑出 **14.5 ms** 和新的 Run ID。
2. 复查新包，复制新的「交包」行到 #6，完成关闭。旧记录留下，方便追查为何退回。

## 五、我是项目经理，怎样只发通过的那一包？

1. 我把 #7 移到 In Progress，重新下载第二次的包，按同一套步骤看栏杆。确认画面连续、P95 达标，在该次 **CI Summary** 复制整行 `ACCEPT 数字 64位校验值` 到 #7 的新评论。用仓库所有者账号，单独占一行，保留原值，不加引号或代码格式。另写观察结论，再按完成关闭 #7。
2. 我核对 #6、#7、#8 完成，#9 已移出本版。回到 [Night Bridge Release](https://github.com/Irk2wd/framepacer-lab/actions/workflows/night-release.yml)，选 **main** 和第二次 **CI** 的 Run ID，先运行 `check` 看 **READY**。若显示 HOLD，按列出的条件处理。重跑构建后校验值可能不同，必须重新验收。
3. 我确认可以公开交付后，保持同一 ID 和 main，把操作改成 `publish` 再运行一次。工作流重新核对任务、分支最新提交、验收评论和压缩包，再在该提交打标签，原样上传 ZIP 和 `SHA256SUMS`。不需要另建标签或手动合并。main 保留问题版，发布分支保留已验收的代码。
4. 打开 [Releases](https://github.com/Irk2wd/framepacer-lab/releases)，核对 v2.4.1 的提交和资产。下载 **NightBridge-win64.zip**，在下载目录运行 `Get-FileHash .\NightBridge-win64.zip -Algorithm SHA256`，将结果与 #7 的末段逐字比对，忽略大小写。确认交付后到 [Milestones](https://github.com/Irk2wd/framepacer-lab/milestones) 关闭 v2.4.1。看 [Pulse](https://github.com/Irk2wd/framepacer-lab/pulse) 复盘任务和发布，再去 #7 看为什么返工。

## 练习边界和恢复

- 给仓库所有者的单人演练。双角色使用同一个账号，签字用于练习交接，真实团队可由独立测试和发布人员把关。
- [编译工作流](../.github/workflows/night-ci.yml) 的运行产物保留 30 天。过期后在练习分支用 Run workflow 再跑一次，重新下载和签字。分支上若有新提交，旧运行不能发布。已有标签不会被覆盖。
- [发布工作流](../.github/workflows/night-release.yml) 只从 main 启动。`check` 仅读取，`publish` 才有写入权限。发布出错时先看任务日志和现有标签，避免重复发布。
- 本地可用 CMake、C++17、Python 3.9+ 复核。`cmake -S night -B build/night` → `cmake --build build/night --config Release` → `ctest --test-dir build/night -C Release --output-on-failure`。打开 `build/night/review/index.html`。本地测试中的发布接口采用模拟响应。
