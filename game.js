import { StockMarket } from './modules/stockMarket.js';
import { UIManager } from './modules/uiManager.js';
import { ChartRenderer } from './modules/chartRenderer.js';
import { I18n } from './modules/i18n.js';
import { SaveManager } from './modules/saveManager.js';
import { TutorialManager } from './modules/tutorialManager.js';

class Game {
  constructor() {
    this.cash = 1000;
    this.xp = 0;
    this.level = 1;
    this.xpToNextLevel = 100;
    this.lastDividendPayout = Date.now();
    
    this.i18n = new I18n();
    this.stockMarket = new StockMarket();
    this.chartRenderer = new ChartRenderer();
    this.uiManager = new UIManager(this);
    this.saveManager = new SaveManager(this);
    this.tutorialManager = new TutorialManager(this);
    
    this.selectedChartStock = 'TECH';
    this.lastUpdate = Date.now();
    
    this.init();
  }

  async init() {
    await this.i18n.loadLanguage(this.i18n.currentLanguage);
    this.saveManager.load();
    this.stockMarket.initializeHistory();
    this.uiManager.setupLanguageSelector();
    this.uiManager.updateUI();
    this.uiManager.setupTradePanel();
    this.uiManager.setupTicker();
    this.chartRenderer.setup(this.stockMarket.stocks, this.selectedChartStock);
    this.tutorialManager.start();
    this.startGameLoop();
    this.setupHapticFeedback();
  }

  setupHapticFeedback() {
    // Android-style haptic feedback for buttons
    if ('vibrate' in navigator) {
      this.hapticEnabled = true;
    }
  }

