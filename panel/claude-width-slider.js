/*!
 * Claude Editorial Suite for Typora
 * Unofficial, not affiliated with Anthropic — Two-Tier Progressive Controller & Enhancements
 *
 * Tier 1 (Click pill to open — Basic Controls):
 *   - Light / Dark native Typora theme switcher (Claude <-> Claude Dark)
 *   - Segmented layout presets (专注 / 均衡 / 宽屏)
 *   - Page Width slider (45% ~ 98%) & Font Size slider (12px ~ 26px)
 *   - Page Brightness slider (70% ~ 100%, light themes only; a click-through dimming layer, theme files untouched)
 *   - Quick Top / Bottom jump + "更多功能 ▾" progressive drawer toggle
 *
 * Tier 2 (Click "更多功能" to expand — Advanced Controls):
 *   - 5 Font Pairing Presets (原味 / 混排 / 现代 / 学术 / 书楷) + 4×4 Latin × CJK matrix
 *   - 3-stage Line Height breathing control (紧凑 1.55 / 舒适 1.75 / 疏朗 1.95)
 *   - Feature Toggles:
 *       1. Code Block Copy & Fold floating capsule (zero #write DOM mutation)
 *       2. Math Block one-click "复制 TeX" floating capsule
 *       3. Image HD Lightbox viewer (Double-click or Option+Click, wheel zoom & drag pan)
 *       4. Pure-CSS Heading Auto-Numbering (1. / 1.1 / 1.1.1 in editor & outline)
 *       5. 2px GPU-composited Top Reading Progress Line
 */
