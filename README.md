# typora-ai-themes

十个 Typora 主题，配色和排版借鉴 Claude、Codex、Kimi、Gemini 和 Apple，各有浅色、深色两版；另带一个可以随手调版式的悬浮面板（仅 Mac）。

非官方作品，与上述公司没有关系。 [English](#english)

**Claude**

<img src="docs/claude.jpg" width="49%" alt="Claude 浅色"> <img src="docs/claude-dark.jpg" width="49%" alt="Claude 深色">

**Codex**

<img src="docs/codex.jpg" width="49%" alt="Codex 浅色"> <img src="docs/codex-dark.jpg" width="49%" alt="Codex 深色">

**Kimi**

<img src="docs/kimi.jpg" width="49%" alt="Kimi 浅色"> <img src="docs/kimi-dark.jpg" width="49%" alt="Kimi 深色">

**Gemini**

<img src="docs/gemini.jpg" width="49%" alt="Gemini 浅色"> <img src="docs/gemini-dark.jpg" width="49%" alt="Gemini 深色">

**Apple**

<img src="docs/apple.jpg" width="49%" alt="Apple 浅色"> <img src="docs/apple-dark.jpg" width="49%" alt="Apple 深色">

## 安装主题

1. 点页面上方绿色的 **Code → Download ZIP**，下载后双击解压。
2. 打开“终端”，输入 `cd` 和一个空格，把解压出来的文件夹拖进终端窗口，按回车。
3. 粘贴这一行，按回车：

   ```bash
   python3 install.py
   ```

4. 看到“装好了”之后，按 ⌘Q 退出 Typora 再打开，在“主题”菜单里选。名字带 Dark 的是深色版。

可能遇到的弹窗：

- 提示安装“命令行开发者工具”：点安装（Python 在里面），装完再做一次第 3 步。
- 询问是否允许终端访问“下载”文件夹：点允许。

其他说明：

- 会用 git 的话，第 1 步可以换成 `git clone https://github.com/Summerwoodaaa/typora-ai-themes.git`。
- 原来就有同名主题（比如 `claude.css`）：脚本会先把它挪到主题文件夹里的 `typora-ai-themes-backup/`，不会直接覆盖。
- 中文字体共 77 MB，安装时下载。不想下载就加 `--skip-cjk-fonts`，中文改用系统字体。
- 这套主题是在 Mac 版 Typora 1.14.18 上做的。脚本也支持 Windows 和 Linux，但没有在这两个系统的 Typora 里试过。
- 卸载：从 Typora 的主题文件夹里删掉对应的 `.css`。

## 悬浮面板（可选，仅 Mac）

<img src="docs/panel-basic.jpg" width="300" alt="悬浮面板的基础设置"> <img src="docs/panel-more.jpg" width="300" alt="展开更多功能后的悬浮面板">

点窗口右下角的小按钮打开。它可以：

- 切换五套主题和深浅色，页面平滑过渡
- 调页面宽度和字号；浅色页面太刺眼时调低亮度
- 换中英文字体搭配和行距
- 一键复制或折叠代码块，一键复制公式的 TeX，双击图片放大
- 给标题自动编号，在页面顶部显示阅读进度
- 把当前设置存成默认

```bash
python3 install.py --panel          # 安装
python3 install.py --remove-panel   # 拿掉
```

**安装面板会改动 Typora.app**：在它的 `index.html` 里加一小段加载代码，再在本机重新签名。官方原版会先备份到主题文件夹的 `old-themes/claude-backup/`，拿掉面板时用它还原。Typora 更新后面板会消失，再装一次就好。

介意改动应用的话，只装主题就行，主题不依赖面板。

## 主题的底子

这十个主题是在 [blaxisomu/typora_claude](https://github.com/blaxisomu/typora_claude) V19.6 上做的，感谢原作者。他的仓库没有写许可，所以这里不包含他的代码：

- `src/themes/`：每个主题自己的样式
- `src/base/`：对底子的改动，只写明从第几行起、去掉几行、换成什么
- `install.py`：从原作者的仓库下载 V19.6，核对校验值，再在你的电脑上拼成完整的主题

拼好的 CSS 里有原作者的代码，自己用就好，请不要再公开发布。

## 字体

| 字体 | 来源 |
| --- | --- |
| Inter、Google Sans Flex、Google Sans Code、Geist Mono、Source Serif 4 | 在 `fonts/` 里，SIL OFL 许可 |
| Noto Serif SC、Noto Sans SC、Source Han Sans SC（思源宋体、思源黑体） | 安装时下载，SIL OFL 许可 |
| SF Pro、SF Mono、苹方 | macOS 自带 |
| Anthropic Serif、Sans、Mono | 没有开放许可，不包含。自动换成 Source Serif 4、Inter、Geist Mono，上面的截图就是这样拍的 |

## 许可

`src/`、`panel/` 和 `install.py` 采用 [MIT 许可](LICENSE)。`fonts/` 里的字体各按自己的 OFL 许可，原文在 `fonts/licenses/`。各家公司的名称和图标归它们自己所有。

## English

Ten unofficial Typora themes inspired by Claude, Codex, Kimi, Gemini and Apple, each in light and dark, plus an optional floating panel (macOS only) for page width, font size, fonts, line height and brightness.

1. Click **Code → Download ZIP** at the top of this page and unzip the file.
2. Open Terminal, type `cd` and a space, drag the unzipped folder into the window and press Return.
3. Run `python3 install.py`. If macOS offers to install the command line developer tools, accept (they include Python), then run the line again.
4. Quit and reopen Typora, then pick a theme from the **Themes** menu.

Good to know:

- An existing theme with the same file name is moved to `typora-ai-themes-backup/` in the theme folder, not overwritten.
- The script downloads open-source Chinese fonts (77 MB). `python3 install.py --skip-cjk-fonts` skips them.
- `python3 install.py --panel` also installs the panel. This modifies Typora.app and re-signs it on your Mac, after backing up the original. `--remove-panel` restores it.
- Made and tested on macOS with Typora 1.14.18. The script supports Windows and Linux, but the themes have not been tested there.

The themes are built on [blaxisomu/typora_claude](https://github.com/blaxisomu/typora_claude) V19.6. That project has no license, so its code is not included here: the installer downloads it from the original repository and assembles the themes on your computer. Please don't redistribute the assembled CSS files.
