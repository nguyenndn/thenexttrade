interface IntradayTrade {
    date: string;
    pnl: number;
}

/** Input is ordered by exitDate ASC by getIntradayPerformance. */
export function buildIntradayChart(
    trades: readonly IntradayTrade[],
    start: Date,
    end: Date,
    now: number = Date.now()
): { date: string; balance: number }[] {
    const startTime = start.getTime();
    const cutoff = Math.min(end.getTime(), now);
    if (cutoff < startTime) return [];

    const points = [{ date: start.toISOString(), balance: 0 }];
    let index = 0;
    let balance = 0;
    let hasTrades = false;
    const consumeThrough = (timestamp: number) => {
        while (index < trades.length) {
            const trade = trades[index];
            const tradeTime = Date.parse(trade.date);
            if (tradeTime > timestamp) break;
            if (tradeTime >= startTime && tradeTime <= cutoff) {
                balance += trade.pnl;
                hasTrades = true;
            }
            index++;
        }
    };
    for (let time = startTime + 15 * 60 * 1000; time <= cutoff; time += 15 * 60 * 1000) {
        consumeThrough(time);
        points.push({ date: new Date(time).toISOString(), balance: Number(balance.toFixed(2)) });
    }
    consumeThrough(cutoff);
    if (hasTrades) {
        points.push({ date: new Date(cutoff).toISOString(), balance: Number(balance.toFixed(2)) });
    }
    return points;
}
