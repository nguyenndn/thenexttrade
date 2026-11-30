export const TOOL_RELATED_ARTICLE_SLUGS: Record<string, string[]> = {
    "position-size-calculator": [
        "how-to-calculate-position-size-forex",
        "the-1-percent-rule-in-trading",
        "forex-lot-sizes-explained",
        "forex-risk-management-rules",
    ],
    "risk-reward-calculator": [
        "risk-reward-ratio-explained",
        "stop-loss-strategies-forex",
        "how-to-protect-profits-in-forex",
    ],
    "drawdown-calculator": [
        "drawdown-in-trading-explained",
        "how-to-handle-a-losing-streak",
        "how-to-manage-a-losing-trade",
    ],
    "risk-of-ruin-calculator": [
        "forex-risk-management-rules",
        "overleveraging-mistakes-forex",
        "drawdown-in-trading-explained",
    ],
    "pip-value-calculator": [
        "what-is-a-pip-in-forex",
        "xau-usd-gold-trading-complete-guide",
        "forex-spread-explained",
        "forex-lot-sizes-explained",
    ],
    "profit-loss-calculator": [
        "how-to-calculate-position-size-forex",
        "risk-reward-ratio-explained",
        "trailing-stop-loss-how-to-use",
    ],
    "margin-calculator": [
        "margin-vs-leverage-difference",
        "what-is-leverage-in-forex",
        "overleveraging-mistakes-forex",
    ],
    "leverage-calculator": [
        "what-is-leverage-in-forex",
        "margin-vs-leverage-difference",
        "overleveraging-mistakes-forex",
    ],
    "fibonacci-calculator": [
        "fibonacci-retracement-how-to-use",
        "fibonacci-extension-target-levels",
        "support-and-resistance-trading",
    ],
    "compounding-calculator": [
        "how-to-build-a-trading-system-from-scratch",
        "trading-plan-how-to-create-one",
        "is-forex-trading-profitable",
    ],
    "pivot-point-calculator": [
        "pivot-points-trading-strategy",
        "support-and-resistance-trading",
        "multiple-timeframe-analysis-forex",
    ],
    "market-hours": [
        "forex-market-hours-and-sessions",
        "london-new-york-overlap-trading",
        "london-session-trading-strategy",
        "asian-session-trading-strategy",
    ],
    "economic-calendar": [
        "how-to-use-economic-calendar-trading",
        "nfp-trading-strategy-non-farm-payrolls",
        "cpi-data-and-forex-impact",
        "how-interest-rates-affect-forex",
    ],
    "currency-converter": [
        "how-to-read-forex-quotes",
        "best-currency-pairs-for-beginners",
        "bid-and-ask-price-explained-forex",
    ],
    "live-market-rates": [
        "most-volatile-forex-pairs-2026",
        "xau-usd-gold-trading-complete-guide",
        "forex-spread-explained",
    ],
    "currency-heat-map": [
        "dxy-dollar-index-explained",
        "intermarket-analysis-explained",
        "best-pairs-to-trade-london-session",
    ],
    "correlation-matrix": [
        "forex-correlation-between-pairs-explained",
        "correlation-risk-in-forex-pairs",
        "bond-yields-and-currency-correlation",
    ],
};

export function getToolsForArticleSlug(articleSlug: string): string[] {
    const matched: string[] = [];
    for (const [toolSlug, articleSlugs] of Object.entries(
        TOOL_RELATED_ARTICLE_SLUGS
    )) {
        if (articleSlugs.includes(articleSlug)) {
            matched.push(toolSlug);
        }
    }
    return matched;
}

