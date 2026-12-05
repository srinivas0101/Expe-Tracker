export default function LoadingScreen({
  message = 'Syncing your balances...',
}: {
  message?: string;
}) {
  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 flex flex-col items-center justify-center px-6 text-center select-none relative overflow-hidden animate-fade-in">
      <div className="absolute w-72 h-72 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />
      <div className="absolute bottom-16 w-56 h-56 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

      <div className="relative flex items-center justify-center mb-6">
        <div className="absolute w-28 h-28 rounded-full bg-indigo-500/20 blur-xl animate-pulse" />

        <svg className="w-28 h-28 -rotate-90 animate-spin" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="ftLoaderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="50%" stopColor="#818cf8" />
              <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="3"
          />
          <circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke="url(#ftLoaderGrad)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="190 280"
          />
        </svg>

        <img
          src="/icon-192.png"
          alt="FinTrack"
          className="absolute w-[4.5rem] h-[4.5rem] rounded-[20px] shadow-2xl shadow-black/50 ring-1 ring-white/15 object-cover"
        />
      </div>

      <h1 className="text-xl font-extrabold text-white tracking-tight">FinTrack</h1>
      <p className="text-xs font-medium text-indigo-200/80 mt-1">{message}</p>

      <div className="mt-6 w-40 h-1 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-indigo-400 via-emerald-400 to-indigo-400 animate-shimmer" />
      </div>
    </div>
  );
}
