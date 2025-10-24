// ==UserScript==
// @name         Instagram Auto Message Sender (自動模式)
// @namespace    http://tampermonkey.net/
// @version      3.0
// @description  Instagram 訊息自動發送工具 - 自動化版本
// @author       You
// @match        https://www.instagram.com/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // 自動執行設定
    let isAutoRunning = false;
    let retryCount = 0;
    const MAX_RETRY = 3;

    // localStorage 鍵名
    const USER_LIST_KEY = 'ig_auto_message_user_list';
    const MESSAGE_TEMPLATE_KEY = 'ig_auto_message_template';
    
    // 預設用戶列表
    const defaultUserList = [
        'yicheng1109', 'yah0216', 'inn.tw', 'ray_chiue_0103', '0826___lee',
        'jia_871224', 'w1nston.1995', 'ian__01__30', 'chichi_gao', 'hunglin19930914',
        'andy__0115', '1229_add9', 'peng.31', 'milk19970331', 'jade_8899',
        'loft.1981', 'mhai_daily____', 'ccx._.11', 'zheweihu', 'o6.o7_chen',
        'sammyoyoyo', 'yy860830', 'hxm.huang', 'amandaamandalin', 'aq8501010',
        'keitang1121', 'star_sunny0804', 'y.chen0316', 'xdxdjoexd0205', 'hiphop20418',
        'rolex_0914', 'imyme.0', 'blahaj_therapistbyron', 'ck_viixxvii', 'xuan_.l',
        'frog_xxguy', 'linglw', 'zhang_cheng1115', 'teguhn_yuri', 'qsc193796385',
        'judyjudy9388', '_roy.888888888', 'inicio_c', 'xin_ru0827', 'shinhung_wu', 'yada.tw.tea'
    ];
    
    // 預設訊息模板
    const defaultMessageTemplate = `🎁 Willy_創業的陪跑者的資料包
輸入關鍵字「跌倒」即可免費領取：
https://keybox.cc/NSJHKj
🚀 立即解鎖專屬內容！`;

    // 從 localStorage 載入或使用預設值
    let userList = JSON.parse(localStorage.getItem(USER_LIST_KEY) || JSON.stringify(defaultUserList));
    let messageTemplate = localStorage.getItem(MESSAGE_TEMPLATE_KEY) || defaultMessageTemplate;
    
    // 儲存設定
    function saveSettings() {
        localStorage.setItem(USER_LIST_KEY, JSON.stringify(userList));
        localStorage.setItem(MESSAGE_TEMPLATE_KEY, messageTemplate);
        console.log('✅ 設定已儲存');
    }

    // 進度相關的 localStorage 鍵名
    const STORAGE_KEY = 'ig_auto_message_progress';
    const AUTO_RUN_KEY = 'ig_auto_run_enabled';
    
    // 從 localStorage 載入進度
    function loadProgress() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                return JSON.parse(saved);
            }
        } catch (e) {
            console.error('載入進度失敗:', e);
        }
        return {
            processedUsers: [],
            successCount: 0,
            failedCount: 0,
            skippedCount: 0,
            skippedUsers: []
        };
    }
    
    // 儲存進度到 localStorage
    function saveProgress() {
        try {
            const progress = {
                processedUsers,
                successCount,
                failedCount,
                skippedCount,
                skippedUsers
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
            console.log('進度已儲存');
        } catch (e) {
            console.error('儲存進度失敗:', e);
        }
    }
    
    // 清除進度
    function clearProgress() {
        localStorage.removeItem(STORAGE_KEY);
        processedUsers = [];
        successCount = 0;
        failedCount = 0;
        skippedCount = 0;
        skippedUsers = [];
        console.log('進度已清除');
    }

    // 載入已儲存的進度
    const savedProgress = loadProgress();
    let processedUsers = savedProgress.processedUsers || [];
    let successCount = savedProgress.successCount || 0;
    let failedCount = savedProgress.failedCount || 0;
    let skippedCount = savedProgress.skippedCount || 0;
    let skippedUsers = savedProgress.skippedUsers || [];

    // 延遲函數
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // 取得當前頁面的用戶名
    function getCurrentUsername() {
        const match = window.location.pathname.match(/^\/([^\/]+)/);
        return match ? match[1] : null;
    }

    // 更新狀態顯示
    function updateStatus(message) {
        const statusDiv = document.getElementById('ig-status');
        if (statusDiv) {
            statusDiv.textContent = message;
        }
    }

    // 檢查是否在 direct 頁面
    function isDirectPage() {
        return window.location.pathname.includes('/direct/');
    }

    // 檢查頁面上是否有「發送訊息」按鈕（表示是個人頁面）
    function hasMessageButton() {
        const allButtons = document.querySelectorAll('div[role="button"], button');
        for (let btn of allButtons) {
            const text = btn.textContent;
            if (text.includes('發送訊息') || text.includes('Message')) {
                return true;
            }
        }
        return false;
    }

    // 發送訊息
    async function sendMessage(autoMode = false) {
        try {
            const username = getCurrentUsername();
            if (!username || username === 'direct') {
                updateStatus('❌ 無法取得用戶名');
                return false;
            }

            console.log(`正在發送訊息給: ${username}`);
            updateStatus(`⏳ 正在發送給 ${username}...`);

            // 如果不在 direct 頁面，需要先點擊訊息按鈕
            if (!isDirectPage()) {
                console.log('在個人頁面，準備點擊訊息按鈕...');
                
                // 檢查是否有訊息按鈕
                if (!hasMessageButton()) {
                    console.warn(`⚠️ ${username} 沒有訊息按鈕，跳過`);
                    skippedCount++;
                    if (!skippedUsers.includes(username)) {
                        skippedUsers.push(username);
                    }
                    if (!processedUsers.includes(username)) {
                        processedUsers.push(username);
                    }
                    saveProgress();
                    updateStatus(`⚠️ ${username} 無訊息按鈕，已跳過`);
                    
                    if (autoMode) {
                        await sleep(2000);
                        goToNext();
                    }
                    return false;
                }

                // 點擊訊息按鈕
                const allButtons = document.querySelectorAll('div[role="button"], button');
                for (let btn of allButtons) {
                    const text = btn.textContent;
                    if (text.includes('發送訊息') || text.includes('Message')) {
                        console.log('點擊訊息按鈕...');
                        btn.click();
                        await sleep(4000);
                        break;
                    }
                }
            }

            // 尋找並點擊「展開」按鈕
            const expandButtons = document.querySelectorAll('div[role="button"]');
            for (let btn of expandButtons) {
                const svg = btn.querySelector('svg[aria-label*="展開"], svg[aria-label*="Expand"]');
                if (svg) {
                    console.log('找到展開按鈕，點擊...');
                    btn.click();
                    await sleep(2000);
                    break;
                }
            }

            // 尋找輸入框 - 優先使用 direct 頁面的特定選擇器
            let messageInput = null;
            const selectors = [
                'div[aria-label="訊息"][contenteditable="true"][role="textbox"]',
                'div[aria-label="Message"][contenteditable="true"][role="textbox"]',
                'div[contenteditable="true"][role="textbox"][data-lexical-editor="true"]',
                'div[contenteditable="true"][role="textbox"]',
                'textarea[placeholder*="Message"]',
                'textarea[placeholder*="訊息"]',
                'div[contenteditable="true"]'
            ];

            for (let selector of selectors) {
                messageInput = document.querySelector(selector);
                if (messageInput) {
                    console.log(`找到輸入框: ${selector}`);
                    break;
                }
            }

            if (!messageInput) {
                console.error(`❌ 無法找到訊息輸入框`);
                
                // 重試機制
                if (retryCount < MAX_RETRY) {
                    retryCount++;
                    console.log(`⏱️ 重試第 ${retryCount} 次...`);
                    updateStatus(`⏱️ 重試第 ${retryCount} 次...`);
                    await sleep(2000);
                    return await sendMessage(autoMode);
                }
                
                updateStatus(`❌ ${username} 無輸入框`);
                failedCount++;
                retryCount = 0;
                
                if (autoMode) {
                    await sleep(2000);
                    goToNext();
                }
                return false;
            }
            
            // 重置重試計數
            retryCount = 0;

            // 輸入訊息 - 針對 lexical editor
            messageInput.focus();
            await sleep(500);

            // 清空內容
            if (messageInput.tagName === 'TEXTAREA') {
                messageInput.value = '';
            } else {
                // 對於 contenteditable div，需要特殊處理
                messageInput.innerHTML = '';
                // 或者清空 textContent
                messageInput.textContent = '';
            }
            
            await sleep(200);

            // 輸入新內容
            if (messageInput.tagName === 'TEXTAREA') {
                messageInput.value = messageTemplate;
            } else {
                // 對於 lexical editor，直接設置 textContent
                messageInput.textContent = messageTemplate;
                
                // 或者嘗試插入 HTML
                const lines = messageTemplate.split('\n');
                let html = '';
                lines.forEach((line, index) => {
                    if (index === 0) {
                        html += `<p class="xat24cr xdj266r" dir="auto">${line || '<br>'}</p>`;
                    } else {
                        html += `<p class="xat24cr xdj266r" dir="auto">${line || '<br>'}</p>`;
                    }
                });
                messageInput.innerHTML = html;
            }

            // 觸發多種事件
            messageInput.dispatchEvent(new Event('input', { bubbles: true }));
            messageInput.dispatchEvent(new Event('change', { bubbles: true }));
            messageInput.dispatchEvent(new InputEvent('input', {
                bubbles: true,
                inputType: 'insertText',
                data: messageTemplate
            }));
            
            // 額外觸發 textInput 事件
            const textInputEvent = new InputEvent('textInput', {
                bubbles: true,
                cancelable: true,
                data: messageTemplate
            });
            messageInput.dispatchEvent(textInputEvent);

            await sleep(1500);

            // 發送 - 直接按 Enter 鍵
            console.log('準備發送訊息...');
            
            // 等待一下確保內容已輸入
            await sleep(800);
            
            // 直接按 Enter 發送
            console.log('按 Enter 鍵發送...');
            
            // 先觸發 keydown
            messageInput.dispatchEvent(new KeyboardEvent('keydown', {
                key: 'Enter',
                code: 'Enter',
                keyCode: 13,
                which: 13,
                bubbles: true,
                cancelable: true
            }));
            
            await sleep(50);
            
            // 再觸發 keypress
            messageInput.dispatchEvent(new KeyboardEvent('keypress', {
                key: 'Enter',
                code: 'Enter',
                keyCode: 13,
                which: 13,
                bubbles: true,
                cancelable: true
            }));
            
            await sleep(50);
            
            // 最後觸發 keyup
            messageInput.dispatchEvent(new KeyboardEvent('keyup', {
                key: 'Enter',
                code: 'Enter',
                keyCode: 13,
                which: 13,
                bubbles: true,
                cancelable: true
            }));

            await sleep(2000);

            console.log(`✅ 成功發送給 ${username}`);
            successCount++;
            if (!processedUsers.includes(username)) {
                processedUsers.push(username);
            }
            saveProgress();
            updateStatus(`✅ 成功: ${username}`);
            
            // 如果是自動模式，繼續下一個
            if (autoMode) {
                await sleep(3000);
                goToNext();
            }
            
            return true;

        } catch (error) {
            console.error('發送失敗:', error);
            failedCount++;
            updateStatus(`❌ 發送失敗: ${error.message}`);
            
            if (autoMode) {
                await sleep(2000);
                goToNext();
            }
            return false;
        }
    }
    
    // 開始自動執行
    function startAuto() {
        isAutoRunning = true;
        localStorage.setItem(AUTO_RUN_KEY, 'true');
        console.log('🚀 開始自動執行模式（跨頁面持續）');
        updateStatus('🚀 自動執行中...');
        
        // 延遲一下確保頁面載入完成
        setTimeout(() => {
            const currentUser = getCurrentUsername();
            if (currentUser && currentUser !== 'direct' && !processedUsers.includes(currentUser)) {
                sendMessage(true);
            } else {
                goToNext();
            }
        }, 2000);
    }
    
    // 停止自動執行
    function stopAuto() {
        isAutoRunning = false;
        localStorage.removeItem(AUTO_RUN_KEY);
        console.log('⏸️ 已停止自動執行');
        updateStatus('⏸️ 已暫停');
    }
    
    // 檢查是否應該自動執行
    function shouldAutoRun() {
        return localStorage.getItem(AUTO_RUN_KEY) === 'true';
    }

    // 跳過當前用戶
    function skipUser() {
        const username = getCurrentUsername();
        if (username) {
            console.warn(`⚠️ 手動跳過: ${username}`);
            skippedCount++;
            if (!skippedUsers.includes(username)) {
                skippedUsers.push(username);
            }
            if (!processedUsers.includes(username)) {
                processedUsers.push(username);
            }
            saveProgress();
            updateStatus(`⚠️ 已跳過: ${username}`);
        }
        // 延遲後再跳轉
        setTimeout(goToNext, 500);
    }

    // 前往下一個（跳過已處理的用戶）
    function goToNext() {
        const currentUser = getCurrentUsername();
        
        // 找到當前用戶在列表中的位置
        let currentPos = -1;
        if (currentUser) {
            currentPos = userList.indexOf(currentUser);
        }
        
        // 從當前位置的下一個開始找未處理的用戶
        let nextPos = currentPos + 1;
        
        while (nextPos < userList.length) {
            const candidate = userList[nextPos];
            // 如果這個用戶還沒處理過，就跳到這個用戶
            if (!processedUsers.includes(candidate)) {
                console.log(`當前: ${currentUser} (位置 ${currentPos}) -> 下一個: ${candidate} (位置 ${nextPos})`);
                console.log(`跳過已處理的用戶，找到未處理的: ${candidate}`);
                window.location.href = `https://www.instagram.com/${candidate}/`;
                return;
            }
            nextPos++;
        }
        
        // 所有用戶都處理完了
        console.log('🎉 全部完成！');
        console.log(`📊 成功: ${successCount}, 失敗: ${failedCount}, 跳過: ${skippedCount}`);
        console.log(`📋 已處理: ${processedUsers.length}/${userList.length} 個用戶`);
        
        if (skippedUsers.length > 0) {
            console.log('📝 跳過的用戶:', skippedUsers.join(', '));
            navigator.clipboard.writeText(skippedUsers.join('\n')).catch(() => {});
        }
        
        updateStatus('✅ 全部完成！');
    }

    // 創建設定彈窗
    function createSettingsModal() {
        const modal = document.createElement('div');
        modal.id = 'ig-settings-modal';
        modal.style.cssText = `
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            z-index: 999999;
            justify-content: center;
            align-items: center;
        `;

        modal.innerHTML = `
            <div style="background: white; border-radius: 12px; padding: 30px; max-width: 600px; width: 90%; max-height: 80vh; overflow-y: auto; box-shadow: 0 4px 20px rgba(0,0,0,0.3);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h2 style="margin: 0; color: #262626; font-size: 20px; font-weight: 600;">⚙️ 設定</h2>
                    <button id="ig-settings-close" style="background: none; border: none; font-size: 24px; cursor: pointer; color: #8e8e8e; padding: 0; line-height: 1;">✕</button>
                </div>
                
                <div style="margin-bottom: 20px;">
                    <label style="display: block; margin-bottom: 8px; color: #262626; font-weight: 600; font-size: 14px;">
                        👥 用戶列表
                    </label>
                    <div style="display: flex; gap: 8px; margin-bottom: 8px;">
                        <input type="file" id="ig-import-file" accept=".txt,.json" style="display: none;">
                        <button id="ig-import-btn" style="padding: 8px 16px; background: #0095f6; color: white; border: none; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 13px;">
                            📁 匯入檔案
                        </button>
                        <button id="ig-export-btn" style="padding: 8px 16px; background: #00c853; color: white; border: none; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 13px;">
                            💾 匯出檔案
                        </button>
                    </div>
                    <textarea id="ig-user-list" placeholder="每行一個用戶名，例如：&#10;username1&#10;username2&#10;username3" style="width: 100%; height: 150px; padding: 12px; border: 1px solid #dbdbdb; border-radius: 6px; font-family: monospace; font-size: 13px; resize: vertical; box-sizing: border-box;">${userList.join('\n')}</textarea>
                    <div style="margin-top: 4px; color: #8e8e8e; font-size: 12px;">目前共 ${userList.length} 個用戶</div>
                </div>
                
                <div style="margin-bottom: 20px;">
                    <label style="display: block; margin-bottom: 8px; color: #262626; font-weight: 600; font-size: 14px;">
                        💬 訊息模板
                    </label>
                    <textarea id="ig-message-template" placeholder="輸入要發送的訊息內容..." style="width: 100%; height: 120px; padding: 12px; border: 1px solid #dbdbdb; border-radius: 6px; font-size: 13px; resize: vertical; box-sizing: border-box;">${messageTemplate}</textarea>
                </div>
                
                <div style="display: flex; gap: 10px;">
                    <button id="ig-settings-save" style="flex: 1; padding: 12px; background: #4caf50; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 14px;">
                        ✅ 儲存設定
                    </button>
                    <button id="ig-settings-cancel" style="flex: 1; padding: 12px; background: #8e8e8e; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 14px;">
                        ❌ 取消
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 關閉彈窗
        const closeModal = () => {
            modal.style.display = 'none';
        };

        document.getElementById('ig-settings-close').addEventListener('click', closeModal);
        document.getElementById('ig-settings-cancel').addEventListener('click', closeModal);
        
        // 點擊背景關閉
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });

        // 匯入檔案
        document.getElementById('ig-import-btn').addEventListener('click', () => {
            document.getElementById('ig-import-file').click();
        });

        document.getElementById('ig-import-file').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const content = event.target.result;
                    let users = [];
                    
                    // 嘗試解析為 JSON
                    try {
                        users = JSON.parse(content);
                        if (!Array.isArray(users)) {
                            throw new Error('不是陣列格式');
                        }
                    } catch {
                        // 如果不是 JSON，當作純文字處理
                        users = content.split('\n')
                            .map(line => line.trim())
                            .filter(line => line && !line.startsWith('#'));
                    }
                    
                    if (users.length === 0) {
                        alert('❌ 檔案中沒有找到有效的用戶名');
                        return;
                    }
                    
                    document.getElementById('ig-user-list').value = users.join('\n');
                    alert(`✅ 成功匯入 ${users.length} 個用戶`);
                } catch (error) {
                    alert('❌ 檔案格式錯誤：' + error.message);
                }
            };
            reader.readAsText(file);
        });

        // 匯出檔案
        document.getElementById('ig-export-btn').addEventListener('click', () => {
            const users = document.getElementById('ig-user-list').value
                .split('\n')
                .map(line => line.trim())
                .filter(line => line);
            
            const blob = new Blob([users.join('\n')], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `ig_users_${new Date().getTime()}.txt`;
            a.click();
            URL.revokeObjectURL(url);
        });

        // 儲存設定
        document.getElementById('ig-settings-save').addEventListener('click', () => {
            const userListText = document.getElementById('ig-user-list').value;
            const newUserList = userListText.split('\n')
                .map(line => line.trim())
                .filter(line => line);
            
            const newMessageTemplate = document.getElementById('ig-message-template').value;
            
            if (newUserList.length === 0) {
                alert('❌ 用戶列表不能為空');
                return;
            }
            
            if (!newMessageTemplate.trim()) {
                alert('❌ 訊息模板不能為空');
                return;
            }
            
            userList = newUserList;
            messageTemplate = newMessageTemplate;
            saveSettings();
            
            alert(`✅ 設定已儲存\n用戶數：${userList.length}`);
            closeModal();
            
            // 重新載入頁面以套用新設定
            setTimeout(() => location.reload(), 500);
        });

        return modal;
    }

    // 創建控制面板
    function createPanel() {
        const panel = document.createElement('div');
        panel.id = 'ig-panel';
        panel.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: white;
            border: 2px solid #0095f6;
            border-radius: 12px;
            padding: 20px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 99999;
            min-width: 280px;
            font-family: -apple-system, system-ui, sans-serif;
        `;

        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                <h3 style="margin: 0; color: #262626; font-size: 16px; font-weight: 600;">
                    🤖 Instagram 自動訊息
                </h3>
                <div style="display: flex; gap: 8px; align-items: center;">
                    <button id="ig-settings-btn" style="background: none; border: none; font-size: 18px; cursor: pointer; color: #8e8e8e; padding: 0; line-height: 1;" title="設定">⚙️</button>
                    <button id="ig-close" style="background: none; border: none; font-size: 20px; cursor: pointer; color: #8e8e8e; padding: 0; line-height: 1;" title="關閉面板">✕</button>
                </div>
            </div>
            <div style="margin-bottom: 15px; color: #8e8e8e; font-size: 13px;">
                <div>總數: ${userList.length}</div>
                <div>進度: <span id="ig-idx">0</span>/${userList.length}</div>
                <div style="color: #00c853;">✅ 成功: <span id="ig-succ">0</span></div>
                <div style="color: #ff6d00;">⚠️ 跳過: <span id="ig-skip">0</span></div>
                <div style="color: #d32f2f;">❌ 失敗: <span id="ig-fail">0</span></div>
            </div>
            <button id="ig-start" style="width: 100%; padding: 10px; background: #4caf50; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; margin-bottom: 8px;">▶️ 開始自動執行</button>
            <button id="ig-stop" style="width: 100%; padding: 10px; background: #ff9800; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; margin-bottom: 8px; display: none;">⏸️ 暫停</button>
            <button id="ig-skip-btn" style="width: 100%; padding: 10px; background: #ff9800; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; margin-bottom: 8px;">⏭️ 跳過此用戶</button>
            <button id="ig-clear" style="width: 100%; padding: 10px; background: #f44336; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; margin-bottom: 8px;">🗑️ 清除進度</button>
            <div id="ig-status" style="margin-top: 10px; padding: 8px; background: #f5f5f5; border-radius: 6px; font-size: 12px; word-break: break-all;">準備就緒</div>
        `;

        document.body.appendChild(panel);
        
        // 創建設定彈窗
        const settingsModal = createSettingsModal();

        // 設定按鈕
        document.getElementById('ig-settings-btn').addEventListener('click', () => {
            settingsModal.style.display = 'flex';
        });

        // 事件監聽
        document.getElementById('ig-start').addEventListener('click', () => {
            document.getElementById('ig-start').style.display = 'none';
            document.getElementById('ig-stop').style.display = 'block';
            startAuto();
        });
        
        document.getElementById('ig-stop').addEventListener('click', () => {
            document.getElementById('ig-start').style.display = 'block';
            document.getElementById('ig-stop').style.display = 'none';
            stopAuto();
        });
        
        document.getElementById('ig-skip-btn').addEventListener('click', () => {
            stopAuto();
            skipUser();
        });
        
        document.getElementById('ig-clear').addEventListener('click', () => {
            if (confirm('確定要清除所有進度嗎？')) {
                clearProgress();
                updateStatus('🗑️ 進度已清除');
                setTimeout(() => location.reload(), 1000);
            }
        });
        
        document.getElementById('ig-close').addEventListener('click', () => {
            panel.style.display = 'none';
            console.log('面板已隱藏（重新整理頁面即可再次顯示）');
        });

        // 更新顯示
        setInterval(() => {
            const currentUser = getCurrentUsername();
            const currentPos = currentUser ? userList.indexOf(currentUser) : -1;
            document.getElementById('ig-idx').textContent = currentPos >= 0 ? currentPos + 1 : 0;
            document.getElementById('ig-succ').textContent = successCount;
            document.getElementById('ig-skip').textContent = skippedCount;
            document.getElementById('ig-fail').textContent = failedCount;
        }, 500);
    }

    // 初始化
    if (window.location.hostname === 'www.instagram.com') {
        setTimeout(createPanel, 2000);
        console.log('✅ Instagram 自動訊息工具已載入');
        console.log('📝 用戶列表:', userList);
        console.log('💾 已處理:', processedUsers.length, '/', userList.length);
        console.log('📊 統計 - 成功:', successCount, '跳過:', skippedCount, '失敗:', failedCount);
        
        // 檢查是否需要自動執行
        if (shouldAutoRun()) {
            console.log('🔄 偵測到自動執行模式，3秒後開始...');
            setTimeout(() => {
                const startBtn = document.getElementById('ig-start');
                const stopBtn = document.getElementById('ig-stop');
                if (startBtn) startBtn.style.display = 'none';
                if (stopBtn) stopBtn.style.display = 'block';
                startAuto();
            }, 3000);
        }
    }

})();