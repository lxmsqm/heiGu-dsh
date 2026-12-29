/** heiGu-dsh client — TS mirror of lib/client.js. */
/**
 * heiGu-dsh — Client half (dsh.client web bundle).
 *
 * Two layers, both reaching the host via same-origin fetch (see lib/index.js):
 *
 * 1. Native contextMenus (ctx.contextMenus.register):
 *    - target:'file'      → "多选" + "删除"
 *    - target:'directory' → "多选" + "删除文件夹" + "清空文件夹内全部文件"
 *    The "多选" item enters multi-select mode: the right-clicked row is selected,
 *    then PLAIN clicks on other file-tree rows toggle them into/out of the
 *    selection (no Ctrl needed). A hint toast fires on entry.
 *
 * 2. DOM-injected batch delete (mirrors dsh-session-delete):
 *    - Ctrl/Cmd+click and Shift+click still work as shortcuts.
 *    - Selected rows get a .heiGu-sel highlight (injected stylesheet).
 *    - MutationObserver watches for the native context menu (div[role="menu"])
 *      to mount; when a non-empty selection is pending it clones an existing
 *      menu item and appends "删除选中 N 项" → POST /heiGu-dsh/delete-batch.
 *    - After a successful batch delete, multi-select mode exits and the
 *      selection clears. Clicking outside the file tree also exits the mode.
 *
 * Row ↔ entry mapping is done through the React fiber (tree.input.entries), so
 * it survives the hashed CSS-module class names dsh ships with.
 */
