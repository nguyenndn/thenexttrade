import { describe, it, expect } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { BrokerFundedMembershipSection } from "./BrokerFundedMembershipSection";
import { StartByGoalSection } from "./StartByGoalSection";
import { PreviewConnectView } from "./preview/PreviewConnectView";
import { MEMBERSHIP_FAQS, PLATFORM_FAQS } from "@/config/home-faq-data";

describe("BrokerFundedMembershipSection", () => {
    it("renders the headline and core zero-fee message correctly", () => {
        const html = renderToString(<BrokerFundedMembershipSection isLoggedIn={false} />);
        const text = html.replace(/<[^>]+>/g, "");

        // Verify key messaging
        expect(text).toContain("You never pay us");
        expect(text).toContain("Your $200 stays 100% yours");
        expect(text).toContain("Typical Signal / Course Group");
        expect(text).toContain("TheNextTrade Ecosystem");
        expect(text).toContain("You fund your own account");
        expect(text).toContain("TheNextTrade receives $0");
    });

    it("renders trust pills and money flow indicators", () => {
        const html = renderToString(<BrokerFundedMembershipSection isLoggedIn={true} />);

        expect(html).toContain("Withdraw Anytime");
        expect(html).toContain("100% In Your Name");
        expect(html).toContain("No Monthly Subscription");
        expect(html).toContain("Your Broker Account");
    });

    it("renders CTA according to logged-in state", () => {
        const loggedOutHtml = renderToString(<BrokerFundedMembershipSection isLoggedIn={false} />);
        expect(loggedOutHtml).toContain("Unlock VIP via Broker Deposit");

        const loggedInHtml = renderToString(<BrokerFundedMembershipSection isLoggedIn={true} />);
        expect(loggedInHtml).toContain("Connect Your Broker Account");
    });

    it("enforces Option A copy transparency: active 2.0-lot policy, IB alignment, and zero Prop-Firm mentions", () => {
        const membershipText = renderToString(<BrokerFundedMembershipSection isLoggedIn={false} />).replace(/<[^>]+>/g, "");
        const goalText = renderToString(<StartByGoalSection isLoggedIn={false} />).replace(/<[^>]+>/g, "");
        const previewText = renderToString(<PreviewConnectView />).replace(/<[^>]+>/g, "");
        const faqText = [...MEMBERSHIP_FAQS, ...PLATFORM_FAQS].map((f) => `${f.question} ${f.answer}`).join(" ");

        const combined = `${membershipText} ${goalText} ${previewText} ${faqText}`;
        expect(combined.toLowerCase()).not.toContain("permanent vip");
        expect(combined.toLowerCase()).not.toContain("permanently");
        expect(combined.toLowerCase()).not.toContain("prop firm");
        expect(combined.toLowerCase()).not.toContain("prop-firm");
        expect(combined.toLowerCase()).not.toContain("ftmo");
        expect(combined.toLowerCase()).not.toContain("fundednext");

        // Transparent active policy & auto-restore
        expect(membershipText).toContain("2.0+");
        expect(membershipText).toContain("30 days");
        expect(membershipText).toContain("auto-restore");
        expect(goalText).toContain("2.0 lots/30d");

        // IB long-term survival alignment
        expect(membershipText).toContain("survives and trades");
        expect(faqText).toContain("Standard & Raw/ECN");
    });
});
