// ==UserScript==
// @name         Instagram Auto Message Sender (手動模式)
// @namespace    http://tampermonkey.net/
// @version      2.0
// @description  Instagram 訊息自動發送工具 - 手動控制版本
// @author       You
// @match        https://www.instagram.com/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // 用戶列表
    const userList = [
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

    // 訊息模板
    const messageTemplate = `🎁 我為你準備了一份專屬資料包！
輸入關鍵字「跌倒」即可免費領取：
https://keybox.cc/NSJHKj
🚀 立即解鎖專屬內容！`;

    // 狀態管理
    let successCount = 0;
    let failedCount = 0;
    let skippedCount = 0;
    let skippedUsers = [];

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

    // 發送訊息
    async function sendMessage() {
        try {
            const username = getCurrentUsername();
            if (!username) {
                updateStatus('❌ 無法取得用戶名');
                return;
            }

            console.log(`正在發送訊息給: ${username}`);
            updateStatus(`⏳ 正在發送給 ${username}...`);

            // 等待頁面載入
            await sleep(1000);

            // 尋找訊息按鈕
            const allButtons = document.querySelectorAll('div[role="button"], button, a');
            let messageButton = null;

            for (let btn of allButtons) {
                const text = btn.textContent.toLowerCase();
                if (text.includes('message') || text.includes('訊息')) {
                    messageButton = btn;
                    break;
                }
            }

            if (!messageButton) {
                console.warn(`⚠️ ${username} 沒有訊息按鈕，已自動跳過`);
                skippedCount++;
                skippedUsers.push(username);
                updateStatus(`⚠️ ${username} 無訊息按鈕，已跳過`);
                failedCount++;
                return;
            }

            // 點擊訊息按鈕
            messageButton.click();
            await sleep(3000);

            // 尋找輸入框
            const messageInput = document.querySelector('textarea[placeholder*="Message"], textarea[placeholder*="訊息"], div[contenteditable="true"][role="textbox"]');

            if (!messageInput) {
                console.error(`❌ 無法找到訊息輸入框`);
                updateStatus(`❌ ${username} 無輸入框`);
                failedCount++;
                return;
            }

            // 輸入訊息
            messageInput.focus();
            await sleep(300);

            if (messageInput.tagName === 'TEXTAREA') {
                messageInput.value = messageTemplate;
            } else {
                messageInput.textContent = messageTemplate;
            }

            messageInput.dispatchEvent(new Event('input', { bubbles: true }));
            messageInput.dispatchEvent(new Event('change', { bubbles: true }));

            await sleep(1000);

            // 發送
            const sendButton = document.querySelector('button[type="submit"]');
            if (sendButton && !sendButton.disabled) {
                sendButton.click();
            } else {
                messageInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
            }

            await sleep(1000);

            console.log(`✅ 成功發送給 ${username}`);
            successCount++;
            updateStatus(`✅ 成功: ${username}`);

        } catch (error) {
            console.error('發送失敗:', error);
            failedCount++;
            updateStatus(`❌ 發送失敗`);
        }
    }

    // 跳過當前用戶
    function skipUser() {
        const username = getCurrentUsername();
        if (username) {
            console.warn(`⚠️ 手動跳過: ${username}`);
            skippedCount++;
            skippedUsers.push(username);
            updateStatus(`⚠️ 已跳過: ${username}`);
        }
        // 延遲後再跳轉
        setTimeout(goToNext, 500);
    }

    // 前往下一個
    function goToNext() {
        const currentUser = getCurrentUsername();
        
        // 找到當前用戶在列表中的位置
        let currentPos = -1;
        if (currentUser) {
            currentPos = userList.indexOf(currentUser);
        }
        
        // 從當前位置的下一個開始找
        let nextPos = currentPos + 1;
        
        // 如果已經是最後一個或超出範圍
        if (nextPos >= userList.length) {
            console.log('🎉 全部完成！');
            console.log(`📊 成功: ${successCount}, 失敗: ${failedCount}, 跳過: ${skippedCount}`);
            
            if (skippedUsers.length > 0) {
                console.log('📝 跳過的用戶:', skippedUsers.join(', '));
                navigator.clipboard.writeText(skippedUsers.join('\n')).catch(() => {});
            }
            
            updateStatus('✅ 全部完成！');
            return;
        }

        const nextUser = userList[nextPos];
        console.log(`當前: ${currentUser} (位置 ${currentPos}) -> 下一個: ${nextUser} (位置 ${nextPos})`);
        
        // 跳轉到下一個用戶
        window.location.href = `https://www.instagram.com/${nextUser}/`;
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
            <h3 style="margin: 0 0 15px 0; color: #262626; font-size: 16px; font-weight: 600;">
                🤖 Instagram 自動訊息
            </h3>
            <div style="margin-bottom: 15px; color: #8e8e8e; font-size: 13px;">
                <div>總數: ${userList.length}</div>
                <div>進度: <span id="ig-idx">0</span>/${userList.length}</div>
                <div style="color: #00c853;">✅ 成功: <span id="ig-succ">0</span></div>
                <div style="color: #ff6d00;">⚠️ 跳過: <span id="ig-skip">0</span></div>
                <div style="color: #d32f2f;">❌ 失敗: <span id="ig-fail">0</span></div>
            </div>
            <button id="ig-send" style="width: 100%; padding: 10px; background: #0095f6; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; margin-bottom: 8px;">📤 發送訊息</button>
            <button id="ig-skip-btn" style="width: 100%; padding: 10px; background: #ff9800; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; margin-bottom: 8px;">⏭️ 跳過</button>
            <button id="ig-next" style="width: 100%; padding: 10px; background: #4caf50; color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; margin-bottom: 8px;">➡️ 下一個</button>
            <div id="ig-status" style="margin-top: 10px; padding: 8px; background: #f5f5f5; border-radius: 6px; font-size: 12px; word-break: break-all;">準備就緒</div>
        `;

        document.body.appendChild(panel);

        // 事件監聽
        document.getElementById('ig-send').addEventListener('click', sendMessage);
        document.getElementById('ig-skip-btn').addEventListener('click', skipUser);
        document.getElementById('ig-next').addEventListener('click', goToNext);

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
    }

})();