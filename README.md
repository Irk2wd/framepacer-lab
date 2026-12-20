# FramePacer Lab

## 从任务分配到版本发布 · 夜桥 v2.4.1

周五要交付一个中画质补丁。耗时有预算，桥栏杆也得看得清。用同一个 GitHub 账户，先做项目经理定范围，再做渲染工程师交包，最后回到项目经理验收。

**[按角色开始实操](docs/night-bridge.md)** · [先看画面](https://irk2wd.github.io/framepacer-lab/night/) · [夜景复测手册](https://github.com/Irk2wd/framepacer-lab/wiki/Night-Scene-Check) · [本版任务](https://github.com/Irk2wd/framepacer-lab/milestone/2)

这里的 C++ 渲染器实际绘制 40 帧 CPU 画面，帧耗时来自可复现的教学模型。完成练习才会由仓库所有者手动发布 Windows 候选包。原有分析器和历史版本仍可独立使用。

## 帧时间分析器

[![跨平台测试与部署](https://github.com/Irk2wd/framepacer-lab/actions/workflows/pipeline.yml/badge.svg?branch=main&event=push)](https://github.com/Irk2wd/framepacer-lab/actions/workflows/pipeline.yml)
[![CodeQL](https://github.com/Irk2wd/framepacer-lab/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/Irk2wd/framepacer-lab/actions/workflows/security.yml)

**[打开在线分析器](https://irk2wd.github.io/framepacer-lab/)** · [实验手册](https://github.com/Irk2wd/framepacer-lab/wiki) · [版本下载](https://github.com/Irk2wd/framepacer-lab/releases) · [开发任务](https://github.com/Irk2wd/framepacer-lab/issues)

平均帧率从 **63.28** 升到 **76.36 FPS**，画面为什么还会卡？对比两组帧时间，找出藏在平均值里的长帧。可以直接在浏览器里换入两份 CSV，也可以让同一套算法在 CI 中检查回退。所有内置数据均由公式生成，不代表任何产品或设备的实测表现。

![模拟样本中 B 的平均帧率更高，P99 反而增加约 70%，第 242 帧用时 45.69 ms。](docs/comparison.png)

## 第一次打开，试这三步

1. 保持「局部卡顿」和 60 FPS。每帧预算约 16.67 ms。点击右侧 **第 236–248 帧**，再点「放大选区」。使用方向键逐帧检查，观察第 242 帧。
2. 切换「平滑优化」。两组 B 的平均帧率几乎一样，P99 从 36.86 ms 降低到 17.37 ms。切换目标帧率，观察哪些指标会改变。
3. 点击「导入 CSV」，只替换 B。将下面的数据存为 `frames.csv`。公式按总帧数和总耗时计算，应显示 **50 FPS**。可以导出 JSON 复核。

```csv
frame_ms
10
30
```

数据仅在本地计算，无需登录。支持单列毫秒数，或带有 `frame_ms`、`MsBetweenPresents`、`frametime`、`frametime_ms` 列的 UTF-8 文件。逗号、分号、制表符均可作为分隔符。每个物理行对应一帧，忽略空行，不支持跨行引号。每份文件上限为 8 MiB 与 12 万帧，允许 0.001–60000 ms。两次采样按帧序号展示，不能直接推断它们处于同一时刻。

## 在自己的机器上运行

需要 Node.js 22 或更新的版本。计算库、命令行和本地预览只依赖 Node 标准库。

```bash
git clone https://github.com/Irk2wd/framepacer-lab.git
cd framepacer-lab
npm test
npm start
```

打开 [本地预览](http://127.0.0.1:4173/)。预览服务只监听本机地址，启动时生成并加载站点。编辑源文件后重启服务即可。也可以在已安装 Chrome 的环境下执行浏览器测试。

```bash
npm ci --ignore-scripts
npm run build
npm run smoke
```

## 用命令行检查回退

```bash
node cli.js --demo tuned --gate
node cli.js --demo spikes --json
node cli.js baseline.csv candidate.csv --target 60 --gate
```

| 退出码 | 含义 |
| --- | --- |
| `0` | 成功输出报告。加上 `--gate` 时也代表通过判定 |
| `1` | 已启用 `--gate`，且 B 的平均帧率比 A 降低超过 5%，或 P99 帧时间增加超过 10% |
| `2` | 参数无效、文件不可读或 CSV 数据异常 |

`--target` 控制超时预算，独立于相对回退阈值。`--json` 可与 `--gate` 一起使用。样例只验证确定性的数据处理逻辑，测量渲染器性能还需要控制相机、硬件、预热与负载。[查看完整指标口径](https://github.com/Irk2wd/framepacer-lab/wiki/Metrics)

## 沿着一次真实的 GitHub 工作流学习

| 想观察的环节 | 从这里开始 |
| --- | --- |
| Agents | [frame-checker](.github/agents/frame-checker.md) 给出两个边界测试。为什么 14 项全绿仍要改断言？看 [云端任务审阅记录](https://github.com/Irk2wd/framepacer-lab/wiki/Workflow) |
| Actions 与 CI | 对照 [跨平台成功运行](https://github.com/Irk2wd/framepacer-lab/actions/runs/50231169543) 与 [刻意触发的回退](https://github.com/Irk2wd/framepacer-lab/actions/runs/50231273126)，看失败步骤和报告。手动运行请选择 `tuned` 或 `spikes` |
| 持续交付和部署 | [工作流](.github/workflows/pipeline.yml) 在主分支推送通过检查后发布 Pages。推送与包版本一致的 `v*` 标签时，单独创建带校验和的 Release。[查看实际数据流](https://github.com/Irk2wd/framepacer-lab/wiki/Pipeline) |
| Issues 与 Projects | 从[首版里程碑](https://github.com/Irk2wd/framepacer-lab/milestone/1)回看任务。仓库的[关联看板](https://github.com/Irk2wd/framepacer-lab/projects)自动收录新问题，访问范围由看板单独控制 |
| Security and quality | 查看 [CodeQL 工作流](.github/workflows/security.yml)、[依赖更新](.github/dependabot.yml)与[一次预览服务修复](https://github.com/Irk2wd/framepacer-lab/commit/c561b18)。安全问题请按 [SECURITY.md](SECURITY.md) 私密反馈 |
| Insights 与 Settings | 用 [Pulse](https://github.com/Irk2wd/framepacer-lab/pulse) 查看活动，在[主分支规则](https://github.com/Irk2wd/framepacer-lab/rules)查看检查要求。配置页需要管理员权限 |

想做一个小改动，可以从 [按相对时间对齐两组采样 #4](https://github.com/Irk2wd/framepacer-lab/issues/4) 开始。
