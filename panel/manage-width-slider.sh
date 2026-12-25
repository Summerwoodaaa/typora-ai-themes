#!/usr/bin/env bash
set -euo pipefail

APP_PATH="/Applications/Typora.app"
INDEX_HTML="$APP_PATH/Contents/Resources/TypeMark/index.html"
FALLBACK_JS="$APP_PATH/Contents/Resources/TypeMark/appsrc/claude-width-slider.js"

THEME_DIR="$HOME/Library/Application Support/abnerworks.Typora/themes"
SLIDER_JS="$THEME_DIR/claude-slider/claude-width-slider.js"
BACKUP_DIR="$THEME_DIR/old-themes/claude-backup"
ORIG_APP_BACKUP="$BACKUP_DIR/Typora.app.orig"

MARKER_START="<!-- CLAUDE_WIDTH_SLIDER_START -->"
MARKER_END="<!-- CLAUDE_WIDTH_SLIDER_END -->"

ACTION="${1:-install}"

ensure_typora_closed() {
    if pgrep -x "Typora" >/dev/null 2>&1; then
        echo "检测到 Typora 正在运行，正在请求 Typora 安全保存并退出..."
        osascript -e 'tell application "Typora" to quit' >/dev/null 2>&1 || true
        for _ in {1..15}; do
            pgrep -x "Typora" >/dev/null 2>&1 || break
            sleep 0.3
        done
        if pgrep -x "Typora" >/dev/null 2>&1; then
            echo "❌ 请先手动保存并退出 Typora 后再运行此脚本。"
            exit 1
        fi
    fi
}

check_write_permission() {
    if [ ! -d "$APP_PATH" ]; then
        echo "❌ 未找到 $APP_PATH，请确认 Typora 已安装在 /Applications 目录。"
        exit 1
    fi
    if ! touch "$APP_PATH/Contents/Resources/TypeMark/.cws_perm_test" 2>/dev/null; then
        echo "❌ 当前终端尚未获得修改 /Applications/Typora.app 的权限。"
        echo "👉 如果刚才弹出了 macOS 权限提示，请点击【允许】后重新运行；"
        echo "   或前往：系统设置 -> 隐私与安全性 -> App 管理，打开你所用终端（Terminal / iTerm）的开关。"
        exit 1
    fi
    rm -f "$APP_PATH/Contents/Resources/TypeMark/.cws_perm_test"
}

get_app_version() {
    local target="$1"
    /usr/libexec/PlistBuddy -c "Print :CFBundleVersion" "$target/Contents/Info.plist" 2>/dev/null || echo "unknown"
}

install_slider() {
    if [ ! -f "$SLIDER_JS" ]; then
        echo "❌ 未找到宽度条组件文件：$SLIDER_JS"
        exit 1
    fi

    ensure_typora_closed
    check_write_permission
    mkdir -p "$BACKUP_DIR"

    # 若当前 Typora 是官方原版签名且未注入（或升级了新版本），保存/更新 APFS 零空间克隆备份
    local sig_info
    sig_info="$(codesign -dv "$APP_PATH" 2>&1 || true)"
    if echo "$sig_info" | grep -q "TeamIdentifier=9HWK5273G4" && ! grep -q "$MARKER_START" "$INDEX_HTML"; then
        local cur_ver bak_ver
        cur_ver="$(get_app_version "$APP_PATH")"
        bak_ver="$( [ -d "$ORIG_APP_BACKUP" ] && get_app_version "$ORIG_APP_BACKUP" || echo "none" )"
        if [ "$cur_ver" != "$bak_ver" ]; then
            echo "📦 正在为官方原版 Typora (build $cur_ver) 创建无损克隆备份..."
            rm -rf "$ORIG_APP_BACKUP"
            cp -cR "$APP_PATH" "$ORIG_APP_BACKUP" 2>/dev/null || cp -a "$APP_PATH" "$ORIG_APP_BACKUP"
        fi
    fi

    # 同步拷贝一份同源 fallback 脚本进 TypeMark/appsrc
    cp -f "$SLIDER_JS" "$FALLBACK_JS"

    # 导出当前 entitlements（保留 WebKit JIT 权限）
    local tmp_ent
    tmp_ent="$(mktemp /tmp/typora_ent.XXXXXX.plist)"
    if ! codesign -d --entitlements - --xml "$APP_PATH" >"$tmp_ent" 2>/dev/null || [ ! -s "$tmp_ent" ]; then
        cat >"$tmp_ent" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "https://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>com.apple.security.cs.allow-dyld-environment-variables</key>
    <true/>
    <key>com.apple.security.cs.allow-jit</key>
    <true/>
    <key>com.apple.security.cs.allow-unsigned-executable-memory</key>
    <true/>
</dict>
</plist>
EOF
    fi

    # 幂等注入 index.html（先清理旧标记再写入最新引导器）
    python3 - "$INDEX_HTML" "$MARKER_START" "$MARKER_END" <<'PY'
import sys, re

path, m_start, m_end = sys.argv[1], sys.argv[2], sys.argv[3]
with open(path, "r", encoding="utf-8") as f:
    html = f.read()

pattern = re.compile(r"\n?" + re.escape(m_start) + r".*?" + re.escape(m_end) + r"\n?", re.S)
html = pattern.sub("", html)

snippet = f"""
{m_start}
<script id="claude-width-slider-loader" aria-hidden="true">
(function(){{
  var tries = 0;
  function loadFallback(){{
    if (window.__claudeWidthSliderLoaded) return;
    var fb = document.createElement("script");
    fb.src = "./appsrc/claude-width-slider.js";
    document.body.appendChild(fb);
  }}
  function boot(){{
    if (window.__claudeWidthSliderLoaded) return;
    var folder = (window._options && window._options.currentThemeFolder) || "";
    if (!folder) {{
      var link = document.getElementById("theme_css");
      var href = (link && link.getAttribute("href")) || "";
      if (href && href.indexOf("file://") === 0) {{
        folder = decodeURIComponent(href.replace(/^file:\\/\\//, "").replace(/\\/[^\\/]+$/, ""));
      }}
    }}
    if (!folder) {{
      if (++tries < 25) return setTimeout(boot, 120);
      return loadFallback();
    }}
    var encoded = folder.split("/").map(encodeURIComponent).join("/");
    var s = document.createElement("script");
    s.src = "file://" + encoded + "/claude-slider/claude-width-slider.js";
    s.onerror = loadFallback;
    document.body.appendChild(s);
  }}
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
}})();
</script>
{m_end}
"""

if "</body>" in html:
    html = html.replace("</body>", snippet + "\n</body>", 1)
else:
    html = html + snippet

with open(path, "w", encoding="utf-8") as f:
    f.write(html)
PY

    echo "🔏 正在为 Typora.app 执行本地重签名并校验完整性..."
    if ! codesign --force --deep --sign - --entitlements "$tmp_ent" "$APP_PATH" >/dev/null 2>&1 || \
       ! codesign --verify --deep --strict "$APP_PATH" >/dev/null 2>&1; then
        rm -f "$tmp_ent"
        echo "⚠️ 重签名校验未通过，正在自动从原版备份无损回滚..."
        if [ -d "$ORIG_APP_BACKUP" ]; then
            rm -rf "$APP_PATH"
            cp -cR "$ORIG_APP_BACKUP" "$APP_PATH" 2>/dev/null || cp -a "$ORIG_APP_BACKUP" "$APP_PATH"
        fi
        exit 1
    fi
    rm -f "$tmp_ent"
    xattr -dr com.apple.quarantine "$APP_PATH" 2>/dev/null || true

    echo "✅ 悬浮宽度调节条安装成功！"
    echo "   • 打开 Typora 后，将鼠标移至窗口右下角 [↔] 胶囊即可实时拖动调宽（45% ~ 98%）"
    echo "   • 支持滚轮微调、点击 ↺（或双击数值）恢复默认宽度"
    echo "   • 快捷键 Option + Shift + W 可随时隐藏/显示右下角胶囊"
}

