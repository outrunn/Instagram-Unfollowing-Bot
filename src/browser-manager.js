import puppeteer from 'puppeteer';
import chalk from 'chalk';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs-extra';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class BrowserManager {
  constructor(options = {}) {
    this.browser = null;
    this.page = null;
    this.options = {
      headless: options.headless ?? false,
      width: options.width ?? 1280,
      height: options.height ?? 720,
      userDataDir: join(__dirname, '..', 'data', 'browser-data'),
      ...options
    };
  }

  async initialize() {
    try {
      console.log(chalk.blue('🚀 Initializing browser...'));
      
      // Ensure user data directory exists
      await fs.ensureDir(this.options.userDataDir);

      this.browser = await puppeteer.launch({
        headless: this.options.headless,
        userDataDir: this.options.userDataDir,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--single-process',
          '--disable-gpu',
          `--window-size=${this.options.width},${this.options.height}`
        ],
        defaultViewport: {
          width: this.options.width,
          height: this.options.height
        }
      });

      this.page = await this.browser.newPage();
      
      // Set user agent to avoid detection
      await this.page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      
      // Set viewport
      await this.page.setViewport({
        width: this.options.width,
        height: this.options.height
      });

      console.log(chalk.green('✅ Browser initialized successfully'));
      return true;
    } catch (error) {
      console.error(chalk.red('❌ Failed to initialize browser:'), error.message);
      return false;
    }
  }

  async navigateToInstagram() {
    try {
      console.log(chalk.blue('📱 Navigating to Instagram...'));
      await this.page.goto('https://www.instagram.com/', {
        waitUntil: 'networkidle2',
        timeout: 30000
      });
      
      // Wait for page to load
      await this.page.waitForSelector('body', { timeout: 10000 });
      console.log(chalk.green('✅ Successfully navigated to Instagram'));
      return true;
    } catch (error) {
      console.error(chalk.red('❌ Failed to navigate to Instagram:'), error.message);
      return false;
    }
  }

  async checkLoginStatus() {
    try {
      console.log(chalk.blue('🔍 Checking login status...'));
      const isLoggedIn = await this.isLoggedIn();
      if (isLoggedIn) {
        console.log(chalk.green('✅ Already logged in'));
        return true;
      } else {
        console.log(chalk.yellow('⚠️  Not logged in'));
        return false;
      }
    } catch (error) {
      console.error(chalk.red('❌ Error checking login status:'), error.message);
      return false;
    }
  }

  async isLoggedIn() {
    try {
      // Check for profile link or other indicators of being logged in
      const profileLink = await this.page.$('a[href*="/accounts/edit/"]');
      const searchBox = await this.page.$('input[placeholder*="Search"]');
      return !!(profileLink || searchBox);
    } catch (error) {
      return false;
    }
  }

  async handleDialogs() {
    try {
      // Wait a bit for any dialogs to appear
      await this.page.waitForTimeout(2000);
      
      // Look for various dialog buttons and dismiss them
      const dialogSelectors = [
        'button:has-text("Not Now")',
        'button:has-text("Maybe Later")',
        'button:has-text("Cancel")',
        'button[aria-label="Close"]'
      ];
      
      for (const selector of dialogSelectors) {
        try {
          const button = await this.page.$(selector);
          if (button) {
            await button.click();
            console.log(chalk.yellow('⚠️  Dismissed dialog'));
            await this.page.waitForTimeout(1000);
          }
        } catch (error) {
          // Continue to next selector
        }
      }
    } catch (error) {
      // Dialogs might not appear, that's okay
    }
  }

  async takeScreenshot(filename) {
    try {
      const screenshotDir = join(__dirname, '..', 'screenshots');
      await fs.ensureDir(screenshotDir);
      const filepath = join(screenshotDir, `${filename}-${Date.now()}.png`);
      await this.page.screenshot({ path: filepath });
      console.log(chalk.blue(`📸 Screenshot saved: ${filepath}`));
      return filepath;
    } catch (error) {
      console.error(chalk.red('❌ Failed to take screenshot:'), error.message);
      return null;
    }
  }

  async randomDelay(min = 1000, max = 3000) {
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    console.log(chalk.yellow(`⏳ Waiting ${delay}ms...`));
    await this.page.waitForTimeout(delay);
  }

  async close() {
    try {
      if (this.browser) {
        await this.browser.close();
        console.log(chalk.blue('🔒 Browser closed'));
      }
    } catch (error) {
      console.error(chalk.red('❌ Error closing browser:'), error.message);
    }
  }

  getPage() {
    return this.page;
  }
}

export default BrowserManager;
