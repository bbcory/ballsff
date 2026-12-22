export function Loading({ bad, onClose }: { bad: boolean; onClose: () => void }) {
  return (
    <div className="rebuild gmd gmd-full items-center justify-center p-6 text-center">
      <p role="status" className="font-display text-3xl leading-none">
        {bad ? "The teams didn't load" : "Getting the teams"}
      </p>
      {bad && (
        <>
          <p className="mt-2 text-[15px]">Check your connection. The game is still on for about half a minute.</p>
          <button type="button" onClick={() => window.location.reload()} className="gmd-cta mt-4 !w-64">
            Try again
          </button>
          <button type="button" onClick={onClose} className="gmd-alt mt-2 !w-64">
            Leave
          </button>
        </>
      )}
    </div>
  );
}