(function () {
    "use strict";

    // Clean up previous instances & listeners on hot reload
    if (typeof window.__claudeSuiteCleanup === "function") {
        try { window.__claudeSuiteCleanup(); } catch (e) {}
    }
    [
        "claude-width-ctrl",
        "claude-block-bar",
        "claude-reading-progress",
        "claude-lightbox",
        "claude-dimmer",
        "claude-width-slider-style",
        "claude-width-override",
        "claude-font-override",
        "claude-fold-override",
        "claude-numbering-override"
    ].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.remove();
    });

    window.__claudeWidthSliderLoaded = true;

    // localStorage keys
    var WIDTH_KEY = "claude_typora_page_width_pct";
    var FONT_KEY = "claude_typora_font_size_px";
    var BRIGHT_KEY = "claude_typora_brightness_pct";
    var LH_KEY = "claude_typora_line_height";
    var EN_FONT_KEY = "claude_typora_en_font_id";
    var ZH_FONT_KEY = "claude_typora_zh_font_id";
    var HIDDEN_KEY = "claude_typora_width_ctrl_hidden";
    var FEAT_CODE_KEY = "claude_typora_feat_code";
    var FEAT_MATH_KEY = "claude_typora_feat_math";
    var FEAT_LIGHTBOX_KEY = "claude_typora_feat_lightbox";
    var FEAT_PROGRESS_KEY = "claude_typora_feat_progress";
    var FEAT_NUM_KEY = "claude_typora_feat_numbering";
    var USER_DEFAULT_KEY = "claude_typora_user_default_preset_v1";
    var AUTO_APPLY_DEF_KEY = "claude_typora_auto_apply_default";
    var CLASSIC_MIGRATION_KEY = "claude_typora_classic_752_default_v1";
    var BRAND_NATIVE_FONT_MIGRATION_KEY = "claude_typora_brand_native_font_v1";

    var CLASSIC_WIDTH_PX = 752;
    var MIN_WIDTH = 45;
    var MAX_WIDTH = 98;
    var DEFAULT_WIDTH = 56;

    var MIN_FONT = 12;
    var MAX_FONT = 26;
    var DEFAULT_FONT = 16;

    // 再低的话，浅色主题里次要文字的对比度会掉到 4.5:1 以下
    var FADE_MS = 500; // 换主题时整页淡化的时长
    var MIN_BRIGHT = 70;
    var MAX_BRIGHT = 100;

    var LAYOUT_PRESETS = [
        { id: "default", label: "原版", width: null, font: null, desc: "Claude 原版经典栏宽 (752px · 16px)" },
        { id: "balanced", label: "均衡", width: 80, font: 16, desc: "适中舒展阅读比例 (80% · 16px)" },
        { id: "wide", label: "宽屏", width: 92, font: 17, desc: "全屏宽幅铺开 (92% · 17px)" }
    ];

    var LINE_HEIGHTS = [
        { id: "compact", label: "紧凑", val: null, display: "1.55", desc: "默认标准行距" },
        { id: "cozy", label: "舒适", val: "1.75", display: "1.75", desc: "宽屏推荐舒适行距 (1.75)" },
        { id: "airy", label: "疏朗", val: "1.95", display: "1.95", desc: "长文沉浸疏朗行距 (1.95)" }
    ];

    var EN_FONTS = [
        {
            id: "claude-serif",
            label: "Claude衬",
            fullName: "Anthropic Serif",
            stack: '"Anthropic Serif Web Text", Georgia, "Times New Roman"',
            previewFont: '"Anthropic Serif Web Text", Georgia, serif'
        },
        {
            id: "inter-sf",
            label: "Inter/SF",
            fullName: "Inter / SF Pro",
            stack: '"Inter", -apple-system, BlinkMacSystemFont, "SF Pro Text"',
            previewFont: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif'
        },
        {
            id: "google-sans",
            label: "Google黑",
            fullName: "Google Sans Flex",
            stack: '"Google Sans Flex", "Anthropic Sans Web Text", -apple-system',
            previewFont: '"Google Sans Flex", "Anthropic Sans Web Text", sans-serif'
        },
        {
            id: "latex",
            label: "LaTeX",
            fullName: "Latin Modern Roman",
            stack: '"Latin Modern Roman", "LMRoman10-Regular", "Times New Roman"',
            previewFont: '"Latin Modern Roman", "Times New Roman", serif'
        }
    ];

    var ZH_FONTS = [
        {
            id: "noto-serif",
            label: "思源宋",
            stack: '"Noto Serif SC", "Songti SC", serif',
            previewFont: '"Noto Serif SC", "Songti SC", serif'
        },
        {
            id: "pingfang",
            label: "苹方",
            stack: '"PingFang SC", sans-serif',
            previewFont: '"PingFang SC", sans-serif'
        },
        {
            id: "noto-sans",
            label: "思源黑",
            stack: '"Noto Sans SC", "Source Han Sans SC", sans-serif',
            previewFont: '"Noto Sans SC", sans-serif'
        },
        {
            id: "kaiti",
            label: "书卷楷",
            stack: '"FZDocKai", "Kaiti SC", "STKaiti", serif',
            previewFont: '"FZDocKai", "Kaiti SC", "STKaiti", serif'
        }
    ];

    var FONT_PRESETS = [
        { id: "theme-native", label: "原生", title: "跟随主题原生字体", en: "native", zh: "native", desc: "自动匹配当前主题官方原生字体 (Claude 衬线 / Gemini Google Sans / Codex、Kimi、Apple SF Pro)" },
        { id: "claude-classic", label: "书卷", title: "Claude 书卷衬线", en: "claude-serif", zh: "noto-serif", desc: "经典人文书卷风：Anthropic 衬线 + 思源宋体" },
        { id: "hybrid-geek", label: "混排", title: "西衬中黑混排", en: "claude-serif", zh: "pingfang", desc: "黄金屏显混排：Anthropic 衬线 + 苹方 SC" },
        { id: "modern-clean", label: "现代", title: "现代几何无衬", en: "google-sans", zh: "pingfang", desc: "利落现代无衬线：Google Sans + 苹方 SC" },
        { id: "academic-latex", label: "学术", title: "LaTeX 学术期刊", en: "latex", zh: "noto-serif", desc: "论文与公式绝配：Latin Modern Roman + 思源宋体" }
    ];

    var FACTORY_DEFAULT = {
        widthPct: null,
        fontPx: null,
        brightPct: null,
        lineHeightId: "compact",
        enFontId: "native",
        zhFontId: "native",
        feat: {
            code: true,
            math: true,
            lightbox: true,
            progress: false,
            numbering: false
        }
    };

    function getClassicWidthPct(basePx) {
        var targetPx = basePx || CLASSIC_WIDTH_PX;
        try {
            var container = document.querySelector("content") || document.documentElement;
            var cw = container && container.clientWidth;
            if (cw && cw > 320) {
                var pct = Math.round((targetPx / cw) * 100);
                return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, pct));
            }
        } catch (e) {}
        return DEFAULT_WIDTH;
    }

    function normWidth(v) {
        if (v === null || v === undefined || v === "" || v === "auto") return null;
        var n = Number(v);
        if (isNaN(n)) return null;
        return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(n)));
    }

    function normFont(v) {
        if (v === null || v === undefined || v === "" || v === "default") return null;
        var n = Number(v);
        if (isNaN(n)) return null;
        var r = Math.max(MIN_FONT, Math.min(MAX_FONT, Math.round(n * 2) / 2));
        return r === DEFAULT_FONT ? null : r;
    }

    // null 表示不调暗（100%）
    function normBright(v) {
        if (v === null || v === undefined || v === "" || v === "auto") return null;
        var n = Number(v);
        if (isNaN(n)) return null;
        var r = Math.max(MIN_BRIGHT, Math.min(MAX_BRIGHT, Math.round(n)));
        return r === MAX_BRIGHT ? null : r;
    }

    function normEnFontId(id) {
        if (!id || id === "native") return "native";
        if (id === "claude-sans") return "google-sans";
        if (id === "modern-sans") return "inter-sf";
        var f = EN_FONTS.find(function (x) { return x.id === id; });
        return f ? f.id : "native";
    }

    function normZhFontId(id) {
        if (!id || id === "native") return "native";
        var f = ZH_FONTS.find(function (x) { return x.id === id; });
        return f ? f.id : "native";
    }

    function sanitizePresetObj(raw) {
        if (!raw || typeof raw !== "object") return null;
        var lh = LINE_HEIGHTS.find(function (x) { return x.id === raw.lineHeightId; });
        var enId = normEnFontId(raw.enFontId);
        var zhId = normZhFontId(raw.zhFontId);
        if (enId === "native" || zhId === "native") {
            enId = "native";
            zhId = "native";
        }
        var rf = (raw.feat && typeof raw.feat === "object") ? raw.feat : {};
        return {
            widthPct: normWidth(raw.widthPct),
            fontPx: normFont(raw.fontPx),
            brightPct: normBright(raw.brightPct),
            lineHeightId: lh ? lh.id : FACTORY_DEFAULT.lineHeightId,
            enFontId: enId,
            zhFontId: zhId,
            feat: {
                code: rf.code !== undefined ? !!rf.code : FACTORY_DEFAULT.feat.code,
                math: rf.math !== undefined ? !!rf.math : FACTORY_DEFAULT.feat.math,
                lightbox: rf.lightbox !== undefined ? !!rf.lightbox : FACTORY_DEFAULT.feat.lightbox,
                progress: rf.progress !== undefined ? !!rf.progress : FACTORY_DEFAULT.feat.progress,
                numbering: rf.numbering !== undefined ? !!rf.numbering : FACTORY_DEFAULT.feat.numbering
            }
        };
    }

    function clonePreset(p) {
        return {
            widthPct: normWidth(p.widthPct),
            fontPx: normFont(p.fontPx),
            brightPct: normBright(p.brightPct),
            lineHeightId: p.lineHeightId,
            enFontId: p.enFontId,
            zhFontId: p.zhFontId,
            feat: {
                code: !!p.feat.code,
                math: !!p.feat.math,
                lightbox: !!p.feat.lightbox,
                progress: !!p.feat.progress,
                numbering: !!p.feat.numbering
            }
        };
    }

    var THEME_FAMILIES = [
        {
            id: "claude",
            label: "Claude",
            lightSlug: "claude",
            darkSlug: "claude-dark",
            lightName: "Claude",
            darkName: "Claude Dark",
            accent: "#D97757",
            nativeWidthPx: 752,
            nativeEnChip: "claude-serif",
            nativeZhChip: "noto-serif",
            nativeFontTitle: "Claude 原味书卷",
            nativeFontDetail: "Anthropic Serif + 思源宋体",
            desc: "Anthropic 偏黄暖米书卷毛玻璃 / 暖炭黑毛玻璃"
        },
        {
            id: "codex",
            label: "Codex",
            lightSlug: "codex",
            darkSlug: "codex-dark",
            lightName: "Codex",
            darkName: "Codex Dark",
            accent: "#4176E6",
            nativeWidthPx: 780,
            nativeEnChip: "inter-sf",
            nativeZhChip: "pingfang",
            nativeFontTitle: "Codex 原生 (SF Pro + 苹方)",
            nativeFontDetail: "SF Pro + 苹方 SC + SF Mono",
            desc: "OpenAI Codex 双层工程台 / 终端深灰"
        },
        {
            id: "gemini",
            label: "Gemini",
            lightSlug: "gemini",
            darkSlug: "gemini-dark",
            lightName: "Gemini",
            darkName: "Gemini Dark",
            accent: "#4285F4",
            nativeWidthPx: 790,
            nativeEnChip: "google-sans",
            nativeZhChip: "pingfang",
            nativeFontTitle: "Gemini 原生 (Google Sans)",
            nativeFontDetail: "Google Sans Flex + 苹方 SC + Google Sans Code",
            desc: "Google Material 3 银蓝外框 / 24px 圆角白画布"
        },
        {
            id: "kimi",
            label: "Kimi",
            lightSlug: "kimi",
            darkSlug: "kimi-dark",
            lightName: "Kimi",
            darkName: "Kimi Dark",
            accent: "#007CFF",
            nativeWidthPx: 780,
            nativeEnChip: "inter-sf",
            nativeZhChip: "pingfang",
            nativeFontTitle: "Kimi 原生 (SF Pro + 苹方)",
            nativeFontDetail: "SF Pro + 苹方 SC + Geist Mono",
            desc: "月之暗面 清爽灰蓝桌面 / Kimi 蓝"
        },
        {
            id: "apple",
            label: "Apple",
            lightSlug: "apple",
            darkSlug: "apple-dark",
            lightName: "Apple",
            darkName: "Apple Dark",
            accent: "#0071E3",
            nativeWidthPx: 790,
            nativeEnChip: "inter-sf",
            nativeZhChip: "pingfang",
            nativeFontTitle: "Apple 原生 (SF Pro + 苹方)",
            nativeFontDetail: "SF Pro Display/Text + 苹方 SC + SF Mono",
            desc: "macOS Cupertino 光学毛玻璃 / SF 原生字体"
        }
    ];

    function getBrandMeta(brandId) {
        return THEME_FAMILIES.find(function (b) { return b.id === brandId; }) || THEME_FAMILIES[0];
    }

    function claudeSunburstSVG(cls) {
        return [
            '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" aria-hidden="true">',
            '  <g stroke="currentColor" stroke-linecap="round">',
            '    <line x1="12" y1="12" x2="13.9" y2="2.6" stroke-width="2.15"/>',
            '    <line x1="12" y1="12" x2="18.8" y2="4.9" stroke-width="2.05"/>',
            '    <line x1="12" y1="12" x2="21.3" y2="9.6" stroke-width="2.15"/>',
            '    <line x1="12" y1="12" x2="20.9" y2="14.7" stroke-width="2.0"/>',
            '    <line x1="12" y1="12" x2="18.1" y2="19.3" stroke-width="2.15"/>',
            '    <line x1="12" y1="12" x2="13.4" y2="21.4" stroke-width="2.05"/>',
            '    <line x1="12" y1="12" x2="8.3" y2="20.7" stroke-width="2.15"/>',
            '    <line x1="12" y1="12" x2="4.4" y2="17.3" stroke-width="2.05"/>',
            '    <line x1="12" y1="12" x2="2.7" y2="12.6" stroke-width="2.15"/>',
            '    <line x1="12" y1="12" x2="3.8" y2="7.5" stroke-width="2.0"/>',
            '    <line x1="12" y1="12" x2="7.6" y2="3.6" stroke-width="2.15"/>',
            '    <line x1="12" y1="12" x2="10.2" y2="2.9" stroke-width="1.85"/>',
            '  </g>',
            '  <circle cx="12" cy="12" r="2.45" fill="currentColor"/>',
            '</svg>'
        ].join("");
    }

    // ChatGPT 的标志，路径取自 chatgpt.com 的图标文件
    function codexEmblemSVG(cls) {
        return [
            '<svg class="' + (cls || "") + '" viewBox="8 8 164 164" fill="currentColor" aria-hidden="true">',
            '  <path d="M101.228 164.247C96.2776 164.247 91.5751 163.307 87.1201 161.426C82.6651 159.545 78.7051 156.921 75.2401 153.555C71.4781 154.842 67.5676 155.486 63.5086 155.486C56.8756 155.486 50.7376 153.852 45.0946 150.585C39.4516 147.318 34.8976 142.863 31.4326 137.22C28.0666 131.577 26.3836 125.291 26.3836 118.361C26.3836 115.49 26.7796 112.371 27.5716 109.005C23.6116 105.342 20.5426 101.135 18.3646 96.3828C16.1866 91.5318 15.0976 86.4828 15.0976 81.2358C15.0976 75.8898 16.2361 70.7418 18.5131 65.7918C20.7901 60.8418 23.9581 56.5848 28.0171 53.0208C32.1751 49.3578 36.9766 46.8333 42.4216 45.4473C43.5106 39.8043 45.7876 34.7553 49.2526 30.3003C52.8166 25.7463 57.1726 22.1823 62.3206 19.6083C67.4686 17.0343 72.9631 15.7473 78.8041 15.7473C83.7541 15.7473 88.4566 16.6878 92.9116 18.5688C97.3666 20.4498 101.327 23.0733 104.792 26.4393C108.554 25.1523 112.464 24.5088 116.523 24.5088C123.156 24.5088 129.294 26.1423 134.937 29.4093C140.58 32.6763 145.085 37.1313 148.451 42.7743C151.916 48.4173 153.648 54.7038 153.648 61.6338C153.648 64.5048 153.252 67.6233 152.46 70.9893C156.42 74.6523 159.489 78.9093 161.667 83.7603C163.845 88.5123 164.934 93.5118 164.934 98.7588C164.934 104.105 163.796 109.253 161.519 114.203C159.242 119.153 156.024 123.459 151.866 127.122C147.807 130.686 143.055 133.161 137.61 134.547C136.521 140.19 134.195 145.239 130.631 149.694C127.166 154.248 122.859 157.812 117.711 160.386C112.563 162.96 107.069 164.247 101.228 164.247ZM64.5481 145.685C69.4981 145.685 73.8046 144.645 77.4676 142.566L105.386 126.528C106.376 125.835 106.871 124.895 106.871 123.707V110.936L70.9336 131.577C68.7556 132.864 66.5776 132.864 64.3996 131.577L36.3331 115.391C36.3331 115.688 36.2836 116.034 36.1846 116.43C36.1846 116.826 36.1846 117.42 36.1846 118.212C36.1846 123.261 37.3726 127.914 39.7486 132.171C42.2236 136.329 45.6391 139.596 49.9951 141.972C54.3511 144.447 59.2021 145.685 64.5481 145.685ZM66.0331 121.479C66.6271 121.776 67.1716 121.925 67.6666 121.925C68.1616 121.925 68.6566 121.776 69.1516 121.479L80.2891 115.094L44.5006 94.3038C42.3226 93.0168 41.2336 91.0863 41.2336 88.5123V56.2878C36.2836 58.4658 32.3236 61.8318 29.3536 66.3858C26.3836 70.8408 24.8986 75.7908 24.8986 81.2358C24.8986 86.0868 26.1361 90.7398 28.6111 95.1948C31.0861 99.6498 34.3036 103.016 38.2636 105.293L66.0331 121.479ZM101.228 154.446C106.475 154.446 111.227 153.258 115.484 150.882C119.741 148.506 123.107 145.239 125.582 141.081C128.057 136.923 129.294 132.27 129.294 127.122V95.0463C129.294 93.8583 128.799 92.9673 127.809 92.3733L116.523 85.8393V127.271C116.523 129.845 115.434 131.775 113.256 133.062L85.1896 149.249C90.0406 152.714 95.3866 154.446 101.228 154.446ZM106.871 100.095V79.8993L90.09 70.3953L73.1611 79.8993V100.095L90.09 109.599L106.871 100.095ZM63.5086 52.7238C63.5086 50.1498 64.5976 48.2193 66.7756 46.9323L94.8421 30.7458C89.9911 27.2808 84.6451 25.5483 78.8041 25.5483C73.5571 25.5483 68.8051 26.7363 64.5481 29.1123C60.2911 31.4883 56.9251 34.7553 54.4501 38.9133C52.0741 43.0713 50.8861 47.7243 50.8861 52.8723V84.7998C50.8861 85.9878 51.3811 86.9283 52.3711 87.6213L63.5086 94.1553V52.7238ZM138.947 123.707C143.897 121.529 147.807 118.163 150.678 113.609C153.648 109.055 155.133 104.105 155.133 98.7588C155.133 93.9078 153.896 89.2548 151.421 84.7998C148.946 80.3448 145.728 76.9788 141.768 74.7018L113.999 58.6638C113.405 58.2678 112.86 58.1193 112.365 58.2183C111.87 58.2183 111.375 58.3668 110.88 58.6638L99.7426 64.9008L135.68 85.8393C136.769 86.4333 137.561 87.2253 138.056 88.2153C138.65 89.1063 138.947 90.1953 138.947 91.4823V123.707ZM109.098 48.2688C111.276 46.8828 113.454 46.8828 115.632 48.2688L143.847 64.7523C143.847 64.0593 143.847 63.1683 143.847 62.0793C143.847 57.3273 142.659 52.8228 140.283 48.5658C138.006 44.2098 134.69 40.7448 130.334 38.1708C126.077 35.5968 121.127 34.3098 115.484 34.3098C110.534 34.3098 106.227 35.3493 102.564 37.4283L74.6461 53.4663C73.6561 54.1593 73.1611 55.0998 73.1611 56.2878V69.0588L109.098 48.2688Z"/>',
            '</svg>'
        ].join("");
    }

    function geminiEmblemSVG(cls) {
        return [
            '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" aria-hidden="true">',
            '  <path d="M12 2.2C12.85 7.45 16.55 11.15 21.8 12C16.55 12.85 12.85 16.55 12 21.8C11.15 16.55 7.45 12.85 2.2 12C7.45 11.15 11.15 7.45 12 2.2Z" fill="currentColor"/>',
            '</svg>'
        ].join("");
    }

    function kimiEmblemSVG(cls) {
        return [
            '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" aria-hidden="true">',
            '  <path d="M18.6 14.9A7.8 7.8 0 0 1 9.1 5.4a7.8 7.8 0 1 0 9.5 9.5Z" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>',
            '  <path d="M17.5 4.2l.65 1.85L20 6.7l-1.85.65-.65 1.85-.65-1.85L15 6.7l1.85-.65.65-1.85Z" fill="currentColor"/>',
            '</svg>'
        ].join("");
    }

    function appleEmblemSVG(cls) {
        return [
            '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">',
            '  <path d="M16.36 12.68c-.02-2.25 1.84-3.34 1.92-3.39-1.05-1.53-2.68-1.74-3.26-1.76-1.37-.14-2.7.82-3.4.82-.71 0-1.78-.8-2.94-.78-1.5.02-2.89.88-3.66 2.22-1.58 2.74-.4 6.79 1.12 9.01.75 1.09 1.64 2.31 2.82 2.26 1.14-.05 1.57-.73 2.94-.73 1.37 0 1.76.73 2.95.7 1.23-.02 2-1.1 2.74-2.2.87-1.27 1.22-2.51 1.24-2.58-.03-.01-2.44-.94-2.47-3.57zM14.12 5.95c.62-.76 1.04-1.81.92-2.86-.9.04-2 .6-2.64 1.35-.57.66-1.07 1.73-.93 2.75 1 .08 2.03-.49 2.65-1.24z"/>',
            '</svg>'
        ].join("");
    }

    function brandEmblemSVG(familyId, cls) {
        if (familyId === "codex") return codexEmblemSVG(cls);
        if (familyId === "gemini") return geminiEmblemSVG(cls);
        if (familyId === "kimi") return kimiEmblemSVG(cls);
        if (familyId === "apple") return appleEmblemSVG(cls);
        return claudeSunburstSVG(cls);
    }

    // 品牌标签里的小标志：12px 下 Gemini 用渐变色、Kimi 改成实心月牙，其余和浮窗按钮上的一样
    function brandMarkSVG(familyId) {
        if (familyId === "gemini") {
            return [
                '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">',
                '  <defs><linearGradient id="cws-gemini-mark" x1="3" y1="5" x2="21" y2="19" gradientUnits="userSpaceOnUse">',
                '    <stop offset="0.15" stop-color="#4285F4"/><stop offset="0.55" stop-color="#9B72CB"/><stop offset="0.9" stop-color="#D96570"/>',
                '  </linearGradient></defs>',
                '  <path d="M12 1C13 7.2 16.8 11 23 12C16.8 13 13 16.8 12 23C11 16.8 7.2 13 1 12C7.2 11 11 7.2 12 1Z" fill="url(#cws-gemini-mark)"/>',
                '</svg>'
            ].join("");
        }
        if (familyId === "kimi") {
            return [
                '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">',
                '  <path d="M20.4 15.6A9.2 9.2 0 0 1 8.4 3.6a9.2 9.2 0 1 0 12 12Z"/>',
                '  <path d="M17.6 2.4l1 2.9 2.9 1-2.9 1-1 2.9-1-2.9-2.9-1 2.9-1 1-2.9Z"/>',
                '</svg>'
            ].join("");
        }
        return brandEmblemSVG(familyId);
    }

    function sunSVG() {
        return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><circle cx="8" cy="8" r="2.8"/><path d="M8 1.8v1.5M8 12.7v1.5M1.8 8h1.5M12.7 8h1.5M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1"/></svg>';
    }

    function moonSVG() {
        return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M13.2 9.8A5.4 5.4 0 0 1 6.2 2.8a5.4 5.4 0 1 0 7 7Z"/></svg>';
    }

    function detectThemeFamily() {
        var link = document.getElementById("theme_css");
        var rawHref = (link && link.getAttribute("href")) || "";
        var href = "";
        try { href = decodeURIComponent(rawHref).toLowerCase(); } catch (e) { href = rawHref.toLowerCase(); }
        if (href) {
            var mh = href.match(/\/(claude|codex|gemini|kimi|apple)(?:[-_\s]+dark)?\.css(?:[?#]|$)/);
            return mh ? mh[1] : null;
        }
        var cur = (
            (window.File && window.File.option && window.File.option.curTheme) ||
            (window._options && (window._options.curTheme || window._options.theme)) ||
            ""
        ).toLowerCase().trim();
        if (cur) {
            var mc = cur.match(/^(claude|codex|gemini|kimi|apple)(?:[-_\s]+dark)?(?:\.css)?$/);
            return mc ? mc[1] : null;
        }
        return "claude";
    }

    function detectIsClaudeTheme() {
        return !!detectThemeFamily();
    }

    function detectIsDarkTheme() {
        var link = document.getElementById("theme_css");
        var rawHref = (link && link.getAttribute("href")) || "";
        var href = "";
        try { href = decodeURIComponent(rawHref).toLowerCase(); } catch (e) { href = rawHref.toLowerCase(); }
        var cur = (
            (window.File && window.File.option && window.File.option.curTheme) ||
            (window._options && (window._options.curTheme || window._options.theme)) ||
            ""
        ).toLowerCase().trim();
        if (/(?:claude|codex|gemini|kimi|apple)[-_\s]+dark|dark|night/.test(href)) return true;
        if (/\/(?:claude|codex|gemini|kimi|apple)\.css(?:[?#]|$)/.test(href)) return false;
        if (/(?:claude|codex|gemini|kimi|apple)[-_\s]+dark|dark|night/.test(cur)) return true;
        if (/^(?:claude|codex|gemini|kimi|apple)(?:\.css)?$/.test(cur)) return false;
        try {
            var bg = window.getComputedStyle(document.body).backgroundColor || "";
            var m = bg.match(/[\d.]+/g);
            if (m && m.length >= 3) {
                var lum = (299 * Number(m[0]) + 587 * Number(m[1]) + 114 * Number(m[2])) / 255000;
                if (Number(m[0]) + Number(m[1]) + Number(m[2]) > 0) return lum < 0.5;
            }
        } catch (e) {}
        return false;
    }

    function copyPlainText(text) {
        if (text === null || text === undefined) return false;
        try {
            if (window.File && File.editor && File.editor.UserOp && typeof File.editor.UserOp.setClipboard === "function") {
                File.editor.UserOp.setClipboard(null, null, String(text), true);
                return true;
            }
        } catch (e) {}
        try {
            if (window.bridge && typeof window.bridge.callHandler === "function") {
                window.bridge.callHandler("clipboard.write", { data: { "text/plain": String(text) }, shouldClear: true });
                return true;
            }
        } catch (e) {}
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(String(text));
                return true;
            }
        } catch (e) {}
        var ta = document.createElement("textarea");
        ta.value = String(text);
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        return true;
    }

    function readBlockSourceText(blockEl) {
        if (!blockEl) return "";
        // 1. Live CodeMirror instance if mounted & non-empty
        var cmWrap = blockEl.querySelector(".CodeMirror");
        if (cmWrap && cmWrap.CodeMirror && typeof cmWrap.CodeMirror.getValue === "function") {
            var val = cmWrap.CodeMirror.getValue();
            if (val !== undefined && val !== null) return val;
        }
        // 2. Typora internal AST NodeMap via cid (works even for unedited MathJax blocks & virtualized fences)
        var cid = blockEl.getAttribute("cid");
        if (cid && window.File && File.editor && typeof File.editor.getNode === "function") {
            var node = File.editor.getNode(cid);
            if (node && typeof node.get === "function") {
                var raw = node.get("text");
                if (typeof raw === "string") return raw;
            }
        }
        return blockEl.innerText || "";
    }

    function getBoolStorage(key, defaultVal) {
        try {
            var v = localStorage.getItem(key);
            if (v === "1") return true;
            if (v === "0") return false;
        } catch (e) {}
        return defaultVal;
    }

    function init() {
        if (!document.body || document.body.classList.contains("typora-export")) return;

        var cleanups = [];
        function on(target, evt, fn, opts) {
            if (!target) return;
            target.addEventListener(evt, fn, opts);
            cleanups.push(function () { target.removeEventListener(evt, fn, opts); });
        }

        // 1. Base Stylesheet (inserted before #theme_css)
        var baseStyle = document.createElement("style");
        baseStyle.id = "claude-width-slider-style";
        baseStyle.textContent = [
            "#claude-width-ctrl, #claude-block-bar, #claude-lightbox {",
            "  --cws-serif: 'Anthropic Serif Web Text', Georgia, 'Times New Roman', 'Noto Serif SC', serif;",
            "  --cws-sans: 'Anthropic Sans Web Text', 'Noto Sans SC', -apple-system, BlinkMacSystemFont, sans-serif;",
            "  --cws-mono: 'Anthropic Mono Variable', ui-monospace, 'SF Mono', Menlo, monospace;",
            "  --cws-surface: #F5F1E6;",
            "  --cws-surface-alpha: rgba(245, 241, 230, 0.96);",
            "  --cws-well: #EBE5D6;",
            "  --cws-well-deep: rgba(31, 30, 29, 0.045);",
            "  --cws-well-border: rgba(31, 30, 29, 0.06);",
            "  --cws-pill-active: #FCFBF7;",
            "  --cws-fg: #141413;",
            "  --cws-muted: #53514C;",
            "  --cws-subtle: #87857E;",
            "  --cws-border: rgba(31, 30, 29, 0.13);",
            "  --cws-border-strong: rgba(31, 30, 29, 0.24);",
            "  --cws-clay: #D97757;",
            "  --cws-clay-soft: rgba(217, 119, 87, 0.13);",
            "  --cws-clay-border: rgba(217, 119, 87, 0.36);",
            "  --cws-track: rgba(31, 30, 29, 0.13);",
            "  --cws-thumb-bg: #F5F1E6;",
            "  --cws-shadow-pill: 0 10px 28px -14px rgba(31, 30, 29, 0.28), 0 3px 8px -3px rgba(31, 30, 29, 0.12), 0 0 0 0.5px rgba(31, 30, 29, 0.16);",
            "  --cws-shadow-card: 0 24px 64px -24px rgba(31, 30, 29, 0.34), 0 10px 24px -12px rgba(31, 30, 29, 0.18), 0 0 0 0.5px rgba(31, 30, 29, 0.16);",
            "  --cws-shadow-seg: 0 1px 3px rgba(31, 30, 29, 0.09), 0 0 0 0.5px rgba(31, 30, 29, 0.08);",
            "}",
            "#claude-width-ctrl[data-mode='dark'], #claude-block-bar[data-mode='dark'], #claude-lightbox[data-mode='dark'] {",
            "  --cws-surface: #262624;",
            "  --cws-surface-alpha: rgba(38, 38, 36, 0.96);",
            "  --cws-well: #1D1D1B;",
            "  --cws-well-deep: rgba(255, 255, 255, 0.04);",
            "  --cws-well-border: rgba(222, 220, 209, 0.07);",
            "  --cws-pill-active: #30302E;",
            "  --cws-fg: #FAF9F5;",
            "  --cws-muted: #C2C0B6;",
            "  --cws-subtle: #85837C;",
            "  --cws-border: rgba(222, 220, 209, 0.14);",
            "  --cws-border-strong: rgba(222, 220, 209, 0.26);",
            "  --cws-clay: #D97757;",
            "  --cws-clay-soft: rgba(217, 119, 87, 0.18);",
            "  --cws-clay-border: rgba(217, 119, 87, 0.44);",
            "  --cws-track: rgba(222, 220, 209, 0.15);",
            "  --cws-thumb-bg: #262624;",
            "  --cws-shadow-pill: 0 16px 40px -18px rgba(0, 0, 0, 0.65), 0 6px 14px -6px rgba(0, 0, 0, 0.45), 0 0 0 0.5px rgba(222, 220, 209, 0.18);",
            "  --cws-shadow-card: 0 26px 68px -22px rgba(0, 0, 0, 0.74), 0 12px 28px -12px rgba(0, 0, 0, 0.54), 0 0 0 0.5px rgba(222, 220, 209, 0.20);",
            "  --cws-shadow-seg: 0 1px 4px rgba(0, 0, 0, 0.38), 0 0 0 0.5px rgba(222, 220, 209, 0.12);",
            "}",

            /* ---- Main Controller Wrapper ---- */
            "#claude-width-ctrl {",
            "  position: fixed;",
            "  right: 20px;",
            "  bottom: 18px;",
            "  z-index: 998;",
            "  font-family: var(--cws-sans);",
            "  font-size: 12px;",
            "  line-height: 1;",
            "  cursor: default;",
            "  user-select: none;",
            "  -webkit-user-select: none;",
            "  transition: bottom 0.25s ease;",
            "}",
            "body.show-footer #claude-width-ctrl { bottom: 42px; }",
            "#claude-width-ctrl.is-user-hidden, #claude-width-ctrl.is-non-claude-theme { display: none !important; }",
            "body.typora-export #claude-width-ctrl,",
            "body.megamenu-opened #claude-width-ctrl,",
            "body.show-preference-panel #claude-width-ctrl,",
            "body.ty-preview-mode #claude-width-ctrl,",
            "body.typora-export #claude-block-bar,",
            "body.megamenu-opened #claude-block-bar,",
            "body.typora-sourceview-on #claude-block-bar,",
            "body.typora-export #claude-reading-progress,",
            "body.megamenu-opened #claude-reading-progress {",
            "  display: none !important;",
            "}",
            "@media print {",
            "  #claude-width-ctrl, #claude-block-bar, #claude-reading-progress, #claude-lightbox, #claude-dimmer { display: none !important; }",
            "}",

            /* ---- Page Brightness Layer ---- */
            // 系统拍旧画面时不带毛玻璃的模糊，面板后面的正文会透出来，所以淡化期间垫一层实底
            "#claude-width-ctrl.is-fading .cws-card,",
            "#claude-width-ctrl.is-fading .cws-trigger { background: linear-gradient(var(--cws-surface-alpha), var(--cws-surface-alpha)) var(--bg-color); }",
            "#claude-width-ctrl.is-fading.is-open .cws-trigger { background: linear-gradient(var(--cws-well), var(--cws-well)) var(--bg-color); }",
            "::view-transition-group(root) { animation-duration: " + FADE_MS + "ms; }",
            "::view-transition-old(root), ::view-transition-new(root) { animation-timing-function: cubic-bezier(0.3, 0, 0.7, 1); }",
            "#claude-dimmer {",
            "  display: none;",
            "  position: fixed;",
            "  inset: 0;",
            "  z-index: 2147483000;",
            "  background: #000;",
            "  pointer-events: none;",
            "}",
            "#claude-width-ctrl[data-mode='dark'] [data-section='bright'] { pointer-events: none; }",
            "#claude-width-ctrl[data-mode='dark'] [data-section='bright'] .cws-label,",
            "#claude-width-ctrl[data-mode='dark'] [data-section='bright'] .cws-row-ctrl { opacity: 0.4; }",

            /* ---- Editorial Pill Tag Trigger (Click to Toggle) ---- */
            "#claude-width-ctrl .cws-trigger {",
            "  position: relative;",
            "  display: inline-flex;",
            "  align-items: center;",
            "  gap: 6px;",
            "  height: 32px;",
            "  padding: 0 11px 0 9px;",
            "  margin: 0;",
            "  border: none;",
            "  border-radius: 999px;",
            "  background: var(--cws-surface-alpha);",
            "  color: var(--cws-fg);",
            "  box-shadow: var(--cws-shadow-pill);",
            "  -webkit-backdrop-filter: blur(16px) saturate(1.2);",
            "  backdrop-filter: blur(16px) saturate(1.2);",
            "  cursor: pointer;",
            "  opacity: 0.72;",
            "  transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.18s ease, box-shadow 0.2s ease;",
            "}",
            "#claude-width-ctrl.is-typing:not(.is-open) .cws-trigger { opacity: 0.16; }",
            "#claude-width-ctrl .cws-trigger:hover,",
            "#claude-width-ctrl.is-open .cws-trigger {",
            "  opacity: 1;",
            "  background: var(--cws-well);",
            "  transform: translateY(-1px);",
            "}",
            "#claude-width-ctrl.is-open .cws-trigger {",
            "  box-shadow: 0 0 0 1px var(--cws-clay-border), 0 0 0 3.5px var(--cws-clay-soft), var(--cws-shadow-pill);",
            "}",
            "#claude-width-ctrl .cws-trigger .cws-sunburst {",
            "  width: 14px;",
            "  height: 14px;",
            "  color: var(--cws-clay);",
            "  flex: 0 0 14px;",
            "  transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);",
            "}",
            "#claude-width-ctrl .cws-trigger:hover .cws-sunburst,",
            "#claude-width-ctrl.is-open .cws-trigger .cws-sunburst { transform: rotate(32deg); }",
            // ChatGPT 的标志只有黑白两色；转 60 度和原样重合，停下来仍是正的
            "#claude-width-ctrl[data-brand='codex'] .cws-emblem-slot .cws-sunburst { color: var(--cws-fg); }",
            "#claude-width-ctrl[data-brand='codex'] .cws-trigger:hover .cws-sunburst,",
            "#claude-width-ctrl.is-open[data-brand='codex'] .cws-trigger .cws-sunburst { transform: rotate(60deg); }",
            "#claude-width-ctrl .cws-trigger-label {",
            "  font-family: var(--cws-serif);",
            "  font-size: 13.5px;",
            "  font-weight: 500;",
            "  letter-spacing: -0.01em;",
            "  color: var(--cws-fg);",
            "  line-height: 1;",
            "  padding-top: 0.5px;",
            "}",
            "#claude-width-ctrl .cws-trigger-sep {",
            "  width: 1px;",
            "  height: 11px;",
            "  background: var(--cws-border);",
            "  margin: 0 1px;",
            "}",
            "#claude-width-ctrl .cws-trigger-tag {",
            "  font-family: var(--cws-mono);",
            "  font-size: 10.5px;",
            "  font-weight: 450;",
            "  color: var(--cws-muted);",
            "  font-variant-numeric: tabular-nums;",
            "  letter-spacing: -0.02em;",
            "}",
            "#claude-width-ctrl.has-custom .cws-trigger-tag {",
            "  color: var(--cws-clay);",
            "  font-weight: 550;",
            "}",

            /* ---- Editorial Popover Card ---- */
            "#claude-width-ctrl .cws-card {",
            "  position: absolute;",
            "  right: 0;",
            "  bottom: 42px;",
            "  width: 312px;",
            "  max-height: calc(100vh - 82px);",
            "  overflow-y: auto;",
            "  scrollbar-width: none;",
            "  padding: 14px 14px 11px 14px;",
            "  border-radius: 16px;",
            "  background: var(--cws-surface-alpha);",
            "  color: var(--cws-fg);",
            "  box-shadow: var(--cws-shadow-card);",
            "  -webkit-backdrop-filter: blur(22px) saturate(1.25);",
            "  backdrop-filter: blur(22px) saturate(1.25);",
            "  transform-origin: bottom right;",
            "  opacity: 0;",
            "  visibility: hidden;",
            "  pointer-events: none;",
            "  transform: translateY(6px) scale(0.97);",
            "  transition: opacity 0.18s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear 0.22s;",
            "}",
            "#claude-width-ctrl .cws-card::-webkit-scrollbar { display: none; width: 0; }",
            "#claude-width-ctrl.is-open .cws-card {",
            "  opacity: 1;",
            "  visibility: visible;",
            "  pointer-events: auto;",
            "  transform: translateY(0) scale(1);",
            "  transition: opacity 0.18s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s;",
            "}",

            /* Card Header + Light/Dark Switcher */
            "#claude-width-ctrl .cws-header {",
            "  display: flex;",
            "  align-items: center;",
            "  justify-content: space-between;",
            "  margin-bottom: 10px;",
            "}",
            "#claude-width-ctrl .cws-brand {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  gap: 6px;",
            "}",
            "#claude-width-ctrl .cws-brand .cws-sunburst { width: 15px; height: 15px; color: var(--cws-clay); }",
            "#claude-width-ctrl .cws-brand-title {",
            "  font-family: var(--cws-serif);",
            "  font-size: 14px;",
            "  font-weight: 500;",
            "  letter-spacing: -0.01em;",
            "  color: var(--cws-fg);",
            "}",
            "#claude-width-ctrl .cws-header-actions { display: inline-flex; align-items: center; gap: 5px; }",
            "#claude-width-ctrl .cws-theme-toggle {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  padding: 2.5px;",
            "  border-radius: 999px;",
            "  background: var(--cws-well);",
            "  border: 0.5px solid var(--cws-border);",
            "  gap: 2px;",
            "}",
            "#claude-width-ctrl .cws-theme-btn {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  gap: 3.5px;",
            "  height: 21px;",
            "  padding: 0 7.5px;",
            "  margin: 0;",
            "  border: none;",
            "  border-radius: 999px;",
            "  background: transparent;",
            "  color: var(--cws-muted);",
            "  font-family: var(--cws-sans);",
            "  font-size: 10.5px;",
            "  font-weight: 450;",
            "  cursor: pointer;",
            "  transition: all 0.16s ease;",
            "}",
            "#claude-width-ctrl .cws-theme-btn svg { width: 11.5px; height: 11.5px; }",
            "#claude-width-ctrl .cws-theme-btn:hover { color: var(--cws-fg); }",
            "#claude-width-ctrl .cws-theme-btn.is-active {",
            "  background: var(--cws-pill-active);",
            "  color: var(--cws-fg);",
            "  font-weight: 550;",
            "  box-shadow: var(--cws-shadow-seg);",
            "}",
            "#claude-width-ctrl .cws-theme-btn.is-active svg { color: var(--cws-clay); }",
            "#claude-width-ctrl .cws-reset-all {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  justify-content: center;",
            "  width: 24px;",
            "  height: 24px;",
            "  padding: 0;",
            "  margin: 0;",
            "  border: 0.5px solid transparent;",
            "  border-radius: 999px;",
            "  background: transparent;",
            "  color: var(--cws-subtle);",
            "  font-size: 12.5px;",
            "  opacity: 0.45;",
            "  cursor: default;",
            "  transition: all 0.16s ease;",
            "}",
            "#claude-width-ctrl.has-custom .cws-reset-all {",
            "  opacity: 1;",
            "  background: var(--cws-well);",
            "  border-color: var(--cws-border);",
            "  color: var(--cws-muted);",
            "  cursor: pointer;",
            "}",
            "#claude-width-ctrl.has-custom .cws-reset-all:hover {",
            "  background: var(--cws-clay-soft);",
            "  border-color: var(--cws-clay-border);",
            "  color: var(--cws-clay);",
            "  transform: rotate(-30deg);",
            "}",

            /* Segmented Bars */
            "#claude-width-ctrl .cws-brand-bar {",
            "  display: grid;",
            "  grid-template-columns: repeat(5, auto);",
            "  gap: 2px;",
            "  padding: 2.5px;",
            "  margin-bottom: 7px;",
            "  border-radius: 9.5px;",
            "  background: var(--cws-well);",
            "  border: 0.5px solid var(--cws-border);",
            "}",
            "#claude-width-ctrl .cws-brand-pill {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  justify-content: center;",
            "  gap: 3px;",
            "  height: 23px;",
            "  padding: 0 2px;",
            "  margin: 0;",
            "  border: none;",
            "  border-radius: 6.5px;",
            "  background: transparent;",
            "  color: var(--cws-muted);",
            "  font-family: var(--cws-sans);",
            "  font-size: 10.1px;",
            "  font-weight: 450;",
            "  white-space: nowrap;",
            "  cursor: pointer;",
            "  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;",
            "}",
            "#claude-width-ctrl .cws-brand-pill:hover { color: var(--cws-fg); }",
            "#claude-width-ctrl .cws-brand-pill.is-active {",
            "  background: var(--cws-pill-active);",
            "  color: var(--cws-fg);",
            "  font-weight: 600;",
            "  box-shadow: var(--cws-shadow-seg);",
            "}",
            "#claude-width-ctrl .cws-brand-mark {",
            "  display: inline-flex;",
            "  width: 12px;",
            "  height: 12px;",
            "  flex: 0 0 12px;",
            "}",
            "#claude-width-ctrl .cws-brand-mark svg { width: 100%; height: 100%; }",
            "#claude-width-ctrl [data-brand-id='apple'] .cws-brand-mark { margin: 0 -1px; transform: scale(1.14); }",
            "#claude-width-ctrl .cws-emblem-slot { display: inline-flex; align-items: center; justify-content: center; }",
            "#claude-width-ctrl .cws-presets, #claude-width-ctrl .cws-lh-bar {",
            "  display: grid;",
            "  grid-template-columns: repeat(3, 1fr);",
            "  gap: 3px;",
            "  padding: 3px;",
            "  border-radius: 10px;",
            "  background: var(--cws-well);",
            "  border: 0.5px solid var(--cws-border);",
            "}",
            "#claude-width-ctrl .cws-presets { margin-bottom: 8px; }",
            "#claude-width-ctrl .cws-presets.has-user-default { grid-template-columns: repeat(4, 1fr); }",
            "#claude-width-ctrl .cws-preset-btn.cws-user-def-tab { display: none; }",
            "#claude-width-ctrl .cws-presets.has-user-default .cws-preset-btn.cws-user-def-tab {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  justify-content: center;",
            "  gap: 2.5px;",
            "}",
            "#claude-width-ctrl .cws-lh-bar { background: var(--cws-well-deep); border-radius: 8px; padding: 2.5px; }",
            "#claude-width-ctrl .cws-preset-btn, #claude-width-ctrl .cws-lh-btn {",
            "  height: 24px;",
            "  padding: 0 6px;",
            "  margin: 0;",
            "  border: none;",
            "  border-radius: 7px;",
            "  background: transparent;",
            "  color: var(--cws-muted);",
            "  font-family: var(--cws-sans);",
            "  font-size: 11px;",
            "  font-weight: 450;",
            "  white-space: nowrap;",
            "  cursor: pointer;",
            "  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;",
            "}",
            "#claude-width-ctrl .cws-lh-btn { height: 22px; border-radius: 6px; font-size: 10.8px; }",
            "#claude-width-ctrl .cws-preset-btn:hover, #claude-width-ctrl .cws-lh-btn:hover { color: var(--cws-fg); }",
            "#claude-width-ctrl .cws-preset-btn.is-active, #claude-width-ctrl .cws-lh-btn.is-active {",
            "  background: var(--cws-pill-active);",
            "  color: var(--cws-fg);",
            "  font-weight: 550;",
            "  box-shadow: var(--cws-shadow-seg);",
            "}",
            "#claude-width-ctrl .cws-preset-btn.cws-user-def-tab.is-active { color: var(--cws-clay); }",

            /* Control Sections */
            "#claude-width-ctrl .cws-section {",
            "  padding: 8.5px 10px;",
            "  margin-bottom: 7px;",
            "  border-radius: 11px;",
            "  background: var(--cws-well);",
            "  border: 0.5px solid var(--cws-well-border);",
            "}",
            "#claude-width-ctrl .cws-row-top {",
            "  display: flex;",
            "  align-items: center;",
            "  justify-content: space-between;",
            "  margin-bottom: 6.5px;",
            "}",
            "#claude-width-ctrl .cws-label { display: inline-flex; align-items: baseline; gap: 5px; }",
            "#claude-width-ctrl .cws-label-cn { font-family: var(--cws-sans); font-size: 11.5px; font-weight: 500; color: var(--cws-fg); }",
            "#claude-width-ctrl .cws-label-en { font-family: var(--cws-serif); font-style: italic; font-size: 10.5px; color: var(--cws-subtle); }",

            /* Progressive "More" Drawer */
            "#claude-width-ctrl .cws-more-drawer {",
            "  display: none;",
            "  margin-top: 2px;",
            "  padding-top: 7px;",
            "  border-top: 0.5px dashed var(--cws-border);",
            "  animation: cws-drawer-in 0.18s cubic-bezier(0.16, 1, 0.3, 1);",
            "}",
            "#claude-width-ctrl.is-more-open .cws-more-drawer { display: block; }",
            "@keyframes cws-drawer-in {",
            "  from { opacity: 0; transform: translateY(-4px); }",
            "  to { opacity: 1; transform: translateY(0); }",
            "}",

            /* Typography Matrix */
            "#claude-width-ctrl .cws-font-matrix { display: flex; flex-direction: column; gap: 5px; }",
            "#claude-width-ctrl .cws-matrix-row { display: flex; align-items: center; gap: 6px; }",
            "#claude-width-ctrl .cws-matrix-tag {",
            "  flex: 0 0 26px;",
            "  width: 26px;",
            "  font-family: var(--cws-sans);",
            "  font-size: 10.5px;",
            "  font-weight: 500;",
            "  color: var(--cws-subtle);",
            "}",
            "#claude-width-ctrl .cws-font-preset-bar {",
            "  flex: 1;",
            "  display: grid;",
            "  grid-template-columns: repeat(5, minmax(0, 1fr));",
            "  gap: 2.5px;",
            "  padding: 2px;",
            "  border-radius: 7.5px;",
            "  background: var(--cws-well-deep);",
            "  border: 0.5px solid var(--cws-border);",
            "}",
            "#claude-width-ctrl .cws-fp-btn {",
            "  height: 22px;",
            "  padding: 0 2px;",
            "  margin: 0;",
            "  border: none;",
            "  border-radius: 5.5px;",
            "  background: transparent;",
            "  color: var(--cws-muted);",
            "  font-family: var(--cws-sans);",
            "  font-size: 10.8px;",
            "  font-weight: 450;",
            "  cursor: pointer;",
            "  transition: all 0.15s ease;",
            "}",
            "#claude-width-ctrl .cws-fp-btn:hover { color: var(--cws-fg); }",
            "#claude-width-ctrl .cws-fp-btn.is-active {",
            "  background: var(--cws-pill-active);",
            "  color: var(--cws-clay);",
            "  font-weight: 600;",
            "  box-shadow: var(--cws-shadow-seg);",
            "}",
            "#claude-width-ctrl .cws-matrix-divider { height: 0.5px; background: var(--cws-border); margin: 1.5px 0; opacity: 0.75; }",
            "#claude-width-ctrl .cws-font-grid { flex: 1; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3.5px; }",
            "#claude-width-ctrl .cws-font-chip {",
            "  height: 23px;",
            "  padding: 0 2px;",
            "  margin: 0;",
            "  border: 0.5px solid transparent;",
            "  border-radius: 6px;",
            "  background: transparent;",
            "  color: var(--cws-muted);",
            "  font-size: 10.5px;",
            "  font-weight: 450;",
            "  white-space: nowrap;",
            "  overflow: hidden;",
            "  text-overflow: ellipsis;",
            "  cursor: pointer;",
            "  transition: all 0.15s ease;",
            "}",
            "#claude-width-ctrl .cws-font-chip.is-native-hint {",
            "  border-color: var(--cws-clay-border);",
            "  border-style: dashed;",
            "  color: var(--cws-fg);",
            "}",
            "#claude-width-ctrl .cws-font-chip:hover { color: var(--cws-fg); background: var(--cws-well-deep); }",
            "#claude-width-ctrl .cws-font-chip.is-active {",
            "  background: var(--cws-pill-active);",
            "  color: var(--cws-fg);",
            "  border-color: var(--cws-border);",
            "  font-weight: 550;",
            "  box-shadow: var(--cws-shadow-seg);",
            "}",

            /* Feature Toggle Chips (2-column grid) */
            "#claude-width-ctrl .cws-feat-grid {",
            "  display: grid;",
            "  grid-template-columns: repeat(2, minmax(0, 1fr));",
            "  gap: 5px;",
            "}",
            "#claude-width-ctrl .cws-feat-btn {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  justify-content: space-between;",
            "  height: 27px;",
            "  padding: 0 8.5px;",
            "  margin: 0;",
            "  border: 0.5px solid var(--cws-border);",
            "  border-radius: 7.5px;",
            "  background: var(--cws-well-deep);",
            "  color: var(--cws-muted);",
            "  font-family: var(--cws-sans);",
            "  font-size: 10.8px;",
            "  font-weight: 450;",
            "  cursor: pointer;",
            "  transition: all 0.15s ease;",
            "}",
            "#claude-width-ctrl .cws-feat-btn.is-wide { grid-column: span 2; }",
            "#claude-width-ctrl .cws-feat-btn:hover { color: var(--cws-fg); border-color: var(--cws-border-strong); }",
            "#claude-width-ctrl .cws-feat-indicator {",
            "  width: 6.5px;",
            "  height: 6.5px;",
            "  border-radius: 50%;",
            "  background: var(--cws-border-strong);",
            "  transition: background-color 0.16s ease, box-shadow 0.16s ease;",
            "}",
            "#claude-width-ctrl .cws-feat-btn.is-on {",
            "  background: var(--cws-pill-active);",
            "  color: var(--cws-fg);",
            "  border-color: var(--cws-clay-border);",
            "  font-weight: 500;",
            "  box-shadow: var(--cws-shadow-seg);",
            "}",
            "#claude-width-ctrl .cws-feat-btn.is-on .cws-feat-indicator {",
            "  background: var(--cws-clay);",
            "  box-shadow: 0 0 0 2.5px var(--cws-clay-soft);",
            "}",

            /* Custom Default Preset Card (in More Drawer) */
            "#claude-width-ctrl .cws-def-summary {",
            "  padding: 5.5px 8px;",
            "  margin-bottom: 6px;",
            "  border-radius: 7px;",
            "  background: var(--cws-well-deep);",
            "  border: 0.5px solid var(--cws-border);",
            "  color: var(--cws-muted);",
            "  font-family: var(--cws-sans);",
            "  font-size: 10.6px;",
            "  line-height: 1.4;",
            "  white-space: nowrap;",
            "  overflow: hidden;",
            "  text-overflow: ellipsis;",
            "}",
            "#claude-width-ctrl .cws-def-actions {",
            "  display: grid;",
            "  grid-template-columns: 1.25fr 1fr;",
            "  gap: 5px;",
            "  margin-bottom: 5px;",
            "}",
            "#claude-width-ctrl .cws-def-btn {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  justify-content: center;",
            "  gap: 4px;",
            "  height: 26px;",
            "  padding: 0 8px;",
            "  margin: 0;",
            "  border: 0.5px solid var(--cws-border);",
            "  border-radius: 7.5px;",
            "  background: var(--cws-pill-active);",
            "  color: var(--cws-fg);",
            "  font-family: var(--cws-sans);",
            "  font-size: 10.8px;",
            "  font-weight: 500;",
            "  white-space: nowrap;",
            "  cursor: pointer;",
            "  transition: all 0.15s ease;",
            "}",
            "#claude-width-ctrl .cws-def-btn.is-primary {",
            "  border-color: var(--cws-clay-border);",
            "  color: var(--cws-clay);",
            "  background: var(--cws-clay-soft);",
            "}",
            "#claude-width-ctrl .cws-def-btn.is-primary:hover {",
            "  background: var(--cws-clay);",
            "  color: #FAF9F5;",
            "  border-color: var(--cws-clay);",
            "}",
            "#claude-width-ctrl .cws-def-btn:not(:disabled):not(.is-primary):hover {",
            "  border-color: var(--cws-border-strong);",
            "  background: var(--cws-surface);",
            "}",
            "#claude-width-ctrl .cws-def-btn:disabled {",
            "  opacity: 0.42;",
            "  cursor: default;",
            "  background: var(--cws-well-deep);",
            "  color: var(--cws-subtle);",
            "}",

            /* Sliders & Badges */
            "#claude-width-ctrl .cws-badge {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  padding: 2px 6.5px;",
            "  border-radius: 5.5px;",
            "  background: var(--cws-pill-active);",
            "  border: 0.5px solid var(--cws-border);",
            "  color: var(--cws-muted);",
            "  font-family: var(--cws-mono);",
            "  font-size: 10.5px;",
            "  font-weight: 500;",
            "  font-variant-numeric: tabular-nums;",
            "  cursor: pointer;",
            "  transition: all 0.15s ease;",
            "}",
            "#claude-width-ctrl .cws-badge.cws-font-pair-badge { font-family: var(--cws-sans); }",
            "#claude-width-ctrl .cws-badge.is-modified { color: var(--cws-clay); border-color: var(--cws-clay-border); }",
            "#claude-width-ctrl .cws-badge:hover { background: var(--cws-clay-soft); border-color: var(--cws-clay-border); color: var(--cws-clay); }",
            "#claude-width-ctrl .cws-row-ctrl { display: flex; align-items: center; gap: 7px; }",
            "#claude-width-ctrl .cws-step {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  justify-content: center;",
            "  flex: 0 0 23px;",
            "  width: 23px;",
            "  height: 21px;",
            "  padding: 0;",
            "  margin: 0;",
            "  border: 0.5px solid var(--cws-border);",
            "  border-radius: 6px;",
            "  background: var(--cws-pill-active);",
            "  color: var(--cws-muted);",
            "  font-family: var(--cws-serif);",
            "  font-size: 11px;",
            "  font-weight: 500;",
            "  cursor: pointer;",
            "  transition: all 0.14s ease;",
            "}",
            "#claude-width-ctrl .cws-step:hover { color: var(--cws-fg); border-color: var(--cws-border-strong); background: var(--cws-surface); }",
            "#claude-width-ctrl .cws-step:active { transform: scale(0.95); }",
            "#claude-width-ctrl input[type='range'].cws-range {",
            "  -webkit-appearance: none;",
            "  appearance: none;",
            "  flex: 1;",
            "  width: 100%;",
            "  height: 3.5px;",
            "  margin: 0;",
            "  padding: 0 !important;",
            "  border: none !important;",
            "  border-radius: 999px !important;",
            "  background: var(--cws-track);",
            "  outline: none !important;",
            "  cursor: ew-resize;",
            "}",
            "#claude-width-ctrl input[type='range'].cws-range::-webkit-slider-thumb {",
            "  -webkit-appearance: none;",
            "  appearance: none;",
            "  width: 13px;",
            "  height: 13px;",
            "  border-radius: 50%;",
            "  background: var(--cws-thumb-bg);",
            "  border: 2.5px solid var(--cws-clay);",
            "  box-shadow: 0 1px 3px rgba(20, 20, 19, 0.24);",
            "  cursor: ew-resize;",
            "  transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.14s ease, box-shadow 0.14s ease;",
            "}",
            "#claude-width-ctrl input[type='range'].cws-range::-webkit-slider-thumb:hover,",
            "#claude-width-ctrl input[type='range'].cws-range:active::-webkit-slider-thumb {",
            "  transform: scale(1.16);",
            "  background: var(--cws-clay);",
            "  box-shadow: 0 0 0 3.5px var(--cws-clay-soft), 0 1px 4px rgba(20, 20, 19, 0.28);",
            "}",

            /* Card Bottom Action Bar (Jump Top/Bottom + More Toggle) */
            "#claude-width-ctrl .cws-bottom-bar {",
            "  display: flex;",
            "  align-items: center;",
            "  justify-content: space-between;",
            "  padding-top: 4px;",
            "  gap: 6px;",
            "}",
            "#claude-width-ctrl .cws-jump-group { display: inline-flex; align-items: center; gap: 4px; }",
            "#claude-width-ctrl .cws-bottom-right { display: inline-flex; align-items: center; gap: 5px; }",
            "#claude-width-ctrl .cws-mini-btn {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  gap: 3px;",
            "  height: 24px;",
            "  padding: 0 7.5px;",
            "  margin: 0;",
            "  border: 0.5px solid var(--cws-border);",
            "  border-radius: 999px;",
            "  background: var(--cws-well);",
            "  color: var(--cws-muted);",
            "  font-family: var(--cws-sans);",
            "  font-size: 10.8px;",
            "  font-weight: 450;",
            "  white-space: nowrap;",
            "  cursor: pointer;",
            "  transition: all 0.15s ease;",
            "}",
            "#claude-width-ctrl .cws-mini-btn:hover {",
            "  color: var(--cws-fg);",
            "  border-color: var(--cws-border-strong);",
            "  background: var(--cws-pill-active);",
            "}",
            "#claude-width-ctrl .cws-quick-def-btn.is-can-save {",
            "  border-color: var(--cws-clay-border);",
            "  color: var(--cws-fg);",
            "  background: var(--cws-pill-active);",
            "}",
            "#claude-width-ctrl .cws-quick-def-btn.is-can-save:hover {",
            "  background: var(--cws-clay-soft);",
            "  color: var(--cws-clay);",
            "}",
            "#claude-width-ctrl .cws-quick-def-btn.is-saved-state {",
            "  color: var(--cws-clay);",
            "  border-color: var(--cws-clay-border);",
            "  background: var(--cws-clay-soft);",
            "}",
            "#claude-width-ctrl .cws-quick-def-btn.is-feedback {",
            "  color: var(--cws-clay);",
            "  border-color: var(--cws-clay-border);",
            "  background: var(--cws-clay-soft);",
            "  font-weight: 550;",
            "}",
            "#claude-width-ctrl .cws-more-btn {",
            "  padding: 0 9.5px;",
            "  font-weight: 500;",
            "}",
            "#claude-width-ctrl.is-more-open .cws-more-btn {",
            "  color: var(--cws-clay);",
            "  border-color: var(--cws-clay-border);",
            "  background: var(--cws-clay-soft);",
            "}",
            "#claude-width-ctrl .cws-more-chevron {",
            "  display: inline-block;",
            "  font-size: 9px;",
            "  transition: transform 0.2s ease;",
            "}",
            "#claude-width-ctrl.is-more-open .cws-more-chevron { transform: rotate(180deg); }",

            /* ---- 1. Top 2px GPU Reading Progress Line ---- */
            "#claude-reading-progress {",
            "  position: fixed;",
            "  top: 0;",
            "  left: 0;",
            "  right: 0;",
            "  height: 2px;",
            "  z-index: 997;",
            "  pointer-events: none;",
            "  opacity: 0;",
            "  transition: opacity 0.25s ease;",
            "}",
            "#claude-reading-progress.is-visible { opacity: 0.88; }",
            "#claude-reading-progress .cws-prog-bar {",
            "  width: 100%;",
            "  height: 100%;",
            "  background: linear-gradient(90deg, #D97757 0%, #E89476 100%);",
            "  transform-origin: left center;",
            "  transform: scaleX(0);",
            "  will-change: transform;",
            "}",
            "#claude-reading-progress[data-brand='codex'] .cws-prog-bar { background: linear-gradient(90deg, #4176E6 0%, #60A5FA 100%); }",
            "#claude-reading-progress[data-brand='gemini'] .cws-prog-bar { background: linear-gradient(90deg, #4285F4 0%, #9B72CB 55%, #D96570 100%); }",
            "#claude-reading-progress[data-brand='kimi'] .cws-prog-bar { background: linear-gradient(90deg, #007CFF 0%, #4FA8FF 100%); }",
            "#claude-reading-progress[data-brand='apple'] .cws-prog-bar { background: linear-gradient(90deg, #0071E3 0%, #5AC8FA 100%); }",

            /* ---- 2. Floating Singleton Toolbar for Code Blocks & Math Blocks ---- */
            "#claude-block-bar {",
            "  position: fixed;",
            "  top: -100px;",
            "  left: -100px;",
            "  z-index: 950;",
            "  cursor: default;",
            "  display: inline-flex;",
            "  align-items: center;",
            "  gap: 4px;",
            "  padding: 2.5px;",
            "  border-radius: 8px;",
            "  background: var(--cws-surface-alpha);",
            "  border: 0.5px solid var(--cws-border);",
            "  box-shadow: var(--cws-shadow-seg);",
            "  -webkit-backdrop-filter: blur(12px);",
            "  backdrop-filter: blur(12px);",
            "  font-family: var(--cws-sans);",
            "  opacity: 0;",
            "  visibility: hidden;",
            "  pointer-events: none;",
            "  transition: opacity 0.14s ease, visibility 0.14s ease;",
            "}",
            "#claude-block-bar.is-visible {",
            "  opacity: 1;",
            "  visibility: visible;",
            "  pointer-events: auto;",
            "}",
            "#claude-block-bar .cbb-btn {",
            "  display: inline-flex;",
            "  align-items: center;",
            "  gap: 3.5px;",
            "  height: 22px;",
            "  padding: 0 7.5px;",
            "  margin: 0;",
            "  border: none;",
            "  border-radius: 5.5px;",
            "  background: transparent;",
            "  color: var(--cws-muted);",
            "  font-family: var(--cws-sans);",
            "  font-size: 11px;",
            "  font-weight: 500;",
            "  cursor: pointer;",
            "  white-space: nowrap;",
            "  transition: background-color 0.14s ease, color 0.14s ease;",
            "}",
            "#claude-block-bar .cbb-btn:hover {",
            "  background: var(--cws-well);",
            "  color: var(--cws-fg);",
            "}",
            "#claude-block-bar .cbb-btn.is-copied {",
            "  color: var(--cws-clay);",
            "  background: var(--cws-clay-soft);",
            "}",

            /* ---- 3. Image HD Lightbox Modal ---- */
            "#claude-lightbox {",
            "  position: fixed;",
            "  inset: 0;",
            "  z-index: 10050;",
            "  display: flex;",
            "  align-items: center;",
            "  justify-content: center;",
            "  background: rgba(20, 20, 19, 0.76);",
            "  -webkit-backdrop-filter: blur(16px) saturate(1.2);",
            "  backdrop-filter: blur(16px) saturate(1.2);",
            "  opacity: 0;",
            "  visibility: hidden;",
            "  pointer-events: none;",
            "  transition: opacity 0.2s ease, visibility 0.2s ease;",
            "}",
            "#claude-lightbox.is-open {",
            "  opacity: 1;",
            "  visibility: visible;",
            "  pointer-events: auto;",
            "}",
            "#claude-lightbox .clb-img {",
            "  max-width: 90vw;",
            "  max-height: 86vh;",
            "  object-fit: contain;",
            "  border-radius: 8px;",
            "  box-shadow: 0 24px 68px rgba(0, 0, 0, 0.45);",
            "  cursor: grab;",
            "  user-select: none;",
            "  -webkit-user-drag: none;",
            "  transition: transform 0.08s ease-out;",
            "}",
            "#claude-lightbox .clb-img.is-panning {",
            "  cursor: grabbing;",
            "  transition: none;",
            "}",
            "#claude-lightbox .clb-bar {",
            "  position: fixed;",
            "  bottom: 24px;",
            "  left: 50%;",
            "  transform: translateX(-50%);",
            "  display: inline-flex;",
            "  align-items: center;",
            "  gap: 6px;",
            "  height: 34px;",
            "  padding: 0 10px;",
            "  border-radius: 999px;",
            "  background: var(--cws-surface-alpha);",
            "  color: var(--cws-fg);",
            "  box-shadow: var(--cws-shadow-card);",
            "  font-family: var(--cws-sans);",
            "  font-size: 11.5px;",
            "}",
            "#claude-lightbox .clb-zoom-label {",
            "  min-width: 42px;",
            "  text-align: center;",
            "  font-family: var(--cws-mono);",
            "  font-size: 11px;",
            "  color: var(--cws-muted);",
            "}",
            "#claude-lightbox .clb-btn {",
            "  height: 24px;",
            "  padding: 0 8px;",
            "  margin: 0;",
            "  border: none;",
            "  border-radius: 999px;",
            "  background: transparent;",
            "  color: var(--cws-fg);",
            "  font-family: var(--cws-sans);",
            "  font-size: 11.5px;",
            "  font-weight: 500;",
            "  cursor: pointer;",
            "  transition: background-color 0.14s ease, color 0.14s ease;",
            "}",
            "#claude-lightbox .clb-btn:hover { background: var(--cws-well); color: var(--cws-clay); }"
        ].join("\n");

        var themeLink = document.getElementById("theme_css");
        if (themeLink && themeLink.parentNode) {
            themeLink.parentNode.insertBefore(baseStyle, themeLink);
        } else {
            document.head.appendChild(baseStyle);
        }

        // Dynamic override stylesheets
        var overrideStyle = document.createElement("style");
        overrideStyle.id = "claude-width-override";
        document.head.appendChild(overrideStyle);

        var fontOverrideStyle = document.createElement("style");
        fontOverrideStyle.id = "claude-font-override";
        document.head.appendChild(fontOverrideStyle);

        var foldOverrideStyle = document.createElement("style");
        foldOverrideStyle.id = "claude-fold-override";
        document.head.appendChild(foldOverrideStyle);

        var numberingOverrideStyle = document.createElement("style");
        numberingOverrideStyle.id = "claude-numbering-override";
        document.head.appendChild(numberingOverrideStyle);

        // Build Page Brightness Layer：整个窗口盖一层不接收点击的黑色，等于把每个颜色按同一比例压暗
        var dimEl = document.createElement("div");
        dimEl.id = "claude-dimmer";
        dimEl.setAttribute("aria-hidden", "true");
        document.body.appendChild(dimEl);

        // Build Top Reading Progress Bar
        var progEl = document.createElement("div");
        progEl.id = "claude-reading-progress";
        progEl.setAttribute("aria-hidden", "true");
        progEl.innerHTML = '<div class="cws-prog-bar"></div>';
        document.body.appendChild(progEl);
        var progBarInner = progEl.querySelector(".cws-prog-bar");

        // Build Singleton Block Floating Toolbar
        var blockBarEl = document.createElement("div");
        blockBarEl.id = "claude-block-bar";
        blockBarEl.setAttribute("aria-hidden", "true");
        blockBarEl.setAttribute("contenteditable", "false");
        blockBarEl.innerHTML = [
            '<button type="button" class="cbb-btn cbb-copy">复制</button>',
            '<button type="button" class="cbb-btn cbb-fold">折叠</button>'
        ].join("");
        document.body.appendChild(blockBarEl);
        var cbbCopyBtn = blockBarEl.querySelector(".cbb-copy");
        var cbbFoldBtn = blockBarEl.querySelector(".cbb-fold");

        // Build Image Lightbox Overlay
        var lightboxEl = document.createElement("div");
        lightboxEl.id = "claude-lightbox";
        lightboxEl.setAttribute("aria-hidden", "true");
        lightboxEl.innerHTML = [
            '<img class="clb-img" alt="" />',
            '<div class="clb-bar">',
            '  <button type="button" class="clb-btn clb-out" title="缩小">−</button>',
            '  <span class="clb-zoom-label">100%</span>',
            '  <button type="button" class="clb-btn clb-in" title="放大">+</button>',
            '  <button type="button" class="clb-btn clb-reset" title="重置比例">1:1</button>',
            '  <button type="button" class="clb-btn clb-close" title="关闭 (Esc)">关闭</button>',
            '</div>'
        ].join("");
        document.body.appendChild(lightboxEl);

        // Build Main Controller HTML (Two-Tier Progressive Layout)
        var brandSwitcherHtml = THEME_FAMILIES.map(function (b) {
            // Codex 和 Apple 的标志本来就是单色，跟文字同色，这样蓝色只留给 Kimi
            var markColor = b.id === "codex" || b.id === "apple" ? "var(--cws-fg)" : b.accent;
            return '<button type="button" class="cws-brand-pill" data-brand-id="' + b.id + '" title="切换至 ' + b.label + ' 主题 (' + b.desc + ')"><span class="cws-brand-mark" style="color:' + markColor + '">' + brandMarkSVG(b.id) + '</span><span>' + b.label + '</span></button>';
        }).join("");

        var layoutPresetsHtml = '<button type="button" class="cws-preset-btn cws-user-def-tab" data-preset="user-default" title="一键恢复我保存的默认预设">★ 默认</button>' + LAYOUT_PRESETS.map(function (p) {
            return '<button type="button" class="cws-preset-btn" data-preset="' + p.id + '" title="' + p.desc + '">' + p.label + '</button>';
        }).join("");

        var lhBtnsHtml = LINE_HEIGHTS.map(function (lh) {
            return '<button type="button" class="cws-lh-btn" data-lh="' + lh.id + '" title="' + lh.desc + '">' + lh.label + ' ' + lh.display + '</button>';
        }).join("");

        var fontPresetsHtml = FONT_PRESETS.map(function (fp) {
            return '<button type="button" class="cws-fp-btn" data-fp="' + fp.id + '" title="' + fp.desc + '">' + fp.label + '</button>';
        }).join("");

        var enChipsHtml = EN_FONTS.map(function (f) {
            return '<button type="button" class="cws-font-chip cws-en-chip" data-en="' + f.id + '" style="font-family:' + f.previewFont.replace(/"/g, "'") + '" title="英文字体: ' + f.fullName + '">' + f.label + '</button>';
        }).join("");

        var zhChipsHtml = ZH_FONTS.map(function (f) {
            return '<button type="button" class="cws-font-chip cws-zh-chip" data-zh="' + f.id + '" style="font-family:' + f.previewFont.replace(/"/g, "'") + '" title="中文字体: ' + f.label + '">' + f.label + '</button>';
        }).join("");

        var ctrl = document.createElement("div");
        ctrl.id = "claude-width-ctrl";
        ctrl.setAttribute("aria-hidden", "true");
        ctrl.setAttribute("contenteditable", "false");
        ctrl.innerHTML = [
            '<div class="cws-card">',
            /* ---- TIER 1: BASIC CONTROLS ---- */
            '  <div class="cws-header">',
            '    <span class="cws-brand">',
            '      <span class="cws-emblem-slot cws-header-emblem">' + claudeSunburstSVG("cws-sunburst") + '</span>',
            '      <span class="cws-brand-title">阅读版式</span>',
            '    </span>',
            '    <span class="cws-header-actions">',
            '      <span class="cws-theme-toggle" role="group" aria-label="浅色与深色切换">',
            '        <button type="button" class="cws-theme-btn" data-theme-mode="light" title="切换至当前品牌浅色主题">' + sunSVG() + '<span>浅色</span></button>',
            '        <button type="button" class="cws-theme-btn" data-theme-mode="dark" title="切换至当前品牌深色主题">' + moonSVG() + '<span>深色</span></button>',
            '      </span>',
            '      <button type="button" class="cws-reset-all" title="重置版式、字体和亮度（功能开关不变）">↺</button>',
            '    </span>',
            '  </div>',
            '  <div class="cws-brand-bar" role="group" aria-label="AI 主题风格切换">' + brandSwitcherHtml + '</div>',
            '  <div class="cws-presets">' + layoutPresetsHtml + '</div>',
            '  <div class="cws-section" data-section="width">',
            '    <div class="cws-row-top">',
            '      <span class="cws-label"><span class="cws-label-cn">页面宽度</span><span class="cws-label-en">Width</span></span>',
            '      <span class="cws-badge cws-width-val" title="点击恢复默认宽度 (原版 752px)">752px</span>',
            '    </div>',
            '    <div class="cws-row-ctrl">',
            '      <button type="button" class="cws-step cws-width-dec" title="缩窄页面">−</button>',
            '      <input type="range" class="cws-range cws-width-range" min="' + MIN_WIDTH + '" max="' + MAX_WIDTH + '" step="1" value="' + DEFAULT_WIDTH + '" aria-label="页面宽度" />',
            '      <button type="button" class="cws-step cws-width-inc" title="加宽页面">+</button>',
            '    </div>',
            '  </div>',
            '  <div class="cws-section" data-section="font">',
            '    <div class="cws-row-top">',
            '      <span class="cws-label"><span class="cws-label-cn">字体大小</span><span class="cws-label-en">Size</span></span>',
            '      <span class="cws-badge cws-font-val" title="点击恢复默认字号 (16px)">16px</span>',
            '    </div>',
            '    <div class="cws-row-ctrl">',
            '      <button type="button" class="cws-step cws-font-dec" title="减小字号">A−</button>',
            '      <input type="range" class="cws-range cws-font-range" min="' + MIN_FONT + '" max="' + MAX_FONT + '" step="0.5" value="' + DEFAULT_FONT + '" aria-label="字体大小" />',
            '      <button type="button" class="cws-step cws-font-inc" title="增大字号">A+</button>',
            '    </div>',
            '  </div>',
            '  <div class="cws-section" data-section="bright">',
            '    <div class="cws-row-top">',
            '      <span class="cws-label" title="屏幕调得很亮、浅色页面刺眼时往左拖。只对浅色主题生效"><span class="cws-label-cn">页面亮度</span><span class="cws-label-en">Brightness</span></span>',
            '      <span class="cws-badge cws-bright-val" title="点击恢复默认亮度 (100%)">100%</span>',
            '    </div>',
            '    <div class="cws-row-ctrl">',
            '      <button type="button" class="cws-step cws-bright-dec" title="调暗页面">−</button>',
            '      <input type="range" class="cws-range cws-bright-range" min="' + MIN_BRIGHT + '" max="' + MAX_BRIGHT + '" step="1" value="' + MAX_BRIGHT + '" aria-label="页面亮度" />',
            '      <button type="button" class="cws-step cws-bright-inc" title="调亮页面">+</button>',
            '    </div>',
            '  </div>',

            /* ---- TIER 2: MORE DRAWER (Hidden until "更多功能" clicked) ---- */
            '  <div class="cws-more-drawer">',
            '    <div class="cws-section cws-typography-section">',
            '      <div class="cws-row-top">',
            '        <span class="cws-label"><span class="cws-label-cn">字体搭配</span><span class="cws-label-en">Typography</span></span>',
            '        <span class="cws-badge cws-font-pair-badge" title="点击恢复 Claude 原味字体搭配">Claude 原味书卷</span>',
            '      </div>',
            '      <div class="cws-font-matrix">',
            '        <div class="cws-matrix-row">',
            '          <span class="cws-matrix-tag">预设</span>',
            '          <div class="cws-font-preset-bar">' + fontPresetsHtml + '</div>',
            '        </div>',
            '        <div class="cws-matrix-divider"></div>',
            '        <div class="cws-matrix-row">',
            '          <span class="cws-matrix-tag">西文</span>',
            '          <div class="cws-font-grid">' + enChipsHtml + '</div>',
            '        </div>',
            '        <div class="cws-matrix-row">',
            '          <span class="cws-matrix-tag">中文</span>',
            '          <div class="cws-font-grid">' + zhChipsHtml + '</div>',
            '        </div>',
            '      </div>',
            '    </div>',
            '    <div class="cws-section">',
            '      <div class="cws-row-top">',
            '        <span class="cws-label"><span class="cws-label-cn">行距呼吸感</span><span class="cws-label-en">Spacing</span></span>',
            '      </div>',
            '      <div class="cws-lh-bar">' + lhBtnsHtml + '</div>',
            '    </div>',
            '    <div class="cws-section">',
            '      <div class="cws-row-top">',
            '        <span class="cws-label"><span class="cws-label-cn">效率与阅读增强</span><span class="cws-label-en">Tools</span></span>',
            '      </div>',
            '      <div class="cws-feat-grid">',
            '        <button type="button" class="cws-feat-btn" data-feat="code" title="代码块右上角悬浮一键复制与长代码折叠"><span>代码块复制/折叠</span><span class="cws-feat-indicator"></span></button>',
            '        <button type="button" class="cws-feat-btn" data-feat="math" title="公式块悬浮一键复制纯 LaTeX 源码"><span>公式复制 TeX</span><span class="cws-feat-indicator"></span></button>',
            '        <button type="button" class="cws-feat-btn" data-feat="lightbox" title="双击或 Option+单击图片打开高清滚轮缩放灯箱"><span>双击图片灯箱</span><span class="cws-feat-indicator"></span></button>',
            '        <button type="button" class="cws-feat-btn" data-feat="progress" title="窗口顶边 2px 极细陶土橙阅读进度线"><span>顶边阅读进度</span><span class="cws-feat-indicator"></span></button>',
            '        <button type="button" class="cws-feat-btn is-wide" data-feat="numbering" title="为正文与侧边栏大纲的 H2 ~ H4 自动添加 1. / 1.1 / 1.1.1 学术章节编号"><span>章节标题自动编号 (1. / 1.1 / 1.1.1)</span><span class="cws-feat-indicator"></span></button>',
            '      </div>',
            '    </div>',
            '    <div class="cws-section cws-default-section">',
            '      <div class="cws-row-top">',
            '        <span class="cws-label"><span class="cws-label-cn">默认预设</span><span class="cws-label-en">Default</span></span>',
            '        <span class="cws-badge cws-def-status-badge" style="cursor:default" title="当前生效的默认基准">官方初始</span>',
            '      </div>',
            '      <div class="cws-def-summary" title="当前默认预设包含的参数">原版 752px · 16px · Claude 原味书卷 · 行距 1.55</div>',
            '      <div class="cws-def-actions">',
            '        <button type="button" class="cws-def-btn is-primary cws-def-save" title="将当前的页面宽度、字号、亮度、字体搭配、行距与增强开关保存为你的专属默认预设">★ 将当前设为默认</button>',
            '        <button type="button" class="cws-def-btn cws-def-factory" title="清除自定义默认，版式、字体和亮度恢复到官方初始（功能开关不变）" disabled>恢复官方初始</button>',
            '      </div>',
            '      <div class="cws-feat-grid">',
            '        <button type="button" class="cws-feat-btn is-wide cws-auto-apply-def" title="开启后，每次打开新文档窗口或重启 Typora 时自动套用你的默认预设，忽略上一次的临时缩放微调"><span>打开新窗口时自动恢复默认预设</span><span class="cws-feat-indicator"></span></button>',
            '      </div>',
            '    </div>',
            '  </div>',

            /* ---- BOTTOM BAR ---- */
            '  <div class="cws-bottom-bar">',
            '    <span class="cws-jump-group">',
            '      <button type="button" class="cws-mini-btn cws-jump-top" title="平滑滚动至文档顶部">↑ 顶</button>',
            '      <button type="button" class="cws-mini-btn cws-jump-bottom" title="平滑滚动至文档底部">↓ 底</button>',
            '    </span>',
            '    <span class="cws-bottom-right">',
            '      <button type="button" class="cws-mini-btn cws-quick-def-btn" title="将当前版式、字体与开关保存为我的默认预设">★ 设为默认</button>',
            '      <button type="button" class="cws-mini-btn cws-more-btn" title="展开字体搭配、行距、增强开关与默认预设管理">',
            '        <span class="cws-more-text">更多功能</span>',
            '        <span class="cws-more-chevron">▾</span>',
            '      </button>',
            '    </span>',
            '  </div>',
            '</div>',
            '<button type="button" class="cws-trigger" title="点击展开阅读版式面板 (⌥⇧W 隐藏图标)">',
            '  <span class="cws-emblem-slot cws-trigger-emblem">' + claudeSunburstSVG("cws-sunburst") + '</span>',
            '  <span class="cws-trigger-label">Aa</span>',
            '  <span class="cws-trigger-sep"></span>',
            '  <span class="cws-trigger-tag">默认</span>',
            '</button>'
        ].join("");
        document.body.appendChild(ctrl);

        // Element references
        var triggerEl = ctrl.querySelector(".cws-trigger");
        var triggerTagEl = ctrl.querySelector(".cws-trigger-tag");
        var triggerEmblemEl = ctrl.querySelector(".cws-trigger-emblem");
        var headerEmblemEl = ctrl.querySelector(".cws-header-emblem");
        var brandPillBtns = Array.from(ctrl.querySelectorAll(".cws-brand-pill"));
        var resetAllEl = ctrl.querySelector(".cws-reset-all");
        var presetsWrapEl = ctrl.querySelector(".cws-presets");
        var userDefTabBtn = ctrl.querySelector(".cws-user-def-tab");
        var quickDefBtn = ctrl.querySelector(".cws-quick-def-btn");
        var defStatusBadgeEl = ctrl.querySelector(".cws-def-status-badge");
        var defSummaryEl = ctrl.querySelector(".cws-def-summary");
        var defSaveBtn = ctrl.querySelector(".cws-def-save");
        var defFactoryBtn = ctrl.querySelector(".cws-def-factory");
        var autoApplyDefBtn = ctrl.querySelector(".cws-auto-apply-def");
        var moreBtnEl = ctrl.querySelector(".cws-more-btn");
        var moreTextEl = ctrl.querySelector(".cws-more-text");
        var jumpTopBtn = ctrl.querySelector(".cws-jump-top");
        var jumpBottomBtn = ctrl.querySelector(".cws-jump-bottom");

        var themeBtns = Array.from(ctrl.querySelectorAll(".cws-theme-btn"));
        var layoutPresetBtns = Array.from(ctrl.querySelectorAll(".cws-preset-btn:not(.cws-user-def-tab)"));
        var lhBtns = Array.from(ctrl.querySelectorAll(".cws-lh-btn"));
        var fontPresetBtns = Array.from(ctrl.querySelectorAll(".cws-fp-btn"));
        var fontPairBadgeEl = ctrl.querySelector(".cws-font-pair-badge");
        var enChipBtns = Array.from(ctrl.querySelectorAll(".cws-en-chip"));
        var zhChipBtns = Array.from(ctrl.querySelectorAll(".cws-zh-chip"));
        var featBtns = Array.from(ctrl.querySelectorAll(".cws-feat-btn[data-feat]"));

        var widthSection = ctrl.querySelector('[data-section="width"]');
        var widthRange = ctrl.querySelector(".cws-width-range");
        var widthValEl = ctrl.querySelector(".cws-width-val");
        var widthDecBtn = ctrl.querySelector(".cws-width-dec");
        var widthIncBtn = ctrl.querySelector(".cws-width-inc");

        var fontSection = ctrl.querySelector('[data-section="font"]');
        var fontRange = ctrl.querySelector(".cws-font-range");
        var fontValEl = ctrl.querySelector(".cws-font-val");
        var fontDecBtn = ctrl.querySelector(".cws-font-dec");
        var fontIncBtn = ctrl.querySelector(".cws-font-inc");

        var brightSection = ctrl.querySelector('[data-section="bright"]');
        var brightRange = ctrl.querySelector(".cws-bright-range");
        var brightValEl = ctrl.querySelector(".cws-bright-val");
        var brightDecBtn = ctrl.querySelector(".cws-bright-dec");
        var brightIncBtn = ctrl.querySelector(".cws-bright-inc");

        // One-time migration to restore Classic 752px Claude style as clean baseline
        try {
            if (localStorage.getItem(CLASSIC_MIGRATION_KEY) !== "1") {
                [
                    WIDTH_KEY,
                    FONT_KEY,
                    LH_KEY,
                    EN_FONT_KEY,
                    ZH_FONT_KEY,
                    FEAT_CODE_KEY,
                    FEAT_MATH_KEY,
                    FEAT_LIGHTBOX_KEY,
                    FEAT_PROGRESS_KEY,
                    FEAT_NUM_KEY,
                    USER_DEFAULT_KEY
                ].forEach(function (k) { localStorage.removeItem(k); });
                localStorage.setItem(CLASSIC_MIGRATION_KEY, "1");
            }
            // One-time migration to unlock Brand-Native Fonts across Claude / Codex / Gemini / Kimi / Apple
            if (localStorage.getItem(BRAND_NATIVE_FONT_MIGRATION_KEY) !== "1") {
                localStorage.removeItem(EN_FONT_KEY);
                localStorage.removeItem(ZH_FONT_KEY);
                var rawOldDef = localStorage.getItem(USER_DEFAULT_KEY);
                if (rawOldDef) {
                    try {
                        var parsedOld = JSON.parse(rawOldDef);
                        if (parsedOld && parsedOld.enFontId === "claude-serif" && parsedOld.zhFontId === "noto-serif") {
                            parsedOld.enFontId = "native";
                            parsedOld.zhFontId = "native";
                            localStorage.setItem(USER_DEFAULT_KEY, JSON.stringify(parsedOld));
                        }
                    } catch (err) {}
                }
                localStorage.setItem(BRAND_NATIVE_FONT_MIGRATION_KEY, "1");
            }
        } catch (e) {}

        // Custom User Default Preset & Active State
        var userDefault = null;
        try {
            var rawSavedDef = localStorage.getItem(USER_DEFAULT_KEY);
            if (rawSavedDef) userDefault = sanitizePresetObj(JSON.parse(rawSavedDef));
        } catch (e) {}

        var autoApplyDefault = getBoolStorage(AUTO_APPLY_DEF_KEY, false);
        var defFeedbackTimer = null;
        var defFeedbackMode = ""; // "" | "saved" | "factory"

        // 没存过自己的默认时，↺、自动恢复、恢复官方初始只管版式、字体和亮度，功能开关保持现状
        function getEffectiveDefault() {
            if (userDefault) return userDefault;
            var d = clonePreset(FACTORY_DEFAULT);
            if (state) Object.assign(d.feat, state.feat);
            return d;
        }

        function describeFontPair(enId, zhId, brandId) {
            if (!enId || !zhId || enId === "native" || zhId === "native") {
                return getBrandMeta(brandId || activeBrandId).nativeFontTitle;
            }
            var fp = FONT_PRESETS.find(function (x) { return x.en === enId && x.zh === zhId; });
            if (fp) return fp.title;
            var en = EN_FONTS.find(function (x) { return x.id === enId; }) || EN_FONTS[0];
            var zh = ZH_FONTS.find(function (x) { return x.id === zhId; }) || ZH_FONTS[0];
            return en.label + " + " + zh.label;
        }

        function formatPresetSummary(p) {
            var nativeW = getBrandMeta(activeBrandId).nativeWidthPx || CLASSIC_WIDTH_PX;
            var wTxt = normWidth(p.widthPct) === null ? ("原版 " + nativeW + "px") : (normWidth(p.widthPct) + "% 宽");
            var fVal = normFont(p.fontPx);
            var fTxt = fVal === null ? (DEFAULT_FONT + "px") : formatFontPx(fVal);
            var fpTxt = describeFontPair(p.enFontId, p.zhFontId, activeBrandId);
            var lh = LINE_HEIGHTS.find(function (x) { return x.id === p.lineHeightId; }) || LINE_HEIGHTS[0];
            var bVal = normBright(p.brightPct);
            var extra = (bVal === null ? "" : " · 亮度 " + bVal + "%") + ((p.feat && p.feat.numbering) ? " · 含编号" : "");
            return wTxt + " · " + fTxt + " · " + fpTxt + " · 行距 " + lh.display + extra;
        }

        var state = clonePreset(getEffectiveDefault());

        var foldedCids = new Set();
        var activeBrandId = detectThemeFamily() || "claude";
        var isClaudeActive = !!detectThemeFamily();

        function renderBrightness() {
            var dark = detectIsDarkTheme(), pct = normBright(state.brightPct);
            var b = isClaudeActive && !dark ? pct : null;
            dimEl.style.opacity = b === null ? "0" : ((MAX_BRIGHT - b) / 100).toFixed(2);
            dimEl.style.display = b === null ? "none" : "block";
            // 深色下这一行变灰但不消失：面板高度不变，来回点深浅时按钮不会跑位
            [brightRange, brightDecBtn, brightIncBtn].forEach(function (el) { el.disabled = dark; });
            brightValEl.textContent = dark ? "仅浅色" : (pct === null ? MAX_BRIGHT : pct) + "%";
        }

        function syncThemeModeUI() {
            var fam = detectThemeFamily();
            var nowActive = !!fam;
            var changedActive = nowActive !== isClaudeActive;
            isClaudeActive = nowActive;
            ctrl.classList.toggle("is-non-claude-theme", !isClaudeActive);
            if (!isClaudeActive) {
                ctrl.classList.remove("is-open", "is-more-open");
                document.documentElement.style.removeProperty("--write-max-width");
                overrideStyle.textContent = "";
                fontOverrideStyle.textContent = "";
                foldOverrideStyle.textContent = "";
                numberingOverrideStyle.textContent = "";
                renderBrightness();
                progEl.classList.remove("is-visible");
                if (typeof hideBlockBar === "function") hideBlockBar();
                if (typeof closeLightbox === "function" && lightboxEl.classList.contains("is-open")) closeLightbox();
                return;
            }
            var changedBrand = fam !== activeBrandId;
            activeBrandId = fam;
            var dark = detectIsDarkTheme();
            var modeStr = dark ? "dark" : "light";
            ctrl.setAttribute("data-mode", modeStr);
            ctrl.setAttribute("data-brand", activeBrandId);
            blockBarEl.setAttribute("data-mode", modeStr);
            blockBarEl.setAttribute("data-brand", activeBrandId);
            lightboxEl.setAttribute("data-mode", modeStr);
            progEl.setAttribute("data-brand", activeBrandId);
            renderBrightness();

            if (triggerEmblemEl && (changedBrand || !triggerEmblemEl.getAttribute("data-rendered-brand"))) {
                var svg = brandEmblemSVG(activeBrandId, "cws-sunburst");
                triggerEmblemEl.innerHTML = svg;
                triggerEmblemEl.setAttribute("data-rendered-brand", activeBrandId);
                if (headerEmblemEl) headerEmblemEl.innerHTML = svg;
            }

            brandPillBtns.forEach(function (btn) {
                btn.classList.toggle("is-active", btn.getAttribute("data-brand-id") === activeBrandId);
            });
            themeBtns.forEach(function (btn) {
                var m = btn.getAttribute("data-theme-mode");
                btn.classList.toggle("is-active", (m === "dark") === dark);
            });
            if ((changedActive || changedBrand) && typeof renderState === "function") {
                renderState(false);
            }
        }

        function switchBrandAndMode(brandId, toDark) {
            var famObj = getBrandMeta(brandId);
            var isSwitchingBrand = famObj.id !== activeBrandId;
            if (isSwitchingBrand) {
                var effDefFont = getEffectiveDefault();
                if (effDefFont.enFontId === "native" || effDefFont.zhFontId === "native") {
                    state.enFontId = "native";
                    state.zhFontId = "native";
                    try {
                        localStorage.removeItem(EN_FONT_KEY);
                        localStorage.removeItem(ZH_FONT_KEY);
                    } catch (e) {}
                }
            }
            var slug = toDark ? famObj.darkSlug : famObj.lightSlug;
            var menuName = toDark ? famObj.darkName : famObj.lightName;
            if (window._options) {
                window._options.theme = menuName;
                window._options.darkTheme = menuName;
                window._options.curTheme = slug;
            }
            if (window.File && typeof window.File.setTheme === "function") {
                window.File.setTheme(slug);
            } else {
                var link = document.getElementById("theme_css");
                if (link && link.href) {
                    link.setAttribute("href", link.href.replace(/\/[^\/]+\.css$/, "/" + slug + ".css"));
                }
            }
            if (window.bridge && typeof window.bridge.callHandler === "function") {
                try {
                    window.bridge.callHandler("setting.put", { key: "theme", value: menuName });
                    window.bridge.callHandler("setting.put", { key: "darkTheme", value: menuName });
                    window.bridge.callHandler("window.execForAll", "window.File && File.setTheme && File.setTheme('" + slug + "')");
                } catch (e) {}
            }
            syncThemeModeUI();
            setTimeout(syncThemeModeUI, 90);
        }

        function switchTyporaTheme(toDark) {
            switchBrandAndMode(activeBrandId || detectThemeFamily() || "claude", !!toDark);
        }

        // Self-heal inverted NSUserDefaults (e.g. theme="Claude Dark" while darkTheme="Claude")
        if (window._options && window._options.theme === "Claude Dark" && window._options.darkTheme === "Claude") {
            try {
                var activeDark = detectIsDarkTheme();
                var fixedName = activeDark ? "Claude Dark" : "Claude";
                window._options.theme = fixedName;
                window._options.darkTheme = fixedName;
                if (window.bridge && typeof window.bridge.callHandler === "function") {
                    window.bridge.callHandler("setting.put", { key: "theme", value: fixedName });
                    window.bridge.callHandler("setting.put", { key: "darkTheme", value: fixedName });
                }
            } catch (e) {}
        }

        function handleAsyncStartupSync() {
            hookThemeSwitch();
            syncThemeModeUI();
            if (isClaudeActive && typeof renderState === "function") {
                renderState(false);
            }
        }

        // ---- Cross-fade when the theme changes ----
        // 接在 File.setTheme 上，所以面板按钮、Typora 自己的主题菜单、跟随系统切换都会渐变。
        // 做法：系统先给旧画面拍一张“照片”盖在上面，后面换好新主题，再从照片慢慢变到新画面。
        var fadeJob = null; // 正在进行的切换 { to, vt, applied, next }
        function themeSlug(name) {
            return String(name).replace(/\s*([A-Z])/g, "-$1").replace(/^-/, "").toLowerCase();
        }
        function currentThemeSlug() {
            var m = /([^\\\/]+)\.css$/.exec((themeLink && themeLink.getAttribute("href")) || "");
            return m ? m[1].toLowerCase() : "";
        }
        function isSuiteTheme(slug) {
            return THEME_FAMILIES.some(function (f) { return f.lightSlug === slug || f.darkSlug === slug; });
        }
        function pause(ms) {
            return new Promise(function (resolve) { setTimeout(resolve, ms); });
        }
        // 侧栏文件名等部件自带 0.2 秒的变色动画，会比整页慢半拍，让它们直接到位。
        // 外层到位后里层才会开始自己的动画，所以要多做几轮
        function finishColorTransitions() {
            if (typeof CSSTransition !== "function" || !document.getAnimations) return;
            for (var i = 0; i < 8; i++) {
                var running = document.getAnimations().filter(function (a) {
                    return a instanceof CSSTransition && a.playState !== "finished";
                });
                if (!running.length) return;
                running.forEach(function (a) { try { a.finish(); } catch (e) {} });
            }
        }
        function newThemeReady(cssLoaded) {
            return Promise.race([cssLoaded, pause(600)]).then(function () {
                void document.body.offsetHeight; // 先排一次版，新主题的字体才会开始加载
                return Promise.race([document.fonts.ready, pause(250)]);
            }).then(function () {
                handleAsyncStartupSync();
                finishColorTransitions();
            });
        }
        function fadeParts() {
            return document.getAnimations().filter(function (a) {
                return /^::view-transition/.test((a.effect && a.effect.pseudoElement) || "");
            });
        }
        // 还没淡完又换了别的：剩下的部分加速走完，再开始下一次，画面不会突然跳
        function hurryFade() {
            fadeParts().forEach(function (a) { a.playbackRate = 3; });
        }
        // 长文档的新画面要画上一阵。动画先停在起点，等第一帧画好再走，不然一露面就已经淡了一半
        function startAfterFirstFrame(job) {
            var parts = fadeParts(), started = false;
            function start() {
                if (started || fadeJob !== job) return;
                started = true;
                parts.forEach(function (a) { a.play(); });
                if (job.next) hurryFade();
            }
            parts.forEach(function (a) { a.pause(); });
            requestAnimationFrame(function () { requestAnimationFrame(start); });
            setTimeout(start, 500);
        }
        function fadeToTheme(to, applyTheme) {
            var job = { to: to, vt: null, applied: false, next: null };
            function apply() {
                if (job.applied) return;
                job.applied = true;
                applyTheme();
            }
            function done() {
                if (fadeJob !== job) return;
                clearTimeout(guard);
                fadeJob = null;
                ctrl.classList.remove("is-fading");
                if (job.next) startSwitch(job.next.to, job.next.applyTheme);
            }
            fadeJob = job;
            ctrl.classList.add("is-fading");
            // 兜底：系统迟迟不开始或不结束时直接换好，不让切换失灵
            var guard = setTimeout(function () {
                if (job.applied) {
                    guard = setTimeout(done, 2000);
                    return;
                }
                try { job.vt.skipTransition(); } catch (e) {}
                apply();
                done();
            }, 800);
            try {
                job.vt = document.startViewTransition(function () {
                    var cssLoaded = new Promise(function (resolve) {
                        themeLink.addEventListener("load", resolve, { once: true });
                        themeLink.addEventListener("error", resolve, { once: true });
                    });
                    apply();
                    return newThemeReady(cssLoaded);
                });
                job.vt.ready.then(function () { startAfterFirstFrame(job); }).catch(function () {});
                job.vt.updateCallbackDone.catch(function () {});
                job.vt.finished.then(done, done);
            } catch (e) {
                apply();
                done();
            }
        }
        function startSwitch(to, applyTheme) {
            var from = currentThemeSlug();
            if (document.hidden || window.File._onInitTheme || from === to || !isSuiteTheme(from) || !isSuiteTheme(to)) applyTheme();
            else fadeToTheme(to, applyTheme);
        }
        function hookThemeSwitch() {
            var F = window.File;
            if (!themeLink || !F || typeof F.setTheme !== "function" || F.setTheme.__cwsFade) return;
            if (typeof document.startViewTransition !== "function") return;
            var original = F.setTheme;
            var hooked = function (name) {
                var self = this, args = arguments;
                if (!name) return original.apply(self, args); // 不带名字是 Typora 重新套用当前主题
                var to = themeSlug(name);
                var applyTheme = function () { original.apply(self, args); };
                if (!fadeJob) return startSwitch(to, applyTheme);
                if ((fadeJob.next || fadeJob).to === to) return; // 面板切换时，同一个窗口会再收到一次一样的命令
                fadeJob.next = { to: to, applyTheme: applyTheme };
                hurryFade();
            };
            hooked.__cwsFade = true;
            F.setTheme = hooked;
            cleanups.push(function () { if (F.setTheme === hooked) F.setTheme = original; });
        }
        hookThemeSwitch();

        // 淡化期间整页是一张“照片”，点到哪里系统都算点在照片上。点在面板按钮上就转给那个按钮，
        // 点在面板外照常收起面板；其他情况不做事，正文里的光标位置不会丢
        var pressOnFade = false;
        on(window, "mousedown", function (e) {
            pressOnFade = !!fadeJob && e.target === document.documentElement;
            if (!pressOnFade) return;
            e.preventDefault();
            e.stopImmediatePropagation();
        }, true);
        on(window, "click", function (e) {
            if (!pressOnFade) return;
            pressOnFade = false;
            e.preventDefault();
            e.stopImmediatePropagation();
            function under(el) {
                var r = el.getBoundingClientRect();
                return r.width > 0 && e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
            }
            var card = ctrl.querySelector(".cws-card");
            var onCard = ctrl.classList.contains("is-open") && under(card);
            var part = Array.from(ctrl.querySelectorAll("button, .cws-badge")).find(function (el) {
                return under(el) && (onCard || !card.contains(el));
            });
            if (part) part.click();
            else if (!onCard) closePanel();
        }, true);

        if (themeLink) {
            on(themeLink, "load", handleAsyncStartupSync);
            if (window.MutationObserver) {
                var mo = new MutationObserver(function () {
                    handleAsyncStartupSync();
                    setTimeout(handleAsyncStartupSync, 90);
                });
                mo.observe(themeLink, { attributes: true, attributeFilter: ["href"] });
                cleanups.push(function () { mo.disconnect(); });
            }
        }
        on(window, "load", handleAsyncStartupSync);

        function updateTrackFill(inputEl, val, min, max) {
            var ratio = ((val - min) / (max - min)) * 100;
            ratio = Math.max(0, Math.min(100, ratio));
            inputEl.style.background = "linear-gradient(90deg, var(--cws-clay) " + ratio + "%, var(--cws-track) " + ratio + "%)";
        }

        function formatFontPx(num) {
            var rounded = Math.round(num * 2) / 2;
            return (rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)) + "px";
        }

        function syncLayoutPresetHighlight(hasUserDef, hasDeviation) {
            presetsWrapEl.classList.toggle("has-user-default", !!hasUserDef);
            var userTabActive = !!hasUserDef && !hasDeviation;
            userDefTabBtn.classList.toggle("is-active", userTabActive);
            if (hasUserDef) {
                userDefTabBtn.title = "恢复我的默认预设 (" + formatPresetSummary(getEffectiveDefault()) + ")";
            }
            var effW = normWidth(state.widthPct);
            var effF = normFont(state.fontPx);
            layoutPresetBtns.forEach(function (btn) {
                if (userTabActive) {
                    btn.classList.remove("is-active");
                    return;
                }
                var id = btn.getAttribute("data-preset");
                var p = LAYOUT_PRESETS.find(function (item) { return item.id === id; });
                if (!p) return;
                var matchW = (p.width === null && effW === null) || (p.width !== null && effW === p.width);
                var pFontNorm = normFont(p.font);
                var matchF = pFontNorm === effF;
                btn.classList.toggle("is-active", matchW && matchF);
            });
        }

        function renderFoldStyles() {
            if (!isClaudeActive || !state.feat.code || foldedCids.size === 0) {
                foldOverrideStyle.textContent = "";
                return;
            }
            var selectors = [];
            foldedCids.forEach(function (cid) {
                var safe = String(cid).replace(/[^a-zA-Z0-9_-]/g, "");
                if (safe) selectors.push('#write .md-fences[cid="' + safe + '"]:not(.md-focus)');
            });
            if (!selectors.length) {
                foldOverrideStyle.textContent = "";
                return;
            }
            foldOverrideStyle.textContent = [
                "@media screen {",
                selectors.join(",\n") + " {",
                "  max-height: 112px !important;",
                "  overflow: hidden !important;",
                "  -webkit-mask-image: linear-gradient(180deg, #000 52%, rgba(0,0,0,0.12) 100%);",
                "  mask-image: linear-gradient(180deg, #000 52%, rgba(0,0,0,0.12) 100%);",
                "}",
                "}"
            ].join("\n");
        }

        function renderNumberingStyles() {
            if (!isClaudeActive || !state.feat.numbering) {
                numberingOverrideStyle.textContent = "";
                return;
            }
            numberingOverrideStyle.textContent = [
                "#write { counter-reset: cws-h2 0; }",
                "#write > h1 { counter-reset: cws-h2 0; }",
                "#write > h2 { counter-increment: cws-h2; counter-reset: cws-h3 0; }",
                "#write > h3 { counter-increment: cws-h3; counter-reset: cws-h4 0; }",
                "#write > h4 { counter-increment: cws-h4; }",
                "#write > h2::before, #write > h3::before, #write > h4::before,",
                "#write > h3.md-focus::before, #write > h4.md-focus::before {",
                "  position: static !important;",
                "  left: auto !important;",
                "  top: auto !important;",
                "  float: none !important;",
                "  border: none !important;",
                "  padding: 0 !important;",
                "  margin-right: 0.42em !important;",
                "  font-family: 'Anthropic Mono Variable', ui-monospace, monospace !important;",
                "  font-size: 0.86em !important;",
                "  font-weight: 600 !important;",
                "  line-height: inherit !important;",
                "  vertical-align: baseline !important;",
                "  color: var(--LOGO-color, #D97757) !important;",
                "  opacity: 0.85 !important;",
                "}",
                "#write > h2::before { content: counter(cws-h2) '. ' !important; }",
                "#write > h3::before, #write > h3.md-focus::before { content: counter(cws-h2) '.' counter(cws-h3) ' ' !important; }",
                "#write > h4::before, #write > h4.md-focus::before { content: counter(cws-h2) '.' counter(cws-h3) '.' counter(cws-h4) ' ' !important; }",
                ".outline-content { counter-reset: cws-oh2 0; }",
                ".outline-content .outline-h1 { counter-reset: cws-oh2 0; }",
                ".outline-content .outline-h2 { counter-increment: cws-oh2; counter-reset: cws-oh3 0; }",
                ".outline-content .outline-h3 { counter-increment: cws-oh3; counter-reset: cws-oh4 0; }",
                ".outline-content .outline-h4 { counter-increment: cws-oh4; }",
                ".outline-content .outline-h2 > .outline-item .outline-label::before { content: counter(cws-oh2) '. '; color: var(--LOGO-color, #D97757); font-family: 'Anthropic Mono Variable', ui-monospace, monospace; font-size: 0.9em; opacity: 0.85; }",
                ".outline-content .outline-h3 > .outline-item .outline-label::before { content: counter(cws-oh2) '.' counter(cws-oh3) ' '; color: var(--LOGO-color, #D97757); font-family: 'Anthropic Mono Variable', ui-monospace, monospace; font-size: 0.9em; opacity: 0.85; }",
                ".outline-content .outline-h4 > .outline-item .outline-label::before { content: counter(cws-oh2) '.' counter(cws-oh3) '.' counter(cws-oh4) ' '; color: var(--LOGO-color, #D97757); font-family: 'Anthropic Mono Variable', ui-monospace, monospace; font-size: 0.9em; opacity: 0.85; }"
            ].join("\n");
        }

        function updateReadingProgress() {
            if (!isClaudeActive || !state.feat.progress) {
                progEl.classList.remove("is-visible");
                return;
            }
            var scroller = document.body.classList.contains("typora-sourceview-on")
                ? document.querySelector("#typora-source .CodeMirror-scroll")
                : document.querySelector("content");
            if (!scroller) return;
            var maxScroll = scroller.scrollHeight - scroller.clientHeight;
            if (maxScroll <= 24) {
                progEl.classList.remove("is-visible");
                return;
            }
            var ratio = Math.max(0, Math.min(1, scroller.scrollTop / maxScroll));
            progBarInner.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
            progEl.classList.add("is-visible");
        }

        function renderState(persist) {
            if (!isClaudeActive) return;
            var screenRules = [];
            var effDef = getEffectiveDefault();
            var hasUserDef = !!userDefault;

            var curW = normWidth(state.widthPct);
            var defW = normWidth(effDef.widthPct);
            state.widthPct = curW;
            var widthCssOverride = curW !== null;
            var widthDiff = curW !== defW;
            var brandMeta = getBrandMeta(activeBrandId);
            var nativeWidthPx = brandMeta.nativeWidthPx || CLASSIC_WIDTH_PX;

            // 1. Width (CSS vs theme baseline width; UI diff vs effective default)
            var classicPct = getClassicWidthPct(nativeWidthPx);
            if (!widthCssOverride) {
                document.documentElement.style.removeProperty("--write-max-width");
                widthRange.value = String(classicPct);
                widthValEl.textContent = nativeWidthPx + "px";
                updateTrackFill(widthRange, classicPct, MIN_WIDTH, MAX_WIDTH);
                if (persist) {
                    try {
                        if (hasUserDef && defW !== null) localStorage.setItem(WIDTH_KEY, "auto");
                        else localStorage.removeItem(WIDTH_KEY);
                    } catch (e) {}
                }
            } else {
                var wCss = curW + "%";
                document.documentElement.style.setProperty("--write-max-width", wCss);
                screenRules.push("  #write { max-width: " + wCss + " !important; }");
                screenRules.push("  #typora-source .CodeMirror-lines { max-width: " + wCss + " !important; }");
                screenRules.push("  .ty-table-edit { max-width: 100% !important; }");
                widthRange.value = String(curW);
                widthValEl.textContent = wCss;
                updateTrackFill(widthRange, curW, MIN_WIDTH, MAX_WIDTH);
                if (persist) { try { localStorage.setItem(WIDTH_KEY, String(curW)); } catch (e) {} }
            }
            widthValEl.classList.toggle("is-modified", widthDiff);
            widthValEl.title = "点击恢复默认宽度 (" + (defW === null ? ("原版 " + nativeWidthPx + "px") : (defW + "%")) + ")";
            var origLayoutPresetBtn = ctrl.querySelector('.cws-preset-btn[data-preset="default"]');
            if (origLayoutPresetBtn) {
                origLayoutPresetBtn.title = brandMeta.label + " 原版经典栏宽 (" + nativeWidthPx + "px · 16px)";
            }

            // 2. Font Size
            var curF = normFont(state.fontPx);
            var defF = normFont(effDef.fontPx);
            state.fontPx = curF;
            var fontCssOverride = curF !== null;
            var fontDiff = curF !== defF;

            if (!fontCssOverride) {
                fontRange.value = String(DEFAULT_FONT);
                fontValEl.textContent = DEFAULT_FONT + "px";
                updateTrackFill(fontRange, DEFAULT_FONT, MIN_FONT, MAX_FONT);
                if (persist) {
                    try {
                        if (hasUserDef && defF !== null) localStorage.setItem(FONT_KEY, "default");
                        else localStorage.removeItem(FONT_KEY);
                    } catch (e) {}
                }
            } else {
                var fCss = formatFontPx(curF);
                screenRules.push("  html { font-size: " + fCss + " !important; }");
                fontRange.value = String(curF);
                fontValEl.textContent = fCss;
                updateTrackFill(fontRange, curF, MIN_FONT, MAX_FONT);
                if (persist) { try { localStorage.setItem(FONT_KEY, String(curF)); } catch (e) {} }
            }
            fontValEl.classList.toggle("is-modified", fontDiff);
            fontValEl.title = "点击恢复默认字号 (" + (defF === null ? (DEFAULT_FONT + "px") : formatFontPx(defF)) + ")";

            // 2b. Page Brightness (light themes only)
            var curB = normBright(state.brightPct);
            var defB = normBright(effDef.brightPct);
            state.brightPct = curB;
            var brightDiff = !detectIsDarkTheme() && curB !== defB;
            var shownB = curB === null ? MAX_BRIGHT : curB;
            brightRange.value = String(shownB);
            brightValEl.textContent = shownB + "%";
            updateTrackFill(brightRange, shownB, MIN_BRIGHT, MAX_BRIGHT);
            brightValEl.classList.toggle("is-modified", brightDiff);
            brightValEl.title = "点击恢复默认亮度 (" + (defB === null ? MAX_BRIGHT : defB) + "%)";
            renderBrightness();
            if (persist) {
                try {
                    if (curB !== null) localStorage.setItem(BRIGHT_KEY, String(curB));
                    else if (hasUserDef && defB !== null) localStorage.setItem(BRIGHT_KEY, "auto");
                    else localStorage.removeItem(BRIGHT_KEY);
                } catch (e) {}
            }

            // 3. Line Height
            var lhObj = LINE_HEIGHTS.find(function (x) { return x.id === state.lineHeightId; }) || LINE_HEIGHTS[0];
            state.lineHeightId = lhObj.id;
            var lhDiff = lhObj.id !== effDef.lineHeightId;
            lhBtns.forEach(function (btn) {
                btn.classList.toggle("is-active", btn.getAttribute("data-lh") === lhObj.id);
            });
            if (lhObj.val) {
                screenRules.push("  #write p, #write li, #write blockquote { line-height: " + lhObj.val + " !important; }");
                if (persist) { try { localStorage.setItem(LH_KEY, lhObj.id); } catch (e) {} }
            } else if (persist) {
                try {
                    if (hasUserDef && effDef.lineHeightId !== "compact") localStorage.setItem(LH_KEY, "compact");
                    else localStorage.removeItem(LH_KEY);
                } catch (e) {}
            }

            overrideStyle.textContent = screenRules.length ? "@media screen {\n" + screenRules.join("\n") + "\n}" : "";

            // 4. Font Pairing (Brand-Native Typography vs Explicit Custom Override)
            var normEn = normEnFontId(state.enFontId);
            var normZh = normZhFontId(state.zhFontId);
            var isNativeFont = (normEn === "native" || normZh === "native");
            var enObj = null;
            var zhObj = null;
            if (isNativeFont) {
                state.enFontId = "native";
                state.zhFontId = "native";
            } else {
                enObj = EN_FONTS.find(function (x) { return x.id === normEn; }) || EN_FONTS[0];
                zhObj = ZH_FONTS.find(function (x) { return x.id === normZh; }) || ZH_FONTS[0];
                state.enFontId = enObj.id;
                state.zhFontId = zhObj.id;
            }

            enChipBtns.forEach(function (btn) {
                var chipId = btn.getAttribute("data-en");
                btn.classList.toggle("is-active", !isNativeFont && chipId === state.enFontId);
                btn.classList.toggle("is-native-hint", isNativeFont && chipId === brandMeta.nativeEnChip);
            });
            zhChipBtns.forEach(function (btn) {
                var chipId = btn.getAttribute("data-zh");
                btn.classList.toggle("is-active", !isNativeFont && chipId === state.zhFontId);
                btn.classList.toggle("is-native-hint", isNativeFont && chipId === brandMeta.nativeZhChip);
            });

            var matchedFontPreset = FONT_PRESETS.find(function (fp) {
                return fp.en === state.enFontId && fp.zh === state.zhFontId;
            });
            fontPresetBtns.forEach(function (btn) {
                btn.classList.toggle("is-active", !!matchedFontPreset && btn.getAttribute("data-fp") === matchedFontPreset.id);
            });

            var fontPairDiff = (state.enFontId !== effDef.enFontId) || (state.zhFontId !== effDef.zhFontId);
            if (isNativeFont) {
                fontPairBadgeEl.textContent = brandMeta.nativeFontTitle;
            } else {
                fontPairBadgeEl.textContent = matchedFontPreset ? matchedFontPreset.title : (enObj.label + " + " + zhObj.label);
            }
            fontPairBadgeEl.classList.toggle("is-modified", fontPairDiff);
            fontPairBadgeEl.title = isNativeFont
                ? ("当前主题原生字体：" + brandMeta.nativeFontDetail)
                : ("点击恢复默认字体搭配 (" + describeFontPair(effDef.enFontId, effDef.zhFontId, activeBrandId) + ")");

            if (isNativeFont) {
                fontOverrideStyle.textContent = "";
                if (persist) {
                    try {
                        if (hasUserDef && effDef.enFontId !== "native") {
                            localStorage.setItem(EN_FONT_KEY, "native");
                            localStorage.setItem(ZH_FONT_KEY, "native");
                        } else {
                            localStorage.removeItem(EN_FONT_KEY);
                            localStorage.removeItem(ZH_FONT_KEY);
                        }
                    } catch (e) {}
                }
            } else {
                var customStack = enObj.stack + ", " + zhObj.stack;
                fontOverrideStyle.textContent = "#write, #write h1, #write h2, #write h3, #write h4, #write h5, #write h6 { font-family: " + customStack + " !important; }";
                if (persist) {
                    try { localStorage.setItem(EN_FONT_KEY, enObj.id); localStorage.setItem(ZH_FONT_KEY, zhObj.id); } catch (e) {}
                }
            }

            // 5. Feature Toggle UI & Styles
            featBtns.forEach(function (btn) {
                var k = btn.getAttribute("data-feat");
                btn.classList.toggle("is-on", !!state.feat[k]);
            });
            renderFoldStyles();
            renderNumberingStyles();
            updateReadingProgress();
            if (!state.feat.code && !state.feat.math) hideBlockBar();

            var featDiff = ["code", "math", "lightbox", "progress", "numbering"].some(function (k) {
                return !!state.feat[k] !== !!effDef.feat[k];
            });
            var hasDeviation = widthDiff || fontDiff || brightDiff || fontPairDiff || lhDiff || featDiff;
            ctrl.classList.toggle("has-custom", hasDeviation);

            var effSummary = formatPresetSummary(userDefault || FACTORY_DEFAULT);
            resetAllEl.title = hasUserDef
                ? ("恢复至我的默认预设 (" + effSummary + ")")
                : "重置版式、字体和亮度（功能开关不变）";

            // 6. Floating Trigger Pill Tag
            if (!hasDeviation) {
                triggerTagEl.textContent = "默认";
            } else {
                var parts = [];
                if (fontPairDiff) parts.push(matchedFontPreset ? matchedFontPreset.label : (zhObj ? zhObj.label : "原生"));
                if (widthDiff) parts.push(curW === null ? (nativeWidthPx + "px") : (curW + "%"));
                if (fontDiff) parts.push(formatFontPx(curF === null ? DEFAULT_FONT : curF).replace("px", ""));
                if (brightDiff) parts.push("亮" + shownB + "%");
                if (!parts.length && lhDiff) parts.push(lhObj.display);
                triggerTagEl.textContent = parts.length ? parts.join("·") : "已调";
            }
            triggerEl.title = hasUserDef
                ? ("点击展开阅读版式面板 · 我的默认：" + effSummary + " (⌥⇧W 隐藏图标)")
                : "点击展开阅读版式面板 (⌥⇧W 隐藏图标)";

            // 7. Sync Default Preset Management UI (Bottom Bar + More Drawer)
            defStatusBadgeEl.textContent = hasUserDef ? "自定义预设" : "官方初始";
            defStatusBadgeEl.classList.toggle("is-modified", hasUserDef);
            defSummaryEl.textContent = effSummary;
            defSummaryEl.title = (hasUserDef ? "我的默认预设：" : "官方初始默认：") + effSummary;
            defFactoryBtn.disabled = !hasUserDef;
            autoApplyDefBtn.classList.toggle("is-on", !!autoApplyDefault);

            quickDefBtn.classList.remove("is-can-save", "is-saved-state", "is-feedback");
            if (defFeedbackMode === "saved") {
                quickDefBtn.textContent = "✓ 已设为默认";
                quickDefBtn.classList.add("is-feedback");
                defSaveBtn.textContent = "✓ 已保存为默认";
            } else if (defFeedbackMode === "factory") {
                quickDefBtn.textContent = "✓ 已恢复初始";
                quickDefBtn.classList.add("is-feedback");
                defSaveBtn.textContent = "★ 将当前设为默认";
            } else if (hasUserDef && !hasDeviation) {
                quickDefBtn.textContent = "★ 已是默认";
                quickDefBtn.classList.add("is-saved-state");
                quickDefBtn.title = "当前已是你的自定义默认预设（可在「更多功能」中恢复官方初始）";
                defSaveBtn.textContent = "✓ 当前已是默认";
            } else {
                quickDefBtn.textContent = "★ 设为默认";
                if (hasDeviation) quickDefBtn.classList.add("is-can-save");
                quickDefBtn.title = "将当前版式、字体与开关保存为我的默认预设";
                defSaveBtn.textContent = hasUserDef ? "★ 更新为默认预设" : "★ 将当前设为默认";
            }

            syncLayoutPresetHighlight(hasUserDef, hasDeviation);
        }

        // 开关单独存，不跟着版式一起写：不然开得早的窗口调一下亮度，就会用旧值盖掉别的窗口刚打开的开关
        var FEAT_KEYS = {
            code: FEAT_CODE_KEY,
            math: FEAT_MATH_KEY,
            lightbox: FEAT_LIGHTBOX_KEY,
            progress: FEAT_PROGRESS_KEY,
            numbering: FEAT_NUM_KEY
        };
        function saveFeats(names) {
            try {
                names.forEach(function (k) { localStorage.setItem(FEAT_KEYS[k], state.feat[k] ? "1" : "0"); });
            } catch (e) {}
        }

        function applyPresetToState(presetObj, persist) {
            var p = clonePreset(presetObj);
            state.widthPct = p.widthPct;
            state.fontPx = p.fontPx;
            state.brightPct = p.brightPct;
            state.lineHeightId = p.lineHeightId;
            state.enFontId = p.enFontId;
            state.zhFontId = p.zhFontId;
            state.feat.code = p.feat.code;
            state.feat.math = p.feat.math;
            state.feat.lightbox = p.feat.lightbox;
            state.feat.progress = p.feat.progress;
            state.feat.numbering = p.feat.numbering;
            if (persist && userDefault) saveFeats(Object.keys(FEAT_KEYS));
            foldedCids.clear();
            renderState(!!persist);
        }

        function triggerDefFeedback(mode) {
            defFeedbackMode = mode;
            if (defFeedbackTimer) clearTimeout(defFeedbackTimer);
            renderState(false);
            defFeedbackTimer = setTimeout(function () {
                defFeedbackMode = "";
                defFeedbackTimer = null;
                renderState(false);
            }, 1400);
        }

        function saveCurrentAsUserDefault() {
            userDefault = clonePreset(state);
            try {
                localStorage.setItem(USER_DEFAULT_KEY, JSON.stringify(userDefault));
            } catch (e) {}
            saveFeats(Object.keys(FEAT_KEYS));
            renderState(true);
            triggerDefFeedback("saved");
        }

        function restoreFactoryDefault() {
            userDefault = null;
            try {
                localStorage.removeItem(USER_DEFAULT_KEY);
            } catch (e) {}
            applyPresetToState(getEffectiveDefault(), true);
            triggerDefFeedback("factory");
        }

        // Load persisted preferences (unless user enabled "auto-apply default on new window")
        try {
            if (localStorage.getItem(HIDDEN_KEY) === "1") ctrl.classList.add("is-user-hidden");
            if (!autoApplyDefault) {
                var sw = localStorage.getItem(WIDTH_KEY);
                if (sw === "auto") state.widthPct = null;
                else if (sw !== null && sw !== "" && !isNaN(Number(sw))) state.widthPct = normWidth(sw);

                var sf = localStorage.getItem(FONT_KEY);
                if (sf === "default") state.fontPx = null;
                else if (sf !== null && sf !== "" && !isNaN(Number(sf))) state.fontPx = normFont(sf);

                var sb = localStorage.getItem(BRIGHT_KEY);
                if (sb === "auto") state.brightPct = null;
                else if (sb !== null && sb !== "" && !isNaN(Number(sb))) state.brightPct = normBright(sb);

                var sLh = localStorage.getItem(LH_KEY);
                if (sLh) state.lineHeightId = sLh;

                var sEn = localStorage.getItem(EN_FONT_KEY);
                if (sEn) state.enFontId = normEnFontId(sEn);

                var sZh = localStorage.getItem(ZH_FONT_KEY);
                if (sZh) state.zhFontId = normZhFontId(sZh);
            }
            if (!autoApplyDefault || !userDefault) {
                state.feat.code = getBoolStorage(FEAT_CODE_KEY, state.feat.code);
                state.feat.math = getBoolStorage(FEAT_MATH_KEY, state.feat.math);
                state.feat.lightbox = getBoolStorage(FEAT_LIGHTBOX_KEY, state.feat.lightbox);
                state.feat.progress = getBoolStorage(FEAT_PROGRESS_KEY, state.feat.progress);
                state.feat.numbering = getBoolStorage(FEAT_NUM_KEY, state.feat.numbering);
            }
        } catch (e) {}

        syncThemeModeUI();
        if (autoApplyDefault && userDefault) saveFeats(Object.keys(FEAT_KEYS));
        renderState(autoApplyDefault);
        var bootTimer1 = setTimeout(handleAsyncStartupSync, 150);
        var bootTimer2 = setTimeout(handleAsyncStartupSync, 420);
        cleanups.push(function () { clearTimeout(bootTimer1); clearTimeout(bootTimer2); });

        // ---- Click-to-Toggle Progressive Panel Interaction ----
        function setMoreOpen(open) {
            ctrl.classList.toggle("is-more-open", !!open);
            moreTextEl.textContent = open ? "收起更多" : "更多功能";
            var cardEl = ctrl.querySelector(".cws-card");
            cardEl.scrollTop = open ? cardEl.scrollHeight : 0;
        }

        function openBasicPanel() {
            syncThemeModeUI();
            if (state.widthPct === null) {
                var cp = getClassicWidthPct(getBrandMeta(activeBrandId).nativeWidthPx);
                widthRange.value = String(cp);
                updateTrackFill(widthRange, cp, MIN_WIDTH, MAX_WIDTH);
            }
            setMoreOpen(false); // Always open clean basic tier first
            ctrl.classList.add("is-open");
        }

        function closePanel() {
            ctrl.classList.remove("is-open");
            setMoreOpen(false);
        }

        on(triggerEl, "mousedown", function (e) { e.preventDefault(); });
        on(triggerEl, "click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (ctrl.classList.contains("is-open")) {
                closePanel();
            } else {
                openBasicPanel();
            }
        });

        on(moreBtnEl, "click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            setMoreOpen(!ctrl.classList.contains("is-more-open"));
        });

        on(document, "mousedown", function (e) {
            if (ctrl.classList.contains("is-open") && !ctrl.contains(e.target)) {
                closePanel();
            }
        });

        ctrl.querySelectorAll("button, .cws-badge").forEach(function (el) {
            on(el, "mousedown", function (e) { e.preventDefault(); });
        });

        // Quick Jump Top / Bottom
        function smoothJump(toBottom) {
            var scroller = document.body.classList.contains("typora-sourceview-on")
                ? document.querySelector("#typora-source .CodeMirror-scroll")
                : document.querySelector("content");
            if (!scroller) return;
            scroller.scrollTo({
                top: toBottom ? scroller.scrollHeight : 0,
                behavior: "smooth"
            });
        }
        on(jumpTopBtn, "click", function () { smoothJump(false); });
        on(jumpBottomBtn, "click", function () { smoothJump(true); });

        // Theme, Brand, Presets, Fonts, Line Height & Feature bindings
        brandPillBtns.forEach(function (btn) {
            on(btn, "click", function () {
                var targetBrand = btn.getAttribute("data-brand-id");
                switchBrandAndMode(targetBrand, detectIsDarkTheme());
            });
        });

        themeBtns.forEach(function (btn) {
            on(btn, "click", function () {
                switchTyporaTheme(btn.getAttribute("data-theme-mode") === "dark");
            });
        });

        on(userDefTabBtn, "click", function () {
            applyPresetToState(getEffectiveDefault(), true);
        });

        on(quickDefBtn, "click", function () {
            saveCurrentAsUserDefault();
        });

        on(defSaveBtn, "click", function () {
            saveCurrentAsUserDefault();
        });

        on(defFactoryBtn, "click", function () {
            if (!userDefault) return;
            restoreFactoryDefault();
        });

        on(autoApplyDefBtn, "click", function () {
            autoApplyDefault = !autoApplyDefault;
            try {
                localStorage.setItem(AUTO_APPLY_DEF_KEY, autoApplyDefault ? "1" : "0");
            } catch (e) {}
            renderState(false);
        });

        layoutPresetBtns.forEach(function (btn) {
            on(btn, "click", function () {
                var p = LAYOUT_PRESETS.find(function (item) { return item.id === btn.getAttribute("data-preset"); });
                if (!p) return;
                state.widthPct = p.width;
                state.fontPx = p.font;
                renderState(true);
            });
        });

        lhBtns.forEach(function (btn) {
            on(btn, "click", function () {
                state.lineHeightId = btn.getAttribute("data-lh");
                renderState(true);
            });
        });

        fontPresetBtns.forEach(function (btn) {
            on(btn, "click", function () {
                var fp = FONT_PRESETS.find(function (item) { return item.id === btn.getAttribute("data-fp"); });
                if (!fp) return;
                state.enFontId = fp.en;
                state.zhFontId = fp.zh;
                renderState(true);
            });
        });

        on(fontPairBadgeEl, "click", function () {
            var d = getEffectiveDefault();
            state.enFontId = d.enFontId;
            state.zhFontId = d.zhFontId;
            renderState(true);
        });

        enChipBtns.forEach(function (btn) {
            on(btn, "click", function () {
                if (state.zhFontId === "native") {
                    state.zhFontId = getBrandMeta(activeBrandId).nativeZhChip;
                }
                state.enFontId = btn.getAttribute("data-en");
                renderState(true);
            });
        });

        zhChipBtns.forEach(function (btn) {
            on(btn, "click", function () {
                if (state.enFontId === "native") {
                    state.enFontId = getBrandMeta(activeBrandId).nativeEnChip;
                }
                state.zhFontId = btn.getAttribute("data-zh");
                renderState(true);
            });
        });

        featBtns.forEach(function (btn) {
            on(btn, "click", function () {
                var k = btn.getAttribute("data-feat");
                state.feat[k] = !state.feat[k];
                saveFeats([k]);
                renderState(true);
            });
        });

        // Sliders
        function bindRangeDrag(inputEl, onVal) {
            var raf = null;
            on(inputEl, "input", function () {
                var v = Number(inputEl.value);
                if (raf) cancelAnimationFrame(raf);
                raf = requestAnimationFrame(function () {
                    onVal(v);
                    raf = null;
                });
            });
            on(inputEl, "change", function () {
                onVal(Number(inputEl.value));
            });
        }

        bindRangeDrag(widthRange, function (v) { state.widthPct = v; renderState(true); });
        on(widthDecBtn, "click", function () {
            var cur = state.widthPct === null ? getClassicWidthPct(getBrandMeta(activeBrandId).nativeWidthPx) : state.widthPct;
            state.widthPct = Math.max(MIN_WIDTH, cur - 2);
            renderState(true);
        });
        on(widthIncBtn, "click", function () {
            var cur = state.widthPct === null ? getClassicWidthPct(getBrandMeta(activeBrandId).nativeWidthPx) : state.widthPct;
            state.widthPct = Math.min(MAX_WIDTH, cur + 2);
            renderState(true);
        });
        on(widthValEl, "click", function () { state.widthPct = getEffectiveDefault().widthPct; renderState(true); });
        on(widthSection, "wheel", function (e) {
            e.preventDefault();
            e.stopPropagation();
            var cur = state.widthPct === null ? getClassicWidthPct(getBrandMeta(activeBrandId).nativeWidthPx) : state.widthPct;
            state.widthPct = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, cur + (e.deltaY < 0 ? 1 : -1)));
            renderState(true);
        }, { passive: false });

        bindRangeDrag(fontRange, function (v) { state.fontPx = v; renderState(true); });
        on(fontDecBtn, "click", function () {
            var cur = state.fontPx === null ? DEFAULT_FONT : state.fontPx;
            state.fontPx = Math.max(MIN_FONT, cur - 0.5);
            renderState(true);
        });
        on(fontIncBtn, "click", function () {
            var cur = state.fontPx === null ? DEFAULT_FONT : state.fontPx;
            state.fontPx = Math.min(MAX_FONT, cur + 0.5);
            renderState(true);
        });
        on(fontValEl, "click", function () { state.fontPx = getEffectiveDefault().fontPx; renderState(true); });
        on(fontSection, "wheel", function (e) {
            e.preventDefault();
            e.stopPropagation();
            var cur = state.fontPx === null ? DEFAULT_FONT : state.fontPx;
            state.fontPx = Math.max(MIN_FONT, Math.min(MAX_FONT, cur + (e.deltaY < 0 ? 0.5 : -0.5)));
            renderState(true);
        }, { passive: false });

        bindRangeDrag(brightRange, function (v) { state.brightPct = v; renderState(true); });
        function stepBrightness(delta) {
            var cur = state.brightPct === null ? MAX_BRIGHT : state.brightPct;
            state.brightPct = Math.max(MIN_BRIGHT, Math.min(MAX_BRIGHT, cur + delta));
            renderState(true);
        }
        on(brightDecBtn, "click", function () { stepBrightness(-5); });
        on(brightIncBtn, "click", function () { stepBrightness(5); });
        on(brightValEl, "click", function () { state.brightPct = getEffectiveDefault().brightPct; renderState(true); });
        on(brightSection, "wheel", function (e) {
            e.preventDefault();
            e.stopPropagation();
            stepBrightness(e.deltaY < 0 ? 1 : -1);
        }, { passive: false });

        on(resetAllEl, "click", function () {
            applyPresetToState(getEffectiveDefault(), true);
        });

        // ---- Singleton Code Block & Math Block Floating Toolbar ----
        var activeBlockEl = null;
        var activeBlockKind = ""; // "code" | "math"
        var copyFeedbackTimer = null;

        function hideBlockBar() {
            activeBlockEl = null;
            activeBlockKind = "";
            blockBarEl.classList.remove("is-visible");
        }

        // 双指捏合放大、画面挪开以后，代码框的坐标从看得见的那一块算起，固定定位的按钮条却从整页左上角算起。
        // 所以放大时先放上去，量出两边差多少，再补回来；画面没再挪动就沿用上次的结果，滚动时不用每帧都量
        var viewShift = { key: "", x: 0, y: 0 };
        function placeInView(el, left, top) {
            var vv = window.visualViewport;
            if (vv && vv.scale !== 1) {
                var key = [vv.scale, vv.offsetLeft, vv.offsetTop, vv.pageLeft, vv.pageTop].join();
                if (key !== viewShift.key) {
                    el.style.left = left + "px";
                    el.style.top = top + "px";
                    var r = el.getBoundingClientRect();
                    if (r.width) viewShift = { key: key, x: left - r.left, y: top - r.top };
                }
                left = Math.round(left + viewShift.x);
                top = Math.round(top + viewShift.y);
            }
            el.style.left = left + "px";
            el.style.top = top + "px";
        }

        function positionBlockBar() {
            if (!activeBlockEl || !document.body.contains(activeBlockEl)) {
                hideBlockBar();
                return;
            }
            var rect = activeBlockEl.getBoundingClientRect();
            if (rect.bottom < 36 || rect.top > window.innerHeight - 24 || rect.width < 60) {
                blockBarEl.classList.remove("is-visible");
                return;
            }
            var barW = blockBarEl.offsetWidth || (activeBlockKind === "code" ? 96 : 72);
            if (activeBlockKind === "code") {
                // 放大后代码框右边可能伸到窗口外，按钮条就停在窗口边上，不会跟着看不见
                placeInView(blockBarEl, Math.round(Math.min(rect.right, window.innerWidth) - barW - 10), Math.max(8, Math.round(rect.top + 8)));
            } else {
                // Math block: place top-left inside block so it never collides with Typora's native top-right Math edit tooltip
                placeInView(blockBarEl, Math.round(Math.max(rect.left, 0) + 8), Math.max(8, Math.round(rect.top + 4)));
            }
            blockBarEl.classList.add("is-visible");
        }

        function showBlockBarFor(el, kind) {
            if (activeBlockEl === el && activeBlockKind === kind && blockBarEl.classList.contains("is-visible")) return;
            activeBlockEl = el;
            activeBlockKind = kind;
            if (copyFeedbackTimer) {
                clearTimeout(copyFeedbackTimer);
                copyFeedbackTimer = null;
            }
            cbbCopyBtn.classList.remove("is-copied");
            if (kind === "code") {
                cbbCopyBtn.textContent = "复制";
                var cid = el.getAttribute("cid") || "";
                var isFolded = cid && foldedCids.has(cid);
                var canFold = isFolded || el.offsetHeight > 145;
                cbbFoldBtn.style.display = canFold ? "inline-flex" : "none";
                cbbFoldBtn.textContent = isFolded ? "展开" : "折叠";
            } else {
                cbbCopyBtn.textContent = "复制 TeX";
                cbbFoldBtn.style.display = "none";
            }
            positionBlockBar();
        }

        on(document, "mouseover", function (e) {
            if (!isClaudeActive || (!state.feat.code && !state.feat.math)) return;
            var t = e.target;
            if (!t || !t.closest) return;
            if (blockBarEl.contains(t)) return;

            if (state.feat.code) {
                var fence = t.closest("#write .md-fences:not(.md-fences-advanced)");
                if (fence) {
                    showBlockBarFor(fence, "code");
                    return;
                }
            }
            if (state.feat.math) {
                var math = t.closest("#write .md-math-block:not(.md-rawblock-on-edit)");
                if (math) {
                    showBlockBarFor(math, "math");
                    return;
                }
            }
            if (activeBlockEl) {
                hideBlockBar();
            }
        }, { passive: true });

        on(cbbCopyBtn, "mousedown", function (e) { e.preventDefault(); e.stopPropagation(); });
        on(cbbCopyBtn, "click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (!activeBlockEl) return;
            var txt = readBlockSourceText(activeBlockEl);
            if (activeBlockKind === "math") txt = txt.trim();
            copyPlainText(txt);
            cbbCopyBtn.textContent = "✓ 已复制";
            cbbCopyBtn.classList.add("is-copied");
            positionBlockBar();
            if (copyFeedbackTimer) clearTimeout(copyFeedbackTimer);
            var savedKind = activeBlockKind;
            copyFeedbackTimer = setTimeout(function () {
                cbbCopyBtn.classList.remove("is-copied");
                cbbCopyBtn.textContent = savedKind === "math" ? "复制 TeX" : "复制";
                if (activeBlockEl) positionBlockBar();
            }, 1300);
        });

        on(cbbFoldBtn, "mousedown", function (e) { e.preventDefault(); e.stopPropagation(); });
        on(cbbFoldBtn, "click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (!activeBlockEl || activeBlockKind !== "code") return;
            var cid = activeBlockEl.getAttribute("cid");
            if (!cid) return;
            if (foldedCids.has(cid)) {
                foldedCids.delete(cid);
                cbbFoldBtn.textContent = "折叠";
            } else {
                foldedCids.add(cid);
                cbbFoldBtn.textContent = "展开";
                if (activeBlockEl.classList.contains("md-focus")) {
                    var cmInput = activeBlockEl.querySelector("textarea");
                    if (cmInput && typeof cmInput.blur === "function") cmInput.blur();
                    activeBlockEl.classList.remove("md-focus");
                }
            }
            renderFoldStyles();
            requestAnimationFrame(positionBlockBar);
        });

        // ---- Scroll Listener (Reading Progress + Block Bar Follow, supports Source Mode too) ----
        var scrollRaf = null;
        function handleScroll(e) {
            if (e && e.target instanceof Node && ctrl.contains(e.target)) return;
            if (scrollRaf) return;
            scrollRaf = requestAnimationFrame(function () {
                scrollRaf = null;
                updateReadingProgress();
                if (activeBlockEl) positionBlockBar();
            });
        }
        on(document, "scroll", handleScroll, { capture: true, passive: true });
        on(window, "resize", handleScroll, { passive: true });
        // 正文的大小或边距一变（缩放后有 0.4 秒过渡、图片晚到、开合侧栏），代码框就会移动，按钮条和进度条要跟着更新
        if (window.ResizeObserver) {
            var layoutObserver = new ResizeObserver(function () { handleScroll(); });
            document.querySelectorAll("#write, content").forEach(function (el) { layoutObserver.observe(el, { box: "border-box" }); });
            cleanups.push(function () { layoutObserver.disconnect(); });
        }
        setTimeout(updateReadingProgress, 200);

        // ---- Image HD Lightbox (Double-Click or Option+Click) ----
        var lbImg = lightboxEl.querySelector(".clb-img");
        var lbZoomLabel = lightboxEl.querySelector(".clb-zoom-label");
        var lbScale = 1;
        var lbTx = 0;
        var lbTy = 0;
        var lbPanning = false;
        var lbStartX = 0;
        var lbStartY = 0;

        function applyLbTransform() {
            lbImg.style.transform = "translate3d(" + lbTx + "px, " + lbTy + "px, 0) scale(" + lbScale.toFixed(3) + ")";
            lbZoomLabel.textContent = Math.round(lbScale * 100) + "%";
        }

        function openLightbox(src) {
            if (!src) return;
            syncThemeModeUI();
            lbImg.src = src;
            lbScale = 1;
            lbTx = 0;
            lbTy = 0;
            applyLbTransform();
            lightboxEl.classList.add("is-open");
        }

        function closeLightbox() {
            lightboxEl.classList.remove("is-open");
            lbPanning = false;
            lbImg.classList.remove("is-panning");
            setTimeout(function () {
                if (!lightboxEl.classList.contains("is-open")) lbImg.removeAttribute("src");
            }, 200);
        }

        function isPreviewableImage(img) {
            if (!img || !img.src || !img.getAttribute("src")) return false;
            if (img.complete && typeof img.naturalWidth === "number" && img.naturalWidth === 0) return false;
            return true;
        }

        on(document, "dblclick", function (e) {
            if (!isClaudeActive || !state.feat.lightbox) return;
            var img = e.target && e.target.closest && e.target.closest("#write img");
            if (isPreviewableImage(img)) {
                e.preventDefault();
                e.stopPropagation();
                openLightbox(img.src);
            }
        }, true);

        on(document, "click", function (e) {
            if (!isClaudeActive || !state.feat.lightbox || !e.altKey) return;
            var img = e.target && e.target.closest && e.target.closest("#write img");
            if (isPreviewableImage(img)) {
                e.preventDefault();
                e.stopPropagation();
                openLightbox(img.src);
            }
        }, true);

        on(lightboxEl, "click", function (e) {
            if (e.target === lightboxEl) closeLightbox();
        });
        on(lightboxEl.querySelector(".clb-close"), "click", closeLightbox);
        on(lightboxEl.querySelector(".clb-reset"), "click", function () {
            lbScale = 1; lbTx = 0; lbTy = 0; applyLbTransform();
        });
        on(lightboxEl.querySelector(".clb-in"), "click", function () {
            lbScale = Math.min(6, lbScale * 1.25); applyLbTransform();
        });
        on(lightboxEl.querySelector(".clb-out"), "click", function () {
            lbScale = Math.max(0.35, lbScale / 1.25); applyLbTransform();
        });
        on(lightboxEl, "wheel", function (e) {
            if (!lightboxEl.classList.contains("is-open")) return;
            e.preventDefault();
            var factor = e.deltaY < 0 ? 1.12 : (1 / 1.12);
            lbScale = Math.max(0.35, Math.min(6, lbScale * factor));
            applyLbTransform();
        }, { passive: false });

        on(lbImg, "mousedown", function (e) {
            e.preventDefault();
            lbPanning = true;
            lbStartX = e.clientX - lbTx;
            lbStartY = e.clientY - lbTy;
            lbImg.classList.add("is-panning");
        });
        on(window, "mousemove", function (e) {
            if (!lbPanning) return;
            lbTx = e.clientX - lbStartX;
            lbTy = e.clientY - lbStartY;
            applyLbTransform();
        }, { passive: true });
        on(window, "mouseup", function () {
            if (lbPanning) {
                lbPanning = false;
                lbImg.classList.remove("is-panning");
            }
        });

        // ---- Keyboard Shortcuts & Memory-Boolean Typing Fade ----
        var typingFaded = false;
        on(document, "keydown", function (e) {
            if (!isClaudeActive) return;
            if (e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && e.code === "KeyW") {
                e.preventDefault();
                var nowHidden = ctrl.classList.toggle("is-user-hidden");
                if (nowHidden) closePanel();
                try { localStorage.setItem(HIDDEN_KEY, nowHidden ? "1" : "0"); } catch (err) {}
                return;
            }
            if (e.key === "Escape") {
                if (lightboxEl.classList.contains("is-open")) {
                    e.preventDefault();
                    e.stopPropagation();
                    closeLightbox();
                    return;
                }
                if (ctrl.classList.contains("is-open")) {
                    e.preventDefault();
                    closePanel();
                    return;
                }
            }
            if (!typingFaded && !e.metaKey && !e.ctrlKey && !e.altKey) {
                typingFaded = true;
                ctrl.classList.add("is-typing");
                if (activeBlockEl) hideBlockBar();
            }
        }, true);

        on(document, "mousemove", function () {
            if (typingFaded) {
                typingFaded = false;
                ctrl.classList.remove("is-typing");
            }
        }, { passive: true });

        window.__claudeSuiteCleanup = function () {
            if (copyFeedbackTimer) clearTimeout(copyFeedbackTimer);
            if (defFeedbackTimer) clearTimeout(defFeedbackTimer);
            if (scrollRaf) cancelAnimationFrame(scrollRaf);
            cleanups.forEach(function (fn) { try { fn(); } catch (e) {} });
            cleanups = [];
        };
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
