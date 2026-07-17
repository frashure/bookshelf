interface WorkMatchConfirmProps {
  candidateTitle: string;
  onLink: () => void;
  onCreateNew: () => void;
}

export default function WorkMatchConfirm({ candidateTitle, onLink, onCreateNew }: WorkMatchConfirmProps) {
  return (
    <div className="rounded-lg border border-amber-700/50 bg-amber-950/30 p-4 text-sm">
      <p className="text-stone-200">
        This looks like an edition of <span className="font-semibold">{candidateTitle}</span>, already in your
        library.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onLink}
          className="rounded-md bg-amber-600 px-3 py-1.5 font-medium text-stone-950 hover:bg-amber-500"
        >
          Link to existing book
        </button>
        <button
          type="button"
          onClick={onCreateNew}
          className="rounded-md bg-stone-800 px-3 py-1.5 text-stone-200 hover:bg-stone-700"
        >
          Create separate entry
        </button>
      </div>
    </div>
  );
}