  vibrate(pattern = 10) {
    if (this.hapticEnabled && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  showToast(message, type = 'default') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `android-toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 300);
    }, 2000);
  }

  adjustQuantity(symbol, delta) {
    const input = document.getElementById(`qty-${symbol}`);
    if (!input) return;
    
    const stock = this.stockMarket.getStock(symbol);
    const maxAffordable = Math.floor(this.cash / stock.price);
    const current = parseInt(input.value) || 1;
    const newValue = Math.max(1, Math.min(maxAffordable, current + delta));
    
    input.value = newValue;
    this.vibrate(5);
  }

  adjustSellQuantity(symbol, delta) {
    const input = document.getElementById(`sell-qty-${symbol}`);
    if (!input) return;
    
    const stock = this.stockMarket.getStock(symbol);
    const current = parseInt(input.value) || 1;
    const newValue = Math.max(1, Math.min(stock.owned, current + delta));
    
    input.value = newValue;
    this.vibrate(5);
  }

  buyStock(symbol) {
    const stock = this.stockMarket.getStock(symbol);
    
    if (!this.stockMarket.isStockUnlocked(stock, this.level)) {
      this.vibrate([10, 50, 10]);
      this.showToast(`Unlock at Level ${stock.levelRequired}`, 'error');
      return;
    }
    
    const qtyInput = document.getElementById(`qty-${symbol}`);
    const quantity = qtyInput ? parseInt(qtyInput.value) || 1 : 1;
    const totalCost = stock.price * quantity;
    
    if (this.cash >= totalCost) {
      this.cash -= totalCost;
      stock.owned += quantity;
      this.addXP((5 + this.level) * quantity);
      this.uiManager.needsStockUIUpdate = true;
      this.uiManager.updateUI();
      this.saveManager.save();
      
      this.vibrate(15);
      this.showToast(`Bought ${quantity}x ${stock.symbol}`, 'success');
      
      if (qtyInput) qtyInput.value = 1;
    } else {
      this.vibrate([10, 50, 10]);
      this.showToast('Not enough cash', 'error');
    }
  }

  sellStock(symbol) {
    const stock = this.stockMarket.getStock(symbol);
    const sellQtyInput = document.getElementById(`sell-qty-${symbol}`);
    const qtyInput = document.getElementById(`qty-${symbol}`);
    const quantity = sellQtyInput ? parseInt(sellQtyInput.value) || 1 : (qtyInput ? parseInt(qtyInput.value) || 1 : 1);
    
    if (stock.owned >= quantity) {
      const profit = (stock.price - stock.basePrice) * quantity;
      this.cash += stock.price * quantity;
      stock.owned -= quantity;
      
      if (profit > 0) {
        this.addXP(Math.floor(profit / 10) + this.level);
      }
      
      this.uiManager.needsStockUIUpdate = true;
      this.uiManager.updateUI();
      this.saveManager.save();
      
      this.vibrate(15);
      const profitText = profit > 0 ? `+${this.formatMoney(profit)}` : this.formatMoney(profit);
      this.showToast(`Sold ${quantity}x ${stock.symbol} (${profitText})`, profit > 0 ? 'success' : 'default');
      
      if (sellQtyInput) sellQtyInput.value = 1;
      if (qtyInput) qtyInput.value = 1;
    }
  }

  formatMoney(amount) {
    if (amount >= 1e12) return '$' + (amount / 1e12).toFixed(1) + 'T';
    if (amount >= 1e9) return '$' + (amount / 1e9).toFixed(1) + 'B';
    if (amount >= 1e6) return '$' + (amount / 1e6).toFixed(1) + 'M';
    if (amount >= 1e3) return '$' + (amount / 1e3).toFixed(1) + 'K';
    return '$' + amount.toFixed(0);
  }

  addXP(amount) {
    this.xp += amount;
    
    while (this.xp >= this.xpToNextLevel) {
      this.xp -= this.xpToNextLevel;
      this.level++;
      this.xpToNextLevel = Math.floor(100 * Math.pow(1.5, this.level - 1));
      this.showLevelUpNotification();
    }
    
    this.uiManager.updateXPUI();
  }

  showLevelUpNotification() {
    const badge = document.getElementById('level-badge');
    badge.style.transform = 'scale(1.3)';
    this.vibrate([20, 100, 20, 100, 20]);
    this.showToast(`Level Up! Now Level ${this.level}`, 'success');
    setTimeout(() => {
      badge.style.transform = 'scale(1)';
    }, 300);
  }

  payDividends() {
    let totalDividends = 0;
    
    this.stockMarket.stocks.forEach(stock => {
      if (stock.owned > 0) {
        const dividendPerShare = stock.price * stock.dividend;
        const stockDividend = dividendPerShare * stock.owned;
        totalDividends += stockDividend;
      }
    });
    
    if (totalDividends > 0) {
      this.cash += totalDividends;
      this.addXP(Math.floor(totalDividends / 50));
      this.showToast(`Dividend: ${this.formatMoney(totalDividends)}`, 'success');
    }
  }

  startGameLoop() {
    let stockUpdateTimer = 0;
    let candleTimer = 0;
    let dividendTimer = 0;
    const STOCK_UPDATE_INTERVAL = 5 + Math.random() * 5;
    const CANDLE_INTERVAL = 10;
    const DIVIDEND_INTERVAL = 30;

    setInterval(() => {
      const now = Date.now();
      const delta = (now - this.lastUpdate) / 1000;
      this.lastUpdate = now;

      stockUpdateTimer += delta;
      candleTimer += delta;
      dividendTimer += delta;
      
      if (stockUpdateTimer >= STOCK_UPDATE_INTERVAL) {
        this.stockMarket.updatePrices();
        this.uiManager.updateTicker();
        this.chartRenderer.draw(this.stockMarket.getStock(this.selectedChartStock));
        stockUpdateTimer = 0;
      }
      
      if (candleTimer >= CANDLE_INTERVAL) {
        this.stockMarket.finalizeCandleSticks();
        candleTimer = 0;
      }

      if (dividendTimer >= DIVIDEND_INTERVAL) {
        this.payDividends();
        dividendTimer = 0;
      }

      this.uiManager.updateUI();
      this.saveManager.save();
    }, 100);
  }
}

const game = new Game();
window.game = game;