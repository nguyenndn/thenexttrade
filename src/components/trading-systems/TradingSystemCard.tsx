import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Bot } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";

export interface TradingSystemCardData {
    id: string;
    name: string;
    typeLabel?: string;
    version: string;
    platform: string;
    description: string;
    bullets: string[];
    thumbnail: string | null;
    href: string;
    ctaLabel: string;
}

export function TradingSystemCard({ system }: { system: TradingSystemCardData }) {
    return (
        <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-gray-200/90 dark:border-white/10 bg-white dark:bg-[#151925] shadow-sm transition-all duration-300 hover:border-gold/40 hover:shadow-lg">
            <Link
                href={system.href}
                aria-label={`View ${system.name}`}
                className="relative block aspect-video w-full overflow-hidden border-b border-gray-200/80 dark:border-white/10 bg-[#0E1118] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
                {system.thumbnail ? (
                    <Image
                        src={system.thumbnail}
                        alt={system.name}
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                        className="object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                ) : (
                    <div className="flex h-full w-full items-center justify-center text-gold/60">
                        <Bot size={48} />
                    </div>
                )}
            </Link>

            <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                <div className="space-y-4">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            {system.typeLabel ? (
                                <span className="inline-flex items-center rounded-sm bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-gold whitespace-nowrap">
                                    {system.typeLabel}
                                </span>
                            ) : (
                                <span />
                            )}
                            <span className="text-[11px] font-semibold tabular-nums text-gray-500 dark:text-gray-400 whitespace-nowrap">
                                v{system.version} · {system.platform}
                            </span>
                        </div>
                        <h3 className="mt-2.5 truncate text-lg font-bold tracking-tight text-gray-900 dark:text-white">
                            {system.name}
                        </h3>
                        {system.description && (
                            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-gray-600 dark:text-gray-400">
                                {system.description}
                            </p>
                        )}
                    </div>

                    {system.bullets.length > 0 && (
                        <ul className="space-y-2 border-t border-gray-200/80 pt-3.5 dark:border-white/[0.08]">
                            {system.bullets.map((bullet) => (
                                <li
                                    key={bullet}
                                    className="flex items-start gap-2 text-[12.5px] leading-snug text-gray-700 dark:text-gray-300"
                                >
                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                                    <span>{bullet}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="mt-5 border-t border-gray-200/80 pt-4 dark:border-white/[0.08]">
                    <Link
                        href={system.href}
                        className={buttonVariants({
                            variant: "gold",
                            className:
                                "w-full h-10 px-4 rounded-lg items-center justify-center gap-2 text-xs sm:text-[13px] font-bold",
                        })}
                    >
                        <span>{system.ctaLabel}</span>
                        <ArrowRight
                            size={14}
                            className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                        />
                    </Link>
                </div>
            </div>
        </article>
    );
}

