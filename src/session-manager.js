import chalk from 'chalk';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs-extra';
import inquirer from 'inquirer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class SessionManager {
  constructor(browserManager) {
    this.browser = browserManager;
    this.page = browserManager.getPage();
    this.dataDir = join(__dirname, '..', 'data');
    this.sessionFile = join(this.dataDir, 'session.json');
    this.cookiesFile = join(this.dataDir, 'cookies.json');
  }

  async initialize() {
    await fs.ensureDir(this.dataDir);
    console.log(chalk.green('✅ Session Manager initialized'));
  }

  async hasValidSession() {
    try {
      // Check if session files exist
      const sessionExists = await fs.pathExists(this.sessionFile);
      const cookiesExist = await fs.pathExists(this.cookiesFile);
      
      if (!sessionExists || !cookiesExist) {
        return false;
      }

      // Load and validate session data
      const sessionData = await fs.readJson(this.sessionFile);
      const now = Date.now();
      const sessionAge = now - sessionData.createdAt;
      const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days

      if (sessionAge > maxAge) {
        console.log(chalk.yellow('⚠️  Session expired (older than 7 days)'));
        return false;
      }

      return true;
    } catch (error) {
      console.error(chalk.red('❌ Error checking session:'), error.message);
      return false;
    }
  }

  async loadSession() {
    try {
      console.log(chalk.blue('📂 Loading saved session...'));
      
      // Load cookies
      const cookies = await fs.readJson(this.cookiesFile);
      await this.page.setCookie(...cookies);
      
      // Load session data
      const sessionData = await fs.readJson(this.sessionFile);
      
      // Navigate to Instagram to test session
      await this.page.goto('https://www.instagram.com/', {
        waitUntil: 'networkidle2',
        timeout: 30000
      });

      // Wait a moment for page to load
      await this.page.waitForTimeout(3000);

      // Check if we're logged in
      const isLoggedIn = await this.isLoggedIn();
      if (isLoggedIn) {
        console.log(chalk.green(`✅ Session loaded successfully for @${sessionData.username}`));
        return true;
      } else {
        console.log(chalk.yellow('⚠️  Saved session is no longer valid'));
        return false;
      }
    } catch (error) {
      console.error(chalk.red('❌ Failed to load session:'), error.message);
      return false;
    }
  }

  async captureSession() {
    try {
      console.log(chalk.cyan.bold('\n🔐 Manual Login Required'));
      console.log(chalk.yellow('A browser window will open. Please:'));
      console.log(chalk.blue('1. Log in to Instagram manually'));
      console.log(chalk.blue('2. Complete any 2FA or verification steps'));
      console.log(chalk.blue('3. Make sure you reach the main Instagram feed'));
      console.log(chalk.blue('4. Come back to this terminal and press Enter'));
      console.log('');

      // Navigate to Instagram
      await this.page.goto('https://www.instagram.com/accounts/login/', {
        waitUntil: 'networkidle2',
        timeout: 30000
      });

      // Wait for user to complete login
      await inquirer.prompt([
        {
          type: 'input',
          name: 'continue',
          message: chalk.green('Press Enter after you have successfully logged in to Instagram...')
        }
      ]);

      // Verify login was successful
      console.log(chalk.blue('🔍 Verifying login status...'));
      
      // Navigate to main page to ensure we're logged in
      await this.page.goto('https://www.instagram.com/', {
        waitUntil: 'networkidle2',
        timeout: 30000
      });

      await this.page.waitForTimeout(3000);

      const isLoggedIn = await this.isLoggedIn();
      if (!isLoggedIn) {
        throw new Error('Login verification failed. Please ensure you are logged in to Instagram.');
      }

      // Get username
      const username = await this.getUsername();
      if (!username) {
        throw new Error('Could not extract username. Please ensure you are logged in.');
      }

      console.log(chalk.green(`✅ Login verified for @${username}`));

      // Save session data
      await this.saveSession(username);

      console.log(chalk.green('✅ Session captured successfully!'));
      console.log(chalk.blue('You can now use the tool without manual login for the next 7 days.'));

      return true;
    } catch (error) {
      console.error(chalk.red('❌ Failed to capture session:'), error.message);
      return false;
    }
  }

  async saveSession(username) {
    try {
      // Save cookies
      const cookies = await this.page.cookies();
      await fs.writeJson(this.cookiesFile, cookies, { spaces: 2 });

      // Save session metadata
      const sessionData = {
        username,
        createdAt: Date.now(),
        userAgent: await this.page.evaluate(() => navigator.userAgent),
        url: this.page.url()
      };
      await fs.writeJson(this.sessionFile, sessionData, { spaces: 2 });

      console.log(chalk.green('💾 Session data saved'));
    } catch (error) {
      console.error(chalk.red('❌ Failed to save session:'), error.message);
      throw error;
    }
  }

  async isLoggedIn() {
    try {
      // Check for various indicators that we're logged in
      const indicators = [
        'a[href*="/accounts/edit/"]', // Profile settings link
        'input[placeholder*="Search"]', // Search box
        'a[href*="/direct/"]', // Direct messages link
        'svg[aria-label="Home"]', // Home icon
        'a[aria-label="Profile"]' // Profile link
      ];

      for (const selector of indicators) {
        const element = await this.page.$(selector);
        if (element) {
          return true;
        }
      }

      // Also check if we're NOT on login page
      const loginForm = await this.page.$('form[method="post"]');
      const loginButton = await this.page.$('button[type="submit"]');
      const usernameInput = await this.page.$('input[name="username"]');
      
      if (loginForm && loginButton && usernameInput) {
        return false; // We're on login page
      }

      return false;
    } catch (error) {
      return false;
    }
  }

  async getUsername() {
    try {
      // Try to get username from profile link
      await this.page.waitForTimeout(2000);
      
      // Method 1: Try to find profile link in navigation
      const profileLink = await this.page.$eval('a[href*="/"][href$="/"]', 
        el => el.href?.split('/').filter(Boolean).pop()
      ).catch(() => null);
      
      if (profileLink && profileLink !== 'instagram.com') {
        return profileLink;
      }

      // Method 2: Navigate to profile settings and extract from URL
      try {
        await this.page.goto('https://www.instagram.com/accounts/edit/', {
          waitUntil: 'networkidle2',
          timeout: 15000
        });
        
        await this.page.waitForTimeout(2000);
        
        // Look for username in the form or page
        const usernameFromForm = await this.page.$eval('input[name="username"]', 
          el => el.value
        ).catch(() => null);
        
        if (usernameFromForm) {
          return usernameFromForm;
        }
      } catch (error) {
        console.log(chalk.yellow('⚠️  Could not navigate to profile settings'));
      }

      // Method 3: Try to extract from any profile links
      const allLinks = await this.page.$$eval('a[href*="/"]', 
        links => links.map(link => link.href).filter(href => 
          href.includes('instagram.com/') && 
          !href.includes('/p/') && 
          !href.includes('/reel/') &&
          !href.includes('/accounts/') &&
          !href.includes('/explore/')
        )
      );

      for (const link of allLinks) {
        const username = link.split('/').filter(Boolean).pop();
        if (username && username.length > 0 && !username.includes('.')) {
          return username;
        }
      }

      return null;
    } catch (error) {
      console.error(chalk.red('❌ Error extracting username:'), error.message);
      return null;
    }
  }

  async clearSession() {
    try {
      await fs.remove(this.sessionFile);
      await fs.remove(this.cookiesFile);
      console.log(chalk.blue('🗑️  Session data cleared'));
      return true;
    } catch (error) {
      console.error(chalk.red('❌ Failed to clear session:'), error.message);
      return false;
    }
  }

  async getSessionInfo() {
    try {
      if (!await this.hasValidSession()) {
        return null;
      }

      const sessionData = await fs.readJson(this.sessionFile);
      const createdAt = new Date(sessionData.createdAt);
      const expiresAt = new Date(sessionData.createdAt + (7 * 24 * 60 * 60 * 1000));
      
      return {
        username: sessionData.username,
        createdAt: createdAt.toLocaleDateString(),
        expiresAt: expiresAt.toLocaleDateString(),
        isValid: await this.hasValidSession()
      };
    } catch (error) {
      return null;
    }
  }
}

export default SessionManager;
