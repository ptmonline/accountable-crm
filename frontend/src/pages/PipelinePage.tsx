import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { useMoveDeal, usePipeline } from "../api/hooks";
import type { Pipeline } from "../api/types";
import { DealForm } from "../components/DealForm";
import { Icon } from "../components/Icon";
import { PageHeader } from "../components/PageHeader";
import { SidePanel } from "../components/SidePanel";
import { useToast } from "../components/Toast";
import { money, number } from "../lib/format";
import type { Stage } from "../lib/stages";
import { Board, useBoard } from "../pipeline/Board";
import styles from "../pipeline/Pipeline.module.css";

function PipelineBoard({ pipeline }: { pipeline: Pipeline }) {
  const { mutateAsync: save } = useMoveDeal();
  const toast = useToast();
  const navigate = useNavigate();
  const [adding, setAdding] = useState<Stage | null>(null);
  const onFail = useCallback(
    () => toast("Couldn't move the deal. It's back where it was."),
    [toast],
  );
  const board = useBoard(pipeline, save, onFail);

  return (
    <>
      <PageHeader
        title="Pipeline"
        subtitle="Drag a card to change its stage or its place in a column"
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setAdding("New")}
          >
            <Icon name="plus" />
            Add deal
          </button>
        }
      />
      <dl className={`light-surface ${styles.summary}`} aria-label="Open deals">
        <div>
          <dt>Open deals</dt>
          <dd data-testid="board-count">{number(board.board.count)}</dd>
        </div>
        <div>
          <dt>Total value</dt>
          <dd data-testid="board-value">{money(board.board.value)}</dd>
        </div>
        <div>
          <dt>Expected revenue</dt>
          <dd data-testid="board-expected">{money(board.board.expected)}</dd>
        </div>
      </dl>
      <Board
        board={board}
        onOpen={(deal) => navigate(`/deals/${deal.id}`)}
        onAdd={setAdding}
      />
      <SidePanel
        open={adding !== null}
        onOpenChange={(open) => !open && setAdding(null)}
        title="Add deal"
        description={adding ? `It starts in ${adding}.` : undefined}
      >
        {adding && (
          <DealForm
            stage={adding}
            onDone={(saved) => {
              setAdding(null);
              toast(`Added ${saved.name} to ${saved.stage}.`);
            }}
            onCancel={() => setAdding(null)}
          />
        )}
      </SidePanel>
    </>
  );
}

export function PipelinePage() {
  const pipeline = usePipeline();
  if (pipeline.isError) {
    return (
      <>
        <PageHeader title="Pipeline" />
        <p className="empty">
          Couldn't load the pipeline. Is the server running?
        </p>
      </>
    );
  }
  if (!pipeline.data) {
    return (
      <>
        <PageHeader
          title="Pipeline"
          subtitle="Drag a card to change its stage or its place in a column"
        />
        <div className="skeleton" />
      </>
    );
  }
  return <PipelineBoard pipeline={pipeline.data} />;
}
