interface SkillBadgeProps {
  skill: string;
  type?: 'matched' | 'missing' | 'default';
  onRemove?: () => void;
}

export default function SkillBadge({ skill, type = 'default', onRemove }: SkillBadgeProps) {
  return (
    <div className={`skill-badge skill-badge-${type}`}>
      <span>{skill}</span>
      {onRemove && (
        <button className="badge-close" onClick={onRemove}>
          ×
        </button>
      )}
    </div>
  );
}
