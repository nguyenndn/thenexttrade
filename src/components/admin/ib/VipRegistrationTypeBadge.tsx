import { RefreshCw, UserPlus } from "lucide-react";

interface VipRegistrationTypeBadgeProps {
    registrationType?: string | null;
}

export function VipRegistrationTypeBadge({
    registrationType,
}: VipRegistrationTypeBadgeProps) {
    if (registrationType === "NEW_ACCOUNT") {
        return (
            <span
                title="Registered directly via Partner IB link — check broker portal now"
                className="inline-flex items-center gap-1 shrink-0 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-lg uppercase tracking-wider"
            >
                <UserPlus size={11} />
                Direct Link
            </span>
        );
    }

    if (registrationType === "IB_TRANSFER") {
        return (
            <span
                title="Existing account requesting IB transfer — broker may take 24-72h to process"
                className="inline-flex items-center gap-1 shrink-0 text-[10px] font-bold bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-lg uppercase tracking-wider"
            >
                <RefreshCw size={11} />
                IB Transfer
            </span>
        );
    }

    return null;
}
