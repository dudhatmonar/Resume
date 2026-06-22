interface ScoreBarProps {
  score: number; // 0-100
  showPercentage?: boolean;
  size?: 'small' | 'medium' | 'large';
}

export default function ScoreBar({ score, showPercentage = true, size = 'medium' }: ScoreBarProps) {
  const getColor = () => {
    if (score >= 80) return 'green';
    if (score >= 50) return 'yellow';
    return 'red';
  };

  return (
    <div className={`score-bar score-bar-${size}`}>
      <div className="bar-background">
        <div className={`bar-fill ${getColor()}`} style={{ width: `${score}%` }} />
      </div>
      {showPercentage && <span className="score-text">{score.toFixed(1)}%</span>}
    </div>
  );
}
