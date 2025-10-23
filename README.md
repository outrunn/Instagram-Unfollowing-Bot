# Instagram Account Unfollower

An automated tool to unfollow Instagram accounts with built-in rate limiting and safety features.

## ⚠️ Disclaimer

This tool is for educational purposes only. Use responsibly and in compliance with Instagram's Terms of Service. Automated interactions with Instagram may violate their terms and could result in account restrictions or bans. Use at your own risk.

## 🚀 Features

- **Session Capture**: Manual login with automatic session saving for future use
- **Rate Limited**: Configurable daily limits (default: 50 unfollows per day)
- **Human-like Behavior**: Random delays between actions to avoid detection
- **Data Persistence**: Tracks unfollowed accounts and daily statistics
- **Interactive CLI**: Easy-to-use command-line interface
- **Browser Automation**: Uses Puppeteer for reliable web automation
- **Safety Features**: Built-in delays and error handling
- **Headless Option**: Can run with or without browser window

## 📋 Requirements

- Node.js 18.0.0 or higher
- Chrome/Chromium browser (installed automatically with Puppeteer)
- Instagram account (manual login required on first run)

## 🛠️ Installation

1. **Clone or download this repository**
   ```bash
   cd "Instagram Account Unfollower"
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables (optional)**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` file with your preferences:
   ```env
   MAX_UNFOLLOWS_PER_DAY=50
   MIN_DELAY_SECONDS=30
   MAX_DELAY_SECONDS=120
   HEADLESS=false
   BROWSER_WIDTH=1280
   BROWSER_HEIGHT=720
   ```

## 🎯 Usage

### Start the application:
```bash
npm start
```

### Or run in development mode:
```bash
npm run dev
```

### Interactive Setup

1. **Settings**: Configure daily limits and delays
2. **Browser**: Choose headless or visible browser mode
3. **Login**: Manual login through browser (session saved for 7 days)

### Main Menu Options

- **🚀 Start unfollow session**: Begin unfollowing accounts
- **📊 View detailed stats**: See unfollowing history and statistics
- **🔐 Session management**: Refresh login or clear session data
- **⚙️ Settings**: Modify configuration (restart required)
- **❌ Exit**: Close the application

### First Run

On your first run, the application will:
1. Open a browser window to Instagram
2. Wait for you to manually log in
3. Save your session for future automated runs
4. Sessions expire after 7 days for security

## ⚙️ Configuration

### Default Settings

- **Daily Limit**: 50 unfollows per day
- **Delay Range**: 30-120 seconds between unfollows
- **Browser Mode**: Visible (non-headless)
- **Browser Size**: 1280x720

### Customization

You can modify settings through:
1. Environment variables in `.env` file
2. Interactive prompts when starting the application

## 📊 Data Storage

The tool stores data in the `data/` directory:

- `unfollows.json`: Tracks all unfollowed accounts and statistics
- `session.json`: Session metadata (username, creation date)
- `cookies.json`: Browser cookies for session persistence
- `browser-data/`: Browser profile data for persistent sessions
- `logs/`: Application logs (future feature)
- `screenshots/`: Debug screenshots when needed

## 🔒 Safety Features

### Rate Limiting
- Daily limits to prevent account restrictions
- Random delays between actions (30-120 seconds default)
- Human-like browsing patterns

### Error Handling
- Graceful handling of network issues
- Automatic retries for failed operations
- Safe browser shutdown on interruption

### Data Protection
- Local data storage only
- No data sent to external servers
- Browser profile persistence for fewer logins

## 🐛 Troubleshooting

### Common Issues

1. **Session Issues**
   - Use the session management menu to refresh your login
   - Make sure you complete the manual login process fully
   - Clear session data and re-login if problems persist

2. **Browser Issues**
   - Ensure Chrome/Chromium is installed
   - Try running in non-headless mode
   - Check system permissions

3. **Rate Limiting**
   - Instagram may temporarily block actions
   - Wait 24 hours before retrying
   - Reduce daily limits

4. **Element Not Found**
   - Instagram may have updated their interface
   - Try running in visible mode to debug
   - Check for application updates

### Debug Mode

Run in visible browser mode to see what's happening:
```bash
# Set HEADLESS=false in .env or choose non-headless in interactive setup
```

## 📈 Statistics

The tool tracks:
- Total accounts unfollowed
- Daily unfollowing counts
- Recently unfollowed accounts
- Success/failure rates

View statistics through the main menu or check `data/unfollows.json`.

## 🔄 Updates

To update the tool:
1. Backup your `data/` directory
2. Download/pull the latest version
3. Run `npm install` to update dependencies
4. Restore your data directory

## 📝 Contributing

This is a personal automation tool. If you encounter issues:
1. Check the troubleshooting section
2. Verify Instagram hasn't changed their interface
3. Test with a smaller daily limit first

## 📄 License

MIT License - Use at your own risk and responsibility.

## ⚖️ Legal Notice

This tool automates interactions with Instagram, which may violate their Terms of Service. The authors are not responsible for any consequences resulting from the use of this tool. Users are solely responsible for complying with Instagram's terms and any applicable laws.

Use this tool responsibly and at your own risk.
# Instagram-Unfollowing-Bot