window.__ModuleLoader__.load({
  id: 'heiGu-dsh',
  factory(require) {
    const locales = {
      zh: {
        'menu.delete': '删除', 'menu.deleted': '已删除', 'menu.deleteFailed': '删除失败',
        'menu.deleteFolder': '删除文件夹', 'menu.clearFolder': '清空文件夹内全部文件',
        'menu.deleteSelected': '删除选中 {n} 项', 'menu.deletedN': '已删除 {n} 项',
        'menu.folderCleared': '文件夹已清空（删除 {n} 项）',
        'menu.multiSelect': '多选', 'menu.multiSelectHint': '多选模式：点击文件切换选中，再右键确认删除',
        'menu.cancelMultiSelect': '取消多选',
        'menu.selectAll': '全选', 'menu.selectAllHint': '已全选 {n} 项',
        'confirm.batch': '将永久删除选中的 {n} 项（含文件夹及其内容），不可恢复。确定？',
        'voice.start': '开始语音输入', 'voice.stop': '停止录音', 'voice.recording': '录音中…',
        'voice.transcribing': '转写中…', 'voice.done': '语音转写完成', 'voice.empty': '未识别到语音内容',
        'voice.failed': '语音转写失败', 'voice.permissionDenied': '麦克风权限被拒绝，请在浏览器设置中允许',
        'voice.noDevice': '未检测到麦克风设备',
        'voice.cancel': '取消', 'voice.finish': '停止并转写',
        'voice.statusRecording': '录音中', 'voice.statusTranscribing': '转写中…',
        'voice.hint': 'Enter 转写 · Esc 取消',
        'settings.nav': '语音转写', 'settings.title': '语音转写',
        'settings.desc': '语音输入用的云端转写服务：录音在你的浏览器完成，音频经本机 dsh 转发到下面配置的 API。',
        'settings.provider': '服务商', 'settings.providerSiliconflow': 'SiliconFlow · Qwen3-ASR', 'settings.providerCustom': '自定义（OpenAI 兼容）',
        'settings.providerDashscope': '阿里云百炼 · Qwen3-ASR-Flash（10 小时免费）',
        'settings.providerTencent': '腾讯云 · 一句话识别（每月 5000 次免费）',
        'settings.tencentSecretId': 'SecretId', 'settings.tencentSecretKey': 'SecretKey', 'settings.tencentRegion': '地域',
        'settings.tencentSecretIdNote': '腾讯云控制台 → 访问管理 → API 密钥管理；需先在控制台开通「语音识别」服务',
        'settings.apiBase': 'API 地址', 'settings.model': '模型', 'settings.apiKey': 'API Key',
        'settings.keySaved': '已配置（尾号 {x}）', 'settings.keyMissing': '未配置', 'settings.keyPlaceholder': '粘贴你的 API Key（留空不修改）',
        'settings.language': '识别语言', 'settings.langAuto': '自动',
        'settings.save': '保存', 'settings.saving': '保存中…', 'settings.saved': '已保存', 'settings.saveFailed': '保存失败',
        'settings.test': '测试转写', 'settings.testing': '测试中…',
        'settings.testOk': '测试通过："{text}"（{t}s）', 'settings.testFailed': '测试失败：{error}',
        'settings.clearKey': '清除 API Key', 'settings.cleared': '已清除 API Key',
        'settings.hint': '快捷键：Alt+V 开始/停止录音；录音中 Enter=转写、Esc=取消。',
        'settings.micDevice': '输入设备', 'settings.micDefault': '系统默认麦克风', 'settings.micN': '麦克风 {n}',
        'settings.micRefresh': '刷新设备', 'settings.micNote': '设备名称需允许麦克风权限后才显示：在页面里用一次语音输入即可。',
        'voice.devicePrefix': '设备：',
        'voice.statusListening': '正在听…', 'voice.hintContinuous': '停顿 {s} 秒自动识别 · Esc 停止',
        'voice.silenceLabel': '断句 {s}s', 'voice.lastResult': '已插入：{text}',
        'voice.hintPtt': '松手转写，移出取消', 'voice.hintCancel': '松开取消', 'voice.statusCancel': '松开取消…', 'voice.hold': '按住说话（松开转写）',
        'settings.silence': '断句容忍', 'settings.silenceNote': '停顿超过这个时长就当作一句结束，自动转写（秒）',
        'settings.hotkey': '快捷键', 'settings.hotkeyNote': '点输入框后按下组合键（默认 Ctrl+Shift+H）。Win+H 是 Windows 系统语音输入保留键，浏览器收不到，所以没设成默认',
        'settings.hotkeyReset': '恢复默认',
        'settings.voiceMode': 'PC 交互方式', 'settings.voiceModePtt': '按住说话（松手转写）', 'settings.voiceModeToggle': '点击切换（再点停止）',
        'settings.voiceModeNote': '点按钮切换：按住说话 = 按住麦克风说、松手转写、移出取消；点击切换 = 点一下开始连续听写，再点停止',
      },
      en: {
        'menu.delete': 'Delete', 'menu.deleted': 'Deleted', 'menu.deleteFailed': 'Delete failed',
        'menu.deleteFolder': 'Delete Folder', 'menu.clearFolder': 'Empty Folder (delete all contents)',
        'menu.deleteSelected': 'Delete {n} Selected', 'menu.deletedN': 'Deleted {n} items',
        'menu.folderCleared': 'Folder emptied ({n} items deleted)',
        'menu.multiSelect': 'Multi-select', 'menu.multiSelectHint': 'Multi-select mode: click files to toggle, then right-click to confirm delete',
        'menu.cancelMultiSelect': 'Cancel Multi-select',
        'menu.selectAll': 'Select All', 'menu.selectAllHint': 'Selected all {n} items',
        'confirm.batch': 'Permanently delete the {n} selected items (including folders and their contents)? This cannot be undone.',
        'voice.start': 'Start voice input', 'voice.stop': 'Stop recording', 'voice.recording': 'Recording…',
        'voice.transcribing': 'Transcribing…', 'voice.done': 'Voice transcription complete', 'voice.empty': 'No speech detected',
        'voice.failed': 'Voice transcription failed', 'voice.permissionDenied': 'Microphone permission denied. Please allow it in browser settings.',
        'voice.noDevice': 'No microphone device detected',
        'voice.cancel': 'Cancel', 'voice.finish': 'Stop & Transcribe',
        'voice.statusRecording': 'Recording', 'voice.statusTranscribing': 'Transcribing…',
        'voice.hint': 'Enter to finish · Esc to cancel',
        'settings.nav': 'Voice Transcription', 'settings.title': 'Voice Transcription',
        'settings.desc': 'Cloud STT used by the mic button: recording runs in your browser, audio is relayed through this dsh host to the API configured below.',
        'settings.provider': 'Provider', 'settings.providerSiliconflow': 'SiliconFlow · Qwen3-ASR', 'settings.providerCustom': 'Custom (OpenAI-compatible)',
        'settings.providerDashscope': 'Alibaba DashScope · Qwen3-ASR-Flash (10h free)',
        'settings.providerTencent': 'Tencent Cloud · Sentence Recognition (5000 calls/month free)',
        'settings.tencentSecretId': 'SecretId', 'settings.tencentSecretKey': 'SecretKey', 'settings.tencentRegion': 'Region',
        'settings.tencentSecretIdNote': 'Tencent Cloud console → Access Management → API Key Management; enable the “Speech Recognition” service first',
        'settings.apiBase': 'API base URL', 'settings.model': 'Model', 'settings.apiKey': 'API Key',
        'settings.keySaved': 'Configured (ends …{x})', 'settings.keyMissing': 'Not configured', 'settings.keyPlaceholder': 'Paste your API key (leave blank to keep)',
        'settings.language': 'Language', 'settings.langAuto': 'Auto',
        'settings.save': 'Save', 'settings.saving': 'Saving…', 'settings.saved': 'Saved', 'settings.saveFailed': 'Save failed',
        'settings.test': 'Test transcription', 'settings.testing': 'Testing…',
        'settings.testOk': 'Test passed: "{text}" ({t}s)', 'settings.testFailed': 'Test failed: {error}',
        'settings.clearKey': 'Clear API key', 'settings.cleared': 'API key cleared',
        'settings.hint': 'Shortcut: Alt+V toggles recording; while recording Enter = transcribe, Esc = cancel.',
        'settings.micDevice': 'Input device', 'settings.micDefault': 'System default microphone', 'settings.micN': 'Microphone {n}',
        'settings.micRefresh': 'Refresh devices', 'settings.micNote': 'Device names appear only after microphone permission is granted — use voice input once on this page.',
        'voice.devicePrefix': 'Device: ',
        'voice.statusListening': 'Listening…', 'voice.hintContinuous': 'Pause {s}s to auto-transcribe · Esc to stop',
        'voice.silenceLabel': 'Pause {s}s', 'voice.lastResult': 'Inserted: {text}',
        'voice.hintPtt': 'Release to transcribe, move out to cancel', 'voice.hintCancel': 'Release to cancel', 'voice.statusCancel': 'Release to cancel…', 'voice.hold': 'Hold to talk (release to transcribe)',
        'settings.silence': 'Pause tolerance', 'settings.silenceNote': 'A pause longer than this ends the sentence and triggers transcription (seconds)',
        'settings.hotkey': 'Hotkey', 'settings.hotkeyNote': 'Click the field then press a combo (default Ctrl+Shift+H). Win+H is reserved for Windows voice typing and never reaches the browser, so it is not the default',
        'settings.hotkeyReset': 'Reset default',
        'settings.voiceMode': 'PC interaction mode', 'settings.voiceModePtt': 'Hold to talk (release to transcribe)', 'settings.voiceModeToggle': 'Click to toggle (click again to stop)',
        'settings.voiceModeNote': 'Click to switch: Hold = press and hold the mic, release to transcribe, move out to cancel; Toggle = click once to start continuous dictation, click again to stop',
      },
      ja: {
        'menu.delete': '削除', 'menu.deleted': '削除しました', 'menu.deleteFailed': '削除失敗',
        'menu.deleteFolder': 'フォルダを削除', 'menu.clearFolder': 'フォルダ内をすべて削除',
        'menu.deleteSelected': '選択した {n} 件を削除', 'menu.deletedN': '{n} 件を削除しました',
        'menu.folderCleared': 'フォルダを空にしました（{n} 件削除）',
        'menu.multiSelect': '複数選択', 'menu.multiSelectHint': '複数選択モード：ファイルをクリックで選択切替、右クリックで削除確認',
        'menu.cancelMultiSelect': '複数選択を解除',
        'menu.selectAll': 'すべて選択', 'menu.selectAllHint': '{n} 件をすべて選択しました',
        'confirm.batch': '選択した {n} 件（フォルダとその内容を含む）を完全に削除しますか？元に戻せません。',
        'voice.start': '音声入力开始', 'voice.stop': '録音停止', 'voice.recording': '録音中…',
        'voice.transcribing': '文字起こし中…', 'voice.done': '音声文字起こし完了', 'voice.empty': '音声が検出されませんでした',
        'voice.failed': '音声文字起こし失敗', 'voice.permissionDenied': 'マイク権限が拒否されました。ブラウザ設定で許可してください。',
        'voice.noDevice': 'マイクデバイスが検出されません',
        'voice.cancel': 'キャンセル', 'voice.finish': '停止して文字起こし',
        'voice.statusRecording': '録音中', 'voice.statusTranscribing': '文字起こし中…',
        'voice.hint': 'Enter で確定 · Esc でキャンセル',
        'settings.nav': '音声文字起こし', 'settings.title': '音声文字起こし',
        'settings.desc': '音声入力が使うクラウド文字起こしサービス。録音はブラウザ側で行い、音声はこの dsh ホスト経由で下記 API に送られます。',
        'settings.provider': 'プロバイダー', 'settings.providerSiliconflow': 'SiliconFlow · Qwen3-ASR', 'settings.providerCustom': 'カスタム（OpenAI 互換）',
        'settings.providerDashscope': 'Alibaba DashScope · Qwen3-ASR-Flash（10 時間無料）',
        'settings.providerTencent': 'Tencent Cloud · 文認識（毎月 5000 回無料）',
        'settings.tencentSecretId': 'SecretId', 'settings.tencentSecretKey': 'SecretKey', 'settings.tencentRegion': 'リージョン',
        'settings.tencentSecretIdNote': 'Tencent Cloud コンソール → アクセス管理 → API キー管理。先に「音声認識」サービスを有効化してください',
        'settings.apiBase': 'API ベース URL', 'settings.model': 'モデル', 'settings.apiKey': 'API キー',
        'settings.keySaved': '設定済み（末尾 {x}）', 'settings.keyMissing': '未設定', 'settings.keyPlaceholder': 'API キーを貼り付け（空欄なら変更なし）',
        'settings.language': '認識言語', 'settings.langAuto': '自動',
        'settings.save': '保存', 'settings.saving': '保存中…', 'settings.saved': '保存しました', 'settings.saveFailed': '保存に失敗',
        'settings.test': 'テスト', 'settings.testing': 'テスト中…',
        'settings.testOk': 'テスト成功："{text}"（{t}s）', 'settings.testFailed': 'テスト失敗：{error}',
        'settings.clearKey': 'API キーを削除', 'settings.cleared': 'API キーを削除しました',
        'settings.hint': 'ショートカット：Alt+V で録音切替、録音中は Enter=確定 / Esc=キャンセル。',
        'settings.micDevice': '入力デバイス', 'settings.micDefault': 'システム既定のマイク', 'settings.micN': 'マイク {n}',
        'settings.micRefresh': 'デバイス更新', 'settings.micNote': 'デバイス名はマイク権限を許可した後に表示されます（このページで一度音声入力してください）。',
        'voice.devicePrefix': 'デバイス：',
        'voice.statusListening': '聞き取り中…', 'voice.hintContinuous': '無音 {s} 秒で自動文字起こし · Esc で停止',
        'voice.silenceLabel': '区切り {s}s', 'voice.lastResult': '挿入済み：{text}',
        'voice.hintPtt': '離すと文字起こし · 外すとキャンセル', 'voice.hintCancel': '離すとキャンセル', 'voice.statusCancel': '離すとキャンセル…', 'voice.hold': '押して話す（離すと文字起こし）',
        'settings.silence': '無音許容', 'settings.silenceNote': 'この秒数以上無音が続くと文を区切って自動で文字起こしします',
        'settings.hotkey': 'ショートカット', 'settings.hotkeyNote': '入力欄をクリックしてからキーを押下（既定 Ctrl+Shift+H）。Win+H は Windows の音声入力に予約されていてブラウザに届きません',
        'settings.hotkeyReset': '既定に戻す',
        'settings.voiceMode': 'PC 操作モード', 'settings.voiceModePtt': '押して話す（離すと文字起こし）', 'settings.voiceModeToggle': 'クリック切替（もう一度で停止）',
        'settings.voiceModeNote': 'ボタンで切替：押して話す＝マイクを押している間だけ録音し離すと文字起こし・外すとキャンセル。クリック切替＝一度クリックで連続文字起こし開始、再度クリックで停止',
      },
    };

    const React = (() => { try { return require('react'); } catch (e) { return null; } })();

    const ICONS = {
      trash: 'M4 6h8M6 6V4.5h4V6M5 6l.5 8h5L11 6',
      mic: 'M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3zM5 11a7 7 0 0 0 14 0M12 18v3',
      stop: 'M7 7h10v10H7z',
    };

    return {
      inject: ['contextMenus', 'locale', 'slots'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('heiGu', locales), 'heiGu: locales');
        const t = ctx.locale.bind('heiGu');

        /* ---------- host communication ---------- */
        async function callApi(path, body) {
          try {
            const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
            return await r.json();
          } catch (e) { return null; }
        }

        function notifyResult(res, okText, failPrefix) {
          if (res && res.ok) { ctx.contextMenus.notify(okText, true); return; }
          let detail = 'unknown';
          if (res && res.error) detail = res.error;
          else if (res && res.failed && res.failed.length) detail = res.failed.map(f => f.path + ': ' + f.error).join('; ');
          ctx.contextMenus.notify(failPrefix + ': ' + detail, false);
        }

        /* ---------- native context menus ---------- */
        // shared "多选" handler: enter multi-select mode, select the right-clicked row
        function enterMultiSelect() {
          multiSelectMode = true;
          selection.clear();
          if (pendingEntry) selection.set(pendingEntry.path, { name: pendingEntry.name, isDirectory: pendingEntry.isDirectory });
          refreshVisuals();
          ctx.contextMenus.notify(t('menu.multiSelectHint'), true);
        }

        // "全选": enter multi-select mode and select every entry in the current file tree
        function selectAll() {
          multiSelectMode = true;
          selection.clear();
          if (pendingTree) {
            for (const e of pendingTree.input.entries) {
              selection.set(e.path, { name: e.name, isDirectory: e.meta && e.meta.kind === 'directory' });
            }
          }
          refreshVisuals();
          ctx.contextMenus.notify(t('menu.selectAllHint').replace('{n}', String(selection.size)), true);
        }

        ctx.effect(() => ctx.contextMenus.register({
          id: 'heiGu.file.delete', target: 'file', order: 300,
          resolve: async ({ sessionId, path, hostId }) => [
            multiSelectMode
              ? { id: 'heiGuCancelMultiSelect', label: t('menu.cancelMultiSelect'), run: exitMultiSelect }
              : { id: 'heiGuMultiSelect', label: t('menu.multiSelect'), run: enterMultiSelect },
            { id: 'heiGuSelectAll', label: t('menu.selectAll'), run: selectAll },
            { id: 'heiGuDelete', label: t('menu.delete'), danger: true,
              run: async () => {
                const res = await callApi('/heiGu-dsh/delete', { sessionId, path, hostId });
                notifyResult(res, t('menu.deleted'), t('menu.deleteFailed'));
              } },
          ],
        }), 'heiGu: file delete menu');

        ctx.effect(() => ctx.contextMenus.register({
          id: 'heiGu.dir.delete', target: 'directory', order: 300,
          resolve: async ({ sessionId, path, hostId }) => [
            multiSelectMode
              ? { id: 'heiGuCancelMultiSelect', label: t('menu.cancelMultiSelect'), run: exitMultiSelect }
              : { id: 'heiGuMultiSelect', label: t('menu.multiSelect'), run: enterMultiSelect },
            { id: 'heiGuSelectAll', label: t('menu.selectAll'), run: selectAll },
            { id: 'heiGuDeleteDir', label: t('menu.deleteFolder'), danger: true,
              run: async () => {
                const res = await callApi('/heiGu-dsh/delete', { sessionId, path, hostId });
                notifyResult(res, t('menu.deleted'), t('menu.deleteFailed'));
              } },
            { id: 'heiGuClearDir', label: t('menu.clearFolder'), danger: true, separatorBefore: true,
              run: async () => {
                const res = await callApi('/heiGu-dsh/clear-folder', { sessionId, path, hostId });
                if (res && res.ok) ctx.contextMenus.notify(t('menu.folderCleared').replace('{n}', String(res.deleted)), true);
                else notifyResult(res, '', t('menu.deleteFailed'));
              } },
          ],
        }), 'heiGu: directory delete menu');

        /* ---------- DOM-injected multi-select ---------- */
        const selection = new Map();          // path -> { name, isDirectory }
        let currentCtx = { sessionId: null, hostId: undefined };
        let lastClickedPath = null;
        let pendingCtx = null;                // { ts, selection:Map, ctx }
        let multiSelectMode = false;          // when true, plain clicks toggle selection
        let pendingEntry = null;              // entry under the cursor when contextmenu fired
        let pendingTree = null;               // file tree at the moment contextmenu fired (for 全选)

        const styleTag = document.createElement('style');
        styleTag.textContent =
          '.heiGu-sel{background:var(--dsw-alias-state-selection-bg,rgba(80,150,255,.26))!important;' +
          'outline:1px solid var(--dsw-alias-state-selection-border,#5b9bff)!important;border-radius:4px;}';
        document.head.appendChild(styleTag);

        function fiberOf(el) {
          try {
            for (const k of Object.keys(el)) if (k.startsWith('__reactFiber$')) return el[k];
          } catch (e) {}
          return null;
        }

        function findTree(el) {
          let f = fiberOf(el), guard = 0;
          while (f && guard++ < 45) {
            const p = f.memoizedProps;
            if (p && p.tree && p.tree.input && Array.isArray(p.tree.input.entries)) return p.tree;
            f = f.return;
          }
          return null;
        }

        function findCtx(el) {
          let f = fiberOf(el), guard = 0;
          while (f && guard++ < 65) {
            const p = f.memoizedProps;
            if (p && typeof p === 'object') {
              const sid = p.sessionId ?? (p.session && p.session.id);
              if (sid !== undefined) {
                const hid = p.hostId ?? (p.execHost && p.execHost.id) ?? (p.workingDirectoryHost && p.workingDirectoryHost.id);
                return { sessionId: String(sid), hostId: hid };
              }
            }
            f = f.return;
          }
          return null;
        }

        function entryOf(btn, tree) {
          const name = btn.textContent.trim();
          return tree.input.entries.find(e => e.name === name) || null;
        }

        function refreshVisuals() {
          const selNames = new Set();
          for (const v of selection.values()) selNames.add(v.name);
          for (const btn of document.querySelectorAll('button[class*="_action"]')) {
            const isSel = selNames.has(btn.textContent.trim());
            btn.classList.toggle('heiGu-sel', isSel);
            // also highlight the file row wrapper (div) so the whole row lights up
            const parent = btn.parentElement;
            if (parent && parent.tagName === 'DIV' && /_row/.test(parent.className || '')) {
              parent.classList.toggle('heiGu-sel', isSel);
            }
          }
        }

        function closeOpenMenu() {
          try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); } catch (e) {}
        }

        function exitMultiSelect() {
          if (!multiSelectMode) return;
          multiSelectMode = false;
          selection.clear();
          refreshVisuals();
        }

        /* click: capture-phase, runs before the row's own onOpen/onToggle */
        function onClick(e) {
          try {
            const btn = e.target.closest('button');
            if (!btn) { exitMultiSelect(); return; }        // clicked outside any button → exit mode
            const tree = findTree(btn);
            if (!tree) { exitMultiSelect(); return; }       // not a file-tree row → exit mode
            const entry = entryOf(btn, tree);
            if (!entry) return;
            const c = findCtx(btn);
            if (c) currentCtx = c;

            if (e.ctrlKey || e.metaKey) {
              e.stopPropagation(); e.preventDefault();
              if (selection.has(entry.path)) selection.delete(entry.path);
              else selection.set(entry.path, { name: entry.name, isDirectory: entry.meta && entry.meta.kind === 'directory' });
              lastClickedPath = entry.path;
              refreshVisuals();
            } else if (e.shiftKey && lastClickedPath) {
              e.stopPropagation(); e.preventDefault();
              const paths = tree.input.entries.map(x => x.path);
              const a = paths.indexOf(lastClickedPath), b = paths.indexOf(entry.path);
              if (a >= 0 && b >= 0) {
                const lo = Math.min(a, b), hi = Math.max(a, b);
                for (let i = lo; i <= hi; i++) {
                  const en = tree.input.entries[i];
                  selection.set(en.path, { name: en.name, isDirectory: en.meta && en.meta.kind === 'directory' });
                }
              }
              refreshVisuals();
            } else if (multiSelectMode) {
              // plain click in multi-select mode → toggle this row (no Ctrl needed)
              e.stopPropagation(); e.preventDefault();
              if (selection.has(entry.path)) selection.delete(entry.path);
              else selection.set(entry.path, { name: entry.name, isDirectory: entry.meta && entry.meta.kind === 'directory' });
              lastClickedPath = entry.path;
              refreshVisuals();
            } else {
              if (selection.size) { selection.clear(); refreshVisuals(); }
              lastClickedPath = entry.path;
            }
          } catch (err) { console.error('[heiGu-dsh] click hook', err); }
        }
        document.addEventListener('click', onClick, true);

        /* contextmenu: capture the current selection + session context before the native menu opens */
        function onContextMenu(e) {
          try {
            const btn = e.target.closest('button');
            if (!btn) return;
            const tree = findTree(btn);
            if (!tree) return;
            const entry = entryOf(btn, tree);
            if (!entry) return;
            const c = findCtx(btn);
            if (c) currentCtx = c;
            pendingEntry = entry;                          // remember the right-clicked row for "多选"
            pendingTree = tree;                             // remember the current tree for "全选"
            pendingCtx = { ts: Date.now(), selection: new Map(selection), ctx: { ...currentCtx } };
          } catch (err) { console.error('[heiGu-dsh] contextmenu hook', err); }
        }
        document.addEventListener('contextmenu', onContextMenu, true);

        /* clone a native menu item wrapper, relabel it, swap the icon, wire the click */
        function addItem(viewport, template, label, handler) {
          const wrap = template.cloneNode(true);
          wrap.removeAttribute('id');
          const btn = wrap.querySelector('button');
          if (!btn) return;
          btn.style.color = 'var(--dsw-alias-state-error-primary)';
          let labelSpan = null;
          for (const span of btn.querySelectorAll(':scope > span')) if (span.children.length === 0) labelSpan = span;
          if (labelSpan) labelSpan.textContent = label;
          else btn.appendChild(document.createTextNode(label));
          const oldSvg = btn.querySelector('svg');
          const NS = 'http://www.w3.org/2000/svg';
          const svg = document.createElementNS(NS, 'svg');
          svg.setAttribute('viewBox', '0 0 16 16'); svg.setAttribute('width', '16'); svg.setAttribute('height', '16');
          const path = document.createElementNS(NS, 'path');
          path.setAttribute('d', ICONS.trash); path.setAttribute('fill', 'none'); path.setAttribute('stroke', 'currentColor');
          path.setAttribute('stroke-width', '1.3'); path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round');
          svg.appendChild(path);
          if (oldSvg && oldSvg.parentNode) oldSvg.parentNode.replaceChild(svg, oldSvg);
          else btn.insertBefore(svg, btn.firstChild);
          btn.addEventListener('click', (ev) => { ev.stopPropagation(); ev.preventDefault(); handler(); });
          viewport.appendChild(wrap);
        }

        function menuItemsIds(menuEl) {
          let f = fiberOf(menuEl), guard = 0;
          while (f && guard++ < 35) {
            const p = f.memoizedProps;
            if (p && Array.isArray(p.items)) return p.items.map(it => (it && it.id != null) ? String(it.id) : '');
            f = f.return;
          }
          return null;
        }

        function tryInject(menuEl) {
          if (menuEl.getAttribute('data-heigu')) return;
          const ids = menuItemsIds(menuEl);
          if (!ids) return;
          // a file-tree menu carries our native items (heiGuDelete / heiGuDeleteDir / heiGuClearDir)
          // or the native file-actions items; session/workspace menus do not.
          const isFileTreeMenu = ids.some(id => id.startsWith('heiGu') || id === 'download' || id === 'reveal' || id === 'copyImage' || id === 'saveAs');
          if (!isFileTreeMenu) return;
          const pending = pendingCtx && (Date.now() - pendingCtx.ts < 2500) ? pendingCtx : null;
          if (!pending || pending.selection.size === 0) return;
          const viewport = menuEl.querySelector('div[role="presentation"]');
          if (!viewport) return;
          const wraps = [];
          for (const child of viewport.children) if (child.tagName === 'DIV') wraps.push(child);
          if (!wraps.length) return;
          menuEl.setAttribute('data-heigu', '1');
          const n = pending.selection.size;
          const paths = [...pending.selection.keys()];
          const ctx = pending.ctx;
          addItem(viewport, wraps[0], t('menu.deleteSelected').replace('{n}', String(n)), async () => {
            closeOpenMenu();
            const ok = window.confirm(t('confirm.batch').replace('{n}', String(n)));
            if (!ok) return;
            const res = await callApi('/heiGu-dsh/delete-batch', { sessionId: ctx.sessionId, paths, hostId: ctx.hostId });
            if (res && res.ok) {
              ctx.contextMenus.notify(t('menu.deletedN').replace('{n}', String(res.deleted)), true);
              // exit multi-select mode and clear the selection now that it's been acted on
              multiSelectMode = false; selection.clear(); refreshVisuals();
            } else {
              notifyResult(res, '', t('menu.deleteFailed'));
            }
          });
          console.log('[heiGu-dsh] injected batch delete (' + n + ' items) into file menu');
        }

        const observer = new MutationObserver((muts) => {
          for (const m of muts) {
            for (const node of m.addedNodes) {
              if (!(node instanceof Element)) continue;
              const menus = node.matches('div[role="menu"]') ? [node] : Array.from(node.querySelectorAll('div[role="menu"]'));
              for (const menu of menus) { try { tryInject(menu); } catch (err) { console.error('[heiGu-dsh] inject', err); } }
            }
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });

        /* ---------- voice input: continuous dictation + VAD sentence splitting ---------- */
        // Click the mic (or press the hotkey) to start a hands-free dictation session.
        // A VAD loop watches the mic level; once you stop talking for longer than the
        // "pause tolerance" (断句容忍, default 1.2s) the current utterance is cut, sent to
        // POST /heiGu-dsh/stt (cloud SenseVoice) and the text is inserted into the chat
        // input — then listening continues for the next utterance until you stop.
        // Mic is always the CLIENT's device (getUserMedia); works over LAN/IPv6 HTTPS.

        const VOICE_SILENCE_LS = 'heiGu.voice.silenceMs';
        const VOICE_HOTKEY_LS = 'heiGu.voice.hotkey';
        const VOICE_MODE_LS = 'heiGu.voice.mode';
        const DEFAULT_SILENCE_MS = 1200;
        const DEFAULT_HOTKEY = 'Control+Shift+KeyH';
        const METER_BARS = 56;

        let voiceState = 'idle'; // 'idle' | 'listening' | 'transcribing'
        let micStream = null;
        let mediaRecorder = null;
        let audioChunks = [];
        let micBtn = null;
        let voicePanel = null;
        let audioCtx = null;
        let analyser = null;
        let timeData = null;
        let vadTimer = 0;
        let recTimer = null;
        let recStartTs = 0;
        let noiseFloor = 0.01;
        let hasSpeech = false;
        let lastVoiceAt = 0;
        let segStart = 0;
        let stopRequested = false;
        let pttActive = false;
        let pttCancel = false;
        let pttStopPending = '';
        let voiceGen = 0;
        let voiceMicLabel = '';
        let voiceStarting = false;

        /* ---- voice prefs (localStorage, per browser) ---- */
        function readSilenceMs() {
          try {
            const v = parseInt(localStorage.getItem(VOICE_SILENCE_LS) || '', 10);
            if (Number.isFinite(v) && v >= 400 && v <= 8000) return v;
          } catch (e) {}
          return DEFAULT_SILENCE_MS;
        }
        function writeSilenceMs(ms) {
          try { localStorage.setItem(VOICE_SILENCE_LS, String(ms)); } catch (e) {}
        }
        function readHotkey() {
          try {
            const v = localStorage.getItem(VOICE_HOTKEY_LS);
            if (!v) return DEFAULT_HOTKEY;
            if (v === 'Meta+KeyH') return DEFAULT_HOTKEY; // old default, swallowed by Windows → migrate
            return v;
          } catch (e) { return DEFAULT_HOTKEY; }
        }
        function readVoiceMode() {
          try { return localStorage.getItem(VOICE_MODE_LS) === 'toggle' ? 'toggle' : 'ptt'; } catch (e) { return 'ptt'; }
        }
        function writeVoiceMode(m) {
          try { localStorage.setItem(VOICE_MODE_LS, m === 'toggle' ? 'toggle' : 'ptt'); } catch (e) {}
        }
        function writeHotkey(spec) {
          try {
            if (spec) localStorage.setItem(VOICE_HOTKEY_LS, spec);
            else localStorage.removeItem(VOICE_HOTKEY_LS);
          } catch (e) {}
        }
        function hotkeyLabel(spec) {
          const parts = String(spec || '').split('+').filter(Boolean);
          if (!parts.length) return '';
          const key = parts.pop();
          const m = { Meta: 'Win', Control: 'Ctrl', Alt: 'Alt', Shift: 'Shift' };
          let k = key;
          if (k.indexOf('Key') === 0) k = k.slice(3);
          else if (k.indexOf('Digit') === 0) k = k.slice(5);
          return parts.map((p) => m[p] || p).concat(k).join('+');
        }
        function eventToHotkey(e) {
          const mods = ['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'];
          if (!e.code || mods.indexOf(e.code) !== -1) return null;
          const out = [];
          if (e.metaKey) out.push('Meta');
          if (e.ctrlKey) out.push('Control');
          if (e.altKey) out.push('Alt');
          if (e.shiftKey) out.push('Shift');
          return out.concat([e.code]).join('+');
        }
        function matchHotkey(e, spec) {
          const parts = String(spec || '').split('+').filter(Boolean);
          if (!parts.length) return false;
          const key = parts[parts.length - 1];
          const has = (m) => parts.indexOf(m) !== -1;
          if (!!e.metaKey !== has('Meta')) return false;
          if (!!e.ctrlKey !== has('Control')) return false;
          if (!!e.altKey !== has('Alt')) return false;
          if (!!e.shiftKey !== has('Shift')) return false;
          return e.code === key;
        }

        /* ---- styles ---- */
        const voiceStyleTag = document.createElement('style');
        voiceStyleTag.textContent = `
          .heiGu-mic-btn {
            display: inline-flex; align-items: center; justify-content: center;
            width: 32px; height: 32px; border-radius: 6px; border: none;
            background: transparent; cursor: pointer; color: var(--dsw-alias-fg-secondary, #888);
            transition: background 0.15s, color 0.15s; flex-shrink: 0;
          }
          .heiGu-mic-btn:hover { background: var(--dsw-alias-bg-hover, rgba(128,128,128,0.12)); color: var(--dsw-alias-fg-primary, #333); }
          .heiGu-mic-btn.heiGu-recording { color: #e53935 !important; background: rgba(229,57,53,0.12) !important; }
          .heiGu-mic-btn.heiGu-transcribing { color: #1a73e8 !important; animation: heiGu-pulse 1.2s ease-in-out infinite; }
          @keyframes heiGu-pulse { 0%,100%{ opacity:1; } 50%{ opacity:0.45; } }
          @keyframes heiGu-voice-in { from { opacity:0; transform: translateY(6px); } to { opacity:1; transform:none; } }
          @keyframes heiGu-spin { to { transform: rotate(360deg); } }

          .heiGu-voice-overlay {
            position: fixed; left: 0; right: 0; bottom: 0; z-index: 2147483000;
            display: flex; flex-direction: column; justify-content: flex-end;
            padding: 20px 16px 24px; border-radius: 20px 20px 0 0;
            background: linear-gradient(to bottom, rgba(226,239,255,0.5) 0%, rgba(150,190,255,0.62) 55%, rgba(74,134,247,0.74) 100%);
            backdrop-filter: blur(12px) saturate(1.25);
            -webkit-backdrop-filter: blur(12px) saturate(1.25);
            box-shadow: 0 -8px 28px rgba(0,0,0,0.12);
            color: #ffffff; user-select: none; pointer-events: none;
            animation: heiGu-voice-in .18s ease-out;
          }
          .heiGu-voice-overlay[data-cancel="1"] {
            background: linear-gradient(to bottom, rgba(236,236,236,0.5) 0%, rgba(160,163,168,0.62) 55%, rgba(122,127,135,0.74) 100%);
          }
          .heiGu-voice-overlay[data-state="transcribing"] .heiGu-voice-meters { opacity: 0.45; }
          .heiGu-voice-overlay .heiGu-voice-last { display: none; }
          .heiGu-voice-overlay .heiGu-voice-last.on { display: block; text-align: center; font-size: 12px; opacity: .85;
            margin-bottom: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .heiGu-voice-hint { text-align: center; font-size: 15px; line-height: 22px; margin-bottom: 18px; color: rgba(255,255,255,0.95); }
          .heiGu-voice-meters { display: flex; align-items: center; gap: 3px; height: 56px; }
          .heiGu-voice-meters i { flex: 1 1 0; height: 4px; border-radius: 3px; background: rgba(255,255,255,0.92); transition: height 0.07s linear; }
          .heiGu-voice-meta { display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 14px;
            font-size: 12px; color: rgba(255,255,255,0.9); }
          .heiGu-voice-status { font-weight: 600; white-space: nowrap; }
          .heiGu-voice-time { font-variant-numeric: tabular-nums; white-space: nowrap; }
          .heiGu-voice-silence { opacity: .8; white-space: nowrap; }
          .heiGu-voice-stop { pointer-events: auto; margin-left: 4px; height: 24px; padding: 0 10px; border-radius: 12px;
            border: 1px solid rgba(255,255,255,0.6); background: rgba(255,255,255,0.18); color: #ffffff;
            font-size: 12px; cursor: pointer; }
          .heiGu-voice-stop:hover { background: rgba(255,255,255,0.3); }
          .heiGu-voice-overlay.heiGu-voice-desk {
            border-radius: 16px; padding: 14px 16px 12px;
            box-shadow: 0 12px 36px rgba(0,0,0,0.22);
          }
          .heiGu-voice-overlay.heiGu-voice-desk .heiGu-voice-hint { font-size: 14px; margin-bottom: 10px; }
          .heiGu-voice-overlay.heiGu-voice-desk .heiGu-voice-meters { height: 36px; }
          .heiGu-voice-overlay.heiGu-voice-desk .heiGu-voice-meta { margin-top: 8px; }
        `;
        document.head.append(voiceStyleTag);

        const MIC_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICONS.mic + '"/></svg>';
        const STOP_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="' + ICONS.stop + '"/></svg>';

        function updateMicBtn() {
          if (!micBtn || !micBtn.isConnected) return;
          const live = voiceState !== 'idle';
          micBtn.classList.toggle('heiGu-recording', voiceState === 'listening');
          micBtn.classList.toggle('heiGu-transcribing', voiceState === 'transcribing');
          micBtn.title = live ? t('voice.stop') : (readVoiceMode() === 'toggle' ? t('voice.start') : t('voice.hold'));
          micBtn.innerHTML = live ? STOP_SVG : MIC_SVG;
        }

        function insertTextIntoInput(text) {
          const input = document.querySelector('.uV2eYG_input[contenteditable="true"]')
            || document.querySelector('[contenteditable="true"][data-placeholder]');
          if (!input) {
            ctx.contextMenus.notify(t('voice.failed') + ': chat input not found', false);
            return;
          }
          input.focus();
          document.execCommand('insertText', false, text);
          if (input.textContent.trim() === '') input.textContent = text;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }

        /* ---- recording panel ---- */

        function ensureVoicePanel() {
          if (voicePanel && voicePanel.isConnected) return voicePanel;
          const el = document.createElement('div');
          el.className = 'heiGu-voice-overlay';
          el.setAttribute('role', 'dialog');
          el.setAttribute('data-state', 'listening');
          const bars = new Array(METER_BARS).fill('<i></i>').join('');
          el.innerHTML =
            '<div class="heiGu-voice-last"></div>' +
            '<div class="heiGu-voice-hint"></div>' +
            '<div class="heiGu-voice-meters">' + bars + '</div>' +
            '<div class="heiGu-voice-meta">' +
              '<span class="heiGu-voice-status"></span>' +
              '<span class="heiGu-voice-time">0:00</span>' +
              '<span class="heiGu-voice-silence"></span>' +
              '<button type="button" class="heiGu-voice-stop"></button>' +
            '</div>';
          document.body.append(el);
          el.querySelector('.heiGu-voice-stop').addEventListener('click', (e) => { e.preventDefault(); stopListening(); });
          el.querySelectorAll('button').forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
          voicePanel = el;
          setVoicePanelState('listening');
          positionVoicePanel();
          return el;
        }

        function setVoicePanelState(state) {
          if (!voicePanel) return;
          voicePanel.setAttribute('data-state', state);
          const silSec = String(Math.round(readSilenceMs() / 100) / 10);
          const status = voicePanel.querySelector('.heiGu-voice-status');
          if (status) status.textContent = state === 'transcribing' ? t('voice.statusTranscribing') : t('voice.statusListening');
          const sil = voicePanel.querySelector('.heiGu-voice-silence');
          if (sil) sil.textContent = t('voice.silenceLabel').replace('{s}', silSec);
          const stopBtn = voicePanel.querySelector('.heiGu-voice-stop');
          if (stopBtn) stopBtn.textContent = t('voice.stop');
          refreshVoiceHint();
          updateCancelVisual();
        }

        function refreshVoiceHint() {
          if (!voicePanel) return;
          const hint = voicePanel.querySelector('.heiGu-voice-hint');
          if (!hint) return;
          if (pttActive || pttCancel) {
            hint.textContent = pttCancel ? t('voice.hintCancel') : t('voice.hintPtt');
            return;
          }
          const silSec = String(Math.round(readSilenceMs() / 100) / 10);
          let text = t('voice.hintContinuous').replace('{s}', silSec);
          if (voiceMicLabel) text = t('voice.devicePrefix') + voiceMicLabel + ' · ' + text;
          hint.textContent = text;
        }

        function updateCancelVisual() {
          if (!voicePanel) return;
          voicePanel.setAttribute('data-cancel', pttCancel ? '1' : '');
          const status = voicePanel.querySelector('.heiGu-voice-status');
          if (status && voiceState !== 'transcribing') {
            status.textContent = pttCancel ? t('voice.statusCancel') : t('voice.statusListening');
          }
        }

        function positionVoicePanel() {
          if (!voicePanel || !voicePanel.isConnected) return;
          const desk = window.innerWidth >= 700;
          voicePanel.classList.toggle('heiGu-voice-desk', desk);
          if (!desk) {
            voicePanel.style.left = '';
            voicePanel.style.width = '';
            voicePanel.style.bottom = '';
            voicePanel.style.transform = '';
            return;
          }
          const card = document.querySelector('.uV2eYG_card') || document.querySelector('.uV2eYG_root');
          if (card) {
            const r = card.getBoundingClientRect();
            voicePanel.style.left = Math.round(r.left) + 'px';
            voicePanel.style.width = Math.round(r.width) + 'px';
            voicePanel.style.bottom = Math.max(8, Math.round(window.innerHeight - r.top + 8)) + 'px';
            voicePanel.style.transform = 'none';
          } else {
            voicePanel.style.left = '50%';
            voicePanel.style.width = '380px';
            voicePanel.style.bottom = '140px';
            voicePanel.style.transform = 'translateX(-50%)';
          }
        }

        function hideVoicePanel() {
          if (voicePanel) {
            if (voicePanel.parentNode) voicePanel.parentNode.removeChild(voicePanel);
            voicePanel = null;
          }
        }

        function showLastText(text) {
          if (!voicePanel) return;
          const el = voicePanel.querySelector('.heiGu-voice-last');
          if (!el) return;
          const short = text.length > 60 ? text.slice(0, 60) + '…' : text;
          el.textContent = t('voice.lastResult').replace('{text}', short);
          el.classList.add('on');
        }

        function fmtTime(ms) {
          const total = Math.max(0, Math.floor(ms / 1000));
          return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
        }

        function startTimer() {
          recStartTs = Date.now();
          stopTimer();
          const timeEl = voicePanel && voicePanel.querySelector('.heiGu-voice-time');
          if (timeEl) timeEl.textContent = '0:00';
          recTimer = setInterval(() => {
            if (!voicePanel) return;
            const el = voicePanel.querySelector('.heiGu-voice-time');
            if (el) el.textContent = fmtTime(Date.now() - recStartTs);
          }, 200);
        }

        function stopTimer() {
          if (recTimer) { clearInterval(recTimer); recTimer = null; }
        }

        /* ---- VAD loop ---- */

        function startVad() {
          stopVad();
          vadTimer = setInterval(vadTick, 60);
        }
        function stopVad() {
          if (vadTimer) { clearInterval(vadTimer); vadTimer = 0; }
        }

        function vadTick() {
          if (voiceState !== 'listening' || !analyser || !timeData || !voicePanel) return;
          analyser.getByteTimeDomainData(timeData);
          const n = timeData.length;
          let sum = 0;
          for (let i = 0; i < n; i++) { const v = (timeData[i] - 128) / 128; sum += v * v; }
          const rms = Math.sqrt(sum / n);

          // waveform bars
          const bars = voicePanel.querySelectorAll('.heiGu-voice-meters i');
          if (bars.length) {
            const per = Math.max(1, Math.floor(n / bars.length));
            for (let b = 0; b < bars.length; b++) {
              let m = 0;
              for (let i = 0; i < per; i++) {
                const v = Math.abs((timeData[b * per + i] - 128) / 128);
                if (v > m) m = v;
              }
              bars[b].style.height = Math.max(3, Math.round(m * 44)) + 'px';
            }
          }

          // noise floor adapts on quiet frames; speech = well above the floor
          if (rms < noiseFloor) noiseFloor = noiseFloor * 0.97 + rms * 0.03;
          const th = Math.max(0.02, noiseFloor * 3.2);
          const now = Date.now();
          if (rms > th) { hasSpeech = true; lastVoiceAt = now; }

          if (hasSpeech && lastVoiceAt && now - lastVoiceAt >= readSilenceMs()) {
            // pause tolerance reached → cut this sentence and transcribe it
            if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
          } else if (hasSpeech && now - segStart > 60000) {
            // safety cap: a single sentence never runs longer than 60s
            if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
          }
        }

        /* ---- session lifecycle ---- */

        function startSegment() {
          if (!micStream || voiceState !== 'listening') return;
          audioChunks = [];
          hasSpeech = false;
          lastVoiceAt = 0;
          segStart = Date.now();
          const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus'
            : MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
          mediaRecorder = new MediaRecorder(micStream, mimeType ? { mimeType } : {});
          mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunks.push(e.data); };
          mediaRecorder.onstop = onSegmentStop;
          mediaRecorder.start(250);
        }

        async function startListening() {
          if (voiceState !== 'idle' || voiceStarting) return;
          voiceStarting = true;
          voiceGen += 1;
          try {
            let devId = '';
            try { devId = localStorage.getItem('heiGu.voice.deviceId') || ''; } catch (e) {}
            let stream;
            try {
              stream = await navigator.mediaDevices.getUserMedia(devId ? { audio: { deviceId: { ideal: devId } } } : { audio: true });
            } catch (e0) {
              if (!devId) throw e0;
              stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            }
            micStream = stream;

            const AC = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AC();
            const src = audioCtx.createMediaStreamSource(stream);
            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 512;
            analyser.smoothingTimeConstant = 0.5;
            src.connect(analyser);
            timeData = new Uint8Array(analyser.fftSize);

            noiseFloor = 0.01;
            hasSpeech = false;
            lastVoiceAt = 0;
            stopRequested = false;
            voiceState = 'listening';

            ensureVoicePanel();
            setVoicePanelState('listening');
            positionVoicePanel();
            startTimer();
            startVad();
            startSegment();
            updateMicBtn();

            const track = stream.getAudioTracks ? stream.getAudioTracks()[0] : null;
            voiceMicLabel = (track && track.label) || '';
            if (voicePanel) voicePanel.title = voiceMicLabel;
            refreshVoiceHint();

            if (pttStopPending) {
              const m = pttStopPending;
              pttStopPending = '';
              if (m === 'cancel') endListening(); else stopListening();
            }
          } catch (err) {
            pttActive = false;
            pttStopPending = '';
            cleanupPttListeners();
            if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
              ctx.contextMenus.notify(t('voice.permissionDenied'), false);
            } else if (err && (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError')) {
              ctx.contextMenus.notify(t('voice.noDevice'), false);
            } else {
              ctx.contextMenus.notify(t('voice.failed') + ': ' + ((err && err.message) || err), false);
            }
          } finally {
            voiceStarting = false;
          }
        }

        function stopListening() {
          if (voiceState === 'idle') return;
          stopRequested = true;
          if (voiceState === 'listening') {
            if (hasSpeech && mediaRecorder && mediaRecorder.state === 'recording') {
              mediaRecorder.stop(); // will transcribe the last sentence, then endListening
            } else {
              endListening();
            }
          }
          // if transcribing: onSegmentStop sees stopRequested and ends after the result
        }

        function endListening() {
          stopRequested = false;
          voiceGen += 1;
          stopVad();
          stopTimer();
          voiceState = 'idle';
          const rec = mediaRecorder;
          mediaRecorder = null;
          if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} }
          if (micStream) { micStream.getTracks().forEach((tr) => tr.stop()); micStream = null; }
          if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; }
          analyser = null;
          timeData = null;
          updateMicBtn();
          hideVoicePanel();
        }

        async function onSegmentStop() {
          if (voiceState === 'idle') return;
          const myGen = voiceGen;

          const hadSpeech = hasSpeech;
          const mime = (mediaRecorder && mediaRecorder.mimeType) || 'audio/webm';
          const chunks = audioChunks;
          audioChunks = [];
          hasSpeech = false;
          lastVoiceAt = 0;

          if (!hadSpeech || chunks.length === 0) {
            if (stopRequested) { endListening(); return; }
            startSegment();
            return;
          }

          voiceState = 'transcribing';
          setVoicePanelState('transcribing');
          updateMicBtn();

          const blob = new Blob(chunks, { type: mime });
          const base64 = await new Promise((resolve) => {
            const fr = new FileReader();
            fr.onload = () => {
              const str = String(fr.result || '');
              resolve(str.slice(str.indexOf(',') + 1));
            };
            fr.onerror = () => resolve('');
            fr.readAsDataURL(blob);
          });
          const format = mime.includes('webm') ? 'webm' : mime.includes('ogg') ? 'ogg' : 'wav';
          const res = await callApi('/heiGu-dsh/stt', { audio: base64, format });
          if (myGen !== voiceGen) return; // session ended / cancelled while the request was in flight

          if (res && res.ok && res.text) {
            insertTextIntoInput(res.text);
            showLastText(res.text);
          } else if (!res || !res.ok) {
            ctx.contextMenus.notify(t('voice.failed') + ': ' + ((res && res.error) || 'unknown'), false);
          }

          if (stopRequested) { endListening(); return; }
          if (voiceState !== 'transcribing') return;
          voiceState = 'listening';
          setVoicePanelState('listening');
          updateMicBtn();
          startSegment();
        }

        function toggleVoice() {
          if (voiceState === 'idle') startListening();
          else stopListening();
        }

        /* ---- press-and-hold (PTT): hold the mic → listen, release → send, drag out → cancel ---- */

        function beginPtt(ev) {
          if (voiceState !== 'idle') return;
          pttActive = true;
          pttCancel = false;
          pttStopPending = '';
          startListening();
          window.addEventListener('pointermove', onPttMove, true);
          window.addEventListener('pointerup', onPttUp, true);
          window.addEventListener('pointercancel', onPttUp, true);
          window.addEventListener('blur', onPttBlur);
          try {
            if (micBtn && ev && typeof ev.pointerId === 'number' && micBtn.setPointerCapture) {
              micBtn.setPointerCapture(ev.pointerId); // guarantees pointerup lands even outside the button
            }
          } catch (e) {}
        }
        function onPttBlur() {
          if (!pttActive) return;
          pttCancel = true;
          onPttUp();
        }

        function pttInside(x, y) {
          if (!micBtn) return true;
          const r = micBtn.getBoundingClientRect();
          const M = 30;
          return x >= r.left - M && x <= r.right + M && y >= r.top - M && y <= r.bottom + M;
        }

        function onPttMove(e) {
          if (!pttActive) return;
          const next = !pttInside(e.clientX, e.clientY);
          if (next !== pttCancel) {
            pttCancel = next;
            if (voicePanel) voicePanel.style.opacity = pttCancel ? '0.72' : '1';
            refreshVoiceHint();
            updateCancelVisual();
          }
        }

        function cleanupPttListeners() {
          window.removeEventListener('pointermove', onPttMove, true);
          window.removeEventListener('pointerup', onPttUp, true);
          window.removeEventListener('pointercancel', onPttUp, true);
          window.removeEventListener('blur', onPttBlur);
        }

        function onPttUp() {
          if (!pttActive) return;
          pttActive = false;
          cleanupPttListeners();
          const wasCancel = pttCancel;
          pttCancel = false;
          if (voicePanel) voicePanel.style.opacity = '1';
          refreshVoiceHint();
          updateCancelVisual();
          if (voiceState === 'idle') {
            // getUserMedia may still be resolving — remember what to do once listening starts
            pttStopPending = wasCancel ? 'cancel' : 'send';
            return;
          }
          if (wasCancel) endListening();
          else stopListening();
        }

        /* ---- mic button injection ---- */

        function injectMicButton() {
          const addBtn = document.querySelector('button.uV2eYG_add');
          if (!addBtn) return false;
          if (addBtn.parentElement && addBtn.parentElement.querySelector('.heiGu-mic-btn')) return true;

          micBtn = document.createElement('button');
          micBtn.className = 'heiGu-mic-btn';
          micBtn.title = t('voice.start');
          micBtn.innerHTML = MIC_SVG;
          micBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (readVoiceMode() === 'toggle') toggleVoice();
          });
          micBtn.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (readVoiceMode() !== 'ptt') return;
            e.preventDefault();
            e.stopPropagation();
            beginPtt(e);
          });

          addBtn.parentElement.insertBefore(micBtn, addBtn.nextSibling);
          return true;
        }

        let micInjectAttempted = false;
        function tryInjectMic() {
          if (micInjectAttempted && micBtn && micBtn.isConnected) return;
          if (injectMicButton()) micInjectAttempted = true;
        }

        setTimeout(tryInjectMic, 500);
        setTimeout(tryInjectMic, 2000);

        const micObserver = new MutationObserver(() => { tryInjectMic(); });
        micObserver.observe(document.body, { childList: true, subtree: true });

        function typingElsewhere(el) {
          if (!el || !el.closest) return false;
          const ed = el.closest('input, textarea, [contenteditable="true"]');
          if (!ed) return false;
          return !ed.closest('.uV2eYG_input');   // the chat input itself still accepts the hotkey
        }
        function onKeyDown(e) {
          const typing = typingElsewhere(e.target);
          try {
            if (!typing && (e.metaKey || e.ctrlKey || e.altKey) && matchHotkey(e, readHotkey())) {
              e.preventDefault();
              toggleVoice();
              return;
            }
          } catch (err) {}
          if (!typing && e.altKey && (e.key === 'v' || e.key === 'V')) { e.preventDefault(); toggleVoice(); return; }
          if (voiceState !== 'idle' && e.key === 'Escape' && e.isTrusted) { e.preventDefault(); stopListening(); }
        }
        document.addEventListener('keydown', onKeyDown);

        function onResize() { positionVoicePanel(); }
        window.addEventListener('resize', onResize);

        /* ---------- settings page: 语音转写 (settings.section slot) ---------- */

        const settingsStyleTag = document.createElement('style');
        settingsStyleTag.textContent = `
          .hgv-wrap { display: flex; flex-direction: column; gap: 16px; max-width: 720px; color: var(--dsw-alias-label-primary, #111); }
          .hgv-head { display: flex; flex-direction: column; gap: 6px; }
          .hgv-title { margin: 0; font-size: 16px; font-weight: 500; line-height: 24px; }
          .hgv-desc { margin: 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-tertiary, #888); }
          .hgv-card { box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; padding: 16px;
            border: .5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.12)); border-radius: 12px;
            background: var(--dsw-alias-settings-card-fill, transparent); }
          .hgv-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-width: 0; }
          .hgv-rowText { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
          .hgv-label { font-size: 13px; font-weight: 500; line-height: 20px; }
          .hgv-note { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary, #888); }
          .hgv-input, .hgv-select { box-sizing: border-box; height: 32px; min-width: 240px; max-width: 100%;
            padding: 0 10px; border-radius: 8px; font-size: 13px;
            border: .5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.18));
            background: var(--dsw-alias-bg-primary, transparent); color: inherit; }
          .hgv-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
          .hgv-btn { height: 28px; padding: 0 12px; border-radius: 8px; border: none; cursor: pointer; font-size: 13px;
            background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.14)); color: inherit; }
          .hgv-btn:hover { background: rgba(128,128,128,.24); }
          .hgv-btn.primary { background: #1a73e8; color: #fff; font-weight: 600; }
          .hgv-btn.primary:hover { background: #1765cc; }
          .hgv-btn:disabled { opacity: .55; cursor: default; }
          .hgv-msg { font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
          .hgv-msg.ok { color: #0b8043; }
          .hgv-msg.err { color: #c62828; }
          @media (max-width: 560px) {
            .hgv-row { flex-direction: column; align-items: stretch; }
            .hgv-input, .hgv-select { min-width: 0; width: 100%; }
          }
        `;
        document.head.append(settingsStyleTag);

        function VoiceSettingsView() {
          const h = React.createElement;
          const [stat, setStat] = React.useState({ hasKey: false, keyTail: '' });
          const [form, setForm] = React.useState({ provider: 'dashscope', apiBase: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen3-asr-flash', language: 'zh' });
          const [keyInput, setKeyInput] = React.useState('');
          const [tIdInput, setTIdInput] = React.useState('');
          const [tKeyInput, setTKeyInput] = React.useState('');
          const [tRegion, setTRegion] = React.useState('ap-guangzhou');
          const [msg, setMsg] = React.useState({ text: '', kind: '' });
          const [busy, setBusy] = React.useState('');

          const [devs, setDevs] = React.useState([]);
          const [devId, setDevId] = React.useState(() => { try { return localStorage.getItem('heiGu.voice.deviceId') || ''; } catch (e) { return ''; } });

          async function refreshDevices() {
            try {
              if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') { setDevs([]); return; }
              const all = await navigator.mediaDevices.enumerateDevices();
              setDevs(all.filter((d) => d.kind === 'audioinput'));
            } catch (e) { setDevs([]); }
          }
          React.useEffect(() => {
            refreshDevices();
            const md = navigator.mediaDevices;
            if (md && typeof md.addEventListener === 'function') {
              md.addEventListener('devicechange', refreshDevices);
              return () => md.removeEventListener('devicechange', refreshDevices);
            }
          }, []);
          function pickDevice(id) {
            setDevId(id);
            try {
              if (id) localStorage.setItem('heiGu.voice.deviceId', id);
              else localStorage.removeItem('heiGu.voice.deviceId');
            } catch (e) {}
          }

          const [silenceMs, setSilenceMs] = React.useState(() => readSilenceMs());
          const [hotkey, setHotkey] = React.useState(() => readHotkey());
          const [voiceMode, setVoiceMode] = React.useState(() => readVoiceMode());
          function switchVoiceMode() {
            const next = voiceMode === 'ptt' ? 'toggle' : 'ptt';
            setVoiceMode(next);
            writeVoiceMode(next);
          }
          function changeSilence(value) {
            const sec = Number(value);
            if (!isFinite(sec)) return;
            const ms = Math.round(sec * 1000);
            setSilenceMs(ms);
            if (ms >= 400 && ms <= 8000) writeSilenceMs(ms);
          }
          function onHotkeyKey(e) {
            e.preventDefault();
            e.stopPropagation();
            if (e.key === 'Escape') return;
            const spec = eventToHotkey(e);
            if (!spec) return;
            setHotkey(spec);
            writeHotkey(spec);
          }

          function applyStatus(d) {
            setStat({
              hasKey: !!d.hasKey, keyTail: d.keyTail || '',
              hasTencentId: !!d.hasTencentId, tencentIdTail: d.tencentIdTail || '', hasTencentKey: !!d.hasTencentKey,
            });
            setForm({ provider: d.provider || 'siliconflow', apiBase: d.apiBase || '', model: d.model || '', language: d.language || 'zh' });
            if (d.tencentRegion) setTRegion(d.tencentRegion);
          }

          async function load() {
            try {
              const r = await fetch('/heiGu-dsh/stt-config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'get' }) });
              const d = await r.json();
              if (d && d.ok) applyStatus(d);
              else setMsg({ text: (d && d.error) || 'load failed', kind: 'err' });
            } catch (e) { setMsg({ text: String((e && e.message) || e), kind: 'err' }); }
          }
          React.useEffect(() => { load(); }, []);

          async function save(clearKey) {
            setBusy('save');
            setMsg({ text: '', kind: '' });
            try {
              const body = { action: 'save', provider: form.provider, apiBase: form.apiBase, model: form.model, language: form.language };
              if (!clearKey && keyInput.trim()) body.apiKey = keyInput.trim();
              if (clearKey) body.clearKey = true;
              if (tIdInput.trim()) body.tencentSecretId = tIdInput.trim();
              if (tKeyInput.trim()) body.tencentSecretKey = tKeyInput.trim();
              body.tencentRegion = tRegion;
              const r = await fetch('/heiGu-dsh/stt-config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
              const d = await r.json();
              if (d && d.ok) {
                applyStatus(d);
                setKeyInput('');
                setTIdInput('');
                setTKeyInput('');
                setMsg({ text: clearKey ? t('settings.cleared') : t('settings.saved'), kind: 'ok' });
              } else {
                setMsg({ text: (d && d.error) || t('settings.saveFailed'), kind: 'err' });
              }
            } catch (e) { setMsg({ text: String((e && e.message) || e), kind: 'err' }); }
            setBusy('');
          }

          async function test() {
            setBusy('test');
            setMsg({ text: t('settings.testing'), kind: '' });
            try {
              const r = await fetch('/heiGu-dsh/stt-config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'test' }) });
              const d = await r.json();
              if (d && d.ok) {
                setMsg({ text: t('settings.testOk').replace('{text}', d.text || '').replace('{t}', String(d.sttTime != null ? d.sttTime : '?')), kind: 'ok' });
              } else {
                setMsg({ text: t('settings.testFailed').replace('{error}', (d && d.error) || 'unknown'), kind: 'err' });
              }
            } catch (e) {
              setMsg({ text: t('settings.testFailed').replace('{error}', String((e && e.message) || e)), kind: 'err' });
            }
            setBusy('');
          }

          const row = (label, control, note) => h('div', { className: 'hgv-row' },
            h('div', { className: 'hgv-rowText' },
              h('div', { className: 'hgv-label' }, label),
              note ? h('div', { className: 'hgv-note' }, note) : null),
            control);

          const keyNote = stat.hasKey ? t('settings.keySaved').replace('{x}', stat.keyTail || '') : t('settings.keyMissing');
          const providerRows = form.provider === 'tencent' ? [
            row(t('settings.tencentSecretId'), h('input', {
              className: 'hgv-input', value: tIdInput, spellCheck: false,
              placeholder: stat.hasTencentId ? t('settings.keySaved').replace('{x}', stat.tencentIdTail || '') : 'AKID...',
              onChange: (e) => setTIdInput(e.target.value),
            }), t('settings.tencentSecretIdNote')),
            row(t('settings.tencentSecretKey'), h('input', {
              className: 'hgv-input', type: 'password', value: tKeyInput, spellCheck: false,
              placeholder: stat.hasTencentKey ? t('settings.keySaved').replace('{x}', '****') : t('settings.keyPlaceholder'),
              onChange: (e) => setTKeyInput(e.target.value),
            })),
            row(t('settings.tencentRegion'), h('input', {
              className: 'hgv-input', value: tRegion, spellCheck: false,
              onChange: (e) => setTRegion(e.target.value),
            })),
          ] : [
            row(t('settings.apiBase'), h('input', {
              className: 'hgv-input', value: form.apiBase, spellCheck: false,
              onChange: (e) => setForm({ ...form, apiBase: e.target.value }),
            })),
            row(t('settings.model'), h('input', {
              className: 'hgv-input', value: form.model, spellCheck: false,
              onChange: (e) => setForm({ ...form, model: e.target.value }),
            })),
            row(t('settings.apiKey'), h('input', {
              className: 'hgv-input', type: 'password', value: keyInput, spellCheck: false,
              placeholder: stat.hasKey ? t('settings.keySaved').replace('{x}', stat.keyTail || '') : t('settings.keyPlaceholder'),
              onChange: (e) => setKeyInput(e.target.value),
            }), keyNote),
          ];

          return h('div', { className: 'hgv-wrap' },
            h('div', { className: 'hgv-head' },
              h('h2', { className: 'hgv-title' }, t('settings.title')),
              h('p', { className: 'hgv-desc' }, t('settings.desc'))),
            h('div', { className: 'hgv-card' },
              row(t('settings.provider'), h('select', {
                className: 'hgv-select', value: form.provider,
                onChange: (e) => {
                  const v = e.target.value;
                  const patch = { provider: v };
                  if (v === 'dashscope') { patch.apiBase = 'https://dashscope.aliyuncs.com/compatible-mode/v1'; patch.model = 'qwen3-asr-flash'; }
                  else if (v === 'siliconflow') { patch.apiBase = 'https://api.siliconflow.cn/v1'; patch.model = 'Qwen/Qwen3-ASR-1.7B'; }
                  setForm({ ...form, ...patch });
                },
              }, [
                h('option', { key: 'ds', value: 'dashscope' }, t('settings.providerDashscope')),
                h('option', { key: 'tc', value: 'tencent' }, t('settings.providerTencent')),
                h('option', { key: 'sf', value: 'siliconflow' }, t('settings.providerSiliconflow')),
                h('option', { key: 'cu', value: 'custom' }, t('settings.providerCustom')),
              ])),
              ...providerRows,
              row(t('settings.language'), h('select', {
                className: 'hgv-select', value: form.language,
                onChange: (e) => setForm({ ...form, language: e.target.value }),
              }, [
                h('option', { key: 'zh', value: 'zh' }, '中文'),
                h('option', { key: 'en', value: 'en' }, 'English'),
                h('option', { key: 'ja', value: 'ja' }, '日本語'),
                h('option', { key: 'auto', value: 'auto' }, t('settings.langAuto')),
              ])),
              row(t('settings.micDevice'),
                h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', minWidth: 0 } }, [
                  h('select', {
                    key: 'sel', className: 'hgv-select', value: devId,
                    onChange: (e) => pickDevice(e.target.value),
                  }, [
                    h('option', { key: 'def', value: '' }, t('settings.micDefault')),
                  ].concat(devs.map((d, i) => h('option', { key: d.deviceId || ('d' + i), value: d.deviceId },
                    d.label || t('settings.micN').replace('{n}', String(i + 1)))))),
                  h('button', { key: 'rf', className: 'hgv-btn', type: 'button', onClick: refreshDevices }, t('settings.micRefresh')),
                ]),
                t('settings.micNote')),
              row(t('settings.voiceMode'),
                h('button', { className: 'hgv-btn', type: 'button', onClick: switchVoiceMode },
                  voiceMode === 'ptt' ? t('settings.voiceModePtt') : t('settings.voiceModeToggle')),
                t('settings.voiceModeNote')),
              row(t('settings.silence'),
                h('input', {
                  className: 'hgv-input', type: 'number', min: 0.4, max: 8, step: 0.1,
                  style: { width: '110px', minWidth: '110px' },
                  value: String(Math.round(silenceMs / 100) / 10),
                  onChange: (e) => changeSilence(e.target.value),
                }),
                t('settings.silenceNote')),
              row(t('settings.hotkey'),
                h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, [
                  h('input', {
                    key: 'hk', className: 'hgv-input', readOnly: true, value: hotkeyLabel(hotkey),
                    style: { width: '170px', minWidth: '170px', textAlign: 'center' },
                    onKeyDown: onHotkeyKey,
                  }),
                  h('button', { key: 'rs', className: 'hgv-btn', type: 'button',
                    onClick: () => { setHotkey(DEFAULT_HOTKEY); writeHotkey(''); } }, t('settings.hotkeyReset')),
                ]),
                t('settings.hotkeyNote')),
              h('div', { className: 'hgv-actions' },
                h('button', { className: 'hgv-btn primary', type: 'button', disabled: busy !== '', onClick: () => save(false) },
                  busy === 'save' ? t('settings.saving') : t('settings.save')),
                h('button', { className: 'hgv-btn', type: 'button', disabled: busy !== '', onClick: test },
                  busy === 'test' ? t('settings.testing') : t('settings.test')),
                h('button', { className: 'hgv-btn', type: 'button', disabled: busy !== '', onClick: () => save(true) },
                  t('settings.clearKey'))),
              msg.text ? h('div', { className: 'hgv-msg ' + (msg.kind || '') }, msg.text) : null,
              h('p', { className: 'hgv-note' }, t('settings.hint'))));
        }

        if (React && ctx.slots && typeof ctx.slots.inject === 'function') {
          try {
            ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
              name: 'settings.section',
              id: 'heigu-voice',
              order: 46,
              label: () => t('settings.nav'),
              locale: 'heiGu',
              inject: () => ({}),
            }, VoiceSettingsView)), 'heiGu: voice settings section');
            console.log('[heiGu-dsh] settings section registered (语音转写)');
          } catch (e) {
            console.warn('[heiGu-dsh] settings section registration failed', e);
          }
        } else {
          console.log('[heiGu-dsh] slots/React unavailable — settings page skipped');
        }

        console.log('[heiGu-dsh] voice input ready (continuous dictation, pause tolerance, hotkey)');

        ctx.effect(() => () => {
          document.removeEventListener('click', onClick, true);
          document.removeEventListener('contextmenu', onContextMenu, true);
          document.removeEventListener('keydown', onKeyDown);
          window.removeEventListener('resize', onResize);
          observer.disconnect();
          micObserver.disconnect();
          cleanupPttListeners();
          stopVad();
          stopTimer();
          voiceState = 'idle';
          if (mediaRecorder && mediaRecorder.state !== 'inactive') { try { mediaRecorder.stop(); } catch (e) {} }
          if (micStream) micStream.getTracks().forEach((tr) => tr.stop());
          if (audioCtx) { try { audioCtx.close(); } catch (e) {} }
          hideVoicePanel();
          if (styleTag.parentNode) styleTag.parentNode.removeChild(styleTag);
          if (voiceStyleTag.parentNode) voiceStyleTag.parentNode.removeChild(voiceStyleTag);
          if (settingsStyleTag && settingsStyleTag.parentNode) settingsStyleTag.parentNode.removeChild(settingsStyleTag);
          if (micBtn && micBtn.parentNode) micBtn.parentNode.removeChild(micBtn);
        }, 'heiGu: client cleanup');
      },
    };
  },
});
