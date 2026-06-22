interface ProgressBarProps {
  progress: number; // 0-100
  label?: string;
}

export default function ProgressBar({ progress, label }: ProgressBarProps) {
  return (
    <div className="progress-bar-container">
      {label && <p className="progress-label">{label}</p>}
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${Math.min(progress, 100)}%` }} />
      </div>
      <p className="progress-text">{progress}%</p>
    </div>
  );
}
