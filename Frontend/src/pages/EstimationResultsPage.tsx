import { Link, useParams } from "react-router-dom";
import { Button } from "../components/Button";
import { ErrorAlert } from "../components/ErrorAlert";
import { LoadingState } from "../components/LoadingState";
import { PageHeader } from "../components/PageHeader";
import { ProjectTabs } from "../components/ProjectTabs";
import { StatusBadge } from "../components/StatusBadge";
import { useEstimation, useRequestEstimation } from "../hooks/useEstimation";
import { useProject } from "../hooks/useProjects";
import { getErrorMessage } from "../utils/errors";
import { formatDateTime, formatDecimal, formatMoney, toId } from "../utils/format";

export function EstimationResultsPage() {
  const { projectId } = useParams();
  const id = projectId ? toId(projectId) : undefined;
  const projectQuery = useProject(id);
  const estimationQuery = useEstimation(id);
  const runEstimation = useRequestEstimation(id ?? "");
  const result = estimationQuery.data;
  const lines = result?.lines ?? [];
  const missing = result?.missing_data ?? [];
  const currency = result?.currency ?? "LKR";
  const status = (result?.status ?? "unavailable").toLowerCase();

  return (
    <div>
      {projectQuery.isLoading ? (
        <LoadingState label="Loading project" />
      ) : projectQuery.isError || !projectQuery.data || !id ? (
        <ErrorAlert
          title="Project unavailable"
          message={getErrorMessage(projectQuery.error, "Masonry estimation needs a valid project.")}
          onRetry={() => void projectQuery.refetch()}
        />
      ) : (
        <>
          <PageHeader
            eyebrow="Masonry estimation"
            title={`Masonry Estimation Results - ${projectQuery.data.name}`}
            description="Calculated only from verified quantities and sourced rates: amount = quantity × rate. No quantities are taken off drawings, nothing is added for wastage, and missing values stay missing instead of becoming zero."
          />
          <ProjectTabs projectId={id} />

          {estimationQuery.isLoading ? (
            <LoadingState label="Loading estimation" />
          ) : estimationQuery.isError ? (
            <ErrorAlert
              title="Could not load estimation"
              message={getErrorMessage(estimationQuery.error, "The estimation could not be loaded.")}
              onRetry={() => void estimationQuery.refetch()}
            />
          ) : (
            <>
              <div className="mb-5 rounded-2xl border border-line bg-surface px-4 py-3 text-sm shadow-card">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge kind="estimation" value={result?.status ?? "unavailable"} />
                  <StatusBadge kind="verification" value={result?.verification_status ?? "unverified"} />
                  {result?.engine ? <span className="text-xs text-muted">Engine: {result.engine}</span> : null}
                  {result?.requested_at ? (
                    <span className="text-xs text-muted">Last run {formatDateTime(result.requested_at)}</span>
                  ) : null}
                </div>
                <p className="mt-2 text-ink">{result?.reason}</p>
                {status !== "ready" ? (
                  <p className="mt-1 text-muted">
                    Review items in the{" "}
                    <Link to={`/projects/${id}/verification`} className="font-semibold text-secondary hover:underline">
                      Verification
                    </Link>{" "}
                    tab, then run the estimation again.
                  </p>
                ) : null}
              </div>

              {missing.length > 0 ? (
                <div className="mb-5 rounded-2xl border border-[#E9D8A2] bg-[#FFF3CD] px-4 py-3 text-sm text-warning-text">
                  <p className="font-semibold">Missing data</p>
                  <ul className="mt-2 list-disc pl-5">
                    {missing.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">Masonry Estimation Results</p>
                    <p className="text-xs text-muted">
                      Existing BOQs are inputs. This is a calculation from verified lines, not a generated BOQ.
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" loading={runEstimation.isPending} onClick={() => runEstimation.mutate()}>
                    Run estimation
                  </Button>
                </div>
                {runEstimation.isError ? (
                  <div className="px-4 py-3">
                    <ErrorAlert title="Estimation failed" message={getErrorMessage(runEstimation.error, "The estimation could not be run.")} />
                  </div>
                ) : null}

                {lines.length === 0 ? (
                  <div className="px-4 py-10 text-center text-sm text-muted">
                    No verified masonry lines yet, so there is nothing to calculate.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[52rem] text-left text-sm">
                      <thead className="bg-soft text-xs uppercase tracking-wide text-muted">
                        <tr>
                          {["#", "Description", "Source", "Qty", "Unit", "Rate", "Rate source", "Amount"].map((heading) => (
                            <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {lines.map((line, index) => (
                          <tr key={line.item_id ?? `${line.description}-${index}`} className="border-t border-line align-top">
                            <td className="px-4 py-3 text-muted">{index + 1}</td>
                            <td className="px-4 py-3 text-ink">{line.description}</td>
                            <td className="px-4 py-3 text-xs text-muted">{line.source ?? "—"}</td>
                            <td className="px-4 py-3 text-muted">{formatDecimal(line.quantity)}</td>
                            <td className="px-4 py-3 text-muted">{line.unit ?? "—"}</td>
                            <td className="px-4 py-3 text-muted">{formatDecimal(line.rate, 2)}</td>
                            <td className="px-4 py-3 text-xs text-muted">{line.rate_source ?? "—"}</td>
                            <td className="px-4 py-3">
                              {line.status === "calculated" ? (
                                <span className="font-semibold text-ink">{formatMoney(line.amount, currency)}</span>
                              ) : (
                                <span className="text-xs text-warning-text">Unavailable: {line.reason}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-line bg-soft">
                          <td colSpan={7} className="px-4 py-3 text-right font-semibold text-ink">
                            Total of calculated lines ({result?.calculated_count ?? 0} of {lines.length})
                          </td>
                          <td className="px-4 py-3 font-semibold text-ink">{formatMoney(result?.total_amount, currency)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
