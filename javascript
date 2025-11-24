// ... existing code ...
  updateStocksUI() {
    const marketStocks = document.getElementById('market-stocks');
    const ownedStocks = document.getElementById('owned-stocks');

    marketStocks.innerHTML = this.stocks.map(stock => {
      const changePercent = ((stock.price - stock.basePrice) / stock.basePrice * 100).toFixed(1);
      const changeClass = changePercent >= 0 ? 'price-up' : 'price-down';

      return `
        <div class="stock-card">
          <div class="stock-icon-row">
            <img src="${stock.icon}" alt="${stock.symbol}" class="stock-icon">
            <div class="stock-header-content">
              <div class="stock-symbol">${stock.symbol}</div>
              <div class="stock-price ${changeClass}" data-price="${stock.price}">${this.formatMoney(stock.price)}</div>
            </div>
          </div>
          <div class="stock-change ${changeClass}">${changePercent >= 0 ? '+' : ''}${changePercent}%</div>
          <div class="stock-actions">
            <button class="stock-btn" onclick="game.buyStock('${stock.symbol}')" ${this.cash < stock.price ? 'disabled' : ''}>
              Buy
            </button>
            <button class="stock-btn sell" onclick="game.sellStock('${stock.symbol}')" ${stock.owned === 0 ? 'disabled' : ''}>
              Sell
            </button>
          </div>
        </div>
      `;
    }).join('');

    const ownedList = this.stocks.filter(s => s.owned > 0);
    ownedStocks.innerHTML = ownedList.length === 0
      ? '<div class="empty-state">No holdings yet</div>'
      : ownedList.map(stock => {
        const value = stock.price * stock.owned;
        const changePercent = ((stock.price - stock.basePrice) / stock.basePrice * 100).toFixed(1);
        const changeClass = changePercent >= 0 ? 'price-up' : 'price-down';

        return `
          <div class="stock-card">
            <div class="stock-icon-row">
              <img src="${stock.icon}" alt="${stock.symbol}" class="stock-icon">
              <div class="stock-header-content">
                <div class="stock-symbol">${stock.symbol} × ${stock.owned}</div>
                <div class="stock-price ${changeClass}" data-value="${value}">${this.formatMoney(value)}</div>
              </div>
            </div>
            <div class="stock-change ${changeClass}">@ ${this.formatMoney(stock.price)} (${changePercent >= 0 ? '+' : ''}${changePercent}%)</div>
            <div class="stock-actions">
              <button class="stock-btn" onclick="game.buyStock('${stock.symbol}')" ${this.cash < stock.price ? 'disabled' : ''}>
                Buy
              </button>
              <button class="stock-btn sell" onclick="game.sellStock('${stock.symbol}')">
                Sell
              </button>
            </div>
          </div>
        `;
      }).join('');
  }
// ... existing code ...

