#!/usr/bin/env node

import dotenv from 'dotenv';
import chalk from 'chalk';
import inquirer from 'inquirer';
import BrowserManager from './src/browser-manager.js';
import SessionManager from './src/session-manager.js';
import InstagramUnfollower from './src/instagram-unfollower.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs-extra';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class InstagramUnfollowerCLI {
  constructor() {
    this.browserManager = null;
    this.sessionManager = null;
    this.unfollower = null;
  }

  async showWelcome() {
    console.clear();
    console.log(chalk.cyan.bold('🤖 Instagram Account Unfollower'));
    console.log(chalk.cyan('Automated tool to unfollow Instagram accounts with rate limiting'));
    console.log(chalk.yellow('⚠️  Use responsibly and in compliance with Instagram\'s terms of service'));
    console.log('');
  }

  async handleSession() {
    const hasValidSession = await this.sessionManager.hasValidSession();
    
    if (hasValidSession) {
      console.log(chalk.blue('📂 Found existing session, attempting to load...'));
      const sessionLoaded = await this.sessionManager.loadSession();
      if (sessionLoaded) {
        return true;
      }
    }

    console.log(chalk.yellow('🔐 No valid session found. Manual login required.'));
    const sessionCaptured = await this.sessionManager.captureSession();
    return sessionCaptured;
  }

  async getSettings() {
    const defaultSettings = {
      maxUnfollowsPerDay: parseInt(process.env.MAX_UNFOLLOWS_PER_DAY) || 50,
      minDelay: parseInt(process.env.MIN_DELAY_SECONDS) * 1000 || 30000,
      maxDelay: parseInt(process.env.MAX_DELAY_SECONDS) * 1000 || 120000,
      headless: process.env.HEADLESS === 'true'
    };

    const answers = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'useDefaults',
        message: `Use default settings? (${defaultSettings.maxUnfollowsPerDay} unfollows/day, ${defaultSettings.minDelay/1000}-${defaultSettings.maxDelay/1000}s delays)`,
        default: true
      }
    ]);

    if (answers.useDefaults) {
      return defaultSettings;
    }

    const customSettings = await inquirer.prompt([
      {
        type: 'number',
        name: 'maxUnfollowsPerDay',
        message: 'Maximum unfollows per day:',
        default: defaultSettings.maxUnfollowsPerDay,
        validate: input => input > 0 && input <= 100 || 'Must be between 1 and 100'
      },
      {
        type: 'number',
        name: 'minDelaySeconds',
        message: 'Minimum delay between unfollows (seconds):',
        default: defaultSettings.minDelay / 1000,
        validate: input => input >= 10 || 'Must be at least 10 seconds'
      },
      {
        type: 'number',
        name: 'maxDelaySeconds',
        message: 'Maximum delay between unfollows (seconds):',
        default: defaultSettings.maxDelay / 1000,
        validate: input => input >= 30 || 'Must be at least 30 seconds'
      },
      {
        type: 'confirm',
        name: 'headless',
        message: 'Run in headless mode (no browser window)?',
        default: defaultSettings.headless
      }
    ]);

    return {
      ...customSettings,
      minDelay: customSettings.minDelaySeconds * 1000,
      maxDelay: customSettings.maxDelaySeconds * 1000
    };
  }

  async showMainMenu(unfollower) {
    const stats = unfollower.getStats();
    const sessionInfo = await this.sessionManager.getSessionInfo();
    
    console.log('');
    console.log(chalk.cyan.bold('📊 Current Stats:'));
    console.log(chalk.blue(`Total unfollowed: ${stats.totalUnfollowed}`));
    console.log(chalk.blue(`Today unfollowed: ${stats.todayUnfollowed}/${stats.dailyLimit}`));
    console.log(chalk.blue(`Remaining today: ${stats.remainingToday}`));
    
    if (sessionInfo) {
      console.log('');
      console.log(chalk.cyan.bold('🔐 Session Info:'));
      console.log(chalk.blue(`Logged in as: @${sessionInfo.username}`));
      console.log(chalk.blue(`Session expires: ${sessionInfo.expiresAt}`));
    }
    console.log('');

    const choices = [
      {
        name: '🚀 Start unfollow session',
        value: 'start',
        disabled: stats.remainingToday === 0 ? 'Daily limit reached' : false
      },
      {
        name: '📊 View detailed stats',
        value: 'stats'
      },
      {
        name: '🔐 Session management',
        value: 'session'
      },
      {
        name: '⚙️  Settings',
        value: 'settings'
      },
      {
        name: '❌ Exit',
        value: 'exit'
      }
    ];

    const answer = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'What would you like to do?',
        choices
      }
    ]);

    return answer.action;
  }

  async showDetailedStats(unfollower) {
    const stats = unfollower.getStats();
    const data = unfollower.unfollowsData;
    
    console.log('');
    console.log(chalk.cyan.bold('📊 Detailed Statistics:'));
    console.log(chalk.blue(`Total accounts unfollowed: ${stats.totalUnfollowed}`));
    console.log(chalk.blue(`Today: ${stats.todayUnfollowed}/${stats.dailyLimit}`));
    console.log(chalk.blue(`Remaining today: ${stats.remainingToday}`));
    console.log('');
    
    if (Object.keys(data.dailyStats).length > 0) {
      console.log(chalk.cyan.bold('📅 Daily History:'));
      const sortedDays = Object.keys(data.dailyStats).sort().reverse();
      sortedDays.slice(0, 10).forEach(day => {
        console.log(chalk.blue(`${day}: ${data.dailyStats[day]} unfollows`));
      });
      console.log('');
    }
    
    if (data.unfollowedAccounts.length > 0) {
      console.log(chalk.cyan.bold('👥 Recently Unfollowed (last 10):'));
      data.unfollowedAccounts.slice(-10).reverse().forEach(account => {
        const date = new Date(account.unfollowedAt).toLocaleDateString();
        console.log(chalk.blue(`${date}: @${account.username} (${account.displayName})`));
      });
    }

    await inquirer.prompt([
      {
        type: 'input',
        name: 'continue',
        message: 'Press Enter to continue...'
      }
    ]);
  }

  async showSessionMenu() {
    const sessionInfo = await this.sessionManager.getSessionInfo();
    
    console.log('');
    console.log(chalk.cyan.bold('🔐 Session Management'));
    
    if (sessionInfo) {
      console.log(chalk.blue(`Current session: @${sessionInfo.username}`));
      console.log(chalk.blue(`Created: ${sessionInfo.createdAt}`));
      console.log(chalk.blue(`Expires: ${sessionInfo.expiresAt}`));
    } else {
      console.log(chalk.yellow('No active session'));
    }
    console.log('');

    const choices = [
      {
        name: '🔄 Refresh/Re-login (capture new session)',
        value: 'refresh'
      },
      {
        name: '🗑️  Clear session data',
        value: 'clear',
        disabled: !sessionInfo ? 'No session to clear' : false
      },
      {
        name: '🔙 Back to main menu',
        value: 'back'
      }
    ];

    const answer = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'Session management:',
        choices
      }
    ]);

    switch (answer.action) {
      case 'refresh':
        console.log(chalk.blue('🔄 Starting new session capture...'));
        const success = await this.sessionManager.captureSession();
        if (success) {
          console.log(chalk.green('✅ New session captured successfully!'));
        } else {
          console.log(chalk.red('❌ Failed to capture session'));
        }
        break;
        
      case 'clear':
        const cleared = await this.sessionManager.clearSession();
        if (cleared) {
          console.log(chalk.green('✅ Session data cleared'));
        } else {
          console.log(chalk.red('❌ Failed to clear session'));
        }
        break;
        
      case 'back':
        return;
    }

    await inquirer.prompt([
      {
        type: 'input',
        name: 'continue',
        message: 'Press Enter to continue...'
      }
    ]);
  }

  async initialize() {
    try {
      await this.showWelcome();
      
      // Get settings
      const settings = await this.getSettings();
      
      console.log(chalk.blue('🔧 Initializing browser...'));
      
      // Initialize browser
      this.browserManager = new BrowserManager({
        headless: settings.headless,
        width: parseInt(process.env.BROWSER_WIDTH) || 1280,
        height: parseInt(process.env.BROWSER_HEIGHT) || 720
      });
      
      const browserInitialized = await this.browserManager.initialize();
      if (!browserInitialized) {
        throw new Error('Failed to initialize browser');
      }
      
      // Initialize session manager
      this.sessionManager = new SessionManager(this.browserManager);
      await this.sessionManager.initialize();
      
      // Navigate to Instagram
      const navigationSuccess = await this.browserManager.navigateToInstagram();
      if (!navigationSuccess) {
        throw new Error('Failed to navigate to Instagram');
      }
      
      // Handle session (load existing or capture new)
      const sessionSuccess = await this.handleSession();
      if (!sessionSuccess) {
        throw new Error('Failed to establish Instagram session');
      }
      
      // Initialize unfollower
      this.unfollower = new InstagramUnfollower(this.browserManager, {
        maxUnfollowsPerDay: settings.maxUnfollowsPerDay,
        minDelay: settings.minDelay,
        maxDelay: settings.maxDelay
      });
      
      await this.unfollower.initialize();
      
      console.log(chalk.green('✅ Initialization complete!'));
      
      return true;
    } catch (error) {
      console.error(chalk.red('❌ Initialization failed:'), error.message);
      return false;
    }
  }

  async run() {
    const initialized = await this.initialize();
    if (!initialized) {
      process.exit(1);
    }

    try {
      while (true) {
        const action = await this.showMainMenu(this.unfollower);
        
        switch (action) {
          case 'start':
            await this.unfollower.runUnfollowSession();
            break;
            
          case 'stats':
            await this.showDetailedStats(this.unfollower);
            break;
            
          case 'session':
            await this.showSessionMenu();
            break;
            
          case 'settings':
            console.log(chalk.yellow('⚠️  Settings modification not implemented yet. Restart the application to change settings.'));
            await inquirer.prompt([{ type: 'input', name: 'continue', message: 'Press Enter to continue...' }]);
            break;
            
          case 'exit':
            console.log(chalk.blue('👋 Goodbye!'));
            await this.cleanup();
            process.exit(0);
            
          default:
            console.log(chalk.red('❌ Unknown action'));
        }
      }
    } catch (error) {
      console.error(chalk.red('❌ Application error:'), error.message);
      await this.cleanup();
      process.exit(1);
    }
  }

  async cleanup() {
    if (this.browserManager) {
      await this.browserManager.close();
    }
  }
}

// Handle process termination
process.on('SIGINT', async () => {
  console.log(chalk.yellow('\n⚠️  Received SIGINT. Cleaning up...'));
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log(chalk.yellow('\n⚠️  Received SIGTERM. Cleaning up...'));
  process.exit(0);
});

// Start the application
const cli = new InstagramUnfollowerCLI();
cli.run().catch(error => {
  console.error(chalk.red('❌ Fatal error:'), error.message);
  process.exit(1);
});
