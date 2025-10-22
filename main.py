#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Instagram 自動化訊息發送工具 - MVP版本
"""

import time
import random
import logging
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.chrome.options import Options
from selenium.common.exceptions import TimeoutException, NoSuchElementException
import json
import sys
import os

# 設定日誌
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('instagram_bot.log', encoding='utf-8'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

class InstagramBot:
    def __init__(self, username, password):
        self.username = username
        self.password = password
        self.driver = None
        self.wait = None
        self.success_count = 0
        self.failed_count = 0
        
        # 訊息模板
        self.message_template = """🎁 我為你準備了一份專屬資料包！
輸入關鍵字「跌倒」即可免費領取：
https://keybox.cc/NSJHKj
🚀 立即解鎖專屬內容！"""
    
    def setup_driver(self, use_profile=False):
        """設定瀏覽器驅動"""
        try:
            chrome_options = Options()
            chrome_options.add_argument("--no-sandbox")
            chrome_options.add_argument("--disable-dev-shm-usage")
            chrome_options.add_argument("--disable-blink-features=AutomationControlled")
            chrome_options.add_experimental_option("excludeSwitches", ["enable-automation"])
            chrome_options.add_experimental_option('useAutomationExtension', False)
            chrome_options.add_argument("--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36")
            
            # 連接到已經開啟的 Chrome 瀏覽器（使用遠端除錯）
            chrome_options.add_experimental_option("debuggerAddress", "127.0.0.1:9222")
            
            self.driver = webdriver.Chrome(options=chrome_options)
            self.wait = WebDriverWait(self.driver, 10)
            
            logger.info("成功連接到現有的 Chrome 瀏覽器")
            return True
        except Exception as e:
            logger.error(f"無法連接到現有瀏覽器: {e}")
            logger.info("請先關閉所有 Chrome 視窗，然後用以下指令開啟 Chrome：")
            logger.info('chrome.exe --remote-debugging-port=9222 --user-data-dir="C:\\selenium\\ChromeProfile"')
            return False
    
    def login(self):
        """登入 Instagram"""
        try:
            self.driver.get("https://www.instagram.com/accounts/login/")
            time.sleep(5)
            
            # 等待並輸入用戶名
            username_input = self.wait.until(
                EC.presence_of_element_located((By.NAME, "username"))
            )
            username_input.clear()
            time.sleep(1)
            for char in self.username:
                username_input.send_keys(char)
                time.sleep(0.1)
            
            time.sleep(2)
            
            # 輸入密碼
            password_input = self.driver.find_element(By.NAME, "password")
            password_input.clear()
            time.sleep(1)
            for char in self.password:
                password_input.send_keys(char)
                time.sleep(0.1)
            
            time.sleep(2)
            
            # 點擊登入按鈕 - 嘗試多種選擇器
            try:
                login_button = self.driver.find_element(By.XPATH, "//button[@type='submit']")
                login_button.click()
            except:
                try:
                    login_button = self.driver.find_element(By.XPATH, "//div[text()='Log in' or text()='登入']")
                    login_button.click()
                except:
                    login_button = self.driver.find_element(By.XPATH, "//button[contains(text(), 'Log in') or contains(text(), '登入')]")
                    login_button.click()
            
            # 等待登入完成並檢查結果
            time.sleep(10)
            
            current_url = self.driver.current_url
            logger.info(f"當前頁面: {current_url}")
            
            # 檢查是否有錯誤訊息
            try:
                error_elements = self.driver.find_elements(By.XPATH, "//*[contains(text(), 'incorrect') or contains(text(), 'wrong') or contains(text(), 'error') or contains(text(), '錯誤') or contains(text(), '不正確')]")
                if error_elements:
                    error_text = error_elements[0].text
                    logger.error(f"登入錯誤: {error_text}")
                    return False
            except:
                pass
            
            # 檢查是否需要驗證
            if "challenge" in current_url or "verify" in current_url:
                logger.warning("需要額外驗證，請手動處理")
                input("請在瀏覽器中完成驗證後按 Enter 繼續...")
                time.sleep(3)
                current_url = self.driver.current_url
            
            # 檢查是否登入成功
            if ("instagram.com" in current_url and
                "login" not in current_url and
                "accounts" not in current_url):
                
                logger.info("登入成功")
                
                # 處理可能的彈窗
                time.sleep(3)
                try:
                    # 尋找並關閉各種可能的彈窗
                    popup_buttons = self.driver.find_elements(By.XPATH,
                        "//button[contains(text(), 'Not Now') or contains(text(), '暫時不要') or "
                        "contains(text(), 'Not now') or contains(text(), '不用了') or "
                        "contains(text(), 'Cancel') or contains(text(), '取消')]")
                    
                    for button in popup_buttons:
                        try:
                            button.click()
                            time.sleep(1)
                        except:
                            continue
                except:
                    pass
                
                return True
            else:
                logger.error(f"登入失敗，當前頁面: {current_url}")
                return False
                
        except Exception as e:
            logger.error(f"登入過程中發生錯誤: {e}")
            return False
    
    def send_message_to_user(self, username):
        """發送訊息給指定用戶"""
        try:
            # 訪問用戶頁面
            user_url = f"https://www.instagram.com/{username}/"
            self.driver.get(user_url)
            time.sleep(3)
            
            # 檢查頁面是否存在
            if "Sorry, this page isn't available" in self.driver.page_source:
                logger.warning(f"用戶 {username} 不存在或頁面無法訪問")
                return False
            
            # 尋找並點擊 "訊息" 按鈕
            try:
                message_button = self.wait.until(
                    EC.element_to_be_clickable((By.XPATH, "//div[contains(text(), 'Message') or contains(text(), '訊息')]"))
                )
                message_button.click()
                time.sleep(2)
            except:
                # 嘗試其他可能的選擇器
                try:
                    message_button = self.driver.find_element(By.XPATH, "//button[contains(@class, '_ac69')]")
                    message_button.click()
                    time.sleep(2)
                except:
                    logger.warning(f"無法找到 {username} 的訊息按鈕")
                    return False
            
            # 處理可能的 "在Instagram上開啟" 彈窗
            try:
                cancel_button = self.driver.find_element(By.XPATH, "//button[contains(text(), 'Cancel') or contains(text(), '取消')]")
                cancel_button.click()
                time.sleep(1)
            except:
                pass
            
            # 尋找訊息輸入框
            try:
                message_input = self.wait.until(
                    EC.presence_of_element_located((By.XPATH, "//textarea[@placeholder='Message...' or @placeholder='訊息...']"))
                )
                
                # 輸入訊息
                message_input.clear()
                message_input.send_keys(self.message_template)
                time.sleep(1)
                
                # 發送訊息
                message_input.send_keys(Keys.ENTER)
                time.sleep(2)
                
                logger.info(f"成功發送訊息給 {username}")
                self.success_count += 1
                return True
                
            except:
                logger.warning(f"無法找到訊息輸入框 for {username}")
                return False
                
        except Exception as e:
            logger.error(f"發送訊息給 {username} 時發生錯誤: {e}")
            self.failed_count += 1
            return False
    
    def read_user_list(self, filename="prd.md"):
        """讀取用戶列表"""
        try:
            with open(filename, 'r', encoding='utf-8') as file:
                lines = file.readlines()
            
            usernames = []
            for line in lines:
                line = line.strip()
                if line and not line.startswith('#'):
                    usernames.append(line)
            
            logger.info(f"成功讀取 {len(usernames)} 個用戶名")
            return usernames
            
        except Exception as e:
            logger.error(f"讀取用戶列表失敗: {e}")
            return []
    
    def run(self, skip_login=True):
        """主要執行流程"""
        try:
            # 連接到現有瀏覽器
            if not self.setup_driver():
                return False
            
            # 如果使用現有 profile，檢查是否已登入
            if skip_login:
                logger.info("跳過登入步驟，使用現有 session")
                self.driver.get("https://www.instagram.com/")
                time.sleep(5)
                
                # 檢查是否已登入
                if "login" in self.driver.current_url:
                    logger.error("未檢測到登入狀態，請先手動登入 Instagram")
                    input("請在瀏覽器中登入後按 Enter 繼續...")
                    self.driver.get("https://www.instagram.com/")
                    time.sleep(3)
            else:
                # 嘗試登入
                if not self.login():
                    logger.warning("自動登入失敗，嘗試使用現有 session")
                    self.driver.get("https://www.instagram.com/")
                    time.sleep(3)
                    if "login" in self.driver.current_url:
                        return False
            
            # 讀取用戶列表
            usernames = self.read_user_list()
            if not usernames:
                logger.error("無法讀取用戶列表")
                return False
            
            logger.info(f"開始處理 {len(usernames)} 個用戶")
            
            # 逐個發送訊息
            for i, username in enumerate(usernames, 1):
                logger.info(f"正在處理 {i}/{len(usernames)}: {username}")
                
                success = self.send_message_to_user(username)
                
                if success:
                    logger.info(f"✅ {username} - 發送成功")
                else:
                    logger.warning(f"❌ {username} - 發送失敗")
                
                # 隨機延遲避免被檢測
                delay = random.randint(5, 15)
                logger.info(f"等待 {delay} 秒...")
                time.sleep(delay)
            
            # 輸出最終統計
            logger.info(f"📊 發送完成！成功: {self.success_count}, 失敗: {self.failed_count}")
            
        except Exception as e:
            logger.error(f"執行過程中發生錯誤: {e}")
        finally:
            if self.driver:
                self.driver.quit()
                logger.info("瀏覽器已關閉")

def main():
    """主函數"""
    print("🤖 Instagram 自動化訊息發送工具")
    print("=" * 50)
    print("📌 使用 Chrome Profile 模式（保持登入狀態）")
    print()
    
    # 從設定檔讀取登入資訊（可選）
    username = ""
    password = ""
    try:
        with open('config.json', 'r', encoding='utf-8') as f:
            config = json.load(f)
            username = config.get('username', '')
            password = config.get('password', '')
    except:
        pass
    
    # 創建並執行機器人（跳過自動登入，使用現有 session）
    bot = InstagramBot(username, password)
    bot.run(skip_login=True)

if __name__ == "__main__":
    main()