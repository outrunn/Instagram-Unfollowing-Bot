import chalk from 'chalk';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs-extra';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class InstagramUnfollower {
  constructor(browserManager, options = {}) {
    this.browser = browserManager;
    this.page = browserManager.getPage();
    this.options = {
      maxUnfollowsPerDay: options.maxUnfollowsPerDay ?? 50,
      minDelay: options.minDelay ?? 30000, // 30 seconds
      maxDelay: options.maxDelay ?? 120000, // 2 minutes
      ...options
    };
    this.dataDir = join(__dirname, '..', 'data');
    this.logFile = join(this.dataDir, 'unfollows.json');
  }

  async initialize() {
    await fs.ensureDir(this.dataDir);
    
    // Load existing unfollows data
    this.unfollowsData = await this.loadUnfollowsData();
    
    console.log(chalk.green('✅ Instagram Unfollower initialized'));
  }

  async loadUnfollowsData() {
    try {
      if (await fs.pathExists(this.logFile)) {
        return await fs.readJson(this.logFile);
      }
    } catch (error) {
      console.error(chalk.red('❌ Error loading unfollows data:'), error.message);
    }
    
    return {
      unfollowedAccounts: [],
      dailyStats: {},
      totalUnfollowed: 0
    };
  }

  async saveUnfollowsData() {
    try {
      await fs.writeJson(this.logFile, this.unfollowsData, { spaces: 2 });
    } catch (error) {
      console.error(chalk.red('❌ Error saving unfollows data:'), error.message);
    }
  }

  getTodayKey() {
    return new Date().toISOString().split('T')[0];
  }

  getTodayUnfollowCount() {
    const today = this.getTodayKey();
    return this.unfollowsData.dailyStats[today] || 0;
  }

  canUnfollowToday() {
    return this.getTodayUnfollowCount() < this.options.maxUnfollowsPerDay;
  }

  async navigateToFollowing() {
    try {
      console.log(chalk.blue('📋 Navigating to following list...'));
      
      // Go to profile
      await this.page.goto('https://www.instagram.com/accounts/edit/', {
        waitUntil: 'networkidle2',
        timeout: 30000
      });
      
      // Click on profile link
      const profileLink = await this.page.$('a[href*="/"]');
      if (profileLink) {
        const href = await this.page.evaluate(el => el.href, profileLink);
        const username = href.split('/').filter(Boolean).pop();
        
        // Navigate to following page
        await this.page.goto(`https://www.instagram.com/${username}/following/`, {
          waitUntil: 'networkidle2',
          timeout: 30000
        });
      }
      
      console.log(chalk.green('✅ Navigated to following list'));
      return true;
    } catch (error) {
      console.error(chalk.red('❌ Failed to navigate to following list:'), error.message);
      return false;
    }
  }

  async getFollowingList(limit = 100) {
    try {
      console.log(chalk.blue(`📊 Fetching following list (limit: ${limit})...`));
      
      // Wait for the following modal/list to load
      await this.page.waitForSelector('div[role="dialog"]', { timeout: 10000 });
      
      const following = [];
      let previousCount = 0;
      let stableCount = 0;
      
      while (following.length < limit && stableCount < 5) {
        // Scroll to load more accounts
        await this.page.evaluate(() => {
          const dialog = document.querySelector('div[role="dialog"]');
          if (dialog) {
            dialog.scrollTop = dialog.scrollHeight;
          }
        });
        
        await this.browser.randomDelay(1000, 2000);
        
        // Extract account information
        const accounts = await this.page.evaluate(() => {
          const accountElements = document.querySelectorAll('div[role="dialog"] a[href*="/"]');
          return Array.from(accountElements).map(el => {
            const href = el.href;
            const username = href.split('/').filter(Boolean).pop();
            const img = el.querySelector('img');
            const displayName = img ? img.alt : '';
            
            return {
              username,
              displayName,
              profileUrl: href
            };
          });
        });
        
        // Add new unique accounts
        for (const account of accounts) {
          if (!following.find(f => f.username === account.username)) {
            following.push(account);
          }
        }
        
        // Check if we're making progress
        if (following.length === previousCount) {
          stableCount++;
        } else {
          stableCount = 0;
        }
        
        previousCount = following.length;
        console.log(chalk.blue(`📊 Found ${following.length} accounts...`));
      }
      
      console.log(chalk.green(`✅ Retrieved ${following.length} following accounts`));
      return following.slice(0, limit);
    } catch (error) {
      console.error(chalk.red('❌ Failed to get following list:'), error.message);
      return [];
    }
  }

  async unfollowAccount(account) {
    try {
      console.log(chalk.blue(`👤 Attempting to unfollow ${account.username}...`));
      
      // Navigate to the account's profile
      await this.page.goto(account.profileUrl, {
        waitUntil: 'networkidle2',
        timeout: 30000
      });
      
      await this.browser.randomDelay(2000, 4000);
      
      // Look for the "Following" button
      const followingButton = await this.page.$('button:has-text("Following")');
      if (!followingButton) {
        // Try alternative selectors
        const altButton = await this.page.$('button[type="button"]:has-text("Following")');
        if (altButton) {
          followingButton = altButton;
        }
      }
      
      if (followingButton) {
        // Click the Following button
        await followingButton.click();
        await this.browser.randomDelay(1000, 2000);
        
        // Confirm unfollow in the modal
        const unfollowConfirmButton = await this.page.$('button:has-text("Unfollow")');
        if (unfollowConfirmButton) {
          await unfollowConfirmButton.click();
          await this.browser.randomDelay(1000, 2000);
          
          // Record the unfollow
          await this.recordUnfollow(account);
          
          console.log(chalk.green(`✅ Successfully unfollowed ${account.username}`));
          return true;
        } else {
          console.log(chalk.yellow(`⚠️  Could not find unfollow confirmation for ${account.username}`));
        }
      } else {
        console.log(chalk.yellow(`⚠️  Could not find Following button for ${account.username}`));
      }
      
      return false;
    } catch (error) {
      console.error(chalk.red(`❌ Failed to unfollow ${account.username}:`), error.message);
      return false;
    }
  }

  async recordUnfollow(account) {
    const today = this.getTodayKey();
    
    // Add to unfollowed accounts
    this.unfollowsData.unfollowedAccounts.push({
      ...account,
      unfollowedAt: new Date().toISOString(),
      date: today
    });
    
    // Update daily stats
    if (!this.unfollowsData.dailyStats[today]) {
      this.unfollowsData.dailyStats[today] = 0;
    }
    this.unfollowsData.dailyStats[today]++;
    
    // Update total
    this.unfollowsData.totalUnfollowed++;
    
    // Save data
    await this.saveUnfollowsData();
  }

  async runUnfollowSession() {
    try {
      console.log(chalk.blue('🚀 Starting unfollow session...'));
      
      // Check daily limit
      if (!this.canUnfollowToday()) {
        console.log(chalk.yellow(`⚠️  Daily limit reached (${this.options.maxUnfollowsPerDay}). Try again tomorrow.`));
        return;
      }
      
      const remainingUnfollows = this.options.maxUnfollowsPerDay - this.getTodayUnfollowCount();
      console.log(chalk.blue(`📊 Can unfollow ${remainingUnfollows} more accounts today`));
      
      // Navigate to following list
      const navigationSuccess = await this.navigateToFollowing();
      if (!navigationSuccess) {
        throw new Error('Failed to navigate to following list');
      }
      
      // Get list of accounts to unfollow
      const followingList = await this.getFollowingList(remainingUnfollows * 2); // Get more than needed
      if (followingList.length === 0) {
        console.log(chalk.yellow('⚠️  No accounts found to unfollow'));
        return;
      }
      
      // Filter out already unfollowed accounts
      const accountsToUnfollow = followingList.filter(account => 
        !this.unfollowsData.unfollowedAccounts.some(unfollowed => 
          unfollowed.username === account.username
        )
      ).slice(0, remainingUnfollows);
      
      console.log(chalk.blue(`📋 Planning to unfollow ${accountsToUnfollow.length} accounts`));
      
      let successCount = 0;
      
      for (const account of accountsToUnfollow) {
        if (!this.canUnfollowToday()) {
          console.log(chalk.yellow('⚠️  Daily limit reached during session'));
          break;
        }
        
        const success = await this.unfollowAccount(account);
        if (success) {
          successCount++;
        }
        
        // Random delay between unfollows
        const delay = Math.floor(Math.random() * (this.options.maxDelay - this.options.minDelay + 1)) + this.options.minDelay;
        console.log(chalk.yellow(`⏳ Waiting ${Math.round(delay / 1000)}s before next unfollow...`));
        await this.page.waitForTimeout(delay);
      }
      
      console.log(chalk.green(`✅ Unfollow session completed! Successfully unfollowed ${successCount} accounts.`));
      
    } catch (error) {
      console.error(chalk.red('❌ Error in unfollow session:'), error.message);
    }
  }

  getStats() {
    const today = this.getTodayKey();
    const todayCount = this.getTodayUnfollowCount();
    const remainingToday = this.options.maxUnfollowsPerDay - todayCount;
    
    return {
      totalUnfollowed: this.unfollowsData.totalUnfollowed,
      todayUnfollowed: todayCount,
      remainingToday: Math.max(0, remainingToday),
      dailyLimit: this.options.maxUnfollowsPerDay
    };
  }
}

export default InstagramUnfollower;