export const LESSON_TO_ARTICLE_CANONICAL_MAP: Record<string, string> = {
    "what-is-forex-the-6-6-trillion-market-nobody-explained-properly":
        "what-is-forex-trading",
    "forex-market-sessions-when-to-trade-and-when-to-sleep":
        "forex-market-hours-and-sessions",
    "what-is-a-pip-and-why-its-worth-more-than-you-think":
        "what-is-a-pip-in-forex",
    "lots-mini-lots-and-micro-lots-size-matters": "forex-lot-sizes-explained",
    "leverage-the-double-edged-sword-nobody-warns-you-about":
        "what-is-leverage-in-forex",
    "margin-explained-what-it-really-costs-to-open-a-trade":
        "margin-vs-leverage-difference",
    "position-sizing-the-math-that-saves-your-account":
        "how-to-calculate-position-size-forex",
    "the-2-rule-never-risk-more-than-this-on-a-single-trade":
        "the-1-percent-rule-in-trading",
    "risk-reward-ratio-the-1-2-rule-that-changes-everything":
        "risk-reward-ratio-explained",
    "stop-loss-your-trading-insurance-policy": "stop-loss-strategies-forex",
    "trailing-stop-locking-in-profits-while-letting-winners-run":
        "trailing-stop-loss-how-to-use",
    "the-math-behind-drawdown-how-much-can-you-lose-before-it-hurts":
        "drawdown-in-trading-explained",
    "correlation-risk-when-your-diversified-trades-are-actually-the-same-bet":
        "correlation-risk-in-forex-pairs",
    "risk-management-checklist-10-rules-to-tape-to-your-monitor":
        "forex-risk-management-rules",
    "demo-account-your-free-playground-and-how-to-use-it-right":
        "what-is-a-demo-account-how-to-use",
    "ecn-vs-market-maker-vs-stp-what-your-broker-doesnt-tell-you":
        "ecn-vs-market-maker-broker-difference",
    "how-to-choose-a-forex-broker-the-only-checklist-you-need":
        "how-to-choose-a-forex-broker",
    "fundamental-analysis-trading-the-news-behind-the-news":
        "fundamental-analysis-forex-for-beginners",
    "reading-the-economic-calendar-and-reacting-to-the-news":
        "how-to-use-economic-calendar-trading",
    "news-trading-101-how-nfp-cpi-and-fomc-move-the-market":
        "nfp-trading-strategy-non-farm-payrolls",
    "the-cot-report-reading-what-big-money-is-doing":
        "cot-report-how-to-read-for-forex",
    "interest-rates-the-number-one-force-moving-currencies":
        "how-interest-rates-affect-forex",
    "how-to-draw-support-and-resistance-and-stop-guessing":
        "support-and-resistance-trading",
    "price-action-trading-reading-the-market-without-indicators":
        "price-action-trading-for-beginners",
    "bollinger-bands-measuring-volatility-like-a-pro":
        "bollinger-bands-trading-strategy",
    "fibonacci-extension-knowing-where-to-take-profit":
        "fibonacci-extension-target-levels",
    "fibonacci-retracement-finding-where-price-will-bounce":
        "fibonacci-retracement-how-to-use",
    "liquidity-sweeps-and-stop-hunts-avoiding-the-smart-money-traps":
        "liquidity-sweep-in-forex",
    "macd-momentum-made-visual": "macd-indicator-trading-strategy",
    "rsi-overbought-oversold-and-the-signals-in-between":
        "rsi-indicator-explained",
    "sma-vs-ema-which-moving-average-should-you-use":
        "sma-vs-ema-which-to-use",
    "stochastic-oscillator-fast-vs-slow-and-when-it-works-best":
        "stochastic-oscillator-explained",
    "supply-and-demand-zones-trading-with-institutional-order-flow":
        "supply-and-demand-zones-forex",
    "double-top-and-double-bottom-simple-but-powerful":
        "double-top-and-double-bottom",
    "head-and-shoulders-the-pattern-everyone-knows-but-few-trade-right":
        "head-and-shoulders-pattern",
    "leading-vs-lagging-indicators-know-the-difference":
        "leading-vs-lagging-indicators",
    "trading-with-pivot-points-a-step-by-step-strategy":
        "pivot-points-trading-strategy",
    "fomo-why-i-missed-it-leads-to-blowing-your-account":
        "fomo-in-trading-how-to-overcome",
    "overtrading-when-more-trades-equals-less-profit":
        "overtrading-causes-and-solutions",
    "revenge-trading-you-lost-now-you-want-it-back-dont":
        "revenge-trading-and-how-to-stop",
    "breakout-trading-catching-the-move-when-price-escapes":
        "breakout-trading-strategy-forex",
    "multi-timeframe-analysis-the-top-down-approach":
        "multiple-timeframe-analysis-forex",
    "backtesting-does-your-strategy-actually-work":
        "how-to-backtest-a-trading-strategy",
    "building-your-trading-system-step-by-step":
        "how-to-build-a-trading-system-from-scratch",
    "why-you-need-a-trading-journal-the-data-doesnt-lie":
        "journaling-for-traders-why-and-how",
    "your-complete-trading-plan-template-download-and-customize":
        "trading-plan-how-to-create-one",
    "how-gold-affects-currencies-the-xau-usd-connection":
        "xau-usd-gold-trading-complete-guide",
};
