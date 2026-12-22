import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { ReportCell } from "@/lib/admin-contract";
import { isUnavailable, loadProject, projectHref, readFrom } from "@/lib/load-project";
import { pageNumber, PER_PAGE } from "@/lib/paging";
import { reportHref } from "@/lib/report-links";
import { ownerOrSignIn } from "../../../../_owner";
import { pageTitle } from "../../title";
import { Unavailable } from "../../Unavailable";

type Props = {
    params: Promise<{ project: string; report: string }>;
    searchParams: Promise<{ page?: string }>;
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
    const { project, report } = await params;
    return { title: await pageTitle(project, { report }) };
};

/** A table cell as the project sent it: text, or a link that opens in a new tab if it's on the project's origin. */
const Cell = ({ cell, origin }: { cell: ReportCell; origin: string }) => {
    if (typeof cell === "string") return cell;
    const href = reportHref(cell.href, origin);
    if (!href) return cell.text;
    return (
        <a href={href} target="_blank" rel="noopener noreferrer">
            {cell.text}
            <span className="sr-only"> (opens in a new tab)</span>
        </a>
    );
};

/** One page of a report, read live from the project: its figures, then its table, then links to the other pages. */
const Report = async ({ params, searchParams }: Props) => {
    const { project, report } = await params;
    await ownerOrSignIn(projectHref(project, "reports", report));
    const loaded = await loadProject(project);
    if (!loaded) notFound();
    if (!loaded.available) return <Unavailable {...loaded} />;
    const info = loaded.manifest.reports.find((r) => r.key === report);
    if (!info) notFound();
    const page = pageNumber((await searchParams).page);
    const answer = await readFrom(loaded, () =>
        loaded.api.report(report, { limit: PER_PAGE, offset: (page - 1) * PER_PAGE }),
    );
    if (isUnavailable(answer)) return <Unavailable {...answer} />;
    if (!answer) notFound();
    const { stats, table } = answer;
    const origin = loaded.manifest.project.origin;
    const pageHref = (n: number) => `${projectHref(project, "reports", report)}${n > 1 ? `?page=${n}` : ""}`;
    const align = (a: "start" | "end" | undefined) => (a === "end" ? "end" : undefined);

    return (
        <>
            <div className="page-head">
                <h1>{info.title}</h1>
                <p>{info.description}</p>
            </div>
            {stats.length > 0 && (
                <dl className="figures">
                    {stats.map((s, i) => (
                        <div key={i}>
                            <dt>{s.label}</dt>
                            <dd className="value">{s.value}</dd>
                            {s.hint && <dd className="hint">{s.hint}</dd>}
                        </div>
                    ))}
                </dl>
            )}
            {!stats.length && !table && <p>This report has nothing to show yet.</p>}
            {table &&
                (table.rows.length === 0 ? (
                    <p>{page > 1 ? "No rows this far in." : "This report has no rows yet."}</p>
                ) : (
                    // Scrolls sideways on a narrow screen; focusable so the keyboard can scroll it too.
                    <div className="report-scroll" role="region" aria-label={`${info.title} table`} tabIndex={0}>
                        <table className="report">
                            <caption className="sr-only">
                                {info.title}
                                {page > 1 && `, page ${page}`}
                            </caption>
                            <thead>
                                <tr>
                                    {table.columns.map((c, i) => (
                                        <th key={i} scope="col" className={align(c.align)}>
                                            {c.label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {table.rows.map((row, r) => (
                                    <tr key={r}>
                                        {row.map((cell, i) => (
                                            <td key={i} className={align(table.columns[i].align)}>
                                                <Cell cell={cell} origin={origin} />
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ))}
            {(page > 1 || table?.hasMore) && (
                <nav className="pager" aria-label={`${info.title} pages`}>
                    {page > 1 && <Link href={pageHref(page - 1)}>Previous page</Link>}
                    {table?.hasMore && <Link href={pageHref(page + 1)}>Next page</Link>}
                </nav>
            )}
        </>
    );
};

const ReportPage = (props: Props) => (
    <Suspense fallback={<p>Loading…</p>}>
        <Report {...props} />
    </Suspense>
);

export default ReportPage;
