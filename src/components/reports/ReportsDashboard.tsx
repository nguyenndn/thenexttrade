"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import {
    format,
    startOfMonth,
    endOfMonth,
    subMonths,
    isSameDay,
    parseISO,
    isValid,
} from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
    FileText,
    Download,
    FileSpreadsheet,
    Calendar,
    TrendingUp,
    CalendarDays,
    CalendarRange,
    AlertTriangle,
    Trophy,
    PenLine,
    RefreshCw,
    ChevronDown,
    Share2,
    type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import type { ReportPreviewData } from "./ReportPreview";
import { ReportView } from "./ReportView";
import { GenerateReportButton } from "./GenerateReportButton";
import type { PreviewData } from "./DraggablePreviewTable";
const ReportPreview = dynamic(() => import("./ReportPreview").then(m => m.ReportPreview), { ssr: false });
const DraggablePreviewTable = dynamic(() => import("./DraggablePreviewTable").then(m => m.DraggablePreviewTable), { ssr: false });
import { Button } from "@/components/ui/Button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Link from "next/link";
import type { GenerateReportResult } from "./report-generate-types";
import type { getReports } from "@/actions/reports";
import { SharePeriodModal } from "./SharePeriodModal";
import type { PeriodReceiptData, ReceiptPeriodKind } from "./PeriodReceiptCard";

type ReviewReportItem = Awaited<ReturnType<typeof getReports>>["reports"][number];

interface BreakdownEntry {
    name?: string;
    symbol?: string;
    winRate?: number;
    pnl?: number;
}

function extractBestSetup(raw: unknown): string | null {
    if (!Array.isArray(raw) || raw.length === 0) return null;
    const rows = raw
        .filter((item): item is BreakdownEntry => typeof item === "object" && item !== null)
        .sort((a, b) => (b.pnl ?? 0) - (a.pnl ?? 0));
    const top = rows[0];
    const label = top?.name || top?.symbol;
    if (!label) return null;
    return typeof top.winRate === "number" ? `${label} (${Math.round(top.winRate)}% WR)` : label;
}

function mapReviewReportToReceipt(report: ReviewReportItem, periodType: ReceiptPeriodKind): PeriodReceiptData {
    const totalTrades = report.totalTrades;
    const expectancy = totalTrades > 0 ? report.netPnL / totalTrades : 0;
    const absAvgLoss = Math.abs(report.avgLoss || 0);
    const winProb = report.winRate / 100;
    const expectancyR =
        absAvgLoss > 0 && totalTrades > 0
            ? Number(((winProb * (report.avgWin / absAvgLoss)) - (1 - winProb)).toFixed(2))
            : null;
    const bestSetup = extractBestSetup(report.byStrategy) ?? extractBestSetup(report.bySymbol);
    const disciplineStatus =
        typeof report.planCompliance === "number"
            ? `${Math.round(report.planCompliance)}% Plan Compliance`
            : typeof report.avgConfidence === "number"
              ? `${report.avgConfidence.toFixed(1)}/5 Confidence`
              : null;

    return {
        periodType,
        periodLabel: report.periodLabel,
        dateRangeLabel: `${format(new Date(report.periodStart), "MMM d")} – ${format(new Date(report.periodEnd), "MMM d, yyyy")}`,
        netPnL: report.netPnL,
        winRate: report.winRate,
        profitFactor: report.profitFactor,
        totalTrades,
        winCount: report.winCount,
        lossCount: report.lossCount,
        expectancy,
        expectancyR,
        bestSetup,
        disciplineStatus,
    };
}

