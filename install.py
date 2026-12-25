#!/usr/bin/env python3
"""typora-ai-themes 安装脚本

  python3 install.py                 安装十个主题
  python3 install.py --panel         安装主题，再把悬浮面板装进 Typora（只支持 Mac）
  python3 install.py --remove-panel  把悬浮面板从 Typora 里拿掉
  python3 install.py --build-only    只在 build/ 里生成文件，不安装

Installs the ten themes (default), the optional Mac panel (--panel), or removes the panel (--remove-panel).

主题的底子是 blaxisomu/typora_claude V19.6。作者没有写许可，所以这个仓库不带他的代码：
脚本在你的电脑上从他的仓库下载原文件，再和 src/ 里的样式拼成十个主题。
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, '.cache')
BUILD = os.path.join(HERE, 'build')

UPSTREAM = 'blaxisomu/typora_claude'
COMMIT = 'fa1583583137b72220a01dbc801a32dd1ff1b3a3'  # V19.6
BASE_CSS = {
    'claude.css': '0183301f292c6ec9f33f2b1adf06a2fbfaa33a2ee07abc04b85653ce072d053d',
    'claude-dark.css': '4986a09e946d3e254707532101db0342ffa89442593637848b04556483a507a2',
}
CJK_FONTS = [  # 文件名、说明、大小（MB）、校验值。都是 SIL OFL 开源字体
    ('NotoSerifSC-VariableFont_wght.ttf', 'Noto Serif SC 思源宋体', 25,
     'e553aa4a7eb6e45ba39d7a562ef4b51ac5764d21ce9ea12995f264a9b3e63cd7'),
    ('NotoSansSC-VariableFont_wght.ttf', 'Noto Sans SC 思源黑体', 18,
     'e80613a35583f59b46dbf6cc2eb640f3db0bb0f53fa7f6fbaa7b09faf20e5172'),
    ('SourceHanSansSC-Regular.otf', 'Source Han Sans SC 思源黑体 常规', 17,
     'f1d8611151880c6c336aabeac4640ef434fa13cbfbf1ffe82d0a71b2a5637256'),
    ('SourceHanSansSC-Bold.otf', 'Source Han Sans SC 思源黑体 粗体', 17,
     'df2b90f5bcc6d01dfc964cec5f6d535d6b6aebd26ed7fd79a9c1b3f2112fcb6b'),
]
THEMES = [b + s for b in ('claude', 'codex', 'kimi', 'gemini', 'apple') for s in ('', '-dark')]
HEADER = '''/*!
 * {name}：typora-ai-themes 的一个主题，非官方作品
 * 底子：{up} V19.6，版权归原作者；其余样式：MIT
 * 这个文件由 install.py 在本机拼成。底子没有开放许可，请不要把拼好的文件再公开发布
 */
'''


def say(zh, en):
    """提示都是一行中文，再一行英文。"""
    print(zh + '\n' + en)


def die(zh, en):
    sys.exit('\n%s\n\n%s' % (zh, en))


def digest(path):
    """CSS 先统一换行再算，这样 zip 里带 Windows 换行的文件也认得。"""
    with open(path, 'rb') as f:
        data = f.read()
    if path.endswith('.css'):
        data = data.replace(b'\r\n', b'\n')
    return hashlib.sha256(data).hexdigest()


def read(path):
    with open(path, encoding='utf-8', newline='') as f:
        return f.read().replace('\r\n', '\n')


# ---------- 下载 ----------

def sources(path):
    q = urllib.parse.quote(path)
    return [
        ('https://raw.githubusercontent.com/%s/%s/%s' % (UPSTREAM, COMMIT, q), None),
        ('https://cdn.jsdelivr.net/gh/%s@%s/%s' % (UPSTREAM, COMMIT, q), None),
        ('https://api.github.com/repos/%s/contents/%s?ref=%s' % (UPSTREAM, q, COMMIT),
         'application/vnd.github.raw+json'),
    ]


def download(url, accept, dest):
    headers = {'User-Agent': 'typora-ai-themes'}
    if accept:
        headers['Accept'] = accept
    try:
        # urllib 会用系统里设置的代理，所以先试它
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=20) as r, \
                open(dest, 'wb') as f:
            total, got, shown = int(r.headers.get('Content-Length') or 0), 0, -1
            while True:
                block = r.read(1 << 17)
                if not block:
                    return True
                f.write(block)
                got += len(block)
                if total > 5e6 and sys.stdout.isatty() and got * 100 // total != shown:
                    shown = got * 100 // total
                    print('\r      %3d%%' % shown, end='', flush=True)
    except Exception:
        pass
    if shutil.which('curl'):
        cmd = ['curl', '-fsSL', '--connect-timeout', '15', '--speed-limit', '1000', '--speed-time', '20',
               '-A', headers['User-Agent'], '-o', dest, url]
        return subprocess.call(cmd + (['-H', 'Accept: ' + accept] if accept else []),
                               stderr=subprocess.DEVNULL) == 0
    return False


def fetch(path, sha, local):
    """返回核对过的本地文件；哪里都拿不到就返回 None。"""
    if local:
        for p in (os.path.join(local, path), os.path.join(local, os.path.basename(path))):
            if os.path.isfile(p) and digest(p) == sha:
                return p
        return None
    kept = os.path.join(CACHE, os.path.basename(path))
    if os.path.isfile(kept) and digest(kept) == sha:
        return kept
    os.makedirs(CACHE, exist_ok=True)
    part = os.path.join(CACHE, 'part-' + os.path.basename(path))
    for url, accept in sources(path):
        if download(url, accept, part) and digest(part) == sha:
            os.replace(part, kept)
            break
    if os.path.exists(part):
        os.remove(part)
    if sys.stdout.isatty():
        print('\r            \r', end='')
    return kept if os.path.isfile(kept) and digest(kept) == sha else None


# ---------- 拼主题 ----------

def apply(lines, edits):
    """edits 里每一项：从第 line 行起去掉 drop 行，换成 add。"""
    out, pos = [], 0
    for e in edits:
        out += lines[pos:e['line'] - 1] + e['add']
        pos = e['line'] - 1 + e['drop']
    return out + lines[pos:]


def build(local):
    say('1. 下载主题的底子：%s V19.6' % UPSTREAM,
        '   Downloading the base stylesheets')
    base = {}
    for name, sha in BASE_CSS.items():
        p = fetch(name, sha, local)
        if not p and local:
            die('%s 里没有 V19.6 的 %s。这里只认这一版：\n'
                'https://github.com/%s/archive/%s.zip' % (local, name, UPSTREAM, COMMIT),
                'V19.6 of %s was not found in that folder. Only this version works; see the link above.' % name)
        if not p:
            die('下载不了 %s，可能是网络连不上 GitHub。可以换个网络重试，或者用浏览器下载\n'
                'https://github.com/%s/archive/%s.zip\n'
                '解压后运行：python3 install.py --base 解压出来的文件夹' % (name, UPSTREAM, COMMIT),
                'Could not download %s. GitHub may be unreachable from this network. Try another network,\n'
                'or download the zip above in a browser, unzip it and run:\n'
                'python3 install.py --base path/to/the/unzipped/folder' % name)
        base[name] = read(p).split('\n')

    say('2. 拼出十个主题', '   Building the ten themes')
    if os.path.isdir(BUILD):
        shutil.rmtree(BUILD)
    os.makedirs(os.path.join(BUILD, 'claude-fonts'))
    for t in THEMES:
        dark = '-dark' if t.endswith('-dark') else ''
        kind = t if t.startswith('claude') else 'brands' + dark
        with open(os.path.join(HERE, 'src', 'base', kind + '.json'), encoding='utf-8') as f:
            edits = json.load(f)
        css = HEADER.format(name=t, up=UPSTREAM) + '\n'.join(apply(base['claude' + dark + '.css'], edits)) \
            + read(os.path.join(HERE, 'src', 'themes', t + '.css'))
        with open(os.path.join(BUILD, t + '.css'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(css)
    for n in os.listdir(os.path.join(HERE, 'fonts')):
        if n.endswith(('.woff2', '.ttf')):
            shutil.copyfile(os.path.join(HERE, 'fonts', n), os.path.join(BUILD, 'claude-fonts', n))


# ---------- 安装 ----------

def themes_dir(given):
    home = os.path.expanduser('~')
    if given:
        d = os.path.abspath(os.path.expanduser(given))
    elif sys.platform == 'darwin':
        d = os.path.join(home, 'Library', 'Application Support', 'abnerworks.Typora', 'themes')
    elif os.name == 'nt':
        d = os.path.join(os.environ.get('APPDATA') or home, 'Typora', 'themes')
    else:
        d = os.path.join(os.environ.get('XDG_CONFIG_HOME') or os.path.join(home, '.config'), 'Typora', 'themes')
    if not os.path.isdir(d):
        die('找不到 Typora 的主题文件夹：\n%s\n先打开一次 Typora 再试；如果改过位置，用 --themes 指定。' % d,
            'Typora\'s theme folder was not found at the path above. Open Typora once and try again,\n'
            'or give the right folder with --themes.')
    return d


def put(src, dst, backup):
    """放进去；原来有内容不同的同名文件，就先挪到 backup。返回是否挪过。"""
    moved = False
    if os.path.lexists(dst):
        if os.path.isfile(dst) and digest(dst) == digest(src):
            return False
        os.makedirs(os.path.dirname(os.path.join(backup, os.path.basename(dst))), exist_ok=True)
        os.replace(dst, os.path.join(backup, os.path.basename(dst)))
        moved = True
    shutil.copyfile(src, dst + '.part')
    os.replace(dst + '.part', dst)
    return moved


def install(themes):
    say('3. 装到 ' + themes, '   Installing into that folder')
    backup = os.path.join(themes, 'typora-ai-themes-backup', time.strftime('%Y%m%d-%H%M%S'))
    moved = sum(put(os.path.join(BUILD, t + '.css'), os.path.join(themes, t + '.css'), backup) for t in THEMES)
    fonts = os.path.join(themes, 'claude-fonts')
    os.makedirs(fonts, exist_ok=True)
    for n in sorted(os.listdir(os.path.join(BUILD, 'claude-fonts'))):
        if not os.path.exists(os.path.join(fonts, n)):
            put(os.path.join(BUILD, 'claude-fonts', n), os.path.join(fonts, n), backup)
    if moved:
        say('   原来有 %d 个同名主题，已挪到 %s' % (moved, backup),
            '   %d existing file(s) with the same name were moved there' % moved)
    return backup


def cjk_fonts(folder, local):
    todo = [f for f in CJK_FONTS if not os.path.exists(os.path.join(folder, f[0]))]
    if not todo:
        return
    total = sum(f[2] for f in todo)
    say('4. 下载中文字体（开源，共 %d MB，只需一次）' % total,
        '   Downloading Chinese fonts (open source, %d MB, only once)' % total)
    failed = []
    for name, label, size, sha in todo:
        print('   %s，%d MB' % (label, size))
        p = fetch('claude-fonts/' + name, sha, local)
        if p:
            shutil.copyfile(p, os.path.join(folder, name + '.part'))
            os.replace(os.path.join(folder, name + '.part'), os.path.join(folder, name))
        else:
            failed.append(label)
    if failed:
        say('   没下载到：%s。主题照常能用，中文先用系统字体；想补上就再运行一次。' % '、'.join(failed),
            '   Not downloaded. The themes work with system fonts for now; run the script again to retry.')


# ---------- 悬浮面板（只支持 Mac） ----------

def hook(themes, action):
    sys.stdout.flush()
    return subprocess.call(['bash', os.path.join(themes, 'claude-slider', 'manage-width-slider.sh'), action])


def add_panel(themes, backup, yes):
    say('\n悬浮面板需要在 Typora.app 里加一小段加载代码，再在本机重新签名。\n'
        '  - Typora 开着的话，会先请它保存并退出\n'
        '  - 会先把官方原版备份到主题文件夹的 old-themes/claude-backup，之后可以还原',
        'The panel adds a few lines to Typora.app and re-signs the app on this Mac.\n'
        '  - If Typora is open, it is asked to save and quit first\n'
        '  - The original app is backed up to old-themes/claude-backup in the theme folder')
    if not yes and input('继续吗？Continue? [y/N] ').strip().lower() not in ('y', 'yes'):
        say('没有动 Typora。主题已经装好，可以直接用。',
            'Typora was not changed. The themes are installed and ready to use.')
        return
    folder = os.path.join(themes, 'claude-slider')
    os.makedirs(folder, exist_ok=True)
    for n in ('claude-width-slider.js', 'manage-width-slider.sh'):
        put(os.path.join(HERE, 'panel', n), os.path.join(folder, n), backup)
    if hook(themes, 'install'):
        die('悬浮面板没有装上，原因见上面。主题不受影响。',
            'The panel was not installed; the reason is shown above. The themes are not affected.')


def main():
    for s in (sys.stdout, sys.stderr):
        if hasattr(s, 'reconfigure'):
            s.reconfigure(errors='replace')
    a = argparse.ArgumentParser(description='安装 typora-ai-themes / Install typora-ai-themes', add_help=False)
    a.add_argument('-h', '--help', action='help', help='显示这段说明 / show this help')
    a.add_argument('--panel', action='store_true',
                   help='同时安装悬浮面板（只支持 Mac，会改动 Typora.app） / also install the panel (Mac only, modifies Typora.app)')
    a.add_argument('--remove-panel', action='store_true', help='把悬浮面板从 Typora 里拿掉 / remove the panel')
    a.add_argument('--build-only', action='store_true', help='只在 build/ 里生成文件，不安装 / build only, do not install')
    a.add_argument('--skip-cjk-fonts', action='store_true', help='不下载中文字体，中文用系统字体 / skip the Chinese fonts')
    a.add_argument('--base', metavar='FOLDER',
                   help='用已经下载好的 typora_claude V19.6，不联网 / use a downloaded copy of typora_claude V19.6')
    a.add_argument('--themes', metavar='FOLDER',
                   help='Typora 主题文件夹的位置（默认自动查找） / Typora theme folder (found automatically)')
    a.add_argument('--yes', action='store_true', help='装面板时不再询问 / do not ask before installing the panel')
    o = a.parse_args()

    if (o.panel or o.remove_panel) and (sys.platform != 'darwin' or o.themes):
        die('悬浮面板只支持 Mac 版 Typora，而且主题文件夹要在默认位置。',
            'The panel only works with Typora for Mac and its default theme folder.')
    if o.remove_panel:
        sys.exit(hook(themes_dir(None), 'uninstall'))

    themes = None if o.build_only else themes_dir(o.themes)
    build(o.base)
    if o.build_only:
        if not o.skip_cjk_fonts:
            cjk_fonts(os.path.join(BUILD, 'claude-fonts'), o.base)
        say('\n生成好了，把 build 里的全部内容拷进 Typora 的主题文件夹就能用：\n' + BUILD,
            'Done. Copy everything in that folder into Typora\'s theme folder.')
        return
    backup = install(themes)
    if not o.skip_cjk_fonts:
        cjk_fonts(os.path.join(themes, 'claude-fonts'), o.base)
    if o.panel:
        add_panel(themes, backup, o.yes)
    say('\n装好了。重新打开 Typora，在“主题”菜单里选。',
        'Done. Restart Typora and pick a theme from the Themes menu.')


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        die('已取消。', 'Cancelled.')
