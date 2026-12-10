import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ClipboardCheck, RefreshCw } from "lucide-react";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { ErrorAlert } from "../components/ErrorAlert";
import { LoadingState } from "../components/LoadingState";
import { MasonryReviewPanel } from "../components/MasonryReviewPanel";
import { PageHeader } from "../components/PageHeader";
import { ProjectTabs } from "../components/ProjectTabs";
import { StatusBadge } from "../components/StatusBadge";
import { useExtractMasonry, useMasonryItems } from "../hooks/useMasonry";
import { useProject } from "../hooks/useProjects";
import type { MasonryItemStatus } from "../types";
import { cn } from "../utils/cn";
import { getErrorMessage } from "../utils/errors";
import { formatDecimal, issueLabel, titleCase, toId } from "../utils/format";

const FILTERS: { value: MasonryItemStatus | undefined; label: string }[] = [
  { value: "needs_review", label: "Needs review" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
  { value: undefined, label: "All" },
];

export function VerificationQueuePage() {
  const { projectId } = useParams();
  const id = projectId ? toId(projectId) : undefined;
  const projectQuery = useProject(id);
  const [filter, setFilter] = useState<MasonryItemStatus | undefined>("needs_review");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const itemsQuery = useMasonryItems(id, filter);
  const extract = useExtractMasonry(id ?? "");
  const items = itemsQuery.data ?? [];

  if (projectQuery.isLoading) return <LoadingState label="Loading project" />;
  if (projectQuery.isError || !projectQuery.data || !id) {
    return (
      <ErrorAlert
        title="Project unavailable"
        message={getErrorMessage(projectQuery.error, "The verification queue needs a valid project.")}
        onRetry={() => void projectQuery.refetch()}
      />
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Human verification"
        title={`Masonry verification - ${projectQuery.data.name}`}
        description="Masonry lines read from your existing BOQs and specifications. Check each one against its source page, then confirm, correct or reject it. Only verified values are used in the Masonry Estimation Results."
        actions={
          <Button variant="secondary" size="sm" loading={extract.isPending} onClick={() => extract.mutate()}>
            <RefreshCw className="h-4 w-4" />
            Read documents again
          </Button>
        }
      />
      <ProjectTabs projectId={id} />

      {extract.isError ? (
        <div className="mb-4">
          <ErrorAlert title="Extraction failed" message={getErrorMessage(extract.error, "Could not read the documents.")} />
        </div>
      ) : null}
      {extract.isSuccess ? (
        <div role="status" className="mb-4 rounded-2xl border border-line bg-soft px-4 py-3 text-sm text-ink">
          Read {extract.data.documents_read} document(s), added {extract.data.added} new item(s). Items you already reviewed were kept.
          {extract.data.skipped.length > 0 ? (
            <ul className="mt-1 list-disc pl-5 text-muted">
              {extract.data.skipped.map((doc) => (
                <li key={doc.document_id}>{doc.file_name}: {doc.reason}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter items">
        {FILTERS.map((option) => (
          <button
            key={option.label}
            type="button"
            role="tab"
            aria-selected={filter === option.value}
            onClick={() => {
              setFilter(option.value);
              setSelectedId(null);
            }}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-medium transition",
              filter === option.value ? "border-secondary bg-secondary text-white" : "border-line bg-surface text-muted hover:text-ink",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className={cn("grid gap-5", selectedId && "lg:grid-cols-[minmax(0,1fr)_26rem]")}>
        <div>
          {itemsQuery.isLoading ? (
            <LoadingState label="Loading masonry items" />
          ) : itemsQuery.isError ? (
            <ErrorAlert
              title="Could not load items"
              message={getErrorMessage(itemsQuery.error, "The verification queue could not be loaded.")}
              onRetry={() => void itemsQuery.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="h-6 w-6" />}
              title={filter === "needs_review" ? "Nothing waiting for review" : "No items here"}
              description="Items appear after an existing BOQ or specification PDF is processed. Drawings are not read for quantities."
              action={
                <Link to={`/projects/${id}/documents`} className="text-sm font-semibold text-secondary hover:underline">
                  Go to documents
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-card">
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="bg-soft text-xs uppercase tracking-wide text-muted">
                  <tr>
                    {["Item", "Source", "Qty", "Unit", "Rate", "Issues", "Status"].map((heading) => (
                      <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={cn(
                        "cursor-pointer border-t border-line hover:bg-soft/60",
                        selectedId === item.id && "bg-[#EDF2EF]",
                      )}
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{item.description}</p>
                        <p className="text-xs text-muted">{titleCase(item.category)}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {item.document_name}
                        {item.page_number ? `, p.${item.page_number}` : ""}
                        <br />
                        {item.source_kind === "specification" ? "Specification" : "Existing BOQ (input)"}
                      </td>
                      <td className="px-4 py-3 text-muted">{formatDecimal(item.quantity)}</td>
                      <td className="px-4 py-3 text-muted">{item.unit ?? item.unit_raw ?? "—"}</td>
                      <td className="px-4 py-3 text-muted">{formatDecimal(item.rate, 2)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {item.issues.length === 0 ? (
                            <span className="text-xs text-muted">None</span>
                          ) : (
                            item.issues.map((issue) => (
                              <span key={issue} className="rounded-full bg-[#FFF3CD] px-2 py-0.5 text-xs text-warning-text">
                                {issueLabel(issue)}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge kind="verification" value={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {selectedId ? (
          // key resets the form when another item is picked
          <MasonryReviewPanel key={selectedId} projectId={id} itemId={selectedId} onClose={() => setSelectedId(null)} />
        ) : null}
      </div>
    </div>
  );
}
