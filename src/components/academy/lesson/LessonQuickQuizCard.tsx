"use client";

import { useEffect, useState } from "react";
import { CheckCircle, HelpCircle, RotateCcw, XCircle } from "lucide-react";
import type { LessonQuickQuizItem } from "@/lib/academy/knowledge-tree-curriculum";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface LessonQuickQuizCardProps {
    questions: readonly LessonQuickQuizItem[];
    isAlreadyCompleted: boolean;
    onPassChange: (passed: boolean) => void;
}

export function LessonQuickQuizCard({
    questions,
    isAlreadyCompleted,
    onPassChange,
}: LessonQuickQuizCardProps) {
    const [selected, setSelected] = useState<Record<number, number>>({});
    const [submitted, setSubmitted] = useState(false);

    const correctCount = questions.reduce(
        (count, q, idx) => (selected[idx] === q.correctIndex ? count + 1 : count),
        0
    );
    const allAnswered =
        questions.length > 0 &&
        questions.every((_, idx) => selected[idx] !== undefined);
    const passedAll = submitted && correctCount === questions.length;

    useEffect(() => {
        onPassChange(isAlreadyCompleted || passedAll);
    }, [isAlreadyCompleted, passedAll, onPassChange]);

    const handleReset = () => {
        setSelected({});
        setSubmitted(false);
    };

    return (
        <section className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 dark:border-white/10 pb-3">
                <div className="flex items-center gap-2">
                    <HelpCircle size={18} className="text-amber-600 dark:text-gold shrink-0" />
                    <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                        Quick Execution Check
                    </h3>
                </div>
                <span className="text-xs font-bold tabular-nums px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-200">
                    {isAlreadyCompleted
                        ? "Passed (Completed)"
                        : submitted
                          ? `${correctCount}/${questions.length} Correct`
                          : `Score ${questions.length}/${questions.length} to unlock completion`}
                </span>
            </div>

            <div className="space-y-4">
                {questions.map((q, qIdx) => {
                    const chosen = selected[qIdx];
                    const isRight = submitted && chosen === q.correctIndex;
                    return (
                        <div key={q.question} className="space-y-2">
                            <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white tabular-nums">
                                {qIdx + 1}. {q.question}
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {q.options.map((opt, oIdx) => {
                                    const active = chosen === oIdx;
                                    const showRight = submitted && oIdx === q.correctIndex;
                                    const showWrong = submitted && active && oIdx !== q.correctIndex;
                                    return (
                                        <Button
                                            key={opt}
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => {
                                                setSelected((prev) => ({ ...prev, [qIdx]: oIdx }));
                                                if (submitted) setSubmitted(false);
                                            }}
                                            className={cn(
                                                "h-auto py-2 px-3 justify-start text-left font-medium text-xs rounded-lg whitespace-normal",
                                                showRight && "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                                                showWrong && "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300",
                                                !submitted && active && "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-gold"
                                            )}
                                        >
                                            <span>{opt}</span>
                                        </Button>
                                    );
                                })}
                            </div>
                            {submitted && (
                                <p className={cn("text-xs flex items-start gap-1.5 pt-0.5", isRight ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                                    {isRight ? <CheckCircle size={13} className="shrink-0 mt-0.5" /> : <XCircle size={13} className="shrink-0 mt-0.5" />}
                                    <span>{q.explanation}</span>
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-200 dark:border-white/10">
                <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={!allAnswered}
                    onClick={() => setSubmitted(true)}
                    className="rounded-lg font-bold text-xs"
                >
                    Verify Answers
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleReset}
                    className="rounded-lg gap-1.5 font-bold text-xs"
                >
                    <RotateCcw size={12} />
                    <span>Reset</span>
                </Button>
            </div>
        </section>
    );
}
