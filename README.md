# 每日健身打卡（手机网页版）

一个装在手机浏览器里的健身记录本：每天按计划生成训练动作，逐组打勾，计时、组间休息、统计连续打卡和体重变化。

数据只保存在你自己手机的浏览器里，不上传服务器。换手机或清缓存前请先在「我的 → 导出备份」里导出文件。

## 在手机上怎么用

1. 打开部署好的网址（见下面「部署」）。
2. 建议加到主屏幕，用起来和 App 一样：
   - iPhone（Safari）：分享按钮 → 添加到主屏幕
   - 安卓（Chrome / 系统浏览器）：菜单 → 添加到主屏幕
3. 第一次打开会按内置的周计划自动生成当天的训练，直接点组数方块打勾即可。

## 功能

| 页面 | 能做什么 |
|---|---|
| 今日 | 切换日期；杠铃进度条显示已完成组数；逐组打勾；训练计时；组间休息倒计时（到点提示音 + 震动）；加动作、改组数次数重量、写备注；完成训练 / 跳过今天 / 标记休息日 |
| 计划 | 动作库（36 个内置动作，可搜索、按部位筛选、新建、编辑、删除、恢复内置）；周计划（周一到周日，可复制到其他天，也可直接生成到指定日期） |
| 统计 | 连续打卡天数、最长连续、本周打卡；近 28 天日历热力；近 7 天训练时长；各部位完成组数 |
| 我的 | 默认休息时长、提示音/震动、自动休息等开关；导出 / 导入备份；清空记录 |
| 体重与围度 | 记录体重、腰围、体脂；30 / 90 天趋势折线；历史列表 |

## 部署（GitHub Pages）

仓库根目录就是站点内容：`index.html`、`app.css`、`logic.js`、`ui.js`（另有 `README.md` 和 `.nojekyll`）。

1. 打开仓库页面 → **Settings** → 左侧 **Pages**
2. **Build and deployment → Source** 选 **Deploy from a branch**
3. **Branch** 选 `main`，文件夹选 `/ (root)`，点 **Save**
4. 等一两分钟，页面顶部会出现网址：`https://cww-02.github.io/fitness-checkin/`
5. 手机打开这个网址即可。仓库是公开的，但你的训练数据不会上传，只存在手机本地。

改完代码后网页一两分钟内自动更新。手机上记得刷新（iOS Safari 可能要下拉刷新）。

## 改代码后怎么更新网页

本地的 `index.html` 是单文件版（样式和脚本都内联，方便直接双击预览）；仓库里的四个文件是它的拆分部署版，两者内容一致。

```
node tests/logic.test.js      # 先跑逻辑测试
node tests/check-project.js   # 再跑静态检查
node tools/build-deploy.js    # 由 index.html 重新生成 deploy/ 四个文件
node tools/verify-remote.js   # 核对仓库里的文件与本地 deploy/ 是否逐字节一致
```

把 `deploy/` 里的 `index.html`、`app.css`、`logic.js`、`ui.js` 提交到仓库根目录即可。`tests/`、`tools/`、`_shots/` 都是本地自检用的，不用上传。

## 本地预览

直接双击 `index.html` 就能在电脑浏览器里看；手机和电脑在同一个 WiFi 时，也可以在本目录运行 `python -m http.server 8000`，再用手机访问 `http://<电脑的IP>:8000/`。

## 以后想包成微信小程序

`logic.js`（即 `index.html` 里 `LOGIC-BEGIN` 和 `LOGIC-END` 之间的代码）是数据层和统计，不依赖网页，可以整体搬走：

- 存储适配器已经留好 `WxAdapter`（`wx.getStorageSync` / `wx.setStorageSync`），接上即可；以后要云同步，只需再换成一个云数据库适配器。
- 界面部分（`ui.js`）是按「渲染函数返回 HTML 字符串」写的，包小程序时需要改写成 WXML/WXSS，页面结构和交互逻辑可以直接照搬。
- 现有数据可以通过「导出备份」得到 JSON，再导入小程序。

## 数据与备份

- 存储位置：手机浏览器的 `localStorage`，键名 `fitlog.v1`。
- 导出：我的 → 导出备份 → 下载文件或复制内容。
- 导入：我的 → 导入备份 → 选文件或粘贴内容。导入会覆盖现有数据，覆盖前自动留一份旧备份（键名 `fitlog.v1.bak`）。
- 无痕/隐私模式下浏览器不允许保存数据，应用会在「我的」页面顶部提示，此时关闭页面记录会丢失。

## 目录

```
index.html              应用本体（单文件，样式和脚本内联）
deploy/                 部署版拆分产物：index.html / app.css / logic.js / ui.js（仓库根目录放的就是这四个）
tools/build-deploy.js   由 index.html 生成 deploy/ 四个文件
tools/verify-remote.js  下载仓库文件与本地 deploy/ 逐字节比对
tests/logic.test.js     数据层与统计的单元测试（Node 运行）
tests/check-project.js  工程静态检查（Node 运行）
tests/make-fixtures.js  生成截图核对用的夹具，不是交付物
tests/fixtures/         夹具页面
tests/eval/             早期用于驱动点击的脚本，当前自检环境不支持，仅留存
_shots/                 自检截图
```

## 已知限制

- 没有云同步，换设备靠导出 / 导入。
- 休息结束的提示音和震动依赖页面在前台；切到后台时可能延迟或不出声。
- iPhone 的 Safari 不支持震动，只有提示音。
- 统计里的「本周打卡」按自然周（周一为第一天）计算，分母是本周已经过完的天数，不是计划训练日数。
