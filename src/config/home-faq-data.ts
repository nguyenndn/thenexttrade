export interface FAQItem {
    question: string;
    answer: string;
}

export const MEMBERSHIP_FAQS: FAQItem[] = [
    {
        question: "Is TheNextTrade really free? Why do I never pay monthly or course fees?",
        answer: "Yes! You never pay TheNextTrade any subscription, course, or signal fees. Our core platform, calculators, and 7-day VIP trial are 100% free with no credit card required. To keep ongoing VIP access active at $0 software cost (AI Coach, MT5 Auto-Sync, and Automated EAs), maintain $200+ in your own partner MT5 account (Exness, Vantage, VT Markets, or Ultima Markets — Standard or Raw/ECN) and trade 2.0+ verified lots per rolling 30 days after your 30-day onboarding grace window. If you pause trading during flat markets, your journal data stays 100% safe and VIP auto-restores as soon as you resume.",
    },
    {
        question: "What's the catch? If you earn IB rebates from volume, why teach strict stop-losses?",
        answer: "Zero hidden catch — and our incentives match yours. We operate as an authorized Introducing Broker (IB) partner with regulated brokers (Exness, Vantage, VT Markets, Ultima Markets — Standard & Raw/ECN eligible) and receive standard spread compensation directly from the broker with zero extra markup. A reckless gambler who ignores stops blows $200 in one week and disappears forever; a disciplined trader protecting capital survives for years, generating sustainable partnership longevity.",
    },
    {
        question: "Is my $200 deposit safe? Can I withdraw it anytime?",
        answer: "Your capital is held directly in your personal account at Tier-1 regulated brokers. TheNextTrade never receives, touches, or manages your funds. You retain 100% custody and can withdraw your principal or profits at any moment without penalty.",
    },
    {
        question: "What if I already have an account with the broker?",
        answer: "You can easily link your existing broker profile by changing the Partner ID/IB code or opening a new sub-account under our link. Once verified, your full TheNextTrade VIP membership unlocks immediately.",
    },
];

export const PLATFORM_FAQS: FAQItem[] = [
    {
        question: "How do I sync MT5 trades automatically? Do I need a VPS or master password?",
        answer: "Never share your master trading password. Choose between: (1) Live EA Sync — runs outbound from your own PC/VPS via GSN Trade Manager EA and a Sync Key (zero password required), or (2) 1-Click Cloud Sync from mobile/web using your read-only MT5 Investor Password (which cannot place trades or withdraw funds).",
    },
    {
        question: "What is the Weekly Coach & 10-Trade Action Plan?",
        answer: "The Weekly Coach algorithm audits your actual trade execution for psychological leaks — like revenge sizing, moving stops, or off-session FOMO — and prescribes one strict 10-trade improvement focus each week.",
    },
    {
        question: "How do I unlock the MT5 Expert Advisors for free?",
        answer: "GSN Trade Manager is free for all users, and our Live MT5 Expert Advisors (GoldScalperNinja EA, GSN Shadow Matrix, and GSN SNR System) unlock at $0 upfront cost through our 4 Partner Brokers (Exness, Vantage, VT Markets, or Ultima Markets) with a $200+ personal balance and 2.0 lots per 30 days after the 30-day starter grace. Once your account qualifies, .ex5 downloads appear inside your dashboard.",
    },
    {
        question: "Can I connect multiple Demo and Live MT5 accounts?",
        answer: "Yes! You can connect multiple Live, Standard, Raw/ECN, Cent, and Demo MT5 accounts to your journal, and segment metrics per account, session, and strategy. Note that $0 VIP sponsorship qualification counts verified REAL partner broker accounts ($200+ balance & 2.0+ lots/30d) rather than demo or contest accounts.",
    },
];

export const ALL_FAQS: FAQItem[] = [...MEMBERSHIP_FAQS, ...PLATFORM_FAQS];