uninstall_slider() {
    ensure_typora_closed
    check_write_permission

    if [ -d "$ORIG_APP_BACKUP" ]; then
        local cur_ver bak_ver
        cur_ver="$(get_app_version "$APP_PATH")"
        bak_ver="$(get_app_version "$ORIG_APP_BACKUP")"
        if [ "$cur_ver" = "$bak_ver" ]; then
            echo "♻️ 正在从官方原版克隆备份无损还原 Typora.app (恢复原厂 Apple Developer ID 签名)..."
            rm -rf "$APP_PATH"
            cp -cR "$ORIG_APP_BACKUP" "$APP_PATH" 2>/dev/null || cp -a "$ORIG_APP_BACKUP" "$APP_PATH"
            echo "✅ 已 100% 还原为官方原版 Typora.app（原厂签名已恢复）！"
            return 0
        fi
    fi

    # 若版本已变更，仅移除 HTML 中的注入代码并清理副本文件
    python3 - "$INDEX_HTML" "$MARKER_START" "$MARKER_END" <<'PY'
import sys, re
path, m_start, m_end = sys.argv[1], sys.argv[2], sys.argv[3]
with open(path, "r", encoding="utf-8") as f:
    html = f.read()
pattern = re.compile(r"\n?" + re.escape(m_start) + r".*?" + re.escape(m_end) + r"\n?", re.S)
html = pattern.sub("", html)
with open(path, "w", encoding="utf-8") as f:
    f.write(html)
PY
    rm -f "$FALLBACK_JS"
    codesign --force --deep --sign - "$APP_PATH" >/dev/null 2>&1 || true
    echo "✅ 已移除悬浮宽度调节条注入代码。"
}

show_status() {
    echo "=== Claude 悬浮宽度调节条状态 ==="
    if [ -f "$INDEX_HTML" ] && grep -q "$MARKER_START" "$INDEX_HTML"; then
        echo "• 注入状态：已安装 ✅"
    else
        echo "• 注入状态：未安装（待在终端执行 install）"
    fi
    if [ -d "$ORIG_APP_BACKUP" ]; then
        echo "• 原版备份：已就绪 ($ORIG_APP_BACKUP, build $(get_app_version "$ORIG_APP_BACKUP"))"
    else
        echo "• 原版备份：尚未生成（首次执行 install 时自动创建）"
    fi
    echo "• 签名信息：$(codesign -dv "$APP_PATH" 2>&1 | grep -E 'Authority=|Signature=|TeamIdentifier=' | tr '\n' ' ')"
}

case "$ACTION" in
    install)
        install_slider
        ;;
    uninstall|restore)
        uninstall_slider
        ;;
    status)
        show_status
        ;;
    *)
        echo "用法: bash \"$0\" [install | uninstall | status]"
        exit 1
        ;;
esac