function mapPreviewToReceipt(preview: ReportPreviewData): PeriodReceiptData {
    const { summary } = preview;
    const totalTrades = summary.totalTrades;
    const expectancy = totalTrades > 0 ? summary.netPnL / totalTrades : 0;
    const absAvgLoss = Math.abs(summary.avgLoss || 0);
    const winProb = summary.winRate / 100;
    const expectancyR =
        absAvgLoss > 0 && totalTrades > 0
            ? Number(((winProb * (summary.avgWin / absAvgLoss)) - (1 - winProb)).toFixed(2))
            : null;

    return {
        periodType: "month",
        periodLabel: preview.period,
        netPnL: summary.netPnL,
        currency: preview.currency,
        winRate: summary.winRate,
        profitFactor: summary.profitFactor,
        totalTrades,
        winCount: summary.winCount,
        lossCount: summary.lossCount,
        expectancy,
        expectancyR,
        bestSetup: preview.byStrategy?.[0]?.name || preview.byPair?.[0]?.symbol || null,
    };
}

interface ReportTypeOption {
    id: string;
    name: string;
    description: string;
    format: "pdf" | "csv" | "auto" | "json";
    icon: LucideIcon;
}

const REPORT_TYPES: ReportTypeOption[] = [
    {
        id: "weekly-review",
        name: "Weekly Review",
        description: "Automated weekly trading performance review",
        format: "auto",
        icon: CalendarDays,
    },
    {
        id: "monthly-review",
        name: "Monthly Review",
        description: "Big picture monthly performance trends",
        format: "auto",
        icon: CalendarRange,
    },
    {
        id: "monthly",
        name: "Monthly Performance",
        description: "Detailed PDF report with stats & charts",
        format: "pdf",
        icon: FileText,
    },
    {
        id: "trades",
        name: "Trade History Export",
        description: "Complete trade log for analysis",
        format: "csv",
        icon: FileSpreadsheet,
    },
    {
        id: "tax",
        name: "Tax Report",
        description: "P/L summary for tax filing",
        format: "csv",
        icon: TrendingUp,
    },
];

const parseCSVLine = (line: string) => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        if (line[i] === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (line[i] === "," && !inQuotes) {
            result.push(current);
            current = "";
        } else {
            current += line[i];
        }
    }
    result.push(current);
    return result;
};

function resolveReportTypeParam(rawType?: string | null): string {
    if (!rawType) return "weekly-review";
    const normalized = rawType.trim().toLowerCase();
    if (normalized === "weekly") return "weekly-review";
    const validTypes = REPORT_TYPES.map((t) => t.id);
    return validTypes.includes(normalized) ? normalized : "weekly-review";
}

