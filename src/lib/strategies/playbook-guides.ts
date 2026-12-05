import type { PlaybookDeepGuide } from "./playbook-guides-types";
import { CORE_PLAYBOOK_GUIDES } from "./playbook-guides-core";
import { ADVANCED_PLAYBOOK_GUIDES } from "./playbook-guides-advanced";
import { PRICE_ACTION_PLAYBOOK_GUIDES } from "./playbook-guides-price-action";

export type {
    PlaybookDeepGuide,
    PlaybookExecutionStep,
    PlaybookGlossaryItem,
} from "./playbook-guides-types";

export const PLAYBOOK_DEEP_GUIDES: Record<string, PlaybookDeepGuide> = {
    ...CORE_PLAYBOOK_GUIDES,
    ...ADVANCED_PLAYBOOK_GUIDES,
    ...PRICE_ACTION_PLAYBOOK_GUIDES,
};

export function getPlaybookDeepGuide(
    presetId: string
): PlaybookDeepGuide | undefined {
    return PLAYBOOK_DEEP_GUIDES[presetId];
}