export function ReportsDashboard({
    initialType: initialTypeProp,
    accountId: accountIdProp,
}: {
    initialType?: string;
    accountId?: string;
} = {}) {
    const now = new Date();
    const searchParams = useSearchParams();
    const urlAccountId = searchParams.get("accountId");
    const activeAccountId = urlAccountId || accountIdProp || "";

    // Read ?type= from server prop or URL to auto-select tab (e.g. from mission CTA or deep link)
    const initialType = resolveReportTypeParam(
        initialTypeProp ?? searchParams.get("type")
    );

    const [selectedType, setSelectedType] = useState<string>(initialType);
    const [dateRange, setDateRange] = useState({
        start: startOfMonth(now),
        end: now,
    });
    const [isGenerating, setIsGenerating] = useState(false);
    const [previewData, setPreviewData] = useState<ReportPreviewData | null>(
        null
    );
    const [csvPreview, setCsvPreview] = useState<PreviewData | null>(null);
    const [csvEditedData, setCsvEditedData] = useState<PreviewData | null>(
        null
    );
    const [reviewReports, setReviewReports] = useState<ReviewReportItem[]>([]);
    const [reviewTotal, setReviewTotal] = useState(0);
    const [reviewLoading, setReviewLoading] = useState(false);
    const [reviewLoaded, setReviewLoaded] = useState<string | null>(null);
    const [latestWeeklyReport, setLatestWeeklyReport] = useState<ReviewReportItem | null>(null);
    const [latestMonthlyReport, setLatestMonthlyReport] = useState<ReviewReportItem | null>(null);
    const [loadedKinds, setLoadedKinds] = useState<{ weekly: boolean; monthly: boolean }>({
        weekly: false,
        monthly: false,
    });
    const [shareModalOpen, setShareModalOpen] = useState(false);
    const [lastGenerateResult, setLastGenerateResult] =
        useState<GenerateReportResult | null>(null);

    const isReviewType =
        selectedType === "weekly-review" || selectedType === "monthly-review";
    const isExportType =
        selectedType === "monthly" ||
        selectedType === "trades" ||
        selectedType === "tax" ||
        selectedType === "backup";

    // Clear stale previews if account filter changes
    useEffect(() => {
        setPreviewData(null);
        setCsvPreview(null);
        setCsvEditedData(null);
    }, [activeAccountId]);

    // Auto-load initial report type on mount (respecting ?type= query param)
    useEffect(() => {
        const urlType =
            typeof window !== "undefined"
                ? new URLSearchParams(window.location.search).get("type")
                : null;
        const targetType = resolveReportTypeParam(initialTypeProp ?? urlType);
        handleSelectType(targetType, true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSelectType = async (id: string, forceReload = false) => {
        const isTargetReview =
            id === "weekly-review" || id === "monthly-review";

        if (!forceReload && id === selectedType) {
            if (!isTargetReview || reviewLoaded === id) {
                return;
            }
        }

        setSelectedType(id);
        if (!forceReload) {
            setPreviewData(null);
            setCsvPreview(null);
            setCsvEditedData(null);
            setLastGenerateResult(null);
        }

        // Auto-load review reports
        if (isTargetReview) {
            if (!forceReload && reviewLoaded === id) return;
            setReviewLoading(true);
            try {
                const { getReports: fetchReports } = await import(
                    "@/actions/reports"
                );
                const reportKind =
                    id === "weekly-review" ? "WEEKLY" : "MONTHLY";
                const { reports, total } = await fetchReports(
                    reportKind,
                    1,
                    20,
                    activeAccountId || undefined
                );
                setReviewReports(reports);
                setReviewTotal(total);
                setReviewLoaded(id);
                if (reportKind === "WEEKLY") {
                    setLatestWeeklyReport(reports[0] ?? null);
                    setLoadedKinds((prev) => ({ ...prev, weekly: true }));
                } else {
                    setLatestMonthlyReport(reports[0] ?? null);
                    setLoadedKinds((prev) => ({ ...prev, monthly: true }));
                }
            } catch {
                toast.error("Failed to load reports");
            } finally {
                setReviewLoading(false);
            }
        }
    };

    const handleGenerate = async () => {
        try {
            setIsGenerating(true);

            const cookieMatch =
                typeof document !== "undefined"
                    ? document.cookie.match(
                          /(?:^|;\s*)last_account_id=([^;]+)/
                      )
                    : null;
            const resolvedAccountId =
                activeAccountId || cookieMatch?.[1] || "";

            if (selectedType === "trades" || selectedType === "tax") {
                // CSV preview instead of direct download
                const params = new URLSearchParams({
                    type: selectedType,
                    startDate: format(dateRange.start, "yyyy-MM-dd"),
                    endDate: format(dateRange.end, "yyyy-MM-dd"),
                });
                if (resolvedAccountId && resolvedAccountId !== "all") {
                    params.set("accountId", resolvedAccountId);
                }

                const response = await fetch(`/api/export/csv?${params}`);
                if (!response.ok) throw new Error("Failed to generate CSV");

                const text = await response.text();

                // Parse CSV text for preview Grid
                const lines = text
                    .split("\n")
                    .filter((line) => line.trim() !== "");
                if (lines.length > 0) {
                    const headers = parseCSVLine(lines[0]);
                    const rows = lines.slice(1).map(parseCSVLine);
                    const parsedCsv: PreviewData = { headers, rows };
                    setCsvPreview(parsedCsv);
                    setCsvEditedData(parsedCsv);
                    toast.success("Ready to preview");
                } else {
                    toast.error("No data found for this period");
                }
            } else {
                // PDF - fetch data first, then preview
                const params = new URLSearchParams({
                    startDate: format(dateRange.start, "yyyy-MM-dd"),
                    endDate: format(dateRange.end, "yyyy-MM-dd"),
                });
                if (resolvedAccountId && resolvedAccountId !== "all") {
                    params.set("accountId", resolvedAccountId);
                }

                const response = await fetch(
                    `/api/export/report-data?${params}`
                );
                if (!response.ok)
                    throw new Error("Failed to fetch report data");

                const data: ReportPreviewData = await response.json();
                setPreviewData(data);
                toast.success("Ready to preview");
            }
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Failed to generate report"
            );
        } finally {
            setIsGenerating(false);
        }
    };

    const handleDownloadPDF = async () => {
        if (!previewData) return;
        try {
            const { generatePDF } = await import("@/lib/pdf-utils");
            await generatePDF(previewData);
            toast.success("PDF Downloaded");
        } catch (e: unknown) {
            toast.error(
                e instanceof Error ? e.message : "Failed to generate PDF"
            );
        }
    };

    const handleDownloadCustomCSV = () => {
        const exportTarget = csvEditedData ?? csvPreview;
        if (!exportTarget) return;

        const escapeCSV = (cell: string | number) => {
            const strCell = String(cell);
            return `"${strCell.replace(/"/g, '""')}"`;
        };

        const headerLine = exportTarget.headers.map(escapeCSV).join(",");
        const rowLines = exportTarget.rows.map((row) =>
            row.map(escapeCSV).join(",")
        );
        const csvContent = [headerLine, ...rowLines].join("\n");

        const blob = new Blob([csvContent], {
            type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${selectedType}_${format(dateRange.start, "yyyy-MM-dd")}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        toast.success("Downloaded successfully");
    };

    const activeReport =
        REPORT_TYPES.find((r) => r.id === selectedType) ?? REPORT_TYPES[0];
    const ActiveReportIcon = activeReport.icon;

    const activeReceiptFromView =
        reviewReports[0] && isReviewType
            ? mapReviewReportToReceipt(
                  reviewReports[0],
                  selectedType === "monthly-review" ? "month" : "week"
              )
            : null;
    const weekReceiptData = latestWeeklyReport
        ? mapReviewReportToReceipt(latestWeeklyReport, "week")
        : selectedType === "weekly-review"
          ? activeReceiptFromView
          : null;
    const monthReceiptData = latestMonthlyReport
        ? mapReviewReportToReceipt(latestMonthlyReport, "month")
        : selectedType === "monthly-review"
          ? activeReceiptFromView
          : previewData
            ? mapPreviewToReceipt(previewData)
            : null;
    const hasShareableReceipt = Boolean(weekReceiptData || monthReceiptData);

    const handleOpenShareModal = async () => {
        setShareModalOpen(true);
        const missingKind = !loadedKinds.monthly ? "MONTHLY" : !loadedKinds.weekly ? "WEEKLY" : null;
        if (!missingKind) return;
        try {
            const { getReports: fetchReports } = await import("@/actions/reports");
            const { reports } = await fetchReports(
                missingKind,
                1,
                1,
                activeAccountId || undefined
            );
            if (missingKind === "WEEKLY") {
                setLatestWeeklyReport(reports[0] ?? null);
                setLoadedKinds((prev) => ({ ...prev, weekly: true }));
            } else {
                setLatestMonthlyReport(reports[0] ?? null);
                setLoadedKinds((prev) => ({ ...prev, monthly: true }));
            }
        } catch {
            // Keep currently loaded slice available
        }
    };

    return (
        <div className="space-y-2 md:space-y-4 animate-in fade-in duration-500">
            {/* Mobile Report Type Switcher (< md) */}
            <div className="md:hidden">
                <DropdownMenu className="w-full block">
                    <DropdownMenuTrigger asChild>
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full justify-between h-11 px-3.5 rounded-lg bg-white dark:bg-[#1E2028] border-dashboard"
                        >
                            <span className="flex items-center gap-2.5 min-w-0">
                                <span className="p-1.5 rounded-lg bg-gold text-white shrink-0">
                                    <ActiveReportIcon
                                        size={15}
                                        strokeWidth={2.5}
                                    />
                                </span>
                                <span className="font-bold text-sm text-gray-800 dark:text-white truncate">
                                    {activeReport.name}
                                </span>
                                <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-lg border bg-gold/10 text-amber-600 dark:text-gold border-gold/20 shrink-0">
                                    {activeReport.format}
                                </span>
                            </span>
                            <ChevronDown
                                size={16}
                                className="text-gray-400 shrink-0"
                            />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="p-1.5">
                        {REPORT_TYPES.map((report) => {
                            const isSelected = selectedType === report.id;
                            return (
                                <DropdownMenuItem
                                    key={report.id}
                                    onClick={() => handleSelectType(report.id)}
                                    className={cn(
                                        "flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg",
                                        isSelected &&
                                            "bg-amber-500/10 text-amber-600 dark:text-gold font-bold"
                                    )}
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <report.icon
                                            size={16}
                                            className={
                                                isSelected
                                                    ? "text-amber-500 shrink-0"
                                                    : "text-gray-500 shrink-0"
                                            }
                                        />
                                        <span className="truncate text-sm">
                                            {report.name}
                                        </span>
                                    </span>
                                    <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-lg border border-dashboard text-gray-500 shrink-0">
                                        {report.format}
                                    </span>
                                </DropdownMenuItem>
                            );
                        })}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            {/* Desktop Report Type Selection (>= md) */}
            <div className="hidden md:grid md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                {REPORT_TYPES.map((report) => {
                    const isSelected = selectedType === report.id;

                    return (
                        <Button
                            variant="ghost"
                            key={report.id}
                            onClick={() => handleSelectType(report.id)}
                            className={`
                  relative text-left p-3 sm:p-4 lg:p-3 h-full min-h-[120px] rounded-xl border transition-all duration-300 group flex flex-col items-start justify-start whitespace-normal hover:bg-white dark:hover:bg-[#1E2028] font-normal overflow-hidden
                  ${
                      isSelected
                          ? "border-amber-500/50 bg-amber-500/[0.04] shadow-sm hover:bg-amber-500/[0.06]"
                          : "border-dashboard bg-white dark:bg-[#1E2028] hover:border-amber-500/40 hover:shadow-sm"
                  }
                `}
                        >
                            <div className="flex items-start justify-between mb-2 w-full">
                                <div
                                    className={`
                      p-2 rounded-lg transition-all duration-300 shadow-sm
                      ${
                          isSelected
                              ? "bg-gold text-white"
                              : "bg-gray-50 dark:bg-white/5 text-gray-600 group-hover:bg-amber-500/10 group-hover:text-gold"
                      }
                    `}
                                >
                                    <report.icon
                                        size={16}
                                        strokeWidth={2.5}
                                        className="w-4 h-4"
                                    />
                                </div>
                                <span
                                    className={`
                      text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-lg border
                      ${
                          report.format === "pdf"
                              ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                              : report.format === "auto"
                                ? "bg-gold/10 text-amber-600 dark:text-gold border-gold/20"
                                : report.format === "json"
                                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                                  : "bg-amber-500/10 text-gold border-amber-500/20"
                      }
                    `}
                                >
                                    {report.format}
                                </span>
                            </div>
                            <h3 className="font-bold text-xs sm:text-sm text-gray-700 dark:text-white mb-0.5 tracking-tight truncate w-full">
                                {report.name}
                            </h3>
                            <p className="text-[12px] font-medium text-gray-500 dark:text-gray-400 leading-snug text-left w-full line-clamp-2">
                                {report.description}
                            </p>
                        </Button>
                    );
                })}
            </div>

            {/* Review Reports Inline (Weekly/Monthly) */}
            {isReviewType && (
                <div className="animate-in fade-in duration-500 space-y-2 md:space-y-4">
                    {/* Generate Report Button */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard p-3 sm:p-4 shadow-sm">
                        <div>
                            <p className="text-sm font-bold text-gray-700 dark:text-white">
                                {selectedType === "weekly-review"
                                    ? "Generate Latest Weekly Review"
                                    : "Generate Latest Monthly Review"}
                            </p>
                            <p className="text-xs text-gray-500">
                                Create a new review based on your latest trading
                                data.
                            </p>
                        </div>
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <Button
                                type="button"
                                variant="outline"
                                size="smd"
                                onClick={handleOpenShareModal}
                                disabled={!hasShareableReceipt}
                                className="shrink-0"
                            >
                                <Share2 size={15} />
                                <span>Share Card</span>
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="smd"
                                onClick={() =>
                                    handleSelectType(selectedType, true)
                                }
                                disabled={reviewLoading}
                                aria-label="Refresh"
                                className="w-10 sm:w-auto px-0 sm:px-4 shrink-0"
                            >
                                <RefreshCw
                                    size={15}
                                    className={
                                        reviewLoading ? "animate-spin" : ""
                                    }
                                />
                                <span className="hidden sm:inline">Refresh</span>
                            </Button>
                            <GenerateReportButton
                                type={
                                    selectedType === "weekly-review"
                                        ? "WEEKLY"
                                        : "MONTHLY"
                                }
                                accountId={activeAccountId || undefined}
                                className="flex-1 sm:flex-none justify-center px-2 sm:px-4 gap-1.5 sm:gap-2 whitespace-nowrap"
                                onResult={(result) => {
                                    setLastGenerateResult(result);
                                    if (result.success) {
                                        handleSelectType(selectedType, true);
                                    }
                                }}
                            />
                        </div>
                    </div>

                    {/* No-data inline notice */}
                    {((lastGenerateResult?.code === "NO_TRADES_THIS_WEEK" &&
                        selectedType === "weekly-review") ||
                        (lastGenerateResult?.code === "NO_TRADES_THIS_MONTH" &&
                            selectedType === "monthly-review")) && (
                        <div className="flex items-start gap-3 bg-amber-50 dark:bg-amber-900/15 border border-amber-200 dark:border-amber-500/20 rounded-xl p-4">
                            <AlertTriangle
                                size={18}
                                className="text-amber-500 mt-0.5 shrink-0"
                            />
                            <div className="flex-1">
                                <p className="text-sm font-bold text-gray-800 dark:text-white">
                                    Not enough trade data yet
                                </p>
                                <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                                    {selectedType === "weekly-review"
                                        ? "Add at least one trade for this week, then generate your weekly review to find your strongest setup and biggest leak."
                                        : "Add at least one trade for this month, then generate your monthly review to track your big-picture performance."}
                                </p>
                                <Link href="/dashboard/journal?action=log-trade">
                                    <Button
                                        variant="primary"
                                        size="smd"
                                        className="mt-2"
                                    >
                                        <PenLine
                                            size={13}
                                            className="mr-1"
                                        />{" "}
                                        Log Trade
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    )}

                    {/* Mission reward panel */}
                    {lastGenerateResult?.missionReward?.claimable && (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
                            <div className="flex items-center gap-3 flex-1">
                                <div className="p-2 bg-amber-500/10 rounded-lg shrink-0">
                                    <Trophy size={18} className="text-amber-500" />
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-bold text-gray-800 dark:text-white">
                                        Weekly Review Generated!
                                    </p>
                                    <p className="text-xs text-gray-600 dark:text-gray-400">
                                        Your execution telemetry and discipline have been updated.
                                    </p>
                                </div>
                            </div>
                            <Link href="/dashboard/leaderboard" className="w-full sm:w-auto">
                                <Button variant="primary" size="smd" className="w-full sm:w-auto">
                                    View Leaderboard
                                </Button>
                            </Link>
                        </div>
                    )}
                    {reviewLoading ? (
                        <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard p-12 text-center shadow-sm">
                            <div className="animate-spin w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full mx-auto mb-4" />
                            <p className="text-sm text-gray-500">
                                Loading reports...
                            </p>
                        </div>
                    ) : (
                        <ReportView
                            reports={reviewReports as unknown as Parameters<typeof ReportView>[0]["reports"]}
                            total={reviewTotal}
                            type={
                                selectedType === "weekly-review"
                                    ? "weekly"
                                    : "monthly"
                            }
                        />
                    )}
                </div>
            )}

            {/* Export Controls (for PDF/CSV types) */}
            {isExportType && (
                <>
                    <div className="bg-white dark:bg-[#1E2028] p-4 md:p-8 rounded-xl border border-dashboard shadow-sm hover:shadow-md transition-shadow">
                        <h3 className="font-black text-gray-700 dark:text-white mb-3 md:mb-6 flex items-center gap-3 text-lg tracking-tight">
                            <div className="p-2 bg-amber-500/10 text-amber-500 rounded-lg">
                                <Calendar size={20} />
                            </div>
                            Configure Report Range
                        </h3>

                        <div className="flex flex-col xl:flex-row gap-2.5 md:gap-4 items-end">
                            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-5 w-full">
                                <div>
                                    <label className="text-xs font-black uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5 md:mb-2.5 block">
                                        Start Date
                                    </label>
                                    <input
                                        type="date"
                                        aria-label="Start Date"
                                        value={
                                            isValid(dateRange.start)
                                                ? format(
                                                      dateRange.start,
                                                      "yyyy-MM-dd"
                                                  )
                                                : ""
                                        }
                                        onChange={(e) => {
                                            if (!e.target.value) return;
                                            const parsed = parseISO(
                                                e.target.value
                                            );
                                            if (!isValid(parsed)) return;
                                            setDateRange((prev) => ({
                                                ...prev,
                                                start: parsed,
                                            }));
                                        }}
                                        className="w-full h-11 rounded-lg border border-dashboard bg-gray-50/70 dark:bg-[#151925] px-4 text-sm font-mono tabular-nums outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all font-bold text-gray-700 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-black uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5 md:mb-2.5 block">
                                        End Date
                                    </label>
                                    <input
                                        type="date"
                                        aria-label="End Date"
                                        value={
                                            isValid(dateRange.end)
                                                ? format(
                                                      dateRange.end,
                                                      "yyyy-MM-dd"
                                                  )
                                                : ""
                                        }
                                        onChange={(e) => {
                                            if (!e.target.value) return;
                                            const parsed = parseISO(
                                                e.target.value
                                            );
                                            if (!isValid(parsed)) return;
                                            setDateRange((prev) => ({
                                                ...prev,
                                                end: parsed,
                                            }));
                                        }}
                                        className="w-full h-11 rounded-lg border border-dashboard bg-gray-50/70 dark:bg-[#151925] px-4 text-sm font-mono tabular-nums outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all font-bold text-gray-700 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div className="w-full xl:w-auto">
                                <Button
                                    size="smd"
                                    onClick={handleGenerate}
                                    isLoading={isGenerating}
                                    className="w-full xl:w-auto xl:h-11 xl:px-6 xl:text-sm rounded-lg font-bold shadow-lg shadow-amber-500/30"
                                >
                                    {!isGenerating && (
                                        <Download
                                            size={16}
                                            strokeWidth={2.5}
                                            className="xl:w-5 xl:h-5"
                                        />
                                    )}
                                    <span>
                                        {isGenerating
                                            ? "Processing..."
                                            : "Generate Preview"}
                                    </span>
                                </Button>
                            </div>
                        </div>

                        {/* Quick Select Pills */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mt-4 md:mt-8 pt-3 md:pt-6 border-t border-dashboard">
                            <span className="text-[10px] font-black text-gray-600 dark:text-gray-300 uppercase tracking-widest sm:mr-2">
                                Quick Presets:
                            </span>
                            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1 sm:gap-2.5 w-full sm:w-auto">
                                {[
                                    {
                                        label: "This Month",
                                        fn: () => ({
                                            start: startOfMonth(now),
                                            end: endOfMonth(now),
                                        }),
                                    },
                                    {
                                        label: "Last Month",
                                        fn: () => ({
                                            start: startOfMonth(
                                                subMonths(now, 1)
                                            ),
                                            end: endOfMonth(subMonths(now, 1)),
                                        }),
                                    },
                                    {
                                        label: "Last 3 Months",
                                        fn: () => ({
                                            start: startOfMonth(
                                                subMonths(now, 2)
                                            ),
                                            end: endOfMonth(now),
                                        }),
                                    },
                                    {
                                        label: "YTD",
                                        fn: () => ({
                                            start: new Date(
                                                now.getFullYear(),
                                                0,
                                                1
                                            ),
                                            end: now,
                                        }),
                                    },
                                ].map((preset) => {
                                    const presetRange = preset.fn();
                                    const isActive =
                                        isSameDay(dateRange.start, presetRange.start) &&
                                        isSameDay(dateRange.end, presetRange.end);
                                    return (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            key={preset.label}
                                            onClick={() =>
                                                setDateRange(presetRange)
                                            }
                                            className={cn(
                                                "grow sm:grow-0 h-auto px-1.5 sm:px-4 py-1.5 sm:py-2 text-[9.5px] sm:text-[11px] font-bold sm:font-black uppercase tracking-tight sm:tracking-wider whitespace-nowrap rounded-lg border sm:border-2 transition-all duration-200 active:scale-95 cursor-pointer",
                                                isActive
                                                    ? "border-amber-500 bg-amber-500/10 text-amber-500 dark:border-amber-400 dark:text-amber-400 dark:bg-amber-500/15 shadow-sm shadow-amber-500/10 hover:bg-amber-500/15"
                                                    : "border-dashboard/80 dark:border-white/[0.08] bg-transparent text-slate-500 dark:text-slate-400 hover:border-amber-500 hover:text-amber-500 hover:bg-amber-500/5 dark:hover:border-amber-400 dark:hover:text-amber-400 dark:hover:bg-amber-500/10"
                                            )}
                                        >
                                            {preset.label}
                                        </Button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* PDF Preview Area */}
                    {previewData && selectedType === "monthly" && (
                        <div className="space-y-3">
                            <div className="flex justify-end">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="smd"
                                    onClick={handleOpenShareModal}
                                >
                                    <Share2 size={15} />
                                    <span>Share Card</span>
                                </Button>
                            </div>
                            <ReportPreview
                                data={previewData}
                                onDownload={handleDownloadPDF}
                            />
                        </div>
                    )}

                    {/* CSV Preview Area */}
                    {csvPreview &&
                        (selectedType === "trades" ||
                            selectedType === "tax") && (
                            <div className="bg-white dark:bg-[#1E2028] p-4 sm:p-5 md:p-8 rounded-xl border border-dashboard shadow-sm animate-in fade-in duration-500">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-4 md:mb-6">
                                    <div>
                                        <h3 className="font-black text-gray-700 dark:text-white text-lg tracking-tight">
                                            CSV Preview
                                        </h3>
                                        <p className="hidden md:block text-sm font-medium text-gray-600 dark:text-gray-300">
                                            Review data and remove unnecessary
                                            columns before downloading.
                                        </p>
                                    </div>
                                    <div className="md:hidden rounded-lg bg-gray-50 dark:bg-[#151925] border border-dashboard px-3.5 py-3 text-xs font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-2.5">
                                        <FileSpreadsheet
                                            size={16}
                                            className="text-amber-500 shrink-0"
                                        />
                                        <span>
                                            {csvPreview.rows.length} trades ready for CSV export
                                        </span>
                                    </div>
                                    <Button
                                        onClick={handleDownloadCustomCSV}
                                        className="w-full md:w-auto"
                                    >
                                        <Download size={18} strokeWidth={2.5} />
                                        Download Final CSV
                                    </Button>
                                </div>

                                <div className="hidden md:block">
                                    <DraggablePreviewTable
                                        initialData={csvPreview}
                                        onChange={setCsvEditedData}
                                    />
                                </div>
                            </div>
                        )}
                </>
            )}

            <SharePeriodModal
                open={shareModalOpen}
                onClose={() => setShareModalOpen(false)}
                weekData={weekReceiptData}
                monthData={monthReceiptData}
                initialPeriod={
                    selectedType === "monthly-review" || selectedType === "monthly"
                        ? "month"
                        : "week"
                }
            />
        </div>
    );
}
